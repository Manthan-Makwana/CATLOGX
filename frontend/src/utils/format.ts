export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getCoverImage(
  images?: Array<{ url: string; isCover?: boolean; alt?: string }>
): string {
  if (!images || images.length === 0) {
    return '';
  }
  const cover = images.find((i) => i.isCover) ?? images[0];
  return cover.url;
}

export function buildWhatsAppEnquiryUrl(params: {
  phone: string;
  productName: string;
  sku: string;
  variantName?: string;
  productUrl: string;
}): string {
  const digits = params.phone.replace(/[^\d]/g, '');
  const lines = [
    `Hello! I would like to enquire about:`,
    `Product: ${params.productName}`,
    `SKU: ${params.sku}`,
    ...(params.variantName ? [`Variant: ${params.variantName}`] : []),
    `Link: ${params.productUrl}`,
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
