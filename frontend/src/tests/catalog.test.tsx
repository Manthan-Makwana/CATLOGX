import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicProductCard } from '../components/catalog/PublicProductCard';
import { PaginationControls } from '../components/ui/Primitives';
import { CatalogPreferencesProvider } from '../hooks/useCatalogPreferences';
import { AuthProvider } from '../hooks/useAuth';
import { ThemeProvider, ThemeToggleButton } from '../hooks/useTheme';
import { CookieConsentProvider, hasAnalyticsConsent } from '../hooks/useCookieConsent';
import { CookieConsentManager } from '../components/legal/CookieConsentManager';
import { TermsOfServicePage } from '../pages/legal/TermsOfServicePage';
import { ToastProvider } from '../components/ui/ToastProvider';
import { PricingStudioPage } from '../pages/admin/PricingStudioPage';
import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { PublicLayout } from '../layouts/PublicLayout';
import { ContactPage } from '../pages/public/ContactPage';
import { DevicePermissionsProvider } from '../hooks/useDevicePermissions';
import { DevicePermissionsManager } from '../components/legal/DevicePermissionsManager';
import { BackToTopButton } from '../components/ui/BackToTopButton';
import { AnimatedDeleteButton } from '../components/ui/AnimatedDeleteButton';
import { formatCurrency, buildWhatsAppEnquiryUrl } from '../utils/format';
import type { ProductItem } from '../types/catalog';

const SAMPLE_PRODUCT: ProductItem = {
  _id: '507f1f77bcf86cd799439011',
  name: 'Kanso Cantilever Desk Lamp',
  slug: 'kanso-cantilever-desk-lamp',
  sku: 'CX-LGT-001',
  brand: 'Kanso Industrial',
  categoryId: '507f1f77bcf86cd799439012',
  category: { _id: '507f1f77bcf86cd799439012', name: 'Lighting', slug: 'lighting' },
  shortDescription: 'CNC machined matte black desk lamp',
  detailedDescription: 'Architectural luminaire',
  mrp: 15000,
  sellingPrice: 12000,
  currency: 'INR',
  taxRate: 18,
  stockManagementMode: 'product',
  stockQuantity: 12,
  specifications: [],
  images: [{ url: 'https://example.com/lamp.jpg', isCover: true, order: 0 }],
  variants: [],
  tags: ['lighting'],
  status: 'published',
  isFeatured: true,
  viewCount: 10,
  enquiryCount: 2,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('CatalogX Frontend Components & Utilities', () => {
  it('renders PublicProductCard with product name, SKU, discount badge, and saves to wishlist/compare', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <CatalogPreferencesProvider>
              <PublicProductCard product={SAMPLE_PRODUCT} />
            </CatalogPreferencesProvider>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Kanso Cantilever Desk Lamp')).toBeInTheDocument();
    expect(screen.getByText('CX-LGT-001')).toBeInTheDocument();
    expect(screen.getByText('-20%')).toBeInTheDocument();

    const wishlistBtn = screen.getByRole('button', { name: /save to wishlist/i });
    fireEvent.click(wishlistBtn);
    expect(screen.getByRole('button', { name: /remove from wishlist/i })).toBeInTheDocument();
    expect(screen.getByText('Wishlisted')).toBeInTheDocument();

    const compareBtn = screen.getByRole('button', { name: /compare product/i });
    fireEvent.click(compareBtn);
    expect(screen.getByRole('button', { name: /remove from comparison/i })).toBeInTheDocument();
    expect(screen.getByText('In Compare')).toBeInTheDocument();
  });

  it('renders PaginationControls and triggers page change callbacks', () => {
    const onPageChange = vi.fn();
    render(
      <PaginationControls
        pagination={{
          page: 2,
          limit: 12,
          total: 36,
          totalPages: 3,
          hasPrevPage: true,
          hasNextPage: true,
        }}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByText(/Page 2 of 3/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('formats INR currency and constructs valid WhatsApp enquiry URLs', () => {
    expect(formatCurrency(12000, 'INR')).toContain('12,000');
    const url = buildWhatsAppEnquiryUrl({
      phone: '+91 98765 43210',
      productName: 'Kanso Lamp',
      sku: 'CX-LGT-001',
      variantName: 'Obsidian Matte',
      productUrl: 'https://catalogx.app/products/kanso-lamp',
    });
    expect(url).toContain('https://wa.me/919876543210?text=');
    expect(decodeURIComponent(url)).toContain('CX-LGT-001');
    expect(decodeURIComponent(url)).toContain('Obsidian Matte');
  });

  it('computes gross profit, margin, and warns when selling below cost in PricingStudioPage', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ToastProvider>
            <PricingStudioPage />
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Smart Pricing Studio')).toBeInTheDocument();
    const inputs = screen.getAllByRole('spinbutton');
    // Cost=5000, MRP=12000, Selling=9600 -> change selling to 4000 (below cost)
    fireEvent.change(inputs[2], { target: { value: '4000' } });
    expect(screen.getByText(/Selling price is below cost price/i)).toBeInTheDocument();
  });

  it('validates AdminLoginPage email and password fields before submission', async () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <AdminLoginPage />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in to studio/i }));
    expect(await screen.findByText(/enter a valid administrator email/i)).toBeInTheDocument();
    expect(await screen.findByText(/password must be at least 6 characters/i)).toBeInTheDocument();
  });

  it('toggles Day (light) and Night (dark) mode on document root and persists preference', () => {
    window.localStorage.removeItem('catalogx_theme');
    render(
      <ThemeProvider>
        <ThemeToggleButton />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    const toggle = screen.getByRole('button', { name: /switch to day/i });
    fireEvent.click(toggle);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('catalogx_theme')).toBe('light');
    expect(screen.getByRole('button', { name: /switch to night/i })).toBeInTheDocument();
  });

  it('hides Admin Studio links from the public storefront navigation and shows Sign In instead', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ThemeProvider>
            <CookieConsentProvider>
              <AuthProvider>
                <CatalogPreferencesProvider>
                  <PublicLayout />
                </CatalogPreferencesProvider>
              </AuthProvider>
            </CookieConsentProvider>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByText(/Administrator Studio Sign In/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    const signInLinks = screen.getAllByRole('link', { name: /Sign In/i });
    expect(signInLinks.length).toBeGreaterThanOrEqual(1);
    expect(signInLinks[0]).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /Terms & Conditions/i })).toHaveAttribute(
      'href',
      '/legal/terms'
    );
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute(
      'href',
      '/legal/privacy'
    );
  });

  it('persists cookie consent choices via CookieConsentManager and respects Essential Only', () => {
    window.localStorage.removeItem('catalogx_cookie_consent_v1');
    render(
      <MemoryRouter>
        <CookieConsentProvider>
          <CookieConsentManager />
        </CookieConsentProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Cookies & Privacy Notice/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Essential Only/i }));

    const saved = JSON.parse(
      window.localStorage.getItem('catalogx_cookie_consent_v1') || '{}'
    );
    expect(saved.necessary).toBe(true);
    expect(saved.analytics).toBe(false);
    expect(screen.queryByText(/Cookies & Privacy Notice/i)).not.toBeInTheDocument();
  });

  it('renders elaborate legal Terms & Conditions and respects Global Privacy Control signal', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TermsOfServicePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Terms & Conditions of Use')).toBeInTheDocument();
    expect(screen.getByText(/12\. Limitation of Liability/i)).toBeInTheDocument();

    window.localStorage.setItem(
      'catalogx_cookie_consent_v1',
      JSON.stringify({ version: '2026-12-01', necessary: true, functional: true, analytics: true })
    );
    Object.defineProperty(window.navigator, 'globalPrivacyControl', {
      value: true,
      configurable: true,
    });
    expect(hasAnalyticsConsent()).toBe(false);
    Object.defineProperty(window.navigator, 'globalPrivacyControl', {
      value: undefined,
      configurable: true,
    });
  });

  it('displays average star rating on PublicProductCard when reviews exist', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <CatalogPreferencesProvider>
              <PublicProductCard
                product={{ ...SAMPLE_PRODUCT, averageRating: 4.8, reviewCount: 12 }}
              />
            </CatalogPreferencesProvider>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('★ 4.8')).toBeInTheDocument();
  });

  it('renders ContactPage with categorized query/complaint form, ticket tracker, and FAQs', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AuthProvider>
            <ToastProvider>
              <ContactPage />
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Submit a Query or Complaint')).toBeInTheDocument();
    expect(screen.getByText('Track Existing Ticket')).toBeInTheDocument();
    expect(screen.getByText('Frequently Asked Questions')).toBeInTheDocument();
    expect(screen.getByLabelText(/Request \/ Complaint Category/i)).toBeInTheDocument();
  });

  it('renders DevicePermissionsManager prompt requesting Notification, Camera, Location, and Contacts', () => {
    window.localStorage.removeItem('catalogx_permissions_setup_v1');
    render(
      <MemoryRouter>
        <ToastProvider>
          <DevicePermissionsProvider>
            <DevicePermissionsManager />
          </DevicePermissionsProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Enable Device Features')).toBeInTheDocument();
    expect(screen.getByText('Push Notifications')).toBeInTheDocument();
    expect(screen.getByText('Camera Access')).toBeInTheDocument();
    expect(screen.getByText('Location Access')).toBeInTheDocument();
    expect(screen.getByText('Contacts Picker')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ask Later/i }));
    expect(window.localStorage.getItem('catalogx_permissions_setup_v1')).toBe('configured');
  });

  it('shows BackToTopButton on scroll and smoothly scrolls to top on click', () => {
    const scrollToMock = vi.fn();
    Object.defineProperty(window, 'scrollTo', { value: scrollToMock, configurable: true });
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });

    render(<BackToTopButton />);
    expect(screen.queryByRole('button', { name: /back to top/i })).not.toBeInTheDocument();

    Object.defineProperty(window, 'scrollY', { value: 400, writable: true, configurable: true });
    fireEvent.scroll(window);

    const btn = screen.getByRole('button', { name: /back to top/i });
    expect(btn).toBeInTheDocument();
    fireEvent.click(btn);
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('renders AnimatedDeleteButton and invokes click handler', () => {
    const onDelete = vi.fn();
    render(<AnimatedDeleteButton onClick={onDelete} ariaLabel="Clear Wishlist" />);
    const btn = screen.getByRole('button', { name: 'Clear Wishlist' });
    expect(btn).toHaveClass('cx-uiverse-delete-btn');
    fireEvent.click(btn);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
