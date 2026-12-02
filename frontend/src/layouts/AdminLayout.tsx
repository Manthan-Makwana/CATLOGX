import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Lightbulb,
  Package,
  PlusSquare,
  FolderTree,
  Layers,
  Boxes,
  Calculator,
  Image as ImageIcon,
  FileText,
  BarChart3,
  FileSpreadsheet,
  History,
  Terminal,
  Trash2,
  Settings,
  HelpCircle,
  Menu,
  X,
  Search,
  LogOut,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Inbox,
  MessageSquare,
  LifeBuoy,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ThemeToggleButton } from '../hooks/useTheme';
import { BrandLogo } from '../components/ui/BrandLogo';
import { CommandPalette } from '../components/admin/CommandPalette';

interface NavSection {
  title: string;
  items: Array<{
    label: string;
    to: string;
    icon: LucideIcon;
  }>;
}

const SIDEBAR_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Smart Insights', to: '/admin/insights', icon: Lightbulb },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { label: 'All Products', to: '/admin/products', icon: Package },
      { label: 'Add Product', to: '/admin/products/new', icon: PlusSquare },
      { label: 'Categories', to: '/admin/categories', icon: FolderTree },
      { label: 'Collections', to: '/admin/collections', icon: Layers },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
      { label: 'Pricing Studio', to: '/admin/pricing', icon: Calculator },
      { label: 'Media Library', to: '/admin/media', icon: ImageIcon },
      { label: 'Catalogue Builder', to: '/admin/catalog-builder', icon: FileText },
      { label: 'Enquiries & RFQs', to: '/admin/enquiries', icon: Inbox },
      { label: 'Support & Complaints', to: '/admin/support', icon: LifeBuoy },
      { label: 'Reviews & Q&A', to: '/admin/community', icon: MessageSquare },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
      { label: 'Reports', to: '/admin/reports', icon: FileSpreadsheet },
      { label: 'Activity Logs', to: '/admin/activity', icon: History },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Developer Centre', to: '/admin/developer', icon: Terminal },
      { label: 'Recovery Centre', to: '/admin/trash', icon: Trash2 },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
      { label: 'Help Centre', to: '/admin/help', icon: HelpCircle },
    ],
  },
];

export const AdminLayout: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const segments = location.pathname
    .replace(/^\/admin\/?/, '')
    .split('/')
    .filter(Boolean);

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const renderNavContent = (isCompact = false) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 border-b border-border flex items-center justify-between shrink-0">
        <Link to="/admin/dashboard" aria-label="CatalogX Studio">
          <BrandLogo
            compact={isCompact}
            size="sm"
            badge={isCompact ? undefined : 'STUDIO'}
          />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex w-8 h-8 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} />
          ) : (
            <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {SIDEBAR_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                {section.title}
              </p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/admin/products'}
                  title={isCompact ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 text-sm transition-colors border-l-2 ${
                      isActive
                        ? 'border-accent bg-muted text-foreground font-medium'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-border space-y-2 shrink-0">
        {!isCompact && user && (
          <div className="px-2 py-1">
            <p className="text-xs font-medium truncate">{user.name}</p>
            <p className="text-[11px] font-mono text-accent uppercase">{user.role}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full min-h-[40px] px-3 border border-border text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground hover:border-foreground flex items-center justify-center gap-2"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          {!isCompact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block border-r border-border bg-card shrink-0 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Off-canvas Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
          className="fixed inset-0 z-50 bg-black/80 flex lg:hidden"
        >
          <div className="w-72 max-w-[85vw] bg-card border-r border-border h-full relative">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3 right-3 min-w-[40px] min-h-[40px] border border-border flex items-center justify-center z-10"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            {renderNavContent(false)}
          </div>
          <div className="flex-1" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-background/95 backdrop-blur-sm border-b border-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-w-[44px] min-h-[44px] border border-border flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono truncate">
              <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground">
                studio
              </Link>
              {segments.map((seg, i) => (
                <React.Fragment key={`${seg}-${i}`}>
                  <span className="text-muted-foreground">/</span>
                  <span className="text-foreground capitalize truncate">{seg}</span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton />

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open command palette"
              className="min-h-[40px] px-3 border border-border bg-card text-xs font-mono text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center gap-2"
            >
              <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Command</span>
              <kbd className="hidden md:inline text-[10px] border border-border px-1.5 py-0.5">
                Ctrl+K
              </kbd>
            </button>

            <Link
              to="/catalog"
              target="_blank"
              className="min-h-[40px] px-3 border border-border text-xs font-mono text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center gap-1.5"
            >
              <span className="hidden sm:inline">Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
};
