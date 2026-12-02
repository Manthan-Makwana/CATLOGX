import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Save, RefreshCw, ExternalLink } from 'lucide-react';
import {
  fetchAdminSupportTickets,
  updateAdminSupportTicket,
  type SupportCategory,
  type SupportPriority,
  type SupportStatus,
  type SupportTicketItem,
} from '../../services/engagementApi';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../components/ui/ToastProvider';
import { formatDate } from '../../utils/format';
import {
  Button,
  EmptyState,
  FormField,
  PaginationControls,
  StatusBadge,
  inputBaseClass,
} from '../../components/ui/Primitives';

const CATEGORY_LABELS: Record<SupportCategory, string> = {
  quality_defect: 'Quality / Defect Complaint',
  delivery_damage: 'Delivery / Damage Issue',
  billing_pricing: 'Billing & Quote Query',
  product_spec: 'Product Spec / Custom Order',
  trade_partnership: 'B2B / Trade Partnership',
  legal_privacy: 'Privacy / Legal Notice',
};

export const AdminSupportPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [complaintsOnly, setComplaintsOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(searchInput, 250);

  const [editing, setEditing] = useState<SupportTicketItem | null>(null);
  const [nextStatus, setNextStatus] = useState<SupportStatus>('open');
  const [nextPriority, setNextPriority] = useState<SupportPriority>('normal');
  const [resolutionReply, setResolutionReply] = useState('');
  const [staffNotes, setStaffNotes] = useState('');

  const canManage = user?.role === 'admin' || user?.role === 'catalog_manager';

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: [
      'admin-support-tickets',
      statusFilter,
      priorityFilter,
      categoryFilter,
      complaintsOnly,
      debouncedSearch,
      page,
    ],
    queryFn: () =>
      fetchAdminSupportTickets({
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        complaintsOnly,
        search: debouncedSearch,
        page,
      }),
  });

  const payload = data?.data;
  const tickets = payload?.items ?? [];
  const counts = payload?.counts ?? {};
  const pagination = payload?.pagination;

  const updateMut = useMutation({
    mutationFn: () =>
      updateAdminSupportTicket(editing!._id, {
        status: nextStatus,
        priority: nextPriority,
        resolutionReply: resolutionReply.trim(),
        staffNotes: staffNotes.trim(),
      }),
    onSuccess: () => {
      showToast('Support ticket updated & customer notified', 'success');
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    },
  });

  const openEditor = (ticket: SupportTicketItem) => {
    setEditing(ticket);
    setNextStatus(ticket.status);
    setNextPriority(ticket.priority);
    setResolutionReply(ticket.resolutionReply || '');
    setStaffNotes(ticket.staffNotes || '');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Contact Desk &amp; Escalations
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Support &amp; Complaints</h1>
        </div>
        <Button variant="secondary" loading={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* KPI Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('open');
            setComplaintsOnly(false);
            setPriorityFilter('all');
            setPage(1);
          }}
          className={`border p-4 text-left transition-colors ${
            statusFilter === 'open' && !complaintsOnly
              ? 'border-accent bg-accent/5'
              : 'border-border bg-card hover:border-foreground'
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
            Open Tickets
          </p>
          <p className="font-display text-2xl font-bold mt-1">{counts.open ?? 0}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('investigating');
            setComplaintsOnly(false);
            setPage(1);
          }}
          className={`border p-4 text-left transition-colors ${
            statusFilter === 'investigating'
              ? 'border-accent bg-accent/5'
              : 'border-border bg-card hover:border-foreground'
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
            Investigating
          </p>
          <p className="font-display text-2xl font-bold mt-1">{counts.investigating ?? 0}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setComplaintsOnly(true);
            setStatusFilter('all');
            setPage(1);
          }}
          className={`border p-4 text-left transition-colors ${
            complaintsOnly
              ? 'border-danger bg-danger/5'
              : 'border-border bg-card hover:border-foreground'
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-danger">
            Active Complaints
          </p>
          <p className="font-display text-2xl font-bold mt-1">{counts.complaintsOpen ?? 0}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPriorityFilter('urgent');
            setStatusFilter('all');
            setPage(1);
          }}
          className={`border p-4 text-left transition-colors ${
            priorityFilter === 'urgent'
              ? 'border-warning bg-warning/5'
              : 'border-border bg-card hover:border-foreground'
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-warning">
            Urgent Open (&lt;4h SLA)
          </p>
          <p className="font-display text-2xl font-bold mt-1">{counts.urgentOpen ?? 0}</p>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputBaseClass}
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className={inputBaseClass}
          >
            <option value="all">All Categories</option>
            {(Object.keys(CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className={inputBaseClass}
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div className="sm:col-span-4 relative">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search TKT #, email, subject, SKU…"
            className={`${inputBaseClass} pl-9`}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer">
          <input
            type="checkbox"
            checked={complaintsOnly}
            onChange={(e) => {
              setComplaintsOnly(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 accent-accent"
          />
          Show Complaints Only (Quality, Damage, Legal)
        </label>
      </div>

      {isLoading ? (
        <div className="h-48 bg-card border border-border animate-pulse" />
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No matching support tickets"
          description="Customer queries, defect reports, delivery complaints, and compliance notices submitted from /contact will appear here."
        />
      ) : (
        <div className="border border-border bg-card divide-y divide-border">
          {tickets.map((tkt) => (
            <div
              key={tkt._id}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-accent">
                    {tkt.ticketNumber}
                  </span>
                  <StatusBadge
                    label={tkt.status.toUpperCase()}
                    tone={
                      tkt.status === 'resolved'
                        ? 'success'
                        : tkt.status === 'investigating'
                          ? 'accent'
                          : tkt.status === 'closed'
                            ? 'default'
                            : 'warning'
                    }
                  />
                  {tkt.isComplaint && <StatusBadge label="Complaint" tone="danger" />}
                  <StatusBadge
                    label={tkt.priority.toUpperCase()}
                    tone={tkt.priority === 'urgent' ? 'danger' : 'default'}
                  />
                  <span className="text-xs font-mono text-muted-foreground">
                    {CATEGORY_LABELS[tkt.category]} · {formatDate(tkt.createdAt)}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold">{tkt.subject}</h3>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    {tkt.customerName} ({tkt.customerEmail}
                    {tkt.customerPhone ? ` · ${tkt.customerPhone}` : ''})
                    {tkt.productSku ? ` · SKU: ${tkt.productSku}` : ''}
                    {tkt.orderOrBatchRef ? ` · Ref: ${tkt.orderOrBatchRef}` : ''}
                  </p>
                </div>

                <p className="text-sm text-foreground/90 bg-muted/20 p-3 border-l-2 border-border">
                  {tkt.description}
                </p>

                {tkt.evidenceUrl && (
                  <a
                    href={tkt.evidenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono text-accent hover:underline inline-flex items-center gap-1"
                  >
                    View Attached Evidence <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {tkt.resolutionReply && (
                  <p className="text-xs text-success">
                    <strong>Customer Resolution Reply:</strong> {tkt.resolutionReply}
                  </p>
                )}
                {tkt.staffNotes && (
                  <p className="text-xs text-muted-foreground">
                    <strong>Internal Staff Note:</strong> {tkt.staffNotes}
                  </p>
                )}
              </div>

              {canManage && (
                <div className="shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => openEditor(tkt)}>
                    Resolve / Reply
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <PaginationControls pagination={pagination} onPageChange={setPage} />
      )}

      {/* Resolution Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${editing.ticketNumber}`}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate();
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border max-w-lg w-full p-6 space-y-4"
          >
            <div className="border-b border-border pb-3">
              <p className="text-xs font-mono text-accent">{editing.ticketNumber}</p>
              <h3 className="font-display text-xl font-bold mt-0.5">{editing.subject}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Resolution Stage">
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as SupportStatus)}
                  className={inputBaseClass}
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </FormField>

              <FormField label="Priority">
                <select
                  value={nextPriority}
                  onChange={(e) => setNextPriority(e.target.value as SupportPriority)}
                  className={inputBaseClass}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </FormField>
            </div>

            <FormField label="Official Customer-Facing Reply (Visible in Tracker & Account)">
              <textarea
                rows={4}
                value={resolutionReply}
                onChange={(e) => setResolutionReply(e.target.value)}
                placeholder="Write resolution details, replacement dispatch update, or answer for the customer..."
                className="w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-accent"
              />
            </FormField>

            <FormField label="Internal Staff Notes (Admin Only)">
              <textarea
                rows={2}
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                placeholder="QA batch log, courier ticket reference, credit note ID..."
                className="w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-accent"
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button variant="filled" type="submit" loading={updateMut.isPending}>
                <Save className="w-4 h-4" /> Save &amp; Notify
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
