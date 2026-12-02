import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowRight, Package } from 'lucide-react';
import { fetchAdminProducts } from '../../services/catalogApi';
import { useDebounce } from '../../hooks/useDebounce';
import type { ProductItem } from '../../types/catalog';

interface QuickCommand {
  label: string;
  group: string;
  to: string;
  keywords: string;
}

const QUICK_COMMANDS: QuickCommand[] = [
  { label: 'Dashboard Overview', group: 'Overview', to: '/admin/dashboard', keywords: 'home stats kpi' },
  { label: 'Smart Insights', group: 'Overview', to: '/admin/insights', keywords: 'alerts missing health' },
  { label: 'All Products', group: 'Catalogue', to: '/admin/products', keywords: 'list catalog crud' },
  { label: 'Create New Product', group: 'Catalogue', to: '/admin/products/new', keywords: 'add wizard sku' },
  { label: 'Manage Categories', group: 'Catalogue', to: '/admin/categories', keywords: 'taxonomy subcategory' },
  { label: 'Manage Collections', group: 'Catalogue', to: '/admin/collections', keywords: 'seasonal editorial' },
  { label: 'Inventory & Stock Alerts', group: 'Operations', to: '/admin/inventory', keywords: 'stock low out' },
  { label: 'Smart Pricing Studio', group: 'Operations', to: '/admin/pricing', keywords: 'margin markup profit tax' },
  { label: 'Media Library', group: 'Operations', to: '/admin/media', keywords: 'images cloudinary upload' },
  { label: 'Digital PDF Catalogue Builder', group: 'Operations', to: '/admin/catalog-builder', keywords: 'pdf export brochure' },
  { label: 'Enquiries & RFQ Inbox', group: 'Operations', to: '/admin/enquiries', keywords: 'leads quote rfq inbox' },
  { label: 'Support & Complaints Desk', group: 'Operations', to: '/admin/support', keywords: 'ticket complaint defect grievance support' },
  { label: 'Reviews & Q&A Moderation', group: 'Operations', to: '/admin/community', keywords: 'ratings reviews questions answers' },
  { label: 'Analytics & Charts', group: 'Intelligence', to: '/admin/analytics', keywords: 'aggregation metrics' },
  { label: 'Export Reports (CSV / Excel)', group: 'Intelligence', to: '/admin/reports', keywords: 'csv xlsx download' },
  { label: 'Audit Activity Logs', group: 'Intelligence', to: '/admin/activity', keywords: 'history trail' },
  { label: 'Developer Centre & Swagger', group: 'System', to: '/admin/developer', keywords: 'api postman aggregation explorer' },
  { label: 'Recovery Centre (Trash)', group: 'System', to: '/admin/trash', keywords: 'restore deleted' },
  { label: 'Business Settings', group: 'System', to: '/admin/settings', keywords: 'whatsapp currency logo' },
  { label: 'Help Centre', group: 'System', to: '/admin/help', keywords: 'guide docs' },
];

export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 200);
  const [products, setProducts] = useState<ProductItem[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setProducts([]);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || debounced.trim().length < 2) {
      setProducts([]);
      return;
    }
    const ctrl = new AbortController();
    fetchAdminProducts({ search: debounced.trim(), limit: 5, page: 1 }, ctrl.signal)
      .then((res) => setProducts(res.data))
      .catch(() => {});
    return () => ctrl.abort();
  }, [debounced, open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filteredCommands = QUICK_COMMANDS.filter(
    (cmd) =>
      !q ||
      cmd.label.toLowerCase().includes(q) ||
      cmd.group.toLowerCase().includes(q) ||
      cmd.keywords.toLowerCase().includes(q)
  );

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global command palette"
      className="fixed inset-0 z-[80] bg-black/80 flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-border px-4">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tools, pages, or search products by name / SKU…"
            className="w-full min-h-[52px] bg-transparent px-3 text-base text-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
          {products.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-accent">
                Matching Products
              </p>
              {products.map((prod) => (
                <button
                  key={prod._id}
                  type="button"
                  onClick={() => go(`/admin/products/${prod._id}/edit`)}
                  className="w-full px-3 py-2.5 text-left hover:bg-muted flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Package className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                    <span className="text-sm font-medium truncate">{prod.name}</span>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground shrink-0">
                    {prod.sku}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="p-2">
            <p className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
              Navigation & Tools
            </p>
            {filteredCommands.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">No matching commands.</p>
            ) : (
              filteredCommands.map((cmd) => (
                <button
                  key={cmd.to}
                  type="button"
                  onClick={() => go(cmd.to)}
                  className="w-full px-3 py-2.5 text-left hover:bg-muted flex items-center justify-between gap-3 group"
                >
                  <div>
                    <span className="text-sm text-foreground">{cmd.label}</span>
                    <span className="ml-2 text-[11px] font-mono text-muted-foreground">
                      {cmd.group}
                    </span>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-muted-foreground group-hover:text-accent"
                    strokeWidth={1.5}
                  />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
