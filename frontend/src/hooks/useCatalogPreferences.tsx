import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { apiRequest } from '../services/apiClient';
import { useAuth } from './useAuth';
import type { ProductItem } from '../types/catalog';

const WISHLIST_KEY = 'catalogx_guest_wishlist_v1';
const COMPARE_KEY = 'catalogx_guest_compare_v1';
const RECENT_KEY = 'catalogx_guest_recent_v1';

interface PreferencesContextValue {
  wishlist: ProductItem[];
  compareList: ProductItem[];
  recentlyViewed: ProductItem[];
  isSyncing: boolean;
  isAccountSynced: boolean;
  toggleWishlist: (product: ProductItem) => boolean;
  isInWishlist: (id: string) => boolean;
  addToCompare: (product: ProductItem) => { added: boolean; reason?: string };
  removeFromCompare: (id: string) => void;
  clearCompare: () => void;
  isInCompare: (id: string) => boolean;
  recordRecentView: (product: ProductItem) => void;
  clearWishlist: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function safeReadGuestStorage(key: string): ProductItem[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ProductItem[]) : [];
  } catch {
    return [];
  }
}

function clearGuestLocalStorage(): void {
  try {
    window.localStorage.removeItem(WISHLIST_KEY);
    window.localStorage.removeItem(COMPARE_KEY);
    window.localStorage.removeItem(RECENT_KEY);
  } catch {
    // ignore
  }
}

export const CatalogPreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, isLoading: authLoading } = useAuth();
  const prevUserIdRef = useRef<string | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);

  const [wishlist, setWishlist] = useState<ProductItem[]>(() =>
    safeReadGuestStorage(WISHLIST_KEY)
  );
  const [compareList, setCompareList] = useState<ProductItem[]>(() =>
    safeReadGuestStorage(COMPARE_KEY)
  );
  const [recentlyViewed, setRecentlyViewed] = useState<ProductItem[]>(() =>
    safeReadGuestStorage(RECENT_KEY)
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const wishlistRef = useRef(wishlist);
  const compareRef = useRef(compareList);
  const recentRef = useRef(recentlyViewed);
  wishlistRef.current = wishlist;
  compareRef.current = compareList;
  recentRef.current = recentlyViewed;

  const syncAccountToServer = useCallback(
    (next: {
      wishlist?: ProductItem[];
      compareList?: ProductItem[];
      recentlyViewed?: ProductItem[];
    }) => {
      if (!user || hydratedUserIdRef.current !== user._id) return;
      const body: Record<string, string[]> = {};
      if (next.wishlist !== undefined) {
        body.wishlistProductIds = next.wishlist.map((p) => p._id);
      }
      if (next.compareList !== undefined) {
        body.compareProductIds = next.compareList.map((p) => p._id);
      }
      if (next.recentlyViewed !== undefined) {
        body.recentlyViewedIds = next.recentlyViewed.map((p) => p._id);
      }
      void apiRequest('/auth/me/preferences', {
        method: 'PUT',
        body,
      }).catch(() => {});
    },
    [user]
  );

  // Sync account preferences from MongoDB on login, and wipe completely on logout
  useEffect(() => {
    if (authLoading) return;

    const currentUserId = user?._id ?? null;
    const prevUserId = prevUserIdRef.current;

    if (currentUserId && currentUserId !== prevUserId) {
      prevUserIdRef.current = currentUserId;
      hydratedUserIdRef.current = null;
      clearGuestLocalStorage();
      // Clear previous state immediately so another user/guest items never flash
      setWishlist([]);
      setCompareList([]);
      setRecentlyViewed([]);
      setIsSyncing(true);

      let cancelled = false;
      apiRequest<{
        wishlist: ProductItem[];
        compareList: ProductItem[];
        recentlyViewed: ProductItem[];
      }>('/auth/me/preferences')
        .then((res) => {
          if (cancelled) return;
          hydratedUserIdRef.current = currentUserId;
          setWishlist(res.data.wishlist ?? []);
          setCompareList(res.data.compareList ?? []);
          setRecentlyViewed(res.data.recentlyViewed ?? []);
        })
        .catch(() => {
          if (cancelled) return;
          hydratedUserIdRef.current = currentUserId;
          setWishlist([]);
          setCompareList([]);
          setRecentlyViewed([]);
        })
        .finally(() => {
          if (!cancelled) setIsSyncing(false);
        });

      return () => {
        cancelled = true;
      };
    }

    if (!currentUserId && prevUserId !== null) {
      // User logged out: wipe in-memory preferences and guest localStorage so zero items leak
      prevUserIdRef.current = null;
      hydratedUserIdRef.current = null;
      clearGuestLocalStorage();
      setWishlist([]);
      setCompareList([]);
      setRecentlyViewed([]);
    }
  }, [user, authLoading]);

  // Persist guest-only preferences to localStorage ONLY when unauthenticated
  useEffect(() => {
    if (authLoading || user) return;
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist, user, authLoading]);

  useEffect(() => {
    if (authLoading || user) return;
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify(compareList));
    } catch {
      // ignore
    }
  }, [compareList, user, authLoading]);

  useEffect(() => {
    if (authLoading || user) return;
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed, user, authLoading]);

  const toggleWishlist = useCallback(
    (product: ProductItem) => {
      const current = wishlistRef.current;
      const exists = current.some((item) => item._id === product._id);
      const next = exists
        ? current.filter((item) => item._id !== product._id)
        : [product, ...current].slice(0, 40);
      setWishlist(next);
      syncAccountToServer({ wishlist: next });
      return !exists;
    },
    [syncAccountToServer]
  );

  const isInWishlist = useCallback(
    (id: string) => wishlist.some((p) => p._id === id),
    [wishlist]
  );

  const addToCompare = useCallback(
    (product: ProductItem): { added: boolean; reason?: string } => {
      const current = compareRef.current;
      if (current.some((p) => p._id === product._id)) {
        return { added: false, reason: 'Already in comparison tray' };
      }
      if (current.length >= 4) {
        return { added: false, reason: 'Maximum 4 products can be compared at once' };
      }
      const next = [...current, product];
      setCompareList(next);
      syncAccountToServer({ compareList: next });
      return { added: true };
    },
    [syncAccountToServer]
  );

  const removeFromCompare = useCallback(
    (id: string) => {
      const next = compareRef.current.filter((p) => p._id !== id);
      setCompareList(next);
      syncAccountToServer({ compareList: next });
    },
    [syncAccountToServer]
  );

  const clearCompare = useCallback(() => {
    setCompareList([]);
    syncAccountToServer({ compareList: [] });
  }, [syncAccountToServer]);

  const clearWishlist = useCallback(() => {
    setWishlist([]);
    syncAccountToServer({ wishlist: [] });
  }, [syncAccountToServer]);

  const isInCompare = useCallback(
    (id: string) => compareList.some((p) => p._id === id),
    [compareList]
  );

  const recordRecentView = useCallback(
    (product: ProductItem) => {
      if (user && hydratedUserIdRef.current !== user._id) return;
      const current = recentRef.current;
      if (current[0]?._id === product._id) return;
      const filtered = current.filter((p) => p._id !== product._id);
      const next = [product, ...filtered].slice(0, 8);
      setRecentlyViewed(next);
      syncAccountToServer({ recentlyViewed: next });
    },
    [user, syncAccountToServer]
  );

  return (
    <PreferencesContext.Provider
      value={{
        wishlist,
        compareList,
        recentlyViewed,
        isSyncing,
        isAccountSynced: Boolean(user),
        toggleWishlist,
        isInWishlist,
        addToCompare,
        removeFromCompare,
        clearCompare,
        isInCompare,
        recordRecentView,
        clearWishlist,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export function useCatalogPreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('useCatalogPreferences must be used inside CatalogPreferencesProvider');
  return ctx;
}
