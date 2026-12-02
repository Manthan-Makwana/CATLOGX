import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { fetchPublicCollections } from '../../services/catalogApi';
import { EmptyState } from '../../components/ui/Primitives';

export const CollectionsPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['public-collections'],
    queryFn: fetchPublicCollections,
  });
  const collections = data?.data ?? [];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-border pb-6 space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
          Curated Series
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
          Collections
        </h1>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((n) => (
            <div key={n} className="h-80 bg-muted animate-pulse border border-border" />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <EmptyState
          title="No collections published"
          description="Collections created and published in Admin Studio will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {collections.map((col) => (
            <Link
              key={col._id}
              to={`/collections/${col.slug}`}
              className="border border-border bg-card group flex flex-col"
            >
              <div className="aspect-[16/9] bg-muted overflow-hidden">
                {col.coverImage && (
                  <img
                    src={col.coverImage}
                    alt={col.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
                  />
                )}
              </div>
              <div className="p-6 space-y-3 border-t border-border flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-accent uppercase">
                    <span>{col.type}</span>
                    <span className="text-muted-foreground">{col.productCount ?? 0} products</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold mt-2 group-hover:text-accent transition-colors">
                    {col.name}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-2">{col.description}</p>
                </div>
                <span className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.1em] pt-3">
                  Explore Collection <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
