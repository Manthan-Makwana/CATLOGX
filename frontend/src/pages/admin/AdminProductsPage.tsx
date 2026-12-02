import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Trash2,
  Eye,
  Upload,
  Download,
  CheckSquare,
  Square,
  X,
} from 'lucide-react';
import {
  fetchAdminProducts,
  softDeleteAdminProduct,
  duplicateAdminProduct,
  updateAdminProductStatus,
  bulkAdminProductAction,
  downloadAuthenticatedBlob,
} from '../../services/catalogApi';
import { apiRequest, API_BASE_URL, getAccessToken } from '../../services/apiClient';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency, getCoverImage } from '../../utils/format';
import {
  Button,
  StatusBadge,
  PaginationControls,
  ConfirmDialog,
  EmptyState,
} from '../../components/ui/Primitives';
import type { CategoryItem } from '../../types/catalog';

interface ImportPreviewRow {
  rowNumber: number;
  name: string;
  sku: string;
  categorySlug: string;
  sellingPrice: number;
  stockQuantity: number;
  valid: boolean;
  errors: string[];
}

export const AdminProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    totalRows: number;
    validCount: number;
    errorCount: number;
    rows: ImportPreviewRow[];
  } | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const statusFilter = searchParams.get('status') ?? 'all';
  const categoryFilter = searchParams.get('category') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const limit = [12, 24, 48].includes(Number(searchParams.get('limit')))
    ? Number(searchParams.get('limit'))
    : 12;

  useEffect(() => {
    const current = searchParams.get('search') ?? '';
    if (debouncedSearch !== current) {
      const next = new URLSearchParams(searchParams);
      if (debouncedSearch.trim()) next.set('search', debouncedSearch.trim());
      else next.delete('search');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== 'all') next.set(key, value);
    else next.delete(key);
    if (resetPage) next.set('page', '1');
    setSearchParams(next);
  };

  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<CategoryItem[]>('/categories'),
  });

  const { data: prodRes, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'admin-products',
      {
        search: searchParams.get('search') ?? '',
        status: statusFilter,
        category: categoryFilter,
        sort,
        page,
        limit,
      },
    ],
    queryFn: ({ signal }) =>
      fetchAdminProducts(
        {
          search: searchParams.get('search') ?? undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          category: categoryFilter || undefined,
          sort,
          page,
          limit,
        },
        signal
      ),
  });

  const products = prodRes?.data ?? [];
  const pagination = prodRes?.meta?.pagination;
  const categories = catRes?.data ?? [];

  const invalidateProducts = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => softDeleteAdminProduct(id),
    onSuccess: async () => {
      showToast('Moved to Recovery Centre', 'success');
      setDeleteTarget(null);
      await invalidateProducts();
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => duplicateAdminProduct(id),
    onSuccess: async (res) => {
      showToast('Product duplicated as draft', 'success', res.data.sku);
      await invalidateProducts();
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Duplicate failed', 'error'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'draft' | 'published' | 'archived' }) =>
      updateAdminProductStatus(id, status),
    onSuccess: async () => {
      showToast('Status updated', 'success');
      await invalidateProducts();
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const bulkMutation = useMutation({
    mutationFn: bulkAdminProductAction,
    onSuccess: async (res) => {
      showToast(`Updated ${res.data.modifiedCount} product(s)`, 'success');
      setSelectedIds([]);
      await invalidateProducts();
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Bulk action failed', 'error'),
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (selectedIds.length === products.length) setSelectedIds([]);
    else setSelectedIds(products.map((p) => p._id));
  };

  const handleImportPreview = async (file: File) => {
    setImportBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const token = getAccessToken();
      const res = await fetch(`${API_BASE_URL}/products/import/preview`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Preview failed');
      setImportPreview(json.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import preview error', 'error');
    } finally {
      setImportBusy(false);
    }
  };

  const handleImportCommit = async () => {
    if (!importPreview) return;
    setImportBusy(true);
    try {
      const res = await apiRequest<{
        succeeded: Array<{ sku: string }>;
        failed: Array<{ sku: string; error: string }>;
      }>('/products/import/commit', {
        method: 'POST',
        body: { rows: importPreview.rows },
      });
      showToast(
        `Imported ${res.data.succeeded.length} products`,
        res.data.failed.length > 0 ? 'info' : 'success',
        res.data.failed.length > 0 ? `${res.data.failed.length} row(s) skipped` : undefined
      );
      setImportOpen(false);
      setImportPreview(null);
      await invalidateProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import commit failed', 'error');
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Catalog Management
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1">
            All Products
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            <Upload className="w-4 h-4" strokeWidth={1.5} />
            Bulk Import
          </Button>
          <Link to="/admin/products/new">
            <Button variant="filled">
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, category, SKU, brand…"
            className="w-full min-h-[44px] bg-input border border-border pl-10 pr-4 text-sm text-foreground focus:border-accent focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => updateParam('status', e.target.value)}
          className="lg:col-span-2 min-h-[44px] bg-input border border-border px-3 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => updateParam('category', e.target.value)}
          className="lg:col-span-3 min-h-[44px] bg-input border border-border px-3 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
          className="lg:col-span-2 min-h-[44px] bg-input border border-border px-3 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="name_asc">Name A-Z</option>
          <option value="price_asc">Price Low-High</option>
          <option value="price_desc">Price High-Low</option>
          <option value="stock_asc">Lowest Stock</option>
          <option value="health_asc">Lowest Health</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="border border-accent bg-card p-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-accent uppercase">
            {selectedIds.length} product(s) selected
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => bulkMutation.mutate({ productIds: selectedIds, action: 'publish' })}
            >
              Publish
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => bulkMutation.mutate({ productIds: selectedIds, action: 'draft' })}
            >
              Set Draft
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => bulkMutation.mutate({ productIds: selectedIds, action: 'archive' })}
            >
              Archive
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => bulkMutation.mutate({ productIds: selectedIds, action: 'delete' })}
            >
              Move to Trash
            </Button>
          </div>
        </div>
      )}

      {/* List / Table */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-16 bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Could not fetch products"
          description="Verify your API server and MongoDB Atlas connection."
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      ) : products.length === 0 ? (
        <EmptyState
          title="No products match your criteria"
          description="Create your first product or clear the active filters."
          action={
            <Link to="/admin/products/new">
              <Button variant="filled">Create Product</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block border border-border bg-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-[11px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                  <th className="p-3.5 w-10">
                    <button
                      type="button"
                      onClick={toggleAll}
                      aria-label="Select all products on page"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {selectedIds.length === products.length ? (
                        <CheckSquare className="w-4 h-4 text-accent" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Selling Price</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Health</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {products.map((p) => {
                  const cover = getCoverImage(p.images);
                  const selected = selectedIds.includes(p._id);
                  return (
                    <tr key={p._id} className="hover:bg-muted/30">
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSelect(p._id)}
                          aria-label={`Select ${p.name}`}
                        >
                          {selected ? (
                            <CheckSquare className="w-4 h-4 text-accent" />
                          ) : (
                            <Square className="w-4 h-4 text-muted-foreground" />
                          )}
                        </button>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 bg-muted border border-border shrink-0 overflow-hidden">
                            {cover && (
                              <img src={cover} alt="" className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/admin/products/${p._id}`}
                              className="font-medium hover:text-accent block truncate max-w-[240px]"
                            >
                              {p.name}
                            </Link>
                            <span className="text-xs font-mono text-muted-foreground">{p.sku}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-xs text-muted-foreground">
                        {p.category?.name || '—'}
                      </td>
                      <td className="p-3.5 font-mono">
                        {formatCurrency(p.sellingPrice, p.currency)}
                      </td>
                      <td className="p-3.5 font-mono text-xs">
                        <span
                          className={
                            p.stockQuantity <= 0
                              ? 'text-danger'
                              : p.stockQuantity <= (p.lowStockThreshold ?? 5)
                                ? 'text-warning'
                                : 'text-foreground'
                          }
                        >
                          {p.stockQuantity}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-xs">{p.healthScore ?? 0}/100</td>
                      <td className="p-3.5">
                        <select
                          aria-label={`Status for ${p.name}`}
                          value={p.status}
                          onChange={(e) =>
                            statusMutation.mutate({
                              id: p._id,
                              status: e.target.value as 'draft' | 'published' | 'archived',
                            })
                          }
                          className="bg-input border border-border px-2 py-1 text-xs font-mono uppercase"
                        >
                          <option value="draft">draft</option>
                          <option value="published">published</option>
                          <option value="archived">archived</option>
                        </select>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/products/${p._id}`}
                            aria-label={`Inspect ${p.name}`}
                            className="w-9 h-9 border border-border flex items-center justify-center hover:border-foreground"
                          >
                            <Eye className="w-4 h-4" strokeWidth={1.5} />
                          </Link>
                          <Link
                            to={`/admin/products/${p._id}/edit`}
                            aria-label={`Edit ${p.name}`}
                            className="w-9 h-9 border border-border flex items-center justify-center hover:border-foreground"
                          >
                            <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => duplicateMutation.mutate(p._id)}
                            aria-label={`Duplicate ${p.name}`}
                            className="w-9 h-9 border border-border flex items-center justify-center hover:border-foreground"
                          >
                            <Copy className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: p._id, name: p.name })}
                            aria-label={`Delete ${p.name}`}
                            className="w-9 h-9 border border-border flex items-center justify-center text-danger hover:border-danger"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="md:hidden space-y-3">
            {products.map((p) => (
              <div key={p._id} className="border border-border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/admin/products/${p._id}`}
                      className="font-display font-semibold text-base"
                    >
                      {p.name}
                    </Link>
                    <p className="text-xs font-mono text-muted-foreground mt-0.5">
                      {p.sku} · {p.category?.name || 'Uncategorized'}
                    </p>
                  </div>
                  <StatusBadge
                    label={p.status}
                    tone={p.status === 'published' ? 'success' : 'default'}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-mono border-t border-border pt-3">
                  <span>{formatCurrency(p.sellingPrice, p.currency)}</span>
                  <span>Stock: {p.stockQuantity}</span>
                  <span>Health: {p.healthScore ?? 0}/100</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Link
                    to={`/admin/products/${p._id}/edit`}
                    className="min-h-[40px] border border-border text-xs uppercase font-semibold flex items-center justify-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({
                        id: p._id,
                        status: p.status === 'published' ? 'draft' : 'published',
                      })
                    }
                    className="min-h-[40px] border border-border text-xs uppercase font-semibold"
                  >
                    {p.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ id: p._id, name: p.name })}
                    className="min-h-[40px] border border-danger text-danger text-xs uppercase font-semibold"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <PaginationControls
            pagination={pagination}
            onPageChange={(nextPage) => updateParam('page', String(nextPage), false)}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Move product to Recovery Centre?"
        description={`"${deleteTarget?.name}" will be soft-deleted and hidden from the public catalogue. You can restore it anytime from the Recovery Centre.`}
        confirmLabel="Move to Trash"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />

      {/* Bulk CSV/XLSX Import Modal */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bulk Product Import"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-display text-xl font-bold">CSV / Excel Product Import</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Download the template, upload your sheet for validation preview, and commit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setImportPreview(null);
                }}
                aria-label="Close import modal"
                className="w-9 h-9 border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  void downloadAuthenticatedBlob(
                    '/products/import/template',
                    'catalogx-import-template.xlsx'
                  )
                }
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                Download XLSX Template
              </Button>

              <label className="min-h-[44px] px-4 border border-accent text-accent text-xs uppercase tracking-[0.08em] font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-accent hover:text-accent-foreground">
                <Upload className="w-4 h-4" strokeWidth={1.5} />
                <span>{importBusy ? 'Validating…' : 'Select CSV or XLSX'}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImportPreview(file);
                  }}
                />
              </label>
            </div>

            {importPreview && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center border border-border p-3 font-mono text-xs">
                  <div>
                    <span className="text-muted-foreground block">TOTAL ROWS</span>
                    <span className="text-base font-bold">{importPreview.totalRows}</span>
                  </div>
                  <div>
                    <span className="text-success block">VALID</span>
                    <span className="text-base font-bold text-success">
                      {importPreview.validCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-danger block">ERRORS</span>
                    <span className="text-base font-bold text-danger">
                      {importPreview.errorCount}
                    </span>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto border border-border divide-y divide-border text-xs">
                  {importPreview.rows.map((row) => (
                    <div key={row.rowNumber} className="p-2.5 flex justify-between gap-3">
                      <div>
                        <span className="font-mono text-muted-foreground mr-2">
                          #{row.rowNumber}
                        </span>
                        <span className="font-medium">{row.name || '(Missing name)'}</span>
                        <span className="font-mono text-muted-foreground ml-2">{row.sku}</span>
                        {!row.valid && (
                          <p className="text-danger mt-1">{row.errors.join(' · ')}</p>
                        )}
                      </div>
                      <StatusBadge
                        label={row.valid ? 'VALID' : 'ERROR'}
                        tone={row.valid ? 'success' : 'danger'}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => setImportPreview(null)}
                    disabled={importBusy}
                  >
                    Reset
                  </Button>
                  <Button
                    variant="filled"
                    disabled={importPreview.validCount === 0}
                    loading={importBusy}
                    onClick={() => void handleImportCommit()}
                  >
                    Commit {importPreview.validCount} Valid Product(s)
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
