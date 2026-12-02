import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Save } from 'lucide-react';
import { fetchAdminProducts, updateAdminProduct } from '../../services/catalogApi';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency } from '../../utils/format';
import { Button, FormField, inputBaseClass } from '../../components/ui/Primitives';

export const PricingStudioPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [selectedProductId, setSelectedProductId] = useState('');
  const [costPrice, setCostPrice] = useState(5000);
  const [mrp, setMrp] = useState(12000);
  const [sellingPrice, setSellingPrice] = useState(9600);
  const [percentDiscount, setPercentDiscount] = useState(0);
  const [fixedDiscount, setFixedDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(0);

  const { data: productsRes } = useQuery({
    queryKey: ['admin-products-pricing-list'],
    queryFn: ({ signal }) => fetchAdminProducts({ limit: 100, page: 1 }, signal),
  });

  const products = productsRes?.data ?? [];

  const loadProduct = (id: string) => {
    setSelectedProductId(id);
    const prod = products.find((p) => p._id === id);
    if (!prod) return;
    setCostPrice(prod.costPrice ?? 0);
    setMrp(prod.mrp);
    setSellingPrice(prod.sellingPrice);
    setTaxRate(prod.taxRate ?? 0);
    setPercentDiscount(0);
    setFixedDiscount(0);
  };

  const applyDiscountFromMrp = (pct: number, fixed: number) => {
    const afterPct = mrp * (1 - pct / 100);
    const nextSell = Math.max(0, Math.round((afterPct - fixed) * 100) / 100);
    setSellingPrice(nextSell);
  };

  const savePriceMutation = useMutation({
    mutationFn: () =>
      updateAdminProduct(selectedProductId, {
        costPrice: Number(costPrice),
        mrp: Number(mrp),
        sellingPrice: Number(sellingPrice),
        taxRate: Number(taxRate),
      }),
    onSuccess: async () => {
      showToast('Product pricing updated in MongoDB', 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin-products-pricing-list'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const grossProfit = Math.round((sellingPrice - costPrice) * 100) / 100;
  const grossMargin =
    sellingPrice > 0 ? Math.round((grossProfit / sellingPrice) * 10000) / 100 : 0;
  const markup = costPrice > 0 ? Math.round((grossProfit / costPrice) * 10000) / 100 : 0;
  const customerSavings = Math.max(0, Math.round((mrp - sellingPrice) * 100) / 100);
  const effectiveDiscountPct =
    mrp > 0 ? Math.round((customerSavings / mrp) * 1000) / 10 : 0;
  const taxAmount = Math.round(sellingPrice * (taxRate / 100) * 100) / 100;
  const belowCost = sellingPrice < costPrice;

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
          Margin & Tax Simulator
        </p>
        <h1 className="font-display text-3xl font-bold mt-1">Smart Pricing Studio</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 border border-border bg-card p-6 space-y-5">
          <FormField label="Load Existing Product (Optional)">
            <select
              className={inputBaseClass}
              value={selectedProductId}
              onChange={(e) => loadProduct(e.target.value)}
            >
              <option value="">Standalone Simulation…</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Cost Price (INR)">
              <input
                type="number"
                min={0}
                className={`${inputBaseClass} font-mono`}
                value={costPrice}
                onChange={(e) => setCostPrice(Number(e.target.value))}
              />
            </FormField>
            <FormField label="MRP (INR)">
              <input
                type="number"
                min={0}
                className={`${inputBaseClass} font-mono`}
                value={mrp}
                onChange={(e) => setMrp(Number(e.target.value))}
              />
            </FormField>
            <FormField label="Selling Price (INR)">
              <input
                type="number"
                min={0}
                className={`${inputBaseClass} font-mono`}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border">
            <FormField label="Simulate % Off MRP">
              <input
                type="number"
                min={0}
                max={95}
                className={`${inputBaseClass} font-mono`}
                value={percentDiscount}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPercentDiscount(v);
                  applyDiscountFromMrp(v, fixedDiscount);
                }}
              />
            </FormField>
            <FormField label="Simulate Fixed Discount">
              <input
                type="number"
                min={0}
                className={`${inputBaseClass} font-mono`}
                value={fixedDiscount}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFixedDiscount(v);
                  applyDiscountFromMrp(percentDiscount, v);
                }}
              />
            </FormField>
            <FormField label="Optional Tax Rate (%)">
              <input
                type="number"
                min={0}
                max={100}
                className={`${inputBaseClass} font-mono`}
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
              />
            </FormField>
          </div>

          {belowCost && (
            <div className="border border-danger bg-danger/10 p-4 flex items-center gap-3 text-sm text-danger">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>
                Selling price is below cost price. You lose{' '}
                {formatCurrency(Math.abs(grossProfit))} per unit.
              </span>
            </div>
          )}

          {selectedProductId && (
            <div className="pt-2">
              <Button
                variant="filled"
                loading={savePriceMutation.isPending}
                onClick={() => savePriceMutation.mutate()}
              >
                <Save className="w-4 h-4" /> Save Pricing to Selected Product
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 border border-border bg-card p-6 space-y-5">
          <h2 className="font-display text-xl font-semibold border-b border-border pb-3">
            Unit Economics Breakdown
          </h2>
          <dl className="divide-y divide-border font-mono text-sm">
            <div className="py-3 flex justify-between">
              <dt className="text-muted-foreground">Gross Profit (Unit)</dt>
              <dd className={grossProfit < 0 ? 'text-danger font-bold' : 'text-success font-bold'}>
                {formatCurrency(grossProfit)}
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-muted-foreground">Gross Margin</dt>
              <dd>{grossMargin}%</dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-muted-foreground">Markup on Cost</dt>
              <dd>{markup}%</dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-muted-foreground">Customer Savings</dt>
              <dd>
                {formatCurrency(customerSavings)} ({effectiveDiscountPct}%)
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-muted-foreground">Configured Tax ({taxRate}%)</dt>
              <dd>{formatCurrency(taxAmount)}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-4">
            Note: Gross profit reflects Selling Price minus Cost Price per unit and is distinct
            from net business profit (which deducts overhead, shipping, and operating expenses).
          </p>
        </div>
      </div>
    </div>
  );
};
