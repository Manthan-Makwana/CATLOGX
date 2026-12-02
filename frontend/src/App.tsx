import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { CookieConsentProvider } from './hooks/useCookieConsent';
import { DevicePermissionsProvider } from './hooks/useDevicePermissions';
import { CatalogPreferencesProvider } from './hooks/useCatalogPreferences';
import { ToastProvider } from './components/ui/ToastProvider';
import { CookieConsentManager } from './components/legal/CookieConsentManager';
import { DevicePermissionsManager } from './components/legal/DevicePermissionsManager';
import { BackToTopButton } from './components/ui/BackToTopButton';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { ProtectedRoute } from './components/admin/ProtectedRoute';

// Lazy-loaded pages for optimal route splitting
const HomePage = lazy(() =>
  import('./pages/public/HomePage').then((m) => ({ default: m.HomePage }))
);
const CatalogPage = lazy(() =>
  import('./pages/public/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const CollectionsPage = lazy(() =>
  import('./pages/public/CollectionsPage').then((m) => ({ default: m.CollectionsPage }))
);
const CollectionDetailPage = lazy(() =>
  import('./pages/public/CollectionDetailPage').then((m) => ({
    default: m.CollectionDetailPage,
  }))
);
const CategoryPage = lazy(() =>
  import('./pages/public/CategoryPage').then((m) => ({ default: m.CategoryPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/public/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const ComparePage = lazy(() =>
  import('./pages/public/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const WishlistPage = lazy(() =>
  import('./pages/public/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const AboutPage = lazy(() =>
  import('./pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/public/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const LoginPage = lazy(() =>
  import('./pages/public/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/public/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const AccountPage = lazy(() =>
  import('./pages/public/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const ShortlistDetailPage = lazy(() =>
  import('./pages/public/ShortlistDetailPage').then((m) => ({ default: m.ShortlistDetailPage }))
);
const TermsOfServicePage = lazy(() =>
  import('./pages/legal/TermsOfServicePage').then((m) => ({
    default: m.TermsOfServicePage,
  }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/legal/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  }))
);
const CookiePolicyPage = lazy(() =>
  import('./pages/legal/CookiePolicyPage').then((m) => ({
    default: m.CookiePolicyPage,
  }))
);
const AcceptableUsePage = lazy(() =>
  import('./pages/legal/AcceptableUsePage').then((m) => ({
    default: m.AcceptableUsePage,
  }))
);
const NotFoundPage = lazy(() =>
  import('./pages/public/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AdminProductsPage = lazy(() =>
  import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const ProductFormWizardPage = lazy(() =>
  import('./pages/admin/ProductFormWizardPage').then((m) => ({
    default: m.ProductFormWizardPage,
  }))
);
const AdminProductDetailPage = lazy(() =>
  import('./pages/admin/AdminProductDetailPage').then((m) => ({
    default: m.AdminProductDetailPage,
  }))
);
const AdminCategoriesPage = lazy(() =>
  import('./pages/admin/AdminCategoriesPage').then((m) => ({
    default: m.AdminCategoriesPage,
  }))
);
const AdminCollectionsPage = lazy(() =>
  import('./pages/admin/AdminCollectionsPage').then((m) => ({
    default: m.AdminCollectionsPage,
  }))
);
const AdminInventoryPage = lazy(() =>
  import('./pages/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const PricingStudioPage = lazy(() =>
  import('./pages/admin/PricingStudioPage').then((m) => ({ default: m.PricingStudioPage }))
);
const MediaLibraryPage = lazy(() =>
  import('./pages/admin/MediaLibraryPage').then((m) => ({ default: m.MediaLibraryPage }))
);
const CatalogBuilderPage = lazy(() =>
  import('./pages/admin/CatalogBuilderPage').then((m) => ({ default: m.CatalogBuilderPage }))
);
const AdminEnquiriesPage = lazy(() =>
  import('./pages/admin/AdminEnquiriesPage').then((m) => ({ default: m.AdminEnquiriesPage }))
);
const AdminCommunityPage = lazy(() =>
  import('./pages/admin/AdminCommunityPage').then((m) => ({ default: m.AdminCommunityPage }))
);
const AdminSupportPage = lazy(() =>
  import('./pages/admin/AdminSupportPage').then((m) => ({ default: m.AdminSupportPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/admin/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const SmartInsightsPage = lazy(() =>
  import('./pages/admin/SmartInsightsPage').then((m) => ({ default: m.SmartInsightsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/admin/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const ActivityLogsPage = lazy(() =>
  import('./pages/admin/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage }))
);
const DeveloperCentrePage = lazy(() =>
  import('./pages/admin/DeveloperCentrePage').then((m) => ({
    default: m.DeveloperCentrePage,
  }))
);
const RecoveryCentrePage = lazy(() =>
  import('./pages/admin/RecoveryCentrePage').then((m) => ({ default: m.RecoveryCentrePage }))
);
const SettingsPage = lazy(() =>
  import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const HelpCentrePage = lazy(() =>
  import('./pages/admin/HelpCentrePage').then((m) => ({ default: m.HelpCentrePage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

const PageFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-7 h-7 border-2 border-accent border-t-transparent rounded-full animate-spin" />
  </div>
);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <CookieConsentProvider>
          <DevicePermissionsProvider>
            <AuthProvider>
              <CatalogPreferencesProvider>
              <ToastProvider>
                <BrowserRouter>
                  <Suspense fallback={<PageFallback />}>
                    <Routes>
                  {/* Public Product Catalogue */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/catalog" element={<CatalogPage />} />
                    <Route path="/collections" element={<CollectionsPage />} />
                    <Route path="/collections/:slug" element={<CollectionDetailPage />} />
                    <Route path="/categories/:slug" element={<CategoryPage />} />
                    <Route path="/products/:slug" element={<ProductDetailPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/wishlist" element={<WishlistPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/account" element={<AccountPage />} />
                    <Route path="/s/:shareCode" element={<ShortlistDetailPage />} />
                    <Route path="/legal/terms" element={<TermsOfServicePage />} />
                    <Route path="/legal/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/legal/cookies" element={<CookiePolicyPage />} />
                    <Route path="/legal/acceptable-use" element={<AcceptableUsePage />} />
                  </Route>

                  {/* Admin Login */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

                  {/* Protected Admin Studio */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute>
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="insights" element={<SmartInsightsPage />} />
                    <Route path="products" element={<AdminProductsPage />} />
                    <Route
                      path="products/new"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'catalog_manager']}>
                          <ProductFormWizardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="products/:id" element={<AdminProductDetailPage />} />
                    <Route
                      path="products/:id/edit"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'catalog_manager']}>
                          <ProductFormWizardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="categories" element={<AdminCategoriesPage />} />
                    <Route path="collections" element={<AdminCollectionsPage />} />
                    <Route path="inventory" element={<AdminInventoryPage />} />
                    <Route path="pricing" element={<PricingStudioPage />} />
                    <Route path="media" element={<MediaLibraryPage />} />
                    <Route path="catalog-builder" element={<CatalogBuilderPage />} />
                    <Route path="enquiries" element={<AdminEnquiriesPage />} />
                    <Route path="support" element={<AdminSupportPage />} />
                    <Route path="community" element={<AdminCommunityPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="reports" element={<ReportsPage />} />
                    <Route path="activity" element={<ActivityLogsPage />} />
                    <Route
                      path="developer"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <DeveloperCentrePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="trash"
                      element={
                        <ProtectedRoute allowedRoles={['admin', 'catalog_manager']}>
                          <RecoveryCentrePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="help" element={<HelpCentrePage />} />
                  </Route>

                  {/* 404 */}
                  <Route element={<PublicLayout />}>
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                    </Routes>
                  </Suspense>
                  <CookieConsentManager />
                  <DevicePermissionsManager />
                  <BackToTopButton />
                </BrowserRouter>
              </ToastProvider>
            </CatalogPreferencesProvider>
          </AuthProvider>
          </DevicePermissionsProvider>
        </CookieConsentProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
