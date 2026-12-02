import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, Share2, Send } from 'lucide-react';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { useAuth } from '../../hooks/useAuth';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import { RequestQuoteModal } from '../../components/catalog/RequestQuoteModal';
import { CreateShortlistModal } from '../../components/catalog/CreateShortlistModal';
import { AnimatedDeleteButton } from '../../components/ui/AnimatedDeleteButton';
import { Button, EmptyState } from '../../components/ui/Primitives';

export const WishlistPage: React.FC = () => {
  const { wishlist, clearWishlist, recentlyViewed, isSyncing } = useCatalogPreferences();
  const { user } = useAuth();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent flex items-center gap-2">
            <Cloud className="w-3.5 h-3.5" />
            {user
              ? `Synced to @${user.username || user.name} across all devices`
              : 'Guest Session — Sign in to sync across devices'}
          </p>
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] mt-1">
            Saved Wishlist
          </h1>
          {isSyncing && (
            <p className="text-xs font-mono text-muted-foreground mt-1">
              Syncing from your account…
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!user && (
            <Link to="/login">
              <Button variant="secondary">Sign In to Sync</Button>
            </Link>
          )}
          {wishlist.length > 0 && (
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
                ariaLabel="Clear Wishlist"
                onClick={clearWishlist}
              />
            </>
          )}
        </div>
      </div>

      {wishlist.length === 0 ? (
        <EmptyState
          title="No saved products yet"
          description="Tap the heart icon on any product in the catalogue to keep a local shortlist."
          action={
            <Link to="/catalog">
              <Button variant="filled">Explore Catalogue</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlist.map((product) => (
            <PublicProductCard key={product._id} product={product} />
          ))}
        </div>
      )}

      {recentlyViewed.length > 0 && (
        <section className="pt-10 border-t border-border space-y-6">
          <h2 className="font-display text-2xl font-bold">Recently Viewed</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentlyViewed.map((product) => (
              <PublicProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      )}

      <RequestQuoteModal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        source="wishlist"
        items={wishlist.map((p) => ({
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
        products={wishlist}
        defaultTitle="Wishlist Project Shortlist"
      />
    </div>
  );
};
