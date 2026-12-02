import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  Heart,
  GitCompareArrows,
  User,
  ArrowUpRight,
  Bell,
  Camera,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCatalogPreferences } from '../hooks/useCatalogPreferences';
import { useAuth } from '../hooks/useAuth';
import { useCookieConsent } from '../hooks/useCookieConsent';
import { useDevicePermissions } from '../hooks/useDevicePermissions';
import { ThemeToggleButton } from '../hooks/useTheme';
import { BrandLogo } from '../components/ui/BrandLogo';
import { CameraScannerModal } from '../components/catalog/CameraScannerModal';
import { fetchPublicSettings } from '../services/catalogApi';
import {
  fetchMyNotifications,
  markMyNotificationRead,
  markAllMyNotificationsRead,
} from '../services/engagementApi';

export const PublicLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const lastNotifiedIdRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { wishlist, compareList } = useCatalogPreferences();
  const { user } = useAuth();
  const { openModal: openCookieModal } = useCookieConsent();
  const { openPrompt: openPermissionsModal } = useDevicePermissions();

  const { data: notifRes } = useQuery({
    queryKey: ['my-notifications', user?._id],
    queryFn: fetchMyNotifications,
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => markMyNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  const markAllReadMut = useMutation({
    mutationFn: markAllMyNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  const notifications = useMemo(() => notifRes?.data?.items ?? [], [notifRes]);
  const unreadCount = notifRes?.data?.unreadCount ?? 0;

  useEffect(() => {
    const latestUnread = notifications.find((n) => !n.isRead);
    if (
      latestUnread &&
      latestUnread._id !== lastNotifiedIdRef.current &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      lastNotifiedIdRef.current = latestUnread._id;
      try {
        new Notification(latestUnread.title, {
          body: latestUnread.message,
          icon: '/favicon.svg',
        });
      } catch {
        // Ignore browser notification runtime restrictions
      }
    }
  }, [notifications]);

  const { data: settingsRes } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });
  const settings = settingsRes?.data;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setSearchOverlayOpen(false);
    setMobileMenuOpen(false);
    navigate(trimmed ? `/catalog?search=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-xs uppercase tracking-[0.12em] font-medium transition-colors py-2 whitespace-nowrap ${
      isActive ? 'text-accent' : 'text-muted-foreground hover:text-foreground'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden min-w-[44px] min-h-[44px] border border-border flex items-center justify-center text-foreground"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.5} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              )}
            </button>
            <Link to="/" aria-label="CatalogX Home" className="shrink-0">
              <BrandLogo />
            </Link>
          </div>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/catalog" className={navLinkClass}>
              Catalogue
            </NavLink>
            <NavLink to="/collections" className={navLinkClass}>
              Collections
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              Studio
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggleButton compact />

            <button
              type="button"
              onClick={() => setSearchOverlayOpen(true)}
              aria-label="Open product search"
              className="min-w-[44px] min-h-[44px] px-3 border border-border text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center gap-2 transition-colors"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline text-xs font-mono">Search</span>
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              aria-label="Scan QR or camera"
              title="Camera QR Scanner"
              className="min-w-[44px] min-h-[44px] px-2.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center justify-center transition-colors"
            >
              <Camera className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <Link
              to="/compare"
              aria-label={`Compare products (${compareList.length})`}
              className="min-w-[44px] min-h-[44px] px-2.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center justify-center gap-1.5 transition-colors relative"
            >
              <GitCompareArrows className="w-4 h-4" strokeWidth={1.5} />
              {compareList.length > 0 && (
                <span className="text-[11px] font-mono text-accent font-semibold">
                  {compareList.length}
                </span>
              )}
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlist.length})`}
              className="min-w-[44px] min-h-[44px] px-2.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Heart className="w-4 h-4" strokeWidth={1.5} />
              {wishlist.length > 0 && (
                <span className="text-[11px] font-mono text-accent font-semibold">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="min-w-[44px] min-h-[44px] px-2.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.5} />
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-mono text-accent font-semibold">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-card border border-border shadow-xl z-50">
                    <div className="p-3 border-b border-border flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-[0.1em] font-semibold">
                        Alerts & Updates
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllReadMut.mutate()}
                          className="text-[11px] font-mono text-accent hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-border">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs text-muted-foreground text-center">
                          No stock, price-drop, or quote alerts yet.
                        </p>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <Link
                            key={n._id}
                            to={n.linkUrl || '/account'}
                            onClick={() => {
                              if (!n.isRead) markReadMut.mutate(n._id);
                              setNotifOpen(false);
                            }}
                            className={`block p-3 hover:bg-muted/40 transition-colors ${
                              n.isRead ? 'opacity-70' : 'border-l-2 border-accent'
                            }`}
                          >
                            <p className="text-xs font-semibold">{n.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </Link>
                        ))
                      )}
                    </div>
                    <div className="p-2.5 border-t border-border text-center">
                      <Link
                        to="/account"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-mono text-accent hover:underline uppercase"
                      >
                        Manage Alerts in Account →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            <Link
              to={user ? '/account' : '/login'}
              className="hidden sm:inline-flex min-h-[44px] px-3.5 border border-foreground text-foreground text-xs uppercase tracking-[0.08em] font-semibold items-center gap-1.5 hover:bg-foreground hover:text-background transition-colors"
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="max-w-[110px] truncate">
                {user ? `@${user.username || user.name.split(' ')[0]}` : 'Sign In'}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border bg-card px-4 py-5 space-y-4">
            <nav className="flex flex-col gap-1">
              <NavLink
                to="/"
                end
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 border-b border-border text-sm uppercase tracking-[0.1em]"
              >
                Home
              </NavLink>
              <NavLink
                to="/catalog"
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 border-b border-border text-sm uppercase tracking-[0.1em]"
              >
                Catalogue
              </NavLink>
              <NavLink
                to="/collections"
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 border-b border-border text-sm uppercase tracking-[0.1em]"
              >
                Collections
              </NavLink>
              <NavLink
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 border-b border-border text-sm uppercase tracking-[0.1em]"
              >
                About Studio
              </NavLink>
              <NavLink
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 border-b border-border text-sm uppercase tracking-[0.1em]"
              >
                Contact
              </NavLink>
              <Link
                to={user ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 text-sm uppercase tracking-[0.1em] text-accent font-semibold flex items-center justify-between"
              >
                <span>{user ? `My Account (@${user.username || user.name})` : 'Sign In / Register'}</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Search Overlay */}
      {searchOverlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick product search"
          className="fixed inset-0 z-50 bg-black/85 flex items-start justify-center pt-24 px-4"
        >
          <div className="bg-card border border-border w-full max-w-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
                Search CatalogX Index
              </span>
              <button
                type="button"
                onClick={() => setSearchOverlayOpen(false)}
                aria-label="Close search overlay"
                className="min-w-[40px] min-h-[40px] border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={handleQuickSearch} className="flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search by product name, category, brand, or SKU..."
                className="flex-1 min-h-[48px] bg-input border border-border px-4 text-base text-foreground focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[48px] px-6 bg-accent text-accent-foreground text-xs uppercase tracking-[0.1em] font-semibold hover:bg-foreground hover:text-background transition-colors"
              >
                Search
              </button>
            </form>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-muted/50 mt-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <Link to="/" className="inline-block">
              <BrandLogo size="lg" />
            </Link>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              {settings?.tagline && settings.tagline !== 'Curate. Manage. Showcase.'
                ? settings.tagline
                : 'Architectural product discovery powered by MongoDB aggregation pipelines and precision catalog governance.'}
            </p>
            <p className="text-xs font-mono text-muted-foreground">
              {settings?.address && settings.address !== '42 Design District, Bengaluru 560001, India'
                ? settings.address
                : 'Raghunandan Infotech · Gondal 360311, India'}
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
              Discovery
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/catalog" className="hover:text-accent transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link to="/collections" className="hover:text-accent transition-colors">
                  Curated Collections
                </Link>
              </li>
              <li>
                <Link to="/compare" className="hover:text-accent transition-colors">
                  Compare Matrix
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-accent transition-colors">
                  Saved Wishlist
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
              Account & Enquiries
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                Email:{' '}
                <span className="text-foreground font-mono">
                  {settings?.supportEmail || 'concierge@catalogx.studio'}
                </span>
              </li>
              <li>
                <Link to="/contact" className="text-foreground hover:text-accent">
                  Business & Studio Contact →
                </Link>
              </li>
              <li>
                <Link to={user ? '/account' : '/login'} className="text-foreground hover:text-accent">
                  {user ? 'Manage My Account →' : 'Member Sign In / Register →'}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
              Legal & Compliance
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link to="/legal/terms" className="hover:text-accent transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/legal/privacy" className="hover:text-accent transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/legal/cookies" className="hover:text-accent transition-colors">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link to="/legal/acceptable-use" className="hover:text-accent transition-colors">
                  Acceptable Use Policy
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCookieModal}
                  className="text-foreground hover:text-accent underline underline-offset-4 text-left"
                >
                  Cookie Settings
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openPermissionsModal}
                  className="text-foreground hover:text-accent underline underline-offset-4 text-left"
                >
                  Device Permissions
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-muted-foreground">
            <span>
              © {new Date().getFullYear()} {settings?.businessName || 'CatalogX'} · Gondal 360311, India
            </span>
            <span className="inline-flex items-center gap-1.5">
              With Love <span className="text-accent" aria-hidden="true">♥</span> Raghunandan Infotech
            </span>
          </div>
        </div>
      </footer>
      {cameraOpen && <CameraScannerModal open={cameraOpen} onClose={() => setCameraOpen(false)} />}
    </div>
  );
};
