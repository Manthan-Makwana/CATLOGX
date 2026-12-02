import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Copy, Printer, Send, Eye, ArrowLeft } from 'lucide-react';
import { fetchPublicShortlist } from '../../services/engagementApi';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency, formatDate, getCoverImage } from '../../utils/format';
import { RequestQuoteModal } from '../../components/catalog/RequestQuoteModal';
import { Button, EmptyState, StatusBadge } from '../../components/ui/Primitives';

export const ShortlistDetailPage: React.FC = () => {
  const { shareCode } = useParams<{ shareCode: string }>();
  const { showToast } = useToast();
  const [quoteOpen, setQuoteOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-shortlist', shareCode],
    queryFn: () => fetchPublicShortlist(shareCode!),
    enabled: Boolean(shareCode),
  });

  const shortlist = data?.data;

  const copyShareUrl = async () => {
    await navigator.clipboard.writeText(window.location.href);
    showToast('Shortlist link copied', 'success');
  };

  if (isLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-16 space-y-4 animate-pulse">
        <div className="h-10 w-72 bg-muted" />
        <div className="h-48 bg-card border border-border" />
      </div>
    );
  }

  if (isError || !shortlist) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-20">
        <EmptyState
          title="Shared shortlist unavailable"
          description="This project board does not exist or was set to private by its creator."
          action={
            <Link to="/catalog">
              <Button variant="filled">Explore Catalogue</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const currency = shortlist.items[0]?.product.currency || 'INR';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <Link
            to="/catalog"
            className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Catalogue
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={`Project Shortlist · ${shortlist.shareCode}`} tone="accent" />
            <span className="text-xs font-mono text-muted-foreground inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> {shortlist.viewCount} views
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
            {shortlist.title}
          </h1>
          <p className="text-xs font-mono text-muted-foreground">
            Curated by {shortlist.ownerName}
            {shortlist.ownerUsername ? ` (@${shortlist.ownerUsername})` : ''} on{' '}
            {formatDate(shortlist.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <Button variant="secondary" onClick={() => void copyShareUrl()}>
            <Copy className="w-4 h-4" /> Copy Link
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Print Spec Sheet
          </Button>
          <Button variant="filled" onClick={() => setQuoteOpen(true)}>
            <Send className="w-4 h-4" /> Request Quote
          </Button>
        </div>
      </div>

      {shortlist.notes && (
        <div className="border border-border bg-card p-5">
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1">
            Project Brief & Notes
          </p>
          <p className="text-sm text-foreground/90 whitespace-pre-line">{shortlist.notes}</p>
        </div>
      )}

      <div className="border border-border bg-card divide-y divide-border">
        {shortlist.items.map((item, idx) => {
          const cover = getCoverImage(item.product.images);
          return (
            <div
              key={`${item.product._id}-${idx}`}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <Link
                  to={`/products/${item.product.slug}`}
                  className="w-20 h-20 bg-muted border border-border shrink-0 overflow-hidden"
                >
                  {cover && (
                    <img
                      src={cover}
                      alt={item.product.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </Link>
                <div className="min-w-0 space-y-1">
                  <Link
                    to={`/products/${item.product.slug}`}
                    className="font-display text-lg font-semibold hover:text-accent block truncate"
                  >
                    {item.product.name}
                  </Link>
                  <p className="text-xs font-mono text-muted-foreground">
                    SKU: {item.variantSku || item.product.sku}
                    {item.variantName ? ` · ${item.variantName}` : ''}
                  </p>
                  {item.note && (
                    <p className="text-xs text-muted-foreground italic">{item.note}</p>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-end justify-between gap-1 shrink-0 font-mono">
                <span className="text-xs text-muted-foreground">
                  {item.quantity} × {formatCurrency(item.unitPrice, item.product.currency)}
                </span>
                <span className="text-base font-semibold">
                  {formatCurrency(item.lineTotal, item.product.currency)}
                </span>
              </div>
            </div>
          );
        })}

        <div className="p-5 bg-muted/20 flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
            Estimated Specification Total ({shortlist.items.length} line item
            {shortlist.items.length === 1 ? '' : 's'})
          </span>
          <span className="font-mono text-xl font-bold">
            {formatCurrency(shortlist.estimatedTotal, currency)}
          </span>
        </div>
      </div>

      <RequestQuoteModal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        source="shortlist"
        items={shortlist.items.map((i) => ({
          productId: i.product._id,
          productName: i.product.name,
          sku: i.product.sku,
          variantSku: i.variantSku,
          variantName: i.variantName,
          unitPrice: i.unitPrice,
          currency: i.product.currency,
          quantity: i.quantity,
        }))}
      />
    </div>
  );
};
