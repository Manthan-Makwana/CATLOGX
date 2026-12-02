import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Mail,
  MapPin,
  MessageCircle,
  Send,
  Search,
  CheckCircle2,
  Copy,
  ShieldAlert,
  Clock,
  ChevronDown,
  AlertTriangle,
  Users,
  Navigation,
} from 'lucide-react';
import { fetchPublicSettings, fetchPublicProducts } from '../../services/catalogApi';
import {
  submitPublicSupportTicket,
  trackPublicSupportTicket,
  type SupportCategory,
  type SupportPriority,
  type SupportTicketItem,
} from '../../services/engagementApi';
import { useAuth } from '../../hooks/useAuth';
import { useDevicePermissions } from '../../hooks/useDevicePermissions';
import { useToast } from '../../components/ui/ToastProvider';
import { formatDate } from '../../utils/format';
import { Button, FormField, StatusBadge, inputBaseClass } from '../../components/ui/Primitives';

const SUPPORT_CATEGORY_OPTIONS: Array<{
  value: SupportCategory;
  label: string;
  isComplaint: boolean;
  hint: string;
}> = [
  {
    value: 'quality_defect',
    label: 'Product Quality / Defect Complaint',
    isComplaint: true,
    hint: 'Manufacturing fault, finish blemish, hardware malfunction, or structural issue.',
  },
  {
    value: 'delivery_damage',
    label: 'Delivery, Packaging & Damage Issue',
    isComplaint: true,
    hint: 'Transit damage, missing parts, wrong item dispatched, or carrier delay.',
  },
  {
    value: 'billing_pricing',
    label: 'Quote, Pricing & Billing Query',
    isComplaint: false,
    hint: 'GST invoice updates, trade quotation revisions, or currency/tax breakdown.',
  },
  {
    value: 'product_spec',
    label: 'Product Specification / Custom Order Query',
    isComplaint: false,
    hint: 'Dimensions, CAD/spec sheets, material care, or custom finish availability.',
  },
  {
    value: 'trade_partnership',
    label: 'B2B / Trade Partnership Request',
    isComplaint: false,
    hint: 'Architect/designer accounts, hospitality fit-outs, or wholesale volume terms.',
  },
  {
    value: 'legal_privacy',
    label: 'Privacy, Legal or Content Takedown Notice',
    isComplaint: true,
    hint: 'GDPR/DPDP data requests, IP takedown, or formal grievance escalation.',
  },
];

const SUPPORT_FAQS = [
  {
    q: 'What is your warranty coverage on CatalogX hardware & furnishings?',
    a: 'All studio-grade lighting, seating, and modular storage carry a standard 24-month structural and electrical workmanship warranty against manufacturing defects from delivery date.',
  },
  {
    q: 'How do Trade / B2B & Minimum Order Quantity (MOQ) pricing tiers work?',
    a: 'Registered architects, interior studios, and corporate buyers qualify for volume pricing starting at 5+ units per SKU or multi-line project quotes requested via RFQ.',
  },
  {
    q: 'What are standard dispatch & delivery timelines?',
    a: 'In-stock SKUs ship within 48 business hours. Custom finishes or made-to-order architectural commissions typically require 2–4 weeks depending on destination.',
  },
  {
    q: 'How do returns, transit damage claims & replacements work?',
    a: 'Report transit damage or manufacturing defects within 7 days of receipt using the Quality/Delivery Complaint option below along with a photo link and invoice/batch reference for priority replacement.',
  },
];

export const ContactPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { detectedLocation, requestLocationPermission, requestContactsAccess } =
    useDevicePermissions();

  const { data: settingsRes } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
  });
  const { data: productsRes } = useQuery({
    queryKey: ['public-products-contact-sku'],
    queryFn: () => fetchPublicProducts({ limit: 50, page: 1, sort: 'name_asc' }),
  });

  const settings = settingsRes?.data;
  const catalogProducts = productsRes?.data ?? [];
  const waDigits = (settings?.whatsappNumber || '919876543210').replace(/[^\d]/g, '');

  const [category, setCategory] = useState<SupportCategory>('product_spec');
  const [priority, setPriority] = useState<SupportPriority>('normal');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [productSku, setProductSku] = useState('');
  const [orderOrBatchRef, setOrderOrBatchRef] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<SupportTicketItem | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackedTicket, setTrackedTicket] = useState<SupportTicketItem | null>(null);
  const [trackError, setTrackError] = useState('');

  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || user.name);
    setCustomerEmail((prev) => prev || user.email);
    setCustomerPhone((prev) => prev || user.phone || '');
    setTrackEmail((prev) => prev || user.email);
  }, [user]);

  const selectedMeta =
    SUPPORT_CATEGORY_OPTIONS.find((opt) => opt.value === category) ?? SUPPORT_CATEGORY_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const matchedProduct = catalogProducts.find((p) => p.sku === productSku);
      const res = await submitPublicSupportTicket({
        category,
        priority,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        productSku: productSku.trim(),
        productName: matchedProduct?.name ?? '',
        orderOrBatchRef: orderOrBatchRef.trim(),
        evidenceUrl: evidenceUrl.trim(),
        subject: subject.trim(),
        description: description.trim(),
      });
      setCreatedTicket(res.data);
      setTrackCode(res.data.ticketNumber);
      setTrackEmail(res.data.customerEmail);
      setTrackedTicket(res.data);
      setSubject('');
      setDescription('');
      setOrderOrBatchRef('');
      setEvidenceUrl('');
      showToast(`Ticket ${res.data.ticketNumber} submitted`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTracking(true);
    setTrackError('');
    try {
      const res = await trackPublicSupportTicket(trackCode, trackEmail);
      setTrackedTicket(res.data);
    } catch (err) {
      setTrackedTicket(null);
      setTrackError(err instanceof Error ? err.message : 'Ticket not found');
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="border-b border-border pb-8 space-y-3">
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
          Support, Queries &amp; Complaint Resolution Desk
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
          Contact {settings?.businessName || 'CatalogX Studio'}
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
          Raise a product quality complaint, delivery issue, trade partnership request, or specification query and receive an instant MongoDB-tracked reference ID.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border border-border bg-card p-6 space-y-3">
          <Mail className="w-5 h-5 text-accent" strokeWidth={1.5} />
          <h2 className="font-display text-lg font-semibold">Email Concierge</h2>
          <p className="font-mono text-sm text-muted-foreground">
            {settings?.supportEmail || 'concierge@catalogx.studio'}
          </p>
        </div>

        <div className="border border-border bg-card p-6 space-y-3">
          <MapPin className="w-5 h-5 text-accent" strokeWidth={1.5} />
          <h2 className="font-display text-lg font-semibold">Studio Address</h2>
          <p className="text-sm text-muted-foreground">
            {settings?.address && settings.address !== '42 Design District, Bengaluru 560001, India'
              ? settings.address
              : 'Raghunandan Infotech, Gondal 360311, India'}
          </p>
          {detectedLocation ? (
            <p className="text-xs font-mono text-success">
              {detectedLocation.distanceKm} km from you · Est. {detectedLocation.estimatedDays}
            </p>
          ) : (
            <button
              type="button"
              onClick={() =>
                void requestLocationPermission().then((st) => {
                  if (st !== 'granted') {
                    showToast('Location permission denied or unavailable', 'info');
                  }
                })
              }
              className="text-xs font-mono text-accent hover:underline inline-flex items-center gap-1"
            >
              <Navigation className="w-3.5 h-3.5" /> Check Distance &amp; ETA
            </button>
          )}
        </div>

        <div className="border border-border bg-card p-6 space-y-4">
          <MessageCircle className="w-5 h-5 text-accent" strokeWidth={1.5} />
          <h2 className="font-display text-lg font-semibold">Direct WhatsApp Enquiry</h2>
          <a
            href={`https://wa.me/${waDigits}?text=${encodeURIComponent('Hello! I have an enquiry regarding products in the CatalogX catalog.')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="filled" className="w-full">
              Message on WhatsApp
            </Button>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 border border-border bg-card p-6 sm:p-8 space-y-6">
          <div className="border-b border-border pb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold">Submit a Query or Complaint</h2>
              <p className="text-xs font-mono text-muted-foreground mt-1">
                Categorized routing ensures urgent complaints escalate immediately.
              </p>
            </div>
            {selectedMeta.isComplaint && (
              <StatusBadge label="Complaint / Escalation Track" tone="warning" />
            )}
          </div>

          {createdTicket && (
            <div className="border border-success bg-success/10 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-success font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  Ticket Registered: <span className="font-mono">{createdTicket.ticketNumber}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(createdTicket.ticketNumber);
                    showToast('Ticket ID copied', 'success');
                  }}
                  className="text-xs font-mono inline-flex items-center gap-1 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy ID
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Save your Ticket ID above to check status on this page anytime.
                {user ? ' You can also view updates under My Account.' : ''}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-8">
                <FormField label="Request / Complaint Category *" htmlFor="sup-cat">
                  <select
                    id="sup-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportCategory)}
                    className={inputBaseClass}
                  >
                    {SUPPORT_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <p className="text-[11px] font-mono text-muted-foreground mt-1.5">
                  {selectedMeta.hint}
                </p>
              </div>

              <div className="sm:col-span-4">
                <FormField label="Priority / Urgency *" htmlFor="sup-prio">
                  <select
                    id="sup-prio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as SupportPriority)}
                    className={inputBaseClass}
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent (&lt; 4h SLA)</option>
                  </select>
                </FormField>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Your Name *" htmlFor="sup-name">
                <input
                  id="sup-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label="Email Address *" htmlFor="sup-email">
                <input
                  id="sup-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label="Phone / WhatsApp" htmlFor="sup-phone">
                <input
                  id="sup-phone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Optional"
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Related Product SKU (Optional)" htmlFor="sup-sku">
                <select
                  id="sup-sku"
                  value={productSku}
                  onChange={(e) => setProductSku(e.target.value)}
                  className={inputBaseClass}
                >
                  <option value="">General / No specific SKU</option>
                  {catalogProducts.map((p) => (
                    <option key={p._id} value={p.sku}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Order, Invoice, or Batch Ref" htmlFor="sup-ref">
                <input
                  id="sup-ref"
                  value={orderOrBatchRef}
                  onChange={(e) => setOrderOrBatchRef(e.target.value)}
                  placeholder="e.g., INV-2026-410 (Optional)"
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            {selectedMeta.isComplaint && (
              <FormField
                label="Photo / Inspection Evidence URL (Optional)"
                htmlFor="sup-evidence"
              >
                <input
                  id="sup-evidence"
                  type="url"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://... (link to damage photo, unboxing video, or document)"
                  className={inputBaseClass}
                />
              </FormField>
            )}

            <FormField label="Subject / Summary *" htmlFor="sup-subject">
              <input
                id="sup-subject"
                required
                minLength={4}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief one-line summary of your query or issue"
                className={inputBaseClass}
              />
            </FormField>

            <FormField label="Detailed Description *" htmlFor="sup-desc">
              <textarea
                id="sup-desc"
                required
                minLength={10}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include product finish/size, issue observed, or custom requirement details..."
                className="w-full bg-input border border-border p-3 text-sm text-foreground focus:outline-none focus:border-accent"
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void requestContactsAccess().then((res) => {
                      if (!res.supported) {
                        showToast(
                          'Contacts autofill is supported on Chrome Android/mobile browsers',
                          'info'
                        );
                        return;
                      }
                      if (res.contact?.name) setCustomerName(res.contact.name);
                      if (res.contact?.email) setCustomerEmail(res.contact.email);
                      if (res.contact?.tel) setCustomerPhone(res.contact.tel);
                    })
                  }
                  className="text-xs font-mono text-accent hover:underline inline-flex items-center gap-1"
                >
                  <Users className="w-3.5 h-3.5" /> Fill from Contacts
                </button>
                <span className="text-[11px] font-mono text-muted-foreground">
                  Protected under our{' '}
                  <Link to="/legal/privacy" className="text-accent hover:underline">
                    Privacy Policy
                  </Link>
                </span>
              </div>
              <Button type="submit" variant="filled" loading={submitting}>
                <Send className="w-4 h-4" /> Submit Ticket
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Search className="w-4 h-4 text-accent" />
              <h2 className="font-display text-lg font-semibold">Track Existing Ticket</h2>
            </div>

            <form onSubmit={handleTrack} className="space-y-3">
              <FormField label="Ticket Reference ID *" htmlFor="trk-id">
                <input
                  id="trk-id"
                  required
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                  placeholder="TKT-XXXXXX"
                  className={`${inputBaseClass} font-mono uppercase`}
                />
              </FormField>
              <FormField label="Registered Email *" htmlFor="trk-email">
                <input
                  id="trk-email"
                  type="email"
                  required
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className={inputBaseClass}
                />
              </FormField>
              <Button type="submit" variant="secondary" className="w-full" loading={tracking}>
                Check Ticket Status
              </Button>
            </form>

            {trackError && (
              <p className="text-xs font-mono text-danger border border-danger/40 bg-danger/10 p-3">
                {trackError}
              </p>
            )}

            {trackedTicket && (
              <div className="border border-border bg-muted/20 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-accent">
                    {trackedTicket.ticketNumber}
                  </span>
                  <StatusBadge
                    label={trackedTicket.status.toUpperCase()}
                    tone={
                      trackedTicket.status === 'resolved'
                        ? 'success'
                        : trackedTicket.status === 'investigating'
                          ? 'accent'
                          : trackedTicket.status === 'closed'
                            ? 'default'
                            : 'warning'
                    }
                  />
                </div>
                <p className="text-sm font-semibold">{trackedTicket.subject}</p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Priority: {trackedTicket.priority.toUpperCase()} · Logged{' '}
                  {formatDate(trackedTicket.createdAt)}
                </p>
                {trackedTicket.resolutionReply ? (
                  <div className="border-l-2 border-accent pl-3 py-1 space-y-1">
                    <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-accent">
                      Official Studio Response
                    </p>
                    <p className="text-xs text-foreground/90 whitespace-pre-line">
                      {trackedTicket.resolutionReply}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Assigned to our support desk — awaiting specialist reply.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <ShieldAlert className="w-4 h-4 text-accent" />
              <h2 className="font-display text-lg font-semibold">
                Grievance Officer &amp; Response SLAs
              </h2>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Studio Support Hours</p>
                  <p className="text-xs text-muted-foreground">
                    Monday – Saturday · 09:30 AM – 06:30 PM IST
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Guaranteed First Response Targets</p>
                  <p className="text-xs text-muted-foreground">
                    &lt; 4 business hours for Urgent Quality/Damage Complaints · &lt; 24 hours for General &amp; Trade Queries.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-3 text-xs space-y-1">
              <p className="font-mono uppercase tracking-[0.1em] text-muted-foreground">
                Designated Compliance &amp; Grievance Desk
              </p>
              <p className="font-mono">
                {settings?.supportEmail || 'concierge@catalogx.studio'}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/legal/terms" className="text-accent hover:underline">
                  Terms &amp; Conditions →
                </Link>
                <Link to="/legal/privacy" className="text-accent hover:underline">
                  Privacy &amp; Data Rights →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="pt-8 border-t border-border space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-accent">
            Self-Service Help
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="border border-border bg-card divide-y divide-border">
          {SUPPORT_FAQS.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-muted/20 transition-colors"
                >
                  <span className="font-display font-semibold text-base">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-accent' : 'text-muted-foreground'}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
