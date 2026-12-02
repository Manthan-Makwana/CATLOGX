import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';
import { useCookieConsent } from '../../hooks/useCookieConsent';
import { Button } from '../ui/Primitives';

export const CookieConsentManager: React.FC = () => {
  const {
    consent,
    bannerVisible,
    modalOpen,
    openModal,
    closeModal,
    acceptAll,
    rejectNonEssential,
    savePreferences,
  } = useCookieConsent();

  const [functional, setFunctional] = useState(consent?.functional ?? true);
  const [analytics, setAnalytics] = useState(consent?.analytics ?? false);

  useEffect(() => {
    if (consent) {
      setFunctional(consent.functional);
      setAnalytics(consent.analytics);
    }
  }, [consent, modalOpen]);

  return (
    <>
      {/* Persistent Bottom Cookie Banner (when no consent saved yet) */}
      {bannerVisible && (
        <aside
          role="region"
          aria-label="Cookie and Privacy Consent"
          className="fixed bottom-0 inset-x-0 z-50 border-t border-border bg-card/95 backdrop-blur-sm p-4 sm:p-6"
        >
          <div className="max-w-[1200px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-accent">
                <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                <span>Cookies & Privacy Notice</span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                CatalogX uses strictly necessary cookies for secure session authentication, plus
                optional functional storage and anonymized product analytics. Read our{' '}
                <Link to="/legal/cookies" className="text-foreground underline hover:text-accent">
                  Cookie Policy
                </Link>{' '}
                and{' '}
                <Link to="/legal/privacy" className="text-foreground underline hover:text-accent">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={openModal}>
                Cookie Settings
              </Button>
              <Button variant="secondary" size="sm" onClick={rejectNonEssential}>
                Essential Only
              </Button>
              <Button variant="filled" size="sm" onClick={acceptAll}>
                Accept All
              </Button>
            </div>
          </div>
        </aside>
      )}

      {/* Granular Cookie Preferences Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage Cookie Preferences"
          className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
                  Privacy Preference Center
                </p>
                <h2 className="font-display text-xl font-bold mt-0.5">
                  Cookie & Storage Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close cookie preferences"
                className="w-9 h-9 border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="border border-border p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Strictly Necessary Cookies</span>
                  <span className="text-[11px] font-mono uppercase text-success">
                    Always Active
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Required for HttpOnly refresh authentication (`catalogx_refresh`), CSRF/rate
                  protection, and recording your privacy consent choices. Cannot be disabled.
                </p>
              </div>

              <label className="border border-border p-4 flex items-start justify-between gap-4 cursor-pointer">
                <div className="space-y-1">
                  <span className="text-sm font-semibold block">Functional Storage</span>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    Stores your Day/Night display theme and temporary guest wishlist/comparison
                    shortlists when browsing without signing in.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="w-5 h-5 mt-1 accent-[#FF3D00] shrink-0"
                />
              </label>

              <label className="border border-border p-4 flex items-start justify-between gap-4 cursor-pointer">
                <div className="space-y-1">
                  <span className="text-sm font-semibold block">
                    Catalog Engagement Analytics
                  </span>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    Measures anonymized product views, QR scans, and enquiry clicks using
                    one-way hashed session identifiers. No third-party advertising trackers.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="w-5 h-5 mt-1 accent-[#FF3D00] shrink-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={rejectNonEssential}>
                Essential Only
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => savePreferences({ functional, analytics })}
                >
                  Save Choices
                </Button>
                <Button variant="filled" onClick={acceptAll}>
                  Accept All
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
