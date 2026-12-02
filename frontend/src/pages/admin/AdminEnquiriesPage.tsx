import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Save, RefreshCw } from 'lucide-react';
import {
  fetchAdminEnquiries,
  updateAdminEnquiry,
  type CustomerEnquiry,
  type EnquiryStatus,
} from '../../services/engagementApi';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency, formatDate } from '../../utils/format';
import {
  Button,
  EmptyState,
  FormField,
  PaginationControls,
  StatusBadge,
  inputBaseClass,
} from '../../components/ui/Primitives';

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All Enquiries' },
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'closed', label: 'Closed' },
];

export const AdminEnquiriesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(searchInput, 250);

  const [editing, setEditing] = useState<CustomerEnquiry | null>(null);
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>('new');
  const [quotedTotal, setQuotedTotal] = useState('');
  const [staffNotes, setStaffNotes] = useState('');

  const canManage = user?.role === 'admin' || user?.role === 'catalog_manager';

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-enquiries', statusFilter, debouncedSearch, page],
    queryFn: () =>
      fetchAdminEnquiries({
        status: statusFilter,
        search: debouncedSearch,
        page,
      }),
  });

  const payload = data?.data;
  const enquiries = payload?.items ?? [];
  const counts = payload?.counts ?? {};
  const pagination = payload?.pagination;

  const updateMut = useMutation({
    mutationFn: () =>
      updateAdminEnquiry(editing!._id, {
        status: nextStatus,
        staffNotes: staffNotes.trim(),
        quotedTotal: quotedTotal.trim() ? Number(quotedTotal) : null,
      }),
    onSuccess: () => {
      showToast('Enquiry updated successfully', 'success');
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-enquiries'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    },
  });

  const openEditor = (item: CustomerEnquiry) => {
    setEditing(item);
    setNextStatus(item.status);
    setQuotedTotal(item.quotedTotal !== null && item.quotedTotal !== undefined ? String(item.quotedTotal) : '');
    setStaffNotes(item.staffNotes || '');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Lead Pipeline &amp; RFQs
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Enquiries Inbox</h1>
        </div>
        <Button variant="secondary" loading={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* Stage Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(['new', 'contacted', 'quoted', 'closed'] as EnquiryStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`border p-4 text-left transition-colors ${
              statusFilter === st ? 'border-accent bg-accent/5' : 'border-border bg-card hover:border-foreground'
            }`}
          >
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
              {st}
            </p>
            <p className="font-display text-2xl font-bold mt-1">{counts[st] ?? 0}</p>
          </button>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setStatusFilter(t.value);
                setPage(1);
              }}
              className={`min-h-[40px] px-3.5 border text-xs font-mono uppercase ${
                statusFilter === t.value
                  ? 'border-accent bg-accent text-accent-foreground font-semibold'
                  : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search RFQ #, buyer, email, SKU…"
            className={`${inputBaseClass} pl-9`}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="h-48 bg-card border border-border animate-pulse" />
      ) : enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries in this stage"
          description="Customer quote requests from product pages, compare trays, wishlists, and shared shortlists appear here."
        />
      ) : (
        <div className="border border-border bg-card divide-y divide-border">
          {enquiries.map((enq) => (
            <div key={enq._id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-accent">
                    {enq.enquiryNumber}
                  </span>
                  <StatusBadge
                    label={enq.status.toUpperCase()}
                    tone={
                      enq.status === 'quoted'
                        ? 'success'
                        : enq.status === 'contacted'
                          ? 'accent'
                          : enq.status === 'closed'
                            ? 'default'
                            : 'warning'
                    }
                  />
                  <StatusBadge label={enq.source.replace('_', ' ')} />
                  <span className="text-xs font-mono text-muted-foreground">
                    {formatDate(enq.createdAt)}
                  </span>
                </div>

                <div>
                  <p className="font-medium">
                    {enq.customerName}
                    {enq.companyName ? ` · ${enq.companyName}` : ''}
                  </p>
                  <p className="text-xs font-mono text-muted-foreground">
                    {enq.customerEmail}
                    {enq.customerPhone ? ` · ${enq.customerPhone}` : ''}
                  </p>
                </div>

                <div className="text-xs space-y-1">
                  <p className="font-mono text-muted-foreground">
                    Items:{' '}
                    {enq.items
                      .map((i) => `${i.productName} (${i.variantSku || i.sku}) ×${i.quantity}`)
                      .join(' | ')}
                  </p>
                  {enq.message && (
                    <p className="text-foreground/90 bg-muted/30 p-2 border-l-2 border-border">
                      &ldquo;{enq.message}&rdquo;
                    </p>
                  )}
                  {enq.staffNotes && (
                    <p className="text-xs text-muted-foreground">
                      <strong>Staff Note:</strong> {enq.staffNotes}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-end justify-between gap-3 shrink-0">
                {enq.quotedTotal !== null && (
                  <div className="font-mono text-right">
                    <span className="text-[10px] uppercase text-muted-foreground block">
                      Quoted Total
                    </span>
                    <span className="text-base font-bold text-success">
                      {formatCurrency(enq.quotedTotal)}
                    </span>
                  </div>
                )}
                {canManage && (
                  <Button variant="secondary" size="sm" onClick={() => openEditor(enq)}>
                    Update Status / Quote
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <PaginationControls pagination={pagination} onPageChange={setPage} />
      )}

      {/* Update Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${editing.enquiryNumber}`}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate();
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border max-w-md w-full p-6 space-y-4"
          >
            <div className="border-b border-border pb-3">
              <p className="text-xs font-mono text-accent">{editing.enquiryNumber}</p>
              <h3 className="font-display text-xl font-bold mt-0.5">
                {editing.customerName}
              </h3>
            </div>

            <FormField label="Pipeline Stage">
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
                className={inputBaseClass}
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="quoted">Quoted</option>
                <option value="closed">Closed</option>
              </select>
            </FormField>

            <FormField label="Quoted Total (Optional)">
              <input
                type="number"
                min={0}
                step="0.01"
                value={quotedTotal}
                onChange={(e) => setQuotedTotal(e.target.value)}
                placeholder="e.g., 45000"
                className={`${inputBaseClass} font-mono`}
              />
            </FormField>

            <FormField label="Internal Staff Notes">
              <textarea
                rows={3}
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                placeholder="Quote validity, discount terms, dispatch ETA..."
                className="w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-accent"
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button variant="filled" type="submit" loading={updateMut.isPending}>
                <Save className="w-4 h-4" /> Save Update
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
