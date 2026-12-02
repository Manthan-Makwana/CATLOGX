import React, { useState, useEffect } from 'react';
import { X, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../ui/ToastProvider';
import { submitPublicEnquiry } from '../../services/engagementApi';
import { formatCurrency } from '../../utils/format';
import { Button, FormField, inputBaseClass } from '../ui/Primitives';

export interface QuoteDraftItem {
  productId: string;
  productName: string;
  sku: string;
  variantSku?: string;
  variantName?: string;
  unitPrice: number;
  currency?: string;
  quantity?: number;
}

export const RequestQuoteModal: React.FC<{
  open: boolean;
  onClose: () => void;
  items: QuoteDraftItem[];
  source: 'product_detail' | 'compare_tray' | 'wishlist' | 'shortlist';
}> = ({ open, onClose, items, source }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [message, setMessage] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSubmittedRef(null);
      return;
    }
    setCustomerName((prev) => prev || user?.name || '');
    setCustomerEmail((prev) => prev || user?.email || '');
    setCustomerPhone((prev) => prev || user?.phone || '');
    const initialQty: Record<string, number> = {};
    items.forEach((it) => {
      initialQty[`${it.productId}:${it.variantSku ?? ''}`] = it.quantity ?? 1;
    });
    setQuantities(initialQty);
  }, [open, user, items]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const res = await submitPublicEnquiry({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        companyName: companyName.trim(),
        message: message.trim(),
        source,
        items: items.map((it) => ({
          productId: it.productId,
          ...(it.variantSku ? { variantSku: it.variantSku } : {}),
          quantity: quantities[`${it.productId}:${it.variantSku ?? ''}`] || 1,
        })),
      });
      setSubmittedRef(res.data.enquiryNumber);
      showToast(`Quote request ${res.data.enquiryNumber} sent to studio`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Request formal quote"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border max-w-xl w-full p-6 space-y-5 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-border pb-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
              Direct Studio Enquiry / RFQ
            </p>
            <h3 className="font-display text-xl font-bold mt-0.5">
              Request Formal Quote
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote modal"
            className="w-9 h-9 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedRef ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                Reference #{submittedRef}
              </p>
              <h4 className="font-display text-2xl font-bold mt-1">
                Quote Request Received
              </h4>
              <p className="text-sm text-muted-foreground mt-2">
                Our catalog specialists will review your specification and update your quote status.
                {user
                  ? ' You can track live status and pricing quotes inside your Account page.'
                  : ' Check your email for studio follow-up.'}
              </p>
            </div>
            <Button variant="filled" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="border border-border divide-y divide-border max-h-44 overflow-y-auto">
              {items.map((item) => {
                const key = `${item.productId}:${item.variantSku ?? ''}`;
                return (
                  <div key={key} className="p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">
                        {item.variantSku || item.sku}
                        {item.variantName ? ` · ${item.variantName}` : ''} ·{' '}
                        {formatCurrency(item.unitPrice, item.currency || 'INR')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-[11px] font-mono text-muted-foreground">Qty</label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={quantities[key] ?? 1}
                        onChange={(e) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [key]: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                          }))
                        }
                        className="w-20 min-h-[38px] bg-input border border-border px-2 text-sm font-mono text-center"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Your Name *" htmlFor="rfq-name">
                <input
                  id="rfq-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label="Email Address *" htmlFor="rfq-email">
                <input
                  id="rfq-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label="Phone / WhatsApp" htmlFor="rfq-phone">
                <input
                  id="rfq-phone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 ..."
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label="Company / Project Name" htmlFor="rfq-company">
                <input
                  id="rfq-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Optional"
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            <FormField label="Requirements / Delivery Timeline" htmlFor="rfq-message">
              <textarea
                id="rfq-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share custom dimensions, target delivery location, or bulk volume pricing request..."
                className="w-full bg-input border border-border p-3 text-sm text-foreground focus:outline-none focus:border-accent"
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="filled" type="submit" loading={submitting}>
                <Send className="w-4 h-4" /> Submit Enquiry
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
