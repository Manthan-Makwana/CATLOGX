import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import { Download } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { downloadAuthenticatedBlob } from '../../services/catalogApi';
import { useToast } from '../../components/ui/ToastProvider';
import { Button } from '../../components/ui/Primitives';

type ReportType = 'catalog' | 'inventory' | 'completeness' | 'pricing';

export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState<ReportType>('catalog');
  const { showToast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['report-preview', reportType],
    queryFn: () =>
      apiRequest<{ columns: string[]; rows: Array<Record<string, unknown>> }>(
        `/reports/preview?type=${reportType}`
      ),
  });

  const columns = data?.data?.columns ?? [];
  const rows = data?.data?.rows ?? [];

  const exportPdfSummary = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(16);
    doc.text(`CatalogX ${reportType.toUpperCase()} Report`, 14, 18);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()} · Rows: ${rows.length}`, 14, 25);

    let y = 34;
    doc.setFontSize(8);
    doc.text(columns.slice(0, 8).join(' | '), 14, y);
    y += 6;
    for (const row of rows.slice(0, 35)) {
      if (y > 190) {
        doc.addPage();
        y = 20;
      }
      const line = columns
        .slice(0, 8)
        .map((c) => String(row[c] ?? ''))
        .join(' | ');
      doc.text(line.slice(0, 145), 14, y);
      y += 5.5;
    }
    doc.save(`catalogx-${reportType}-report.pdf`);
    showToast('PDF report downloaded', 'success');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Structured Exports
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Reports & Exports</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              void downloadAuthenticatedBlob(
                `/reports/export?type=${reportType}&format=csv`,
                `catalogx-${reportType}-report.csv`
              )
            }
          >
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void downloadAuthenticatedBlob(
                `/reports/export?type=${reportType}&format=xlsx`,
                `catalogx-${reportType}-report.xlsx`
              )
            }
          >
            <Download className="w-4 h-4" /> Excel (.xlsx)
          </Button>
          <Button variant="filled" onClick={exportPdfSummary}>
            <Download className="w-4 h-4" /> PDF
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['catalog', 'inventory', 'completeness', 'pricing'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setReportType(t)}
            className={`min-h-[40px] px-4 border text-xs font-mono uppercase ${
              reportType === t
                ? 'border-accent bg-accent text-accent-foreground font-semibold'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {t} Report
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 bg-card border border-border animate-pulse" />
      ) : (
        <div className="border border-border bg-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                {columns.map((col) => (
                  <th key={col} className="p-3 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-muted/30">
                  {columns.map((col) => (
                    <td key={col} className="p-3 whitespace-nowrap">
                      {String(row[col] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
