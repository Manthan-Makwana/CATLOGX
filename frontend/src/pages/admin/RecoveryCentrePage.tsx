import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { restoreAdminProduct, permanentDeleteAdminProduct } from '../../services/catalogApi';
import { useToast } from '../../components/ui/ToastProvider';
import { formatDate, formatCurrency } from '../../utils/format';
import { Button, ConfirmDialog, EmptyState } from '../../components/ui/Primitives';
import type { ProductItem } from '../../types/catalog';

export const RecoveryCentrePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [permTarget, setPermTarget] = useState<{ id: string; name: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-recovery'],
    queryFn: () => apiRequest<ProductItem[]>('/recovery'),
  });

  const deletedProducts = data?.data ?? [];

  const restoreMutation = useMutation({
    mutationFn: (id: string) => restoreAdminProduct(id),
    onSuccess: async () => {
      showToast('Product restored as Draft', 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin-recovery'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Restore failed', 'error'),
  });

  const permanentMutation = useMutation({
    mutationFn: (id: string) => permanentDeleteAdminProduct(id),
    onSuccess: async () => {
      showToast('Product permanently purged', 'success');
      setPermTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-recovery'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
          Soft-Delete Governance
        </p>
        <h1 className="font-display text-3xl font-bold mt-1">Recovery Centre</h1>
      </div>

      {isLoading ? (
        <div className="h-48 bg-card border border-border animate-pulse" />
      ) : deletedProducts.length === 0 ? (
        <EmptyState
          title="Recovery Centre is empty"
          description="Soft-deleted products appear here for safe restoration or confirmed permanent removal."
        />
      ) : (
        <div className="border border-border bg-card divide-y divide-border">
          {deletedProducts.map((p) => (
            <div key={p._id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-display font-semibold">{p.name}</p>
                <p className="text-xs font-mono text-muted-foreground">
                  {p.sku} · {formatCurrency(p.sellingPrice, p.currency)} · Deleted{' '}
                  {formatDate(p.deletedAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={restoreMutation.isPending}
                  onClick={() => restoreMutation.mutate(p._id)}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setPermTarget({ id: p._id, name: p.name })}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Purge
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(permTarget)}
        title="Permanently delete product?"
        description={`"${permTarget?.name}" will be permanently removed from MongoDB. This cannot be undone.`}
        confirmLabel="Permanently Delete"
        loading={permanentMutation.isPending}
        onCancel={() => setPermTarget(null)}
        onConfirm={() => permTarget && permanentMutation.mutate(permTarget.id)}
      />
    </div>
  );
};
