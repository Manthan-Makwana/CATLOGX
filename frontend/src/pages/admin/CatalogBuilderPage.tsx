import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  FileDown,
  QrCode,
  ArrowUp,
  ArrowDown,
  CheckSquare,
  Square,
} from 'lucide-react';
import { fetchAdminProducts } from '../../services/catalogApi';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency } from '../../utils/format';
import { Button, FormField, inputBaseClass } from '../../components/ui/Primitives';
import type { BusinessSettings, ProductItem } from '../../types/catalog';

type CatalogueTemplate = 'bold_editorial' | 'minimal_grid' | 'premium_showcase';

export const CatalogBuilderPage: React.FC = () => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('CatalogX — Seasonal Product Dossier');
  const [contactInfo, setContactInfo] = useState('concierge@catalogx.studio · +91 98765 43210');
  const [template, setTemplate] = useState<CatalogueTemplate>('bold_editorial');
  const [includePrices, setIncludePrices] = useState(true);
  const [includeQr, setIncludeQr] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  const { data: prodRes, isLoading } = useQuery({
    queryKey: ['catalog-builder-products'],
    queryFn: ({ signal }) => fetchAdminProducts({ status: 'published', limit: 60, page: 1 }, signal),
  });

  const { data: settingsRes } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<BusinessSettings>('/settings'),
  });

  const allProducts = prodRes?.data ?? [];
  const selectedProducts = selectedIds
    .map((id) => allProducts.find((p) => p._id === id))
    .filter((p): p is ProductItem => Boolean(p));

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const moveSelected = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setSelectedIds(copy);
  };

  const generatePdf = async () => {
    const items = selectedProducts.length > 0 ? selectedProducts : allProducts.slice(0, 8);
    if (items.length === 0) {
      showToast('Publish at least one product before exporting a catalogue', 'error');
      return;
    }

    setGenerating(true);
    try {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const businessName = settingsRes?.data?.businessName || 'CatalogX Studio';

      // Cover Page
      doc.setFillColor(10, 10, 10);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setTextColor(255, 61, 0);
      doc.setFontSize(11);
      doc.text(businessName.toUpperCase(), 20, 32);

      doc.setTextColor(250, 250, 250);
      doc.setFontSize(34);
      const titleLines = doc.splitTextToSize(title, pageW - 40);
      doc.text(titleLines, 20, 62);

      doc.setFontSize(12);
      doc.setTextColor(163, 163, 163);
      doc.text(`Template: ${template.replace('_', ' ').toUpperCase()}`, 20, 118);
      doc.text(`Curated Items: ${items.length}`, 20, 126);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 20, 134);

      doc.setDrawColor(255, 61, 0);
      doc.setLineWidth(0.8);
      doc.line(20, pageH - 42, pageW - 20, pageH - 42);
      doc.setFontSize(10);
      doc.text(contactInfo, 20, pageH - 30);

      // Product Pages
      for (let i = 0; i < items.length; i += 1) {
        const prod = items[i];
        if (template === 'minimal_grid') {
          if (i % 2 === 0) doc.addPage();
          const yStart = i % 2 === 0 ? 22 : 150;
          doc.setDrawColor(38, 38, 38);
          doc.rect(18, yStart, pageW - 36, 116);

          doc.setTextColor(10, 10, 10);
          doc.setFontSize(9);
          doc.text(`SKU: ${prod.sku} · ${prod.brand}`, 24, yStart + 12);
          doc.setFontSize(16);
          doc.text(doc.splitTextToSize(prod.name, pageW - 88), 24, yStart + 24);
          if (includePrices) {
            doc.setFontSize(13);
            doc.setTextColor(255, 61, 0);
            doc.text(formatCurrency(prod.sellingPrice, prod.currency), 24, yStart + 42);
          }
          doc.setTextColor(70, 70, 70);
          doc.setFontSize(10);
          const desc = doc.splitTextToSize(
            prod.shortDescription || prod.detailedDescription || '',
            pageW - 92
          );
          doc.text(desc.slice(0, 4), 24, yStart + 54);

          if (includeQr) {
            const url = `${window.location.origin}/products/${prod.slug}`;
            const qr = await QRCode.toDataURL(url, { width: 140, margin: 1 });
            doc.addImage(qr, 'PNG', pageW - 56, yStart + 16, 30, 30);
          }
        } else {
          doc.addPage();
          doc.setTextColor(255, 61, 0);
          doc.setFontSize(10);
          doc.text(
            `0${i + 1} / ${prod.category?.name?.toUpperCase() || 'CATALOGUE'}`,
            20,
            24
          );

          doc.setTextColor(10, 10, 10);
          doc.setFontSize(24);
          const nameLines = doc.splitTextToSize(prod.name, pageW - 40);
          doc.text(nameLines, 20, 38);

          doc.setFontSize(10);
          doc.setTextColor(100, 100, 100);
          doc.text(`SKU: ${prod.sku}  |  BRAND: ${prod.brand}`, 20, 58);

          if (includePrices) {
            doc.setFontSize(18);
            doc.setTextColor(10, 10, 10);
            doc.text(formatCurrency(prod.sellingPrice, prod.currency), 20, 74);
            if (prod.mrp > prod.sellingPrice) {
              doc.setFontSize(11);
              doc.setTextColor(130, 130, 130);
              doc.text(`MRP: ${formatCurrency(prod.mrp, prod.currency)}`, 75, 74);
            }
          }

          doc.setTextColor(40, 40, 40);
          doc.setFontSize(11);
          const bodyText = doc.splitTextToSize(
            prod.detailedDescription || prod.shortDescription || 'No description provided.',
            pageW - 40
          );
          doc.text(bodyText.slice(0, 10), 20, 92);

          if (prod.specifications?.length > 0) {
            doc.setFontSize(10);
            doc.setTextColor(10, 10, 10);
            doc.text('SPECIFICATIONS', 20, 160);
            let specY = 168;
            for (const spec of prod.specifications.slice(0, 6)) {
              doc.setTextColor(100, 100, 100);
              doc.text(spec.key, 20, specY);
              doc.setTextColor(10, 10, 10);
              doc.text(`${spec.value}${spec.unit ? ` ${spec.unit}` : ''}`, 90, specY);
              specY += 7;
            }
          }

          if (includeQr) {
            const url = `${window.location.origin}/products/${prod.slug}`;
            const qr = await QRCode.toDataURL(url, { width: 160, margin: 1 });
            doc.addImage(qr, 'PNG', pageW - 58, pageH - 64, 38, 38);
            doc.setFontSize(8);
            doc.setTextColor(100, 100, 100);
            doc.text('Scan for live details', pageW - 58, pageH - 22);
          }

          doc.setFontSize(8);
          doc.setTextColor(120, 120, 120);
          doc.text(`${businessName} · ${contactInfo}`, 20, pageH - 14);
        }
      }

      doc.save('catalogx-digital-catalogue.pdf');
      showToast('PDF Catalogue downloaded', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const generateQrLabelSheetPdf = async () => {
    const items = selectedProducts.length > 0 ? selectedProducts : allProducts.slice(0, 21);
    if (items.length === 0) {
      showToast('Select or publish at least one product first', 'error');
      return;
    }

    setGenerating(true);
    try {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const marginX = 10;
      const marginY = 12;
      const cols = 3;
      const rows = 7;
      const cellW = (210 - marginX * 2) / cols;
      const cellH = (297 - marginY * 2) / rows;
      const perPage = cols * rows;

      for (let idx = 0; idx < items.length; idx += 1) {
        if (idx > 0 && idx % perPage === 0) {
          doc.addPage();
        }
        const pos = idx % perPage;
        const col = pos % cols;
        const row = Math.floor(pos / cols);
        const x = marginX + col * cellW;
        const y = marginY + row * cellH;
        const prod = items[idx];

        doc.setDrawColor(210, 210, 210);
        doc.rect(x + 1, y + 1, cellW - 2, cellH - 2);

        const qrUrl = await QRCode.toDataURL(
          `${window.location.origin}/products/${prod.slug}`,
          { width: 120, margin: 1 }
        );
        doc.addImage(qrUrl, 'PNG', x + 3, y + 4, 22, 22);

        doc.setTextColor(10, 10, 10);
        doc.setFontSize(8.5);
        const nameLines = doc.splitTextToSize(prod.name, cellW - 30);
        doc.text(nameLines.slice(0, 2), x + 27, y + 9);

        doc.setFontSize(7.5);
        doc.setTextColor(90, 90, 90);
        doc.text(`SKU: ${prod.sku}`, x + 27, y + 19);

        if (includePrices) {
          doc.setFontSize(9.5);
          doc.setTextColor(224, 54, 0);
          doc.text(formatCurrency(prod.sellingPrice, prod.currency), x + 27, y + 25);
        }
      }

      doc.save('catalogx-qr-label-sheet-a4.pdf');
      showToast('Batch A4 QR label sheet downloaded', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Label sheet export failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Print & Share Dossier
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Digital Catalogue PDF Builder</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="lg"
            loading={generating}
            onClick={() => void generateQrLabelSheetPdf()}
          >
            <QrCode className="w-4 h-4" /> Export QR Label Sheet (A4)
          </Button>
          <Button variant="filled" size="lg" loading={generating} onClick={() => void generatePdf()}>
            <FileDown className="w-4 h-4" /> Export PDF Catalogue
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 border border-border bg-card p-6 space-y-5">
          <FormField label="Catalogue Title">
            <input
              className={inputBaseClass}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>

          <FormField label="Business Contact Line">
            <input
              className={inputBaseClass}
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
            />
          </FormField>

          <FormField label="Layout Template">
            <select
              className={inputBaseClass}
              value={template}
              onChange={(e) => setTemplate(e.target.value as CatalogueTemplate)}
            >
              <option value="bold_editorial">1. Bold Editorial (Full-page showcase)</option>
              <option value="minimal_grid">2. Minimal Grid (2 products per page)</option>
              <option value="premium_showcase">3. Premium Showcase (Spec sheet + QR)</option>
            </select>
          </FormField>

          <div className="flex flex-wrap gap-5 pt-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includePrices}
                onChange={(e) => setIncludePrices(e.target.checked)}
                className="accent-[#FF3D00]"
              />
              Include Selling Prices
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeQr}
                onChange={(e) => setIncludeQr(e.target.checked)}
                className="accent-[#FF3D00]"
              />
              Embed Scannable QR Codes
            </label>
          </div>

          {selectedProducts.length > 0 && (
            <div className="pt-4 border-t border-border space-y-2">
              <p className="text-xs font-mono uppercase text-muted-foreground">
                Page Sequence ({selectedProducts.length} selected)
              </p>
              <div className="divide-y divide-border border border-border max-h-60 overflow-y-auto">
                {selectedProducts.map((p, idx) => (
                  <div key={p._id} className="p-2.5 flex items-center justify-between text-xs">
                    <span className="truncate font-medium">
                      {idx + 1}. {p.name}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => moveSelected(idx, -1)}
                        className="p-1 border border-border"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSelected(idx, 1)}
                        className="p-1 border border-border"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-border bg-card p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">
            Select Published Products (defaults to top 8 if none selected)
          </h2>
          {isLoading ? (
            <div className="h-48 bg-muted animate-pulse" />
          ) : (
            <div className="divide-y divide-border border border-border max-h-[500px] overflow-y-auto">
              {allProducts.map((prod) => {
                const checked = selectedIds.includes(prod._id);
                return (
                  <button
                    key={prod._id}
                    type="button"
                    onClick={() => toggleProduct(prod._id)}
                    className="w-full p-3.5 text-left hover:bg-muted/40 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-accent shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{prod.name}</p>
                        <p className="text-xs font-mono text-muted-foreground">{prod.sku}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs shrink-0">
                      {formatCurrency(prod.sellingPrice, prod.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
