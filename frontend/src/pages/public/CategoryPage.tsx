import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { fetchPublicCategories, fetchPublicProducts } from '../../services/catalogApi';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import { EmptyState, PaginationControls, ProductCardSkeleton } from '../../components/ui/Primitives';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState(1);

  const { data: catRes } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data: prodRes, isLoading } = useQuery({
    queryKey: ['public-category-products', slug, page],
    queryFn: ({ signal }) => fetchPublicProducts({ category: slug, page, limit: 12 }, signal),
    enabled: Boolean(slug),
  });

  const category = (catRes?.data ?? []).find((c) => c.slug === slug);
  const products = prodRes?.data ?? [];
  const pagination = prodRes?.meta?.pagination;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3 border-b border-border pb-8">
        <Link
          to="/catalog"
          className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Catalogue
        </Link>
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">Category</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
          {category?.name ?? slug}
        </h1>
        {category?.description && (
          <p className="text-base text-muted-foreground max-w-2xl">{category.description}</p>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <ProductCardSkeleton key={n} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="No published products in this category"
          description="Explore the full catalogue to view items across other categories."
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
