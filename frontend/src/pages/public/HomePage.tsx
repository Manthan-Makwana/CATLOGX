import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Layers, Sparkles } from 'lucide-react';
import {
  fetchPublicProducts,
  fetchPublicCategories,
  fetchPublicCollections,
} from '../../services/catalogApi';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import { ProductCardSkeleton } from '../../components/ui/Primitives';
import { formatCurrency, getCoverImage } from '../../utils/format';

export const HomePage: React.FC = () => {
  const { data: featuredRes, isLoading: loadingFeatured } = useQuery({
    queryKey: ['public-products', 'home-featured'],
    queryFn: ({ signal }) =>
      fetchPublicProducts({ featured: true, limit: 6, sort: 'newest' }, signal),
  });

  const { data: arrivalsRes, isLoading: loadingArrivals } = useQuery({
    queryKey: ['public-products', 'home-arrivals'],
    queryFn: ({ signal }) => fetchPublicProducts({ limit: 8, sort: 'newest' }, signal),
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data: collectionsRes } = useQuery({
    queryKey: ['public-collections'],
    queryFn: fetchPublicCollections,
  });

  const featuredProducts = featuredRes?.data ?? [];
  const newArrivals = arrivalsRes?.data ?? [];
  const categories = categoriesRes?.data ?? [];
  const collections = collectionsRes?.data ?? [];
  const heroProduct = featuredProducts[0] ?? newArrivals[0];
  const heroImage = heroProduct ? getCoverImage(heroProduct.images) : '';

  return (
    <div>
      {/* 01 — Editorial Hero */}
      <section className="grain-surface border-b border-border overflow-hidden">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.25, 0, 0, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-muted-foreground">
                <span className="inline-block w-8 h-[2px] bg-accent" />
                <span>CatalogX · Edition 01</span>
              </div>

              <h1 className="font-display font-bold tracking-[-0.05em] leading-[0.94] text-[clamp(2.75rem,7vw,6.25rem)] text-foreground">
                Discover
                <br />
                <span className="text-accent">differently.</span>
              </h1>

              <p className="font-editorial italic text-xl sm:text-2xl text-muted-foreground max-w-xl">
                Curated products. Exceptional details.
              </p>

              <p className="text-base text-muted-foreground max-w-lg leading-relaxed">
                Explore tactile industrial design, studio acoustics, architectural lighting, and
                everyday objects organized in a precision-indexed public catalogue.
              </p>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <Link to="/catalog" className="editorial-link py-2">
                  Explore Catalogue <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
                <Link
                  to="/collections"
                  className="min-h-[44px] px-5 border border-foreground text-foreground text-xs uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-2 hover:bg-foreground hover:text-background transition-colors"
                >
                  View Collections
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.25, 0, 0, 1] }}
              className="lg:col-span-5"
            >
              {heroProduct ? (
                <Link
                  to={`/products/${heroProduct.slug}`}
                  className="block border border-border bg-card group"
                >
                  <div className="aspect-[4/5] bg-muted overflow-hidden relative">
                    {heroImage ? (
                      <img
                        src={heroImage}
                        alt={heroProduct.name}
                        className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground font-mono text-xs">
                        NO IMAGE
                      </div>
                    )}
                    <div className="absolute bottom-3 left-3 bg-white border border-black/20 text-[#0A0A0A] px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.1em]">
                      Featured Object · {heroProduct.sku}
                    </div>
                  </div>
                  <div className="p-4 flex items-center justify-between gap-4 border-t border-border">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-muted-foreground truncate">
                        {heroProduct.brand}
                      </p>
                      <p className="font-display text-lg font-semibold truncate group-hover:text-accent transition-colors">
                        {heroProduct.name}
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold shrink-0">
                      {formatCurrency(heroProduct.sellingPrice, heroProduct.currency)}
                    </span>
                  </div>
                </Link>
              ) : (
                <div className="aspect-[4/5] border border-border bg-card flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <Sparkles className="w-6 h-6 text-accent" strokeWidth={1.5} />
                  <p className="font-display text-xl font-semibold">Curated Edition</p>
                  <p className="text-sm text-muted-foreground">
                    New featured objects are being prepared for showcase.
                  </p>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* 02 — Category Exploration */}
      {categories.length > 0 && (
        <section className="border-b border-border">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent mb-2">
                  01 / Taxonomy
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                  Browse by Category
                </h2>
              </div>
              <Link to="/catalog" className="editorial-link">
                All Categories <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {categories.slice(0, 5).map((cat, idx) => (
                <Link
                  key={cat._id}
                  to={`/categories/${cat.slug}`}
                  className="border border-border bg-card group flex flex-col justify-between hover:border-foreground transition-colors"
                >
                  <div className="aspect-[4/3] bg-muted overflow-hidden">
                    {cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Layers className="w-6 h-6" strokeWidth={1.5} />
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1 border-t border-border">
                    <span className="text-[11px] font-mono text-muted-foreground">
                      0{idx + 1} · {cat.productCount ?? 0} ITEM(S)
                    </span>
                    <h3 className="font-display text-base font-semibold group-hover:text-accent transition-colors">
                      {cat.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 03 — Featured Collections */}
      {collections.length > 0 && (
        <section className="border-b border-border bg-card/40">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent mb-2">
                  02 / Curated Edits
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                  Featured Collections
                </h2>
              </div>
              <Link to="/collections" className="editorial-link">
                All Collections <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {collections.slice(0, 3).map((col) => (
                <Link
                  key={col._id}
                  to={`/collections/${col.slug}`}
                  className="border border-border bg-card group flex flex-col"
                >
                  <div className="aspect-[16/10] bg-muted overflow-hidden">
                    {col.coverImage && (
                      <img
                        src={col.coverImage}
                        alt={col.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="p-5 space-y-2 flex-1 flex flex-col justify-between border-t border-border">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-accent">
                        {col.type}
                      </span>
                      <h3 className="font-display text-xl font-semibold mt-1 group-hover:text-accent transition-colors">
                        {col.name}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                        {col.description}
                      </p>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-xs font-mono text-muted-foreground">
                      <span>{col.productCount ?? 0} Products</span>
                      <span className="text-foreground group-hover:text-accent inline-flex items-center gap-1">
                        Open Edit <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 04 — Featured & New Arrivals */}
      <section className="border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent mb-2">
                03 / Showcase
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                New Arrivals & Featured
              </h2>
            </div>
            <Link to="/catalog" className="editorial-link">
              Browse Full Catalog <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </div>

          {loadingFeatured || loadingArrivals ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : newArrivals.length === 0 ? (
            <div className="border border-border bg-card p-10 text-center space-y-3">
              <p className="font-display text-xl font-semibold">Catalogue Updating</p>
              <p className="text-sm text-muted-foreground">
                New curated products will appear here shortly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {newArrivals.map((product) => (
                <PublicProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 05 — Asymmetric Editorial Statement */}
      <section>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-[0.15em] text-muted-foreground">
              04 / Architecture
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] leading-[1.05]">
              Built for rapid discovery, QR print passports, and direct specification lookup.
            </h2>
          </div>
          <div className="lg:col-span-4 flex flex-col items-start lg:items-end gap-4">
            <p className="text-sm text-muted-foreground lg:text-right">
              Compare up to four objects side by side, generate scannable QR cards, or send
              direct product enquiries.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/compare"
                className="min-h-[44px] px-5 border border-foreground text-xs uppercase tracking-[0.1em] font-semibold inline-flex items-center hover:bg-foreground hover:text-background transition-colors"
              >
                Compare Products
              </Link>
              <Link
                to="/contact"
                className="min-h-[44px] px-5 bg-accent text-accent-foreground text-xs uppercase tracking-[0.1em] font-semibold inline-flex items-center hover:bg-foreground hover:text-background transition-colors"
              >
                Studio Enquiry
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
