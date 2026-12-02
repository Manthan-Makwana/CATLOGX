import { apiRequest, API_BASE_URL, getAccessToken } from './apiClient';
import { hasAnalyticsConsent } from '../hooks/useCookieConsent';
import type {
  ProductItem,
  CategoryItem,
  CollectionItem,
  PaginationMeta,
  ProductFacets,
  BusinessSettings,
} from '../types/catalog';

export interface ProductSearchParams {
  search?: string;
  category?: string;
  collection?: string;
  brand?: string;
  availability?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
  minRating?: string | number;
  status?: string;
  featured?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

function buildQueryString(params: ProductSearchParams): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export async function fetchPublicProducts(
  params: ProductSearchParams,
  signal?: AbortSignal
) {
  return apiRequest<ProductItem[]>(`/public/products${buildQueryString(params)}`, {
    signal,
  }) as Promise<{
    data: ProductItem[];
    meta: { pagination: PaginationMeta; facets: ProductFacets };
  }>;
}

export async function fetchPublicProductBySlug(slug: string, signal?: AbortSignal) {
  return apiRequest<{ product: ProductItem; relatedProducts: ProductItem[] }>(
    `/public/products/${encodeURIComponent(slug)}`,
    { signal }
  );
}

export async function fetchPublicCategories() {
  return apiRequest<CategoryItem[]>('/public/categories');
}

export async function fetchPublicCollections() {
  return apiRequest<CollectionItem[]>('/public/collections');
}

export async function fetchPublicCollectionBySlug(slug: string, page = 1) {
  return apiRequest<{ collection: CollectionItem; products: ProductItem[] }>(
    `/public/collections/${encodeURIComponent(slug)}?page=${page}&limit=12`
  );
}

export async function fetchPublicSettings() {
  return apiRequest<BusinessSettings>('/public/settings');
}

export async function trackPublicEvent(payload: {
  productId: string;
  eventType: 'view' | 'enquiry_click' | 'share' | 'qr_scan';
  variantSku?: string;
  source?: string;
}) {
  if (!hasAnalyticsConsent() && payload.eventType === 'view') {
    return;
  }
  try {
    await apiRequest('/public/events', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });
  } catch {
    // Telemetry should never interrupt visitor UX
  }
}

export async function fetchAdminProducts(
  params: ProductSearchParams,
  signal?: AbortSignal
) {
  return apiRequest<ProductItem[]>(`/products${buildQueryString(params)}`, {
    signal,
  }) as Promise<{
    data: ProductItem[];
    meta: { pagination: PaginationMeta; facets: ProductFacets };
  }>;
}

export async function fetchAdminProductById(id: string) {
  return apiRequest<ProductItem>(`/products/${id}`);
}

export async function createAdminProduct(payload: Record<string, unknown>) {
  return apiRequest<ProductItem>('/products', { method: 'POST', body: payload });
}

export async function updateAdminProduct(id: string, payload: Record<string, unknown>) {
  return apiRequest<ProductItem>(`/products/${id}`, { method: 'PUT', body: payload });
}

export async function softDeleteAdminProduct(id: string) {
  return apiRequest<ProductItem>(`/products/${id}`, { method: 'DELETE' });
}

export async function restoreAdminProduct(id: string) {
  return apiRequest<ProductItem>(`/products/${id}/restore`, { method: 'POST' });
}

export async function permanentDeleteAdminProduct(id: string) {
  return apiRequest<{ deleted: boolean }>(`/products/${id}/permanent`, {
    method: 'DELETE',
  });
}

export async function duplicateAdminProduct(id: string) {
  return apiRequest<ProductItem>(`/products/${id}/duplicate`, { method: 'POST' });
}

export async function updateAdminProductStatus(
  id: string,
  status: 'draft' | 'published' | 'archived'
) {
  return apiRequest<ProductItem>(`/products/${id}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

export async function bulkAdminProductAction(payload: {
  productIds: string[];
  action: string;
  categoryId?: string;
  pricePercentDelta?: number;
}) {
  return apiRequest<{ modifiedCount: number }>('/products/bulk', {
    method: 'POST',
    body: payload,
  });
}

export async function downloadAuthenticatedBlob(path: string, filename: string) {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Download failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
