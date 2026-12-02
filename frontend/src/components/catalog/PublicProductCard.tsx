import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, GitCompareArrows, ArrowUpRight, ImageOff } from 'lucide-react';
import type { ProductItem } from '../../types/catalog';
import { formatCurrency, getCoverImage } from '../../utils/format';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { useToast } from '../ui/ToastProvider';

interface ProductCardProps {
  product: ProductItem;
  layout?: 'grid' | 'list';
}

export const PublicProductCard: React.FC<ProductCardProps> = ({
  product,
  layout = 'grid',
}) => {
  const {
    toggleWishlist,
    isInWishlist,
    addToCompare,
    removeFromCompare,
    isInCompare,
    isAccountSynced,
  } = useCatalogPreferences();
  const { showToast } = useToast();

  const cover = getCoverImage(product.images);
  const categoryName =
    product.category?.name ||
    (typeof product.categoryId === 'object' ? product.categoryId?.name : undefined) ||
    'Catalogue';
  const wished = isInWishlist(product._id);
  const compared = isInCompare(product._id);
  const discountPct =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    const added = toggleWishlist(product);
    showToast(
      added
        ? isAccountSynced
          ? 'Saved to your account wishlist'
          : 'Saved to guest wishlist'
        : 'Removed from wishlist',
      'info',
      product.name
    );
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    if (compared) {
      removeFromCompare(product._id);
      showToast('Removed from comparison', 'info', product.name);
      return;
    }
    const res = addToCompare(product);
    if (res.added) {
      showToast(
        isAccountSynced ? 'Added to your account comparison' : 'Added to comparison tray',
        'success',
        product.name
      );
    } else {
      showToast('Comparison tray full', 'error', res.reason);
    }
  };

  if (layout === 'list') {
    return (
      <article className="border border-border bg-card flex flex-col sm:flex-row group">
        <Link
          to={`/products/${product.slug}`}
          className="sm:w-56 aspect-[4/3] sm:aspect-square bg-muted overflow-hidden shrink-0 block relative"
        >
          {cover ? (
            <img
              src={cover}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <ImageOff className="w-6 h-6" strokeWidth={1.5} />
            </div>
          )}
        </Link>
        <div className="flex-1 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                {categoryName} · {product.brand}
              </span>
              <span className="text-[11px] font-mono text-muted-foreground">{product.sku}</span>
            </div>
            <Link to={`/products/${product.slug}`} className="block">
              <h3 className="font-display text-xl font-semibold text-foreground group-hover:text-accent transition-colors">
                {product.name}
              </h3>
            </Link>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {product.shortDescription || product.detailedDescription}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-lg font-semibold text-foreground">
                {formatCurrency(product.sellingPrice, product.currency)}
              </span>
              {product.mrp > product.sellingPrice && (
                <span className="font-mono text-xs text-muted-foreground line-through">
                  {formatCurrency(product.mrp, product.currency)}
                </span>
              )}
              {discountPct > 0 && (
                <span className="text-[11px] font-mono text-accent">-{discountPct}%</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`min-w-[44px] min-h-[44px] border flex items-center justify-center transition-colors ${
                  wished
                    ? 'border-accent text-accent'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                <Heart className="w-4 h-4" fill={wished ? 'currentColor' : 'none'} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={handleCompare}
                aria-label={compared ? 'Remove from comparison' : 'Add to comparison'}
                className={`min-w-[44px] min-h-[44px] border flex items-center justify-center transition-colors ${
                  compared
                    ? 'border-accent text-accent'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                <GitCompareArrows className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <Link
                to={`/products/${product.slug}`}
                className="min-h-[44px] px-4 border border-foreground text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center gap-1.5 hover:bg-foreground hover:text-background transition-colors"
              >
                Inspect <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="border border-border bg-card flex flex-col group">
      <div className="relative aspect-[4/5] bg-muted overflow-hidden">
        <Link to={`/products/${product.slug}`} className="block w-full h-full">
          {cover ? (
            <img
              src={cover}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <ImageOff className="w-7 h-7" strokeWidth={1.5} />
            </div>
          )}
        </Link>
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {discountPct > 0 && (
            <span className="bg-accent text-accent-foreground px-2 py-0.5 text-[11px] font-mono font-semibold uppercase">
              -{discountPct}%
            </span>
          )}
          {product.stockQuantity <= 0 && (
            <span className="bg-white border border-black/20 text-[#0A0A0A] px-2 py-0.5 text-[11px] font-mono font-semibold uppercase">
              Out of Stock
            </span>
          )}
          {wished && (
            <span className="bg-white border border-[#FF3D00] text-[#FF3D00] px-2 py-0.5 text-[10px] font-mono font-semibold uppercase">
              Wishlisted
            </span>
          )}
          {compared && (
            <span className="bg-[#0A0A0A] border border-white/25 text-white px-2 py-0.5 text-[10px] font-mono font-semibold uppercase">
              In Compare
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`w-10 h-10 bg-white border flex items-center justify-center transition-colors ${
              wished
                ? 'border-[#FF3D00] text-[#FF3D00]'
                : 'border-black/20 text-[#0A0A0A] hover:border-black'
            }`}
          >
            <Heart className="w-4 h-4" fill={wished ? 'currentColor' : 'none'} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleCompare}
            aria-label={compared ? 'Remove from comparison' : 'Compare product'}
            className={`w-10 h-10 bg-white border flex items-center justify-center transition-colors ${
              compared
                ? 'border-[#FF3D00] text-[#FF3D00]'
                : 'border-black/20 text-[#0A0A0A] hover:border-black'
            }`}
          >
            <GitCompareArrows className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.08em] text-muted-foreground">
            <span className="truncate">{categoryName}</span>
            <span className="shrink-0">{product.sku}</span>
          </div>
          <Link to={`/products/${product.slug}`} className="block mt-1.5">
            <h3 className="font-display text-base sm:text-lg font-semibold text-foreground group-hover:text-accent transition-colors line-clamp-2">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-border">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-base font-semibold text-foreground">
              {formatCurrency(product.sellingPrice, product.currency)}
            </span>
            {product.mrp > product.sellingPrice && (
              <span className="font-mono text-xs text-muted-foreground line-through">
                {formatCurrency(product.mrp, product.currency)}
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            {(product.reviewCount ?? 0) > 0
              ? `★ ${(product.averageRating ?? 0).toFixed(1)}`
              : product.stockQuantity > 0
                ? 'Available'
                : 'Enquire'}
          </span>
        </div>
      </div>
    </article>
  );
};
