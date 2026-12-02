import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, X } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency, formatDate } from '../../utils/format';
import {
  Button,
  FormField,
  inputBaseClass,
  StatusBadge,
  PaginationControls,
} from '../../components/ui/Primitives';
import type { PaginationMeta, ProductVariant } from '../../types/catalog';

interface InventoryRow {
  _id: string;
  name: string;
  sku: string;
  categoryName: string;
  stockManagementMode: 'product' | 'variant';
  stockQuantity: number;
  lowStockThreshold: number;
  costPrice: number;
  sellingPrice: number;
  stockValueCost: number;
  stockValueRetail: number;
  variants: ProductVariant[];
}

interface MovementRow {
  _id: string;
  productId?: { name: string; sku: string };
  variantSku?: string | null;
  type: string;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  notes?: string;
  actorId?: { email: string };
  createdAt: string;
}

export const AdminInventoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = searchParams.get('filter') ?? 'all';
  const [page, setPage] = useState(1);
  const [adjustTarget, setAdjustTarget] = useState<InventoryRow | null>(null);
  const [adjType, setAdjType] = useState<'increase' | 'decrease' | 'set'>('increase');
  const [adjQty, setAdjQty] = useState(5);
  const [adjVariantSku, setAdjVariantSku] = useState('');
  const [adjReason, setAdjReason] = useState('restock');
  const [adjNotes, setAdjNotes] = useState('');

  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: invRes, isLoading } = useQuery({
    queryKey: ['admin-inventory', filter, page],
    queryFn: () =>
      apiRequest<InventoryRow[]>(`/inventory?filter=${filter}&page=${page}&limit=15`) as Promise<{
        data: InventoryRow[];
        meta: { pagination: PaginationMeta };
      }>,
  });

  const { data: historyRes } = useQuery({
    queryKey: ['admin-inventory-history'],
    queryFn: () => apiRequest<MovementRow[]>('/inventory/history?limit=12'),
  });

  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!adjustTarget) return;
      return apiRequest('/inventory/adjustments', {
        method: 'POST',
        body: {
          productId: adjustTarget._id,
          variantSku: adjVariantSku || null,
          type: adjType,
          quantity: Number(adjQty),
          reason: adjReason,
          notes: adjNotes,
        },
      });
    },
    onSuccess: async () => {
      showToast('Atomic stock adjustment recorded', 'success');
      setAdjustTarget(null);
      setAdjNotes('');
      await queryClient.invalidateQueries({ queryKey: ['admin-inventory'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-inventory-history'] });
      await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Adjustment rejected', 'error'),
  });

  const items = invRes?.data ?? [];
  const pagination = invRes?.meta?.pagination;
  const movements = historyRes?.data ?? [];

  const openAdjust = (row: InventoryRow) => {
    setAdjustTarget(row);
    setAdjType('increase');
    setAdjQty(5);
    setAdjReason('restock');
    setAdjVariantSku(
      row.stockManagementMode === 'variant' && row.variants.length > 0
        ? row.variants[0].sku
        : ''
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Atomic Concurrency Ledger
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Inventory Operations</h1>
        </div>
        <div className="flex gap-2">
          {(['all', 'low_stock', 'out_of_stock'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setPage(1);
                setSearchParams(f === 'all' ? {} : { filter: f });
              }}
              className={`min-h-[40px] px-3 border text-xs font-mono uppercase ${
                filter === f
                  ? 'border-accent bg-accent text-accent-foreground font-semibold'
                  : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 bg-card border border-border animate-pulse" />
      ) : (
        <div className="border border-border bg-card overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-[11px] font-mono uppercase text-muted-foreground">
                <th className="p-3.5">Product / SKU</th>
                <th className="p-3.5">Mode</th>
                <th className="p-3.5">Stock</th>
                <th className="p-3.5">Threshold</th>
                <th className="p-3.5">Cost Valuation</th>
                <th className="p-3.5">Retail Valuation</th>
                <th className="p-3.5 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {items.map((row) => (
                <tr key={row._id} className="hover:bg-muted/30">
                  <td className="p-3.5">
                    <p className="font-medium">{row.name}</p>
                    <span className="text-xs font-mono text-muted-foreground">
                      {row.sku} · {row.categoryName}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <StatusBadge label={row.stockManagementMode} />
                  </td>
                  <td className="p-3.5 font-mono font-semibold">
                    <span
                      className={
                        row.stockQuantity <= 0
                          ? 'text-danger'
                          : row.stockQuantity <= row.lowStockThreshold
                            ? 'text-warning'
                            : 'text-success'
                      }
                    >
                      {row.stockQuantity}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-xs text-muted-foreground">
                    {row.lowStockThreshold}
                  </td>
                  <td className="p-3.5 font-mono text-xs">{formatCurrency(row.stockValueCost)}</td>
                  <td className="p-3.5 font-mono text-xs">{formatCurrency(row.stockValueRetail)}</td>
                  <td className="p-3.5 text-right">
                    <Button size="sm" variant="secondary" onClick={() => openAdjust(row)}>
                      <ArrowUpDown className="w-3.5 h-3.5" /> Adjust
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationControls pagination={pagination} onPageChange={setPage} />

      {/* Movement History */}
      <div className="border border-border bg-card p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">Recent Stock Movements</h2>
        <div className="divide-y divide-border text-sm">
          {movements.length === 0 ? (
            <p className="text-muted-foreground py-4">No movements recorded yet.</p>
          ) : (
            movements.map((m) => (
              <div key={m._id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{m.productId?.name ?? 'Product'}</span>
                  {m.variantSku && (
                    <span className="ml-2 text-xs font-mono text-accent">[{m.variantSku}]</span>
                  )}
                  <p className="text-xs font-mono text-muted-foreground">
                    {m.reason} {m.notes ? `· ${m.notes}` : ''} · {m.actorId?.email || 'system'}
                  </p>
                </div>
                <div className="text-right font-mono text-xs">
                  <span className={m.quantityDelta >= 0 ? 'text-success' : 'text-danger'}>
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>{' '}
                  ({m.previousStock} → {m.newStock})
                  <p className="text-[11px] text-muted-foreground">{formatDate(m.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Atomic Adjustment Modal */}
      {adjustTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-display text-lg font-bold">Adjust Stock</h3>
                <p className="text-xs font-mono text-muted-foreground">{adjustTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                aria-label="Close adjustment dialog"
                className="w-8 h-8 border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adjustTarget.stockManagementMode === 'variant' && adjustTarget.variants.length > 0 && (
              <FormField label="Target Variant" required>
                <select
                  className={inputBaseClass}
                  value={adjVariantSku}
                  onChange={(e) => setAdjVariantSku(e.target.value)}
                >
                  {adjustTarget.variants.map((v) => (
                    <option key={v.sku} value={v.sku}>
                      {v.name} ({v.sku}) — Current: {v.stockQuantity}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Operation">
                <select
                  className={inputBaseClass}
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as any)}
                >
                  <option value="increase">Increase (+)</option>
                  <option value="decrease">Decrease (-)</option>
                  <option value="set">Set Exact (=)</option>
                </select>
              </FormField>
              <FormField label="Quantity">
                <input
                  type="number"
                  min={0}
                  className={`${inputBaseClass} font-mono`}
                  value={adjQty}
                  onChange={(e) => setAdjQty(Math.floor(Number(e.target.value)))}
                />
              </FormField>
            </div>

            <FormField label="Reason">
              <select
                className={inputBaseClass}
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
              >
                <option value="restock">Restock</option>
                <option value="sale">Sale / Dispatch</option>
                <option value="returned">Customer Return</option>
                <option value="damaged">Damaged / Shrinkage</option>
                <option value="audit_correction">Audit Correction</option>
              </select>
            </FormField>

            <FormField label="Audit Notes">
              <input
                className={inputBaseClass}
                value={adjNotes}
                onChange={(e) => setAdjNotes(e.target.value)}
                placeholder="Optional reference or PO number"
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="filled"
                loading={adjustMutation.isPending}
                onClick={() => adjustMutation.mutate()}
              >
                Apply Adjustment
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
