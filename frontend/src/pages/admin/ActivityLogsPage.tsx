import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/ui/ToastProvider';
import { formatDate } from '../../utils/format';
import {
  Button,
  ConfirmDialog,
  PaginationControls,
  StatusBadge,
} from '../../components/ui/Primitives';
import type { PaginationMeta } from '../../types/catalog';

interface AuditRow {
  _id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  createdAt: string;
}

export const ActivityLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<AuditRow | null>(null);

  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page],
    queryFn: () =>
      apiRequest<AuditRow[]>(`/audit-logs?page=${page}&limit=20`) as Promise<{
        data: AuditRow[];
        meta: { pagination: PaginationMeta };
      }>,
  });

  const rollbackMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/audit-logs/${id}/rollback`, { method: 'POST' }),
    onSuccess: async () => {
      showToast('Product rolled back to snapshot', 'success');
      setRollbackTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Rollback failed', 'error'),
  });

  const logs = data?.data ?? [];
  const pagination = data?.meta?.pagination;

  const isRollbackable = (log: AuditRow) =>
    user?.role === 'admin' &&
    log.entityType === 'Product' &&
    Boolean(log.entityId) &&
    Boolean(log.before && Object.keys(log.before).length > 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
          Immutable Security Trail & Governance
        </p>
        <h1 className="font-display text-3xl font-bold mt-1">Activity & Audit Logs</h1>
      </div>

      {isLoading ? (
        <div className="h-64 bg-card border border-border animate-pulse" />
      ) : (
        <div className="border border-border bg-card divide-y divide-border">
          {logs.map((log) => {
            const hasDiff = Boolean(log.before || log.after);
            const isOpen = expandedId === log._id;
            const keys = Array.from(
              new Set([
                ...Object.keys(log.before ?? {}),
                ...Object.keys(log.after ?? {}),
              ])
            );

            return (
              <div key={log._id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={log.action} tone="accent" />
                      <span className="text-xs font-mono text-muted-foreground">
                        {log.entityType}
                      </span>
                    </div>
                    <p className="text-sm">{log.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-right font-mono text-xs text-muted-foreground mr-2">
                      <p>
                        {log.actorEmail} ({log.actorRole})
                      </p>
                      <p>{formatDate(log.createdAt)}</p>
                    </div>

                    {hasDiff && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setExpandedId(isOpen ? null : log._id)}
                      >
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        Diff
                      </Button>
                    )}

                    {isRollbackable(log) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setRollbackTarget(log)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Rollback
                      </Button>
                    )}
                  </div>
                </div>

                {isOpen && hasDiff && (
                  <div className="border border-border bg-background p-3 overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono border-collapse">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground uppercase">
                          <th className="py-1.5 pr-4">Field</th>
                          <th className="py-1.5 pr-4">Before</th>
                          <th className="py-1.5">After</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {keys.map((k) => (
                          <tr key={k}>
                            <td className="py-1.5 pr-4 text-muted-foreground">{k}</td>
                            <td className="py-1.5 pr-4 text-danger">
                              {log.before?.[k] !== undefined ? JSON.stringify(log.before[k]) : '—'}
                            </td>
                            <td className="py-1.5 text-success">
                              {log.after?.[k] !== undefined ? JSON.stringify(log.after[k]) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PaginationControls pagination={pagination} onPageChange={setPage} />

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        title="Roll back product to prior snapshot?"
        description={`This will restore the recorded prior values (${Object.keys(rollbackTarget?.before ?? {}).join(', ')}) on this product.`}
        confirmLabel="Confirm Rollback"
        danger={false}
        loading={rollbackMutation.isPending}
        onCancel={() => setRollbackTarget(null)}
        onConfirm={() => rollbackTarget && rollbackMutation.mutate(rollbackTarget._id)}
      />
    </div>
  );
};
