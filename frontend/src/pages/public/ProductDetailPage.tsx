import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  Heart,
  GitCompareArrows,
  Share2,
  QrCode,
  MessageCircle,
  Copy,
  Download,
  Printer,
  ChevronLeft,
  X,
  ImageOff,
  Bell,
  BellRing,
  Send,
  Star,
} from 'lucide-react';
import {
  fetchPublicProductBySlug,
  fetchPublicSettings,
  trackPublicEvent,
} from '../../services/catalogApi';
import {
  fetchMyAlerts,
  createMyAlert,
  deleteMyAlert,
} from '../../services/engagementApi';
import { useAuth } from '../../hooks/useAuth';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency, buildWhatsAppEnquiryUrl } from '../../utils/format';
import { PublicProductCard } from '../../components/catalog/PublicProductCard';
import { RequestQuoteModal } from '../../components/catalog/RequestQuoteModal';
import { ProductCommunitySection } from '../../components/catalog/ProductCommunitySection';
import { Button, EmptyState, StatusBadge } from '../../components/ui/Primitives';

function resolveSwatchColor(colorValue?: string, hexValue?: string): string | null {
  if (hexValue && /^#[0-9a-fA-F]{3,8}$/.test(hexValue)) return hexValue;
  if (!colorValue) return null;
  const c = colorValue.toLowerCase();
  if (c.includes('black') || c.includes('obsidian') || c.includes('charcoal')) return '#18181b';
  if (c.includes('white') || c.includes('ivory') || c.includes('chalk')) return '#f4f4f5';
  if (c.includes('brass') || c.includes('gold') || c.includes('amber')) return '#d97706';
  if (c.includes('walnut') || c.includes('bronze') || c.includes('brown') || c.includes('espresso')) return '#6b4423';
  if (c.includes('oak') || c.includes('sand') || c.includes('beige')) return '#c8a97e';
  if (c.includes('silver') || c.includes('steel') || c.includes('grey') || c.includes('gray')) return '#9ca3af';
  if (c.includes('red') || c.includes('crimson') || c.includes('terracotta')) return '#dc2626';
  if (c.includes('blue') || c.includes('navy') || c.includes('cobalt')) return '#2563eb';
  if (c.includes('green') || c.includes('olive') || c.includes('sage')) return '#15803d';
  return null;
}

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    toggleWishlist,
    isInWishlist,
    addToCompare,
    removeFromCompare,
    isInCompare,
    recordRecentView,
  } = useCatalogPreferences();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [preferVariantImage, setPreferVariantImage] = useState(true);
  const [selectedVariantSku, setSelectedVariantSku] = useState<string>('');
  const [qrOpen, setQrOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [qrPngUrl, setQrPngUrl] = useState('');
  const [qrSvgMarkup, setQrSvgMarkup] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-product', slug],
    queryFn: ({ signal }) => fetchPublicProductBySlug(slug!, signal),
    enabled: Boolean(slug),
  });

  const { data: settingsRes } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
  });

  const { data: alertsRes } = useQuery({
    queryKey: ['my-alerts', user?._id],
    queryFn: fetchMyAlerts,
    enabled: Boolean(user),
  });

  const subscribeAlertMut = useMutation({
    mutationFn: (alertType: 'back_in_stock' | 'price_drop') =>
      createMyAlert({
        productId: product!._id,
        variantSku: activeVariant?.sku ?? null,
        alertType,
      }),
    onSuccess: (_res, alertType) => {
      showToast(
        alertType === 'back_in_stock'
          ? 'Subscribed to Back-in-Stock alert'
          : 'Subscribed to Price-Drop alert',
        'success'
      );
      void queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Alert failed', 'error');
    },
  });

  const unsubscribeAlertMut = useMutation({
    mutationFn: (alertId: string) => deleteMyAlert(alertId),
    onSuccess: () => {
      showToast('Alert cancelled', 'info');
      void queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
    },
  });

  const product = data?.data?.product;
  const relatedProducts = data?.data?.relatedProducts ?? [];
  const settings = settingsRes?.data;

  useEffect(() => {
    setSelectedImageIdx(0);
    setPreferVariantImage(true);
    if (product) {
      recordRecentView(product);
      if (product.variants?.length > 0) {
        const firstActive = product.variants.find((v) => v.isActive) ?? product.variants[0];
        setSelectedVariantSku(firstActive.sku);
      } else {
        setSelectedVariantSku('');
      }
      void trackPublicEvent({
        productId: product._id,
        eventType: 'view',
        source: 'product_detail',
      });
    }
  }, [product, recordRecentView]);

  const publicUrl =
    typeof window !== 'undefined' ? window.location.href : `/products/${slug}`;

  useEffect(() => {
    if (!qrOpen || !product) return;
    let active = true;
    void (async () => {
      try {
        const [png, svg] = await Promise.all([
          QRCode.toDataURL(publicUrl, {
            width: 320,
            margin: 2,
            color: { dark: '#0A0A0A', light: '#FAFAFA' },
          }),
          QRCode.toString(publicUrl, {
            type: 'svg',
            margin: 2,
            color: { dark: '#0A0A0A', light: '#FAFAFA' },
          }),
        ]);
        if (active) {
          setQrPngUrl(png);
          setQrSvgMarkup(svg);
        }
      } catch {
        showToast('Could not generate QR passport', 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [qrOpen, product, publicUrl, showToast]);

  if (isLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 aspect-square bg-muted" />
        <div className="lg:col-span-5 space-y-4">
          <div className="h-4 w-32 bg-muted" />
          <div className="h-10 w-3/4 bg-muted" />
          <div className="h-8 w-40 bg-muted" />
          <div className="h-28 w-full bg-muted" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <EmptyState
          title="Product not found"
          description="This product may have been unpublished, archived, or moved."
          action={
            <Link to="/catalog">
              <Button variant="filled">Return to Catalogue</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const activeVariant = product.variants?.find((v) => v.sku === selectedVariantSku);
  const displayPrice = activeVariant?.price ?? product.sellingPrice;
  const displayStock = activeVariant ? activeVariant.stockQuantity : product.stockQuantity;
  const displaySku = activeVariant?.sku ?? product.sku;
  const images = product.images ?? [];
  const activeImage =
    (preferVariantImage && activeVariant?.imageUrl) ||
    images[selectedImageIdx]?.url ||
    images[0]?.url ||
    '';
  const wished = isInWishlist(product._id);
  const compared = isInCompare(product._id);
  const userAlerts = alertsRes?.data ?? [];
  const activeStockAlert = userAlerts.find((a) => {
    const pid = typeof a.productId === 'string' ? a.productId : a.productId?._id;
    return pid === product._id && a.alertType === 'back_in_stock' && a.status === 'active';
  });
  const activePriceAlert = userAlerts.find((a) => {
    const pid = typeof a.productId === 'string' ? a.productId : a.productId?._id;
    return pid === product._id && a.alertType === 'price_drop' && a.status === 'active';
  });
  const categoryObj =
    typeof product.categoryId === 'object' ? product.categoryId : product.category;

  const discountPct =
    product.mrp > displayPrice
      ? Math.round(((product.mrp - displayPrice) / product.mrp) * 100)
      : 0;

  const handleShare = async () => {
    void trackPublicEvent({ productId: product._id, eventType: 'share', source: 'share_button' });
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: product.shortDescription || product.name,
          url: publicUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await navigator.clipboard.writeText(publicUrl);
    showToast('Product link copied to clipboard', 'success');
  };

  const handleWhatsAppEnquiry = () => {
    void trackPublicEvent({
      productId: product._id,
      eventType: 'enquiry_click',
      variantSku: activeVariant?.sku,
      source: 'whatsapp_button',
    });
    const url = buildWhatsAppEnquiryUrl({
      phone: settings?.whatsappNumber || '919876543210',
      productName: product.name,
      sku: displaySku,
      variantName: activeVariant?.name,
      productUrl: publicUrl,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const downloadQrSvg = () => {
    const blob = new Blob([qrSvgMarkup], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${product.sku}-qr-passport.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
        <Link to="/catalog" className="hover:text-foreground inline-flex items-center gap-1">
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Catalogue
        </Link>
        {categoryObj && (
          <>
            <span>/</span>
            <Link to={`/categories/${categoryObj.slug}`} className="hover:text-foreground">
              {categoryObj.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-foreground truncate">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/4] bg-card border border-border overflow-hidden">
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                <ImageOff className="w-10 h-10" strokeWidth={1.5} />
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setPreferVariantImage(false);
                    setSelectedImageIdx(idx);
                  }}
                  aria-label={`View image ${idx + 1}`}
                  className={`w-20 h-20 shrink-0 border overflow-hidden ${
                    !preferVariantImage && idx === selectedImageIdx
                      ? 'border-accent'
                      : 'border-border opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3 border-b border-border pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
                {product.brand}
              </span>
              <span className="text-xs font-mono text-muted-foreground">SKU: {displaySku}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-baseline gap-3 pt-1">
              <span className="font-mono text-2xl sm:text-3xl font-semibold text-foreground">
                {formatCurrency(displayPrice, product.currency)}
              </span>
              {product.mrp > displayPrice && (
                <>
                  <span className="font-mono text-base text-muted-foreground line-through">
                    {formatCurrency(product.mrp, product.currency)}
                  </span>
                  <StatusBadge label={`Save ${discountPct}%`} tone="accent" />
                </>
              )}
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {displayStock > 0 ? (
                <StatusBadge label={`In Stock (${displayStock} units)`} tone="success" />
              ) : (
                <StatusBadge label="Currently Out of Stock" tone="danger" />
              )}
              {categoryObj && <StatusBadge label={categoryObj.name} />}
              {(product.reviewCount ?? 0) > 0 && (
                <a
                  href="#community"
                  className="inline-flex items-center gap-1 border border-border px-2.5 py-0.5 text-xs font-mono hover:border-accent"
                >
                  <Star className="w-3 h-3 text-accent" fill="currentColor" />
                  {(product.averageRating ?? 0).toFixed(1)} ({product.reviewCount})
                </a>
              )}
            </div>
          </div>

          {product.shortDescription && (
            <p className="text-base text-muted-foreground leading-relaxed">
              {product.shortDescription}
            </p>
          )}

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="block text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
                  Select Variant / Finish
                </span>
                {activeVariant && (
                  <span className="text-[11px] font-mono text-foreground">
                    {activeVariant.name} ·{' '}
                    {activeVariant.stockQuantity > 0
                      ? `${activeVariant.stockQuantity} in stock`
                      : 'Out of stock'}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants
                  .filter((v) => v.isActive)
                  .map((variant) => {
                    const swatch = resolveSwatchColor(
                      variant.attributes?.color,
                      variant.attributes?.colorHex
                    );
                    const isSelected = selectedVariantSku === variant.sku;
                    return (
                      <button
                        key={variant.sku}
                        type="button"
                        onClick={() => {
                          setSelectedVariantSku(variant.sku);
                          if (variant.imageUrl) {
                            setPreferVariantImage(true);
                          }
                        }}
                        className={`min-h-[44px] px-3.5 border text-xs font-mono transition-colors inline-flex items-center gap-2 ${
                          isSelected
                            ? 'border-accent bg-accent text-accent-foreground font-semibold'
                            : variant.stockQuantity <= 0
                              ? 'border-border text-muted-foreground opacity-70 hover:opacity-100'
                              : 'border-border text-foreground hover:border-foreground'
                        }`}
                      >
                        {swatch && (
                          <span
                            className="w-3 h-3 rounded-full border border-black/25 shrink-0"
                            style={{ backgroundColor: swatch }}
                          />
                        )}
                        <span>{variant.name}</span>
                        {variant.stockQuantity <= 0 && (
                          <span className="text-[10px] uppercase opacity-75">(Out)</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {settings?.enablePublicEnquiry !== false && (
                <Button
                  variant="filled"
                  size="lg"
                  className="w-full"
                  onClick={handleWhatsAppEnquiry}
                >
                  <MessageCircle className="w-4 h-4" strokeWidth={1.5} />
                  WhatsApp Enquiry
                </Button>
              )}
              <Button
                variant={settings?.enablePublicEnquiry !== false ? 'secondary' : 'filled'}
                size="lg"
                className="w-full"
                onClick={() => setQuoteOpen(true)}
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
                Request Formal Quote
              </Button>
            </div>

            {/* Restock & Price-Drop Alert Triggers */}
            <div className="flex flex-wrap gap-2">
              {displayStock <= 0 && (
                <Button
                  variant={activeStockAlert ? 'filled' : 'secondary'}
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    if (!user) {
                      showToast('Sign in to receive Back-in-Stock alerts', 'info');
                      navigate('/login');
                      return;
                    }
                    if (activeStockAlert) {
                      unsubscribeAlertMut.mutate(activeStockAlert._id);
                    } else {
                      subscribeAlertMut.mutate('back_in_stock');
                    }
                  }}
                >
                  {activeStockAlert ? (
                    <BellRing className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                  {activeStockAlert ? 'Restock Alert Active' : 'Notify Me When Back in Stock'}
                </Button>
              )}
              <Button
                variant={activePriceAlert ? 'filled' : 'secondary'}
                size="sm"
                className="flex-1"
                onClick={() => {
                  if (!user) {
                    showToast('Sign in to track Price Drops', 'info');
                    navigate('/login');
                    return;
                  }
                  if (activePriceAlert) {
                    unsubscribeAlertMut.mutate(activePriceAlert._id);
                  } else {
                    subscribeAlertMut.mutate('price_drop');
                  }
                }}
              >
                {activePriceAlert ? (
                  <BellRing className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
                {activePriceAlert ? 'Price Alert Active' : 'Alert Me on Price Drop'}
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  const added = toggleWishlist(product);
                  showToast(added ? 'Saved to wishlist' : 'Removed from wishlist', 'info');
                }}
              >
                <Heart
                  className="w-4 h-4"
                  fill={wished ? 'currentColor' : 'none'}
                  strokeWidth={1.5}
                />
                <span className="hidden sm:inline">{wished ? 'Saved' : 'Save'}</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  if (compared) {
                    removeFromCompare(product._id);
                    showToast('Removed from comparison', 'info');
                  } else {
                    const res = addToCompare(product);
                    showToast(
                      res.added ? 'Added to comparison' : res.reason || 'Full',
                      res.added ? 'success' : 'error'
                    );
                  }
                }}
              >
                <GitCompareArrows className="w-4 h-4" strokeWidth={1.5} />
                <span className="hidden sm:inline">{compared ? 'Comparing' : 'Compare'}</span>
              </Button>
              <Button variant="secondary" onClick={() => void handleShare()}>
                <Share2 className="w-4 h-4" strokeWidth={1.5} />
                <span className="hidden sm:inline">Share</span>
              </Button>
            </div>

            <button
              type="button"
              onClick={() => {
                setQrOpen(true);
                void trackPublicEvent({
                  productId: product._id,
                  eventType: 'qr_scan',
                  source: 'qr_modal',
                });
              }}
              className="w-full min-h-[44px] border border-border px-4 text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground hover:border-foreground flex items-center justify-center gap-2 transition-colors"
            >
              <QrCode className="w-4 h-4" strokeWidth={1.5} />
              Open Product QR Passport
            </button>
          </div>

          {/* Detailed description */}
          {product.detailedDescription && (
            <div className="pt-4 border-t border-border space-y-2">
              <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
                Overview
              </h2>
              <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                {product.detailedDescription}
              </p>
            </div>
          )}

          {/* Specifications */}
          {product.specifications && product.specifications.length > 0 && (
            <div className="pt-4 border-t border-border space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
                Technical Specifications
              </h2>
              <dl className="divide-y divide-border border-y border-border">
                {product.specifications.map((spec, idx) => (
                  <div key={idx} className="py-2.5 flex justify-between gap-4 text-sm">
                    <dt className="text-muted-foreground">{spec.key}</dt>
                    <dd className="font-mono text-foreground text-right">
                      {spec.value}
                      {spec.unit ? ` ${spec.unit}` : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews & Q&A */}
      <ProductCommunitySection slug={product.slug} />

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-12 border-t border-border space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.03em]">
            Related in {categoryObj?.name || 'Catalogue'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((rel) => (
              <PublicProductCard key={rel._id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* QR Passport Modal */}
      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product QR Passport"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
                Product QR Passport
              </span>
              <button
                type="button"
                aria-label="Close QR Passport"
                onClick={() => setQrOpen(false)}
                className="min-w-[40px] min-h-[40px] border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="border border-border bg-white text-black p-5 text-center space-y-3 print:border-black">
              {qrPngUrl && (
                <img
                  src={qrPngUrl}
                  alt={`QR code for ${product.name}`}
                  className="w-52 h-52 mx-auto"
                />
              )}
              <div className="border-t border-black/15 pt-3 space-y-1">
                <p className="font-display font-bold text-base">{product.name}</p>
                <p className="font-mono text-xs text-neutral-600">SKU: {displaySku}</p>
                <p className="font-mono text-sm font-semibold">
                  {formatCurrency(displayPrice, product.currency)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {qrPngUrl && (
                <a
                  href={qrPngUrl}
                  download={`${product.sku}-qr-passport.png`}
                  className="min-h-[44px] border border-border text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center justify-center gap-1.5 hover:border-foreground"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                  PNG
                </a>
              )}
              <button
                type="button"
                onClick={downloadQrSvg}
                className="min-h-[44px] border border-border text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center justify-center gap-1.5 hover:border-foreground"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(publicUrl);
                  showToast('Public link copied', 'success');
                }}
                className="min-h-[44px] border border-border text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center justify-center gap-1.5 hover:border-foreground"
              >
                <Copy className="w-4 h-4" strokeWidth={1.5} />
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] border border-foreground bg-foreground text-background text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" strokeWidth={1.5} />
                Print Label
              </button>
            </div>
          </div>
        </div>
      )}

      <RequestQuoteModal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        source="product_detail"
        items={[
          {
            productId: product._id,
            productName: product.name,
            sku: product.sku,
            variantSku: activeVariant?.sku,
            variantName: activeVariant?.name,
            unitPrice: displayPrice,
            currency: product.currency,
            quantity: 1,
          },
        ]}
      />
    </div>
  );
};
