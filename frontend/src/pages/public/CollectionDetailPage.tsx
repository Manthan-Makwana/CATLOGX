import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { fetchPublicCollectionBySlug } from '../../services/catalogApi';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import { EmptyState, PaginationControls, ProductCardSkeleton } from '../../components/ui/Primitives';

export const CollectionDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-collection', slug, page],
    queryFn: () => fetchPublicCollectionBySlug(slug!, page),
    enabled: Boolean(slug),
  });

  const collection = data?.data?.collection;
  const products = data?.data?.products ?? [];
  const pagination = data?.meta?.pagination;

  if (isLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-3 gap-6">
        {[1, 2, 3].map((n) => (
          <ProductCardSkeleton key={n} />
        ))}
      </div>
    );
  }

  if (isError || !collection) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Collection not found"
          description="This collection may be unpublished or removed."
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-4 border-b border-border pb-8">
        <Link
          to="/collections"
          className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          All Collections
        </Link>
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
          {collection.type} Collection
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
          {collection.name}
        </h1>
        {collection.description && (
          <p className="text-base text-muted-foreground max-w-2xl">{collection.description}</p>
        )}
      </div>

      {products.length === 0 ? (
        <EmptyState
          title="No published products in this collection"
          description="Products assigned to this collection will appear once published."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <PublicProductCard key={product._id} product={product} />
            ))}
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};
