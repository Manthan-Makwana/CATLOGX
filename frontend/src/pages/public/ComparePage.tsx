import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Cloud, Share2, Send } from 'lucide-react';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { useAuth } from '../../hooks/useAuth';
import { formatCurrency, getCoverImage } from '../../utils/format';
import { RequestQuoteModal } from '../../components/catalog/RequestQuoteModal';
import { CreateShortlistModal } from '../../components/catalog/CreateShortlistModal';
import { AnimatedDeleteButton } from '../../components/ui/AnimatedDeleteButton';
import { Button, EmptyState } from '../../components/ui/Primitives';

export const ComparePage: React.FC = () => {
  const { compareList, removeFromCompare, clearCompare, isSyncing } =
    useCatalogPreferences();
  const { user } = useAuth();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  // Gather unique specification keys across compared products
  const allSpecKeys = Array.from(
    new Set(
      compareList.flatMap((p) => (p.specifications ?? []).map((s) => s.key.trim()))
    )
  );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent flex items-center gap-2">
            <Cloud className="w-3.5 h-3.5" />
            {user
              ? `Synced to @${user.username || user.name} across all devices`
              : 'Guest Comparison Tray (Up to 4)'}
          </p>
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] mt-1">
            Compare Products
          </h1>
          {isSyncing && (
            <p className="text-xs font-mono text-muted-foreground mt-1">
              Syncing your comparison items…
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!user && (
            <Link to="/login">
              <Button variant="secondary">Sign In to Sync</Button>
            </Link>
          )}
          {compareList.length > 0 && (
            <>
              <Button variant="filled" onClick={() => setQuoteOpen(true)}>
                <Send className="w-4 h-4" strokeWidth={1.5} />
                Request Quote
              </Button>
              <Button variant="secondary" onClick={() => setShortlistOpen(true)}>
                <Share2 className="w-4 h-4" strokeWidth={1.5} />
                Share Shortlist
              </Button>
              <AnimatedDeleteButton
                label="Delete"
                ariaLabel="Clear Compare Tray"
                onClick={clearCompare}
              />
            </>
          )}
        </div>
      </div>

      {compareList.length === 0 ? (
        <EmptyState
          title="Comparison tray is empty"
          description="Select up to 4 products from the catalogue using the compare icon to evaluate specifications, prices, and stock side by side."
          action={
            <Link to="/catalog">
              <Button variant="filled">Browse Catalogue</Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th className="p-4 w-44 text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground align-top">
                  Attribute
                </th>
                {compareList.map((product) => {
                  const cover = getCoverImage(product.images);
                  return (
                    <th key={product._id} className="p-4 border-l border-border align-top min-w-[200px]">
                      <div className="space-y-3">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeFromCompare(product._id)}
                            aria-label={`Remove ${product.name} from comparison`}
                            className="w-8 h-8 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <X className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>
                        <Link to={`/products/${product.slug}`} className="block aspect-square bg-muted overflow-hidden">
                          {cover && (
                            <img src={cover} alt={product.name} className="w-full h-full object-cover" />
                          )}
                        </Link>
                        <Link
                          to={`/products/${product.slug}`}
                          className="block font-display text-base font-semibold hover:text-accent"
                        >
                          {product.name}
                        </Link>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              <tr>
                <td className="p-4 font-mono text-xs uppercase text-muted-foreground">Selling Price</td>
                {compareList.map((p) => (
                  <td key={p._id} className="p-4 border-l border-border font-mono font-semibold">
                    {formatCurrency(p.sellingPrice, p.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-mono text-xs uppercase text-muted-foreground">Brand</td>
                {compareList.map((p) => (
                  <td key={p._id} className="p-4 border-l border-border">{p.brand}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-mono text-xs uppercase text-muted-foreground">SKU</td>
                {compareList.map((p) => (
                  <td key={p._id} className="p-4 border-l border-border font-mono text-xs">{p.sku}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-mono text-xs uppercase text-muted-foreground">Availability</td>
                {compareList.map((p) => (
                  <td key={p._id} className="p-4 border-l border-border font-mono text-xs">
                    {p.stockQuantity > 0 ? `In Stock (${p.stockQuantity})` : 'Out of Stock'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-mono text-xs uppercase text-muted-foreground">Variants</td>
                {compareList.map((p) => (
                  <td key={p._id} className="p-4 border-l border-border text-xs">
                    {p.variants?.length > 0
                      ? p.variants.map((v) => v.name).join(', ')
                      : 'Standard'}
                  </td>
                ))}
              </tr>
              {allSpecKeys.map((specKey) => (
                <tr key={specKey}>
                  <td className="p-4 font-mono text-xs uppercase text-muted-foreground">{specKey}</td>
                  {compareList.map((p) => {
                    const match = p.specifications?.find((s) => s.key.trim() === specKey);
                    return (
                      <td key={p._id} className="p-4 border-l border-border font-mono text-xs">
                        {match ? `${match.value}${match.unit ? ` ${match.unit}` : ''}` : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RequestQuoteModal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        source="compare_tray"
        items={compareList.map((p) => ({
          productId: p._id,
          productName: p.name,
          sku: p.sku,
          unitPrice: p.sellingPrice,
          currency: p.currency,
          quantity: 1,
        }))}
      />

      <CreateShortlistModal
        open={shortlistOpen}
        onClose={() => setShortlistOpen(false)}
        products={compareList}
        defaultTitle="Comparison Evaluation Shortlist"
      />
    </div>
  );
};
