import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  SlidersHorizontal,
  X,
  LayoutGrid,
  List,
  RotateCcw,
} from 'lucide-react';
import {
  fetchPublicProducts,
  fetchPublicCategories,
  fetchPublicCollections,
} from '../../services/catalogApi';
import { useDebounce } from '../../hooks/useDebounce';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import {
  PaginationControls,
  EmptyState,
  ProductCardSkeleton,
  Button,
} from '../../components/ui/Primitives';

export const CatalogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const debouncedSearch = useDebounce(searchInput, 300);
  const { recentlyViewed } = useCatalogPreferences();

  const category = searchParams.get('category') ?? '';
  const collection = searchParams.get('collection') ?? '';
  const brand = searchParams.get('brand') ?? '';
  const availability = searchParams.get('availability') ?? 'all';
  const minRating = searchParams.get('minRating') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const limit = [12, 24, 48].includes(Number(searchParams.get('limit')))
    ? Number(searchParams.get('limit'))
    : 12;

  // Keep input synced if user navigates back/forward
  useEffect(() => {
    setSearchInput(searchParams.get('search') ?? '');
  }, [searchParams]);

  // Update URL when debounced search changes and reset page to 1
  useEffect(() => {
    const currentSearch = searchParams.get('search') ?? '';
    if (debouncedSearch !== currentSearch) {
      const next = new URLSearchParams(searchParams);
      if (debouncedSearch.trim()) {
        next.set('search', debouncedSearch.trim());
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== 'all') {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (resetPage) next.set('page', '1');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const { data: categoriesRes } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data: collectionsRes } = useQuery({
    queryKey: ['public-collections'],
    queryFn: fetchPublicCollections,
  });

  const {
    data: productsRes,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'public-products',
      {
        search: searchParams.get('search') ?? '',
        category,
        collection,
        brand,
        availability,
        minRating,
        minPrice,
        maxPrice,
        sort,
        page,
        limit,
      },
    ],
    queryFn: ({ signal }) =>
      fetchPublicProducts(
        {
          search: searchParams.get('search') ?? undefined,
          category: category || undefined,
          collection: collection || undefined,
          brand: brand || undefined,
          availability: availability !== 'all' ? availability : undefined,
          minRating: minRating || undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          sort,
          page,
          limit,
        },
        signal
      ),
    placeholderData: (prev) => prev,
  });

  const products = productsRes?.data ?? [];
  const pagination = productsRes?.meta?.pagination;
  const facets = productsRes?.meta?.facets;
  const categories = categoriesRes?.data ?? [];
  const collections = collectionsRes?.data ?? [];

  const hasActiveFilters = Boolean(
    searchParams.get('search') ||
      category ||
      collection ||
      brand ||
      (availability && availability !== 'all') ||
      minRating ||
      minPrice ||
      maxPrice
  );

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <span className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
          Filters
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-mono text-accent hover:underline inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
            Clear All
          </button>
        )}
      </div>

      {/* Categories */}
      <div className="space-y-2">
        <label className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
          Category
        </label>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
          className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat.slug}>
              {cat.name} ({cat.productCount ?? 0})
            </option>
          ))}
        </select>
      </div>

      {/* Collections */}
      <div className="space-y-2">
        <label className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
          Collection
        </label>
        <select
          aria-label="Filter by collection"
          value={collection}
          onChange={(e) => updateParam('collection', e.target.value)}
          className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">All Collections</option>
          {collections.map((col) => (
            <option key={col._id} value={col.slug}>
              {col.name}
            </option>
          ))}
        </select>
      </div>

      {/* Brands */}
      {facets?.brands && facets.brands.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
            Brand
          </label>
          <select
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => updateParam('brand', e.target.value)}
            className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">All Brands</option>
            {facets.brands.map((b) => (
              <option key={b._id} value={b._id}>
                {b._id} ({b.count})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Availability */}
      <div className="space-y-2">
        <label className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
          Availability
        </label>
        <select
          aria-label="Filter by availability"
          value={availability}
          onChange={(e) => updateParam('availability', e.target.value)}
          className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
        >
          <option value="all">All Stock States</option>
          <option value="in_stock">In Stock</option>
          <option value="low_stock">Limited Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
      </div>

      {/* Minimum Rating */}
      <div className="space-y-2">
        <label className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
          Customer Rating
        </label>
        <select
          aria-label="Filter by minimum rating"
          value={minRating}
          onChange={(e) => updateParam('minRating', e.target.value)}
          className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">All Ratings</option>
          <option value="4">4 ★ &amp; Up</option>
          <option value="3">3 ★ &amp; Up</option>
        </select>
      </div>

      {/* Price Range */}
      <div className="space-y-2">
        <span className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
          Price Range (INR)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Minimum price"
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground font-mono"
          />
          <input
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Maximum price"
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="w-full min-h-[44px] bg-input border border-border px-3 text-sm text-foreground font-mono"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <div className="border-b border-border pb-8 space-y-4">
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
          MongoDB Indexed Discovery
        </p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
            Product Catalogue
          </h1>
          <p className="text-sm font-mono text-muted-foreground">
            {pagination ? `${pagination.total} matching product(s)` : 'Loading…'}
            {isFetching && !isLoading ? ' · Updating…' : ''}
          </p>
        </div>

        {/* Search & Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search product name, category, brand, or SKU…"
              aria-label="Search products"
              className="w-full min-h-[48px] bg-input border border-border pl-10 pr-10 text-base text-foreground focus:border-accent focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden min-h-[48px] px-4 border border-border bg-card text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
              Filters
            </button>

            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="min-h-[48px] bg-input border border-border px-3 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
              <option value="popular">Most Popular</option>
              <option value="rating_desc">Top Rated</option>
            </select>

            <select
              aria-label="Products per page"
              value={limit}
              onChange={(e) => updateParam('limit', e.target.value)}
              className="min-h-[48px] bg-input border border-border px-3 text-sm font-mono text-foreground focus:border-accent focus:outline-none"
            >
              <option value="12">12 / page</option>
              <option value="24">24 / page</option>
              <option value="48">48 / page</option>
            </select>

            <div className="hidden sm:flex border border-border">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`min-w-[44px] min-h-[48px] flex items-center justify-center ${
                  viewMode === 'grid' ? 'bg-foreground text-background' : 'text-muted-foreground'
                }`}
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={`min-w-[44px] min-h-[48px] flex items-center justify-center border-l border-border ${
                  viewMode === 'list' ? 'bg-foreground text-background' : 'text-muted-foreground'
                }`}
              >
                <List className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3">{filterPanel}</aside>

        <div className="lg:col-span-9 space-y-8">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              title="Unable to load catalogue"
              description={
                error instanceof Error
                  ? error.message
                  : 'Check API server connection and MongoDB configuration.'
              }
              action={
                <Button variant="secondary" onClick={() => void refetch()}>
                  Retry Query
                </Button>
              }
            />
          ) : products.length === 0 ? (
            <EmptyState
              title="No matching products"
              description="Try adjusting your search keywords, clearing category or price filters, or switching availability."
              action={
                hasActiveFilters ? (
                  <Button variant="filled" onClick={clearAllFilters}>
                    Clear All Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                    : 'flex flex-col gap-5'
                }
              >
                {products.map((product) => (
                  <PublicProductCard key={product._id} product={product} layout={viewMode} />
                ))}
              </div>

              <PaginationControls
                pagination={pagination}
                onPageChange={(nextPage) => updateParam('page', String(nextPage), false)}
              />
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile filters"
          className="fixed inset-0 z-50 bg-black/80 flex justify-end lg:hidden"
        >
          <div className="bg-card border-l border-border w-full max-w-xs h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Refine Catalogue</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFilterOpen(false)}
                className="min-w-[44px] min-h-[44px] border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            {filterPanel}
            <Button
              variant="filled"
              className="w-full"
              onClick={() => setMobileFilterOpen(false)}
            >
              Apply Filters
            </Button>
          </div>
        </div>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="pt-12 border-t border-border space-y-6">
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em]">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.slice(0, 4).map((item) => (
              <PublicProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
