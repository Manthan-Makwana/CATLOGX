import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export const COOKIE_CONSENT_STORAGE_KEY = 'catalogx_cookie_consent_v1';
export const CONSENT_VERSION = '2026-12-01';

export interface CookieConsentState {
  version: string;
  necessary: true;
  functional: boolean;
  analytics: boolean;
  updatedAt: string;
}

interface CookieConsentContextValue {
  consent: CookieConsentState | null;
  bannerVisible: boolean;
  modalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  acceptAll: () => void;
  rejectNonEssential: () => void;
  savePreferences: (prefs: { functional: boolean; analytics: boolean }) => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function readStoredConsent(): CookieConsentState | null {
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookieConsentState;
    if (parsed && parsed.version === CONSENT_VERSION) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function hasGlobalPrivacyControl(): boolean {
  try {
    return Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);
  } catch {
    return false;
  }
}

export function hasAnalyticsConsent(): boolean {
  if (hasGlobalPrivacyControl()) return false;
  const stored = readStoredConsent();
  return Boolean(stored?.analytics);
}

export const CookieConsentProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [consent, setConsent] = useState<CookieConsentState | null>(() => readStoredConsent());
  const [modalOpen, setModalOpen] = useState(false);

  const persistConsent = useCallback((next: { functional: boolean; analytics: boolean }) => {
    const record: CookieConsentState = {
      version: CONSENT_VERSION,
      necessary: true,
      functional: next.functional,
      analytics: next.analytics,
      updatedAt: new Date().toISOString(),
    };
    setConsent(record);
    setModalOpen(false);
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    const syncFromStorage = () => setConsent(readStoredConsent());
    window.addEventListener('storage', syncFromStorage);
    return () => window.removeEventListener('storage', syncFromStorage);
  }, []);

  const acceptAll = useCallback(
    () => persistConsent({ functional: true, analytics: true }),
    [persistConsent]
  );

  const rejectNonEssential = useCallback(
    () => persistConsent({ functional: false, analytics: false }),
    [persistConsent]
  );

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        bannerVisible: consent === null && !modalOpen,
        modalOpen,
        openModal: () => setModalOpen(true),
        closeModal: () => setModalOpen(false),
        acceptAll,
        rejectNonEssential,
        savePreferences: persistConsent,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
};

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) throw new Error('useCookieConsent must be used inside CookieConsentProvider');
  return ctx;
}
