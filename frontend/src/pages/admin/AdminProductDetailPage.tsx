import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  ChevronLeft,
  Edit3,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Download,
} from 'lucide-react';
import { fetchAdminProductById } from '../../services/catalogApi';
import { formatCurrency, getCoverImage } from '../../utils/format';
import { Button, EmptyState, StatusBadge } from '../../components/ui/Primitives';

export const AdminProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [qrDataUrl, setQrDataUrl] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => fetchAdminProductById(id!),
    enabled: Boolean(id),
  });

  const product = data?.data;
  const publicUrl =
    typeof window !== 'undefined' && product
      ? `${window.location.origin}/products/${product.slug}`
      : '';

  useEffect(() => {
    if (!publicUrl) return;
    void QRCode.toDataURL(publicUrl, { width: 240, margin: 2 }).then(setQrDataUrl);
  }, [publicUrl]);

  if (isLoading) return <div className="h-96 bg-card border border-border animate-pulse" />;
  if (isError || !product) {
    return (
      <EmptyState
        title="Product not found"
        description="Unable to load product details."
        action={
          <Link to="/admin/products">
            <Button variant="secondary">Back to Products</Button>
          </Link>
        }
      />
    );
  }

  const cover = getCoverImage(product.images);
  const cost = product.costPrice ?? 0;
  const profit = product.sellingPrice - cost;
  const margin = product.sellingPrice > 0 ? Math.round((profit / product.sellingPrice) * 1000) / 10 : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <Link
            to="/admin/products"
            className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Products
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold">{product.name}</h1>
            <StatusBadge
              label={product.status}
              tone={product.status === 'published' ? 'success' : 'default'}
            />
          </div>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            SKU: {product.sku} · Views: {product.viewCount} · Enquiries: {product.enquiryCount}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {product.status === 'published' && (
            <Link to={`/products/${product.slug}`} target="_blank">
              <Button variant="secondary">
                Public View <ExternalLink className="w-4 h-4" />
              </Button>
            </Link>
          )}
          <Link to={`/admin/products/${product._id}/edit`}>
            <Button variant="filled">
              <Edit3 className="w-4 h-4" /> Edit Product
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Summary & Pricing */}
        <div className="lg:col-span-4 space-y-4">
          <div className="border border-border bg-card aspect-square overflow-hidden">
            {cover ? (
              <img src={cover} alt={product.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
                NO IMAGE
              </div>
            )}
          </div>

          <div className="border border-border bg-card p-5 space-y-3 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cost Price</span>
              <span>{formatCurrency(cost, product.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Selling Price</span>
              <span className="font-bold">{formatCurrency(product.sellingPrice, product.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">MRP</span>
              <span>{formatCurrency(product.mrp, product.currency)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <span className="text-muted-foreground">Gross Margin</span>
              <span className={margin < 0 ? 'text-danger' : 'text-success'}>
                {margin}% ({formatCurrency(profit, product.currency)})
              </span>
            </div>
          </div>

          {/* QR Passport */}
          {product.status === 'published' && qrDataUrl && (
            <div className="border border-border bg-card p-5 space-y-3 text-center">
              <p className="text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
                QR Passport
              </p>
              <img src={qrDataUrl} alt="Product QR" className="w-36 h-36 mx-auto bg-white p-2" />
              <a href={qrDataUrl} download={`${product.sku}-qr.png`} className="block">
                <Button variant="secondary" size="sm" className="w-full">
                  <Download className="w-3.5 h-3.5" /> Download QR PNG
                </Button>
              </a>
            </div>
          )}
        </div>

        {/* Product Health Score Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          <div className="border border-border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
                  Rule-Based Quality Audit
                </p>
                <h2 className="font-display text-2xl font-bold mt-1">
                  Product Health Score: {product.healthDetails?.score ?? product.healthScore ?? 0}/100
                </h2>
              </div>
              <Link to={`/admin/products/${product._id}/edit`}>
                <Button variant="secondary" size="sm">Fix Missing Fields</Button>
              </Link>
            </div>

            <div className="divide-y divide-border">
              {(product.healthDetails?.breakdown ?? []).map((item) => (
                <div key={item.key} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    {item.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      {item.hint && <p className="text-xs text-muted-foreground mt-0.5">{item.hint}</p>}
                    </div>
                  </div>
                  <span className="font-mono text-xs shrink-0">
                    {item.points}/{item.maxPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div className="border border-border bg-card p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">Variants ({product.variants.length})</h2>
              <div className="divide-y divide-border text-sm">
                {product.variants.map((v) => (
                  <div key={v.sku} className="py-2.5 flex justify-between gap-4 font-mono text-xs">
                    <span>{v.name} ({v.sku})</span>
                    <span>
                      {formatCurrency(v.price)} · Stock: {v.stockQuantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
