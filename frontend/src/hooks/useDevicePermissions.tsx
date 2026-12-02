import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type BrowserPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface DevicePermissionsStatus {
  notifications: BrowserPermissionState;
  camera: BrowserPermissionState;
  location: BrowserPermissionState;
  contacts: BrowserPermissionState;
}

export interface DetectedLocation {
  latitude: number;
  longitude: number;
  distanceKm: number;
  estimatedDays: string;
}

interface DevicePermissionsContextValue {
  statuses: DevicePermissionsStatus;
  promptOpen: boolean;
  openPrompt: () => void;
  closePrompt: () => void;
  detectedLocation: DetectedLocation | null;
  requestNotificationPermission: () => Promise<BrowserPermissionState>;
  requestCameraPermission: () => Promise<BrowserPermissionState>;
  requestLocationPermission: () => Promise<BrowserPermissionState>;
  requestContactsAccess: () => Promise<{
    supported: boolean;
    contact?: { name?: string; email?: string; tel?: string };
  }>;
  requestAllPermissions: () => Promise<void>;
  dismissPrompt: () => void;
}

const PROMPT_STORAGE_KEY = 'catalogx_permissions_setup_v1';
const STUDIO_LAT = 21.9612;
const STUDIO_LNG = 70.7939;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function getInitialPromptVisible(): boolean {
  try {
    return !window.localStorage.getItem(PROMPT_STORAGE_KEY);
  } catch {
    return false;
  }
}

const DevicePermissionsContext = createContext<DevicePermissionsContextValue | null>(null);

export const DevicePermissionsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [statuses, setStatuses] = useState<DevicePermissionsStatus>({
    notifications:
      typeof Notification !== 'undefined'
        ? (Notification.permission === 'default'
            ? 'prompt'
            : (Notification.permission as BrowserPermissionState))
        : 'unsupported',
    camera: typeof navigator !== 'undefined' && navigator.mediaDevices ? 'prompt' : 'unsupported',
    location: typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unsupported',
    contacts: typeof navigator !== 'undefined' && 'contacts' in navigator ? 'prompt' : 'unsupported',
  });

  const [promptOpen, setPromptOpen] = useState<boolean>(getInitialPromptVisible);
  const [detectedLocation, setDetectedLocation] = useState<DetectedLocation | null>(null);

  const refreshStatuses = useCallback(async () => {
    const next: DevicePermissionsStatus = {
      notifications:
        typeof Notification !== 'undefined'
          ? (Notification.permission === 'default'
              ? 'prompt'
              : (Notification.permission as BrowserPermissionState))
          : 'unsupported',
      camera: typeof navigator !== 'undefined' && navigator.mediaDevices ? 'prompt' : 'unsupported',
      location:
        typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unsupported',
      contacts: typeof navigator !== 'undefined' && 'contacts' in navigator ? 'prompt' : 'unsupported',
    };

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const camPerm = await navigator.permissions.query({
          name: 'camera' as PermissionName,
        });
        next.camera = camPerm.state as BrowserPermissionState;
      } catch {
        // Ignore browser-specific unsupported query names
      }
      try {
        const geoPerm = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        next.location = geoPerm.state as BrowserPermissionState;
      } catch {
        // Ignore
      }
    }

    setStatuses(next);
  }, []);

  useEffect(() => {
    void refreshStatuses();
  }, [refreshStatuses]);

  const dismissPrompt = useCallback(() => {
    setPromptOpen(false);
    try {
      window.localStorage.setItem(PROMPT_STORAGE_KEY, 'configured');
    } catch {
      // ignore
    }
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<BrowserPermissionState> => {
    if (typeof Notification === 'undefined') {
      setStatuses((prev) => ({ ...prev, notifications: 'unsupported' }));
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      const mapped: BrowserPermissionState =
        result === 'default' ? 'prompt' : (result as BrowserPermissionState);
      setStatuses((prev) => ({ ...prev, notifications: mapped }));
      return mapped;
    } catch {
      setStatuses((prev) => ({ ...prev, notifications: 'denied' }));
      return 'denied';
    }
  }, []);

  const requestCameraPermission = useCallback(async (): Promise<BrowserPermissionState> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatuses((prev) => ({ ...prev, camera: 'unsupported' }));
      return 'unsupported';
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setStatuses((prev) => ({ ...prev, camera: 'granted' }));
      return 'granted';
    } catch {
      setStatuses((prev) => ({ ...prev, camera: 'denied' }));
      return 'denied';
    }
  }, []);

  const requestLocationPermission = useCallback(async (): Promise<BrowserPermissionState> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatuses((prev) => ({ ...prev, location: 'unsupported' }));
      return 'unsupported';
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const distanceKm = haversineKm(
            pos.coords.latitude,
            pos.coords.longitude,
            STUDIO_LAT,
            STUDIO_LNG
          );
          const estimatedDays =
            distanceKm < 150 ? '1–2 business days' : distanceKm < 1200 ? '2–4 business days' : '4–7 business days';
          setDetectedLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            distanceKm,
            estimatedDays,
          });
          setStatuses((prev) => ({ ...prev, location: 'granted' }));
          resolve('granted');
        },
        () => {
          setStatuses((prev) => ({ ...prev, location: 'denied' }));
          resolve('denied');
        },
        { timeout: 8000 }
      );
    });
  }, []);

  const requestContactsAccess = useCallback(async () => {
    const nav = navigator as Navigator & {
      contacts?: {
        select: (
          props: string[],
          opts?: { multiple?: boolean }
        ) => Promise<Array<{ name?: string[]; email?: string[]; tel?: string[] }>>;
      };
    };

    if (!nav.contacts?.select) {
      setStatuses((prev) => ({ ...prev, contacts: 'unsupported' }));
      return { supported: false };
    }

    try {
      const picked = await nav.contacts.select(['name', 'email', 'tel'], { multiple: false });
      setStatuses((prev) => ({ ...prev, contacts: 'granted' }));
      const first = picked?.[0];
      return {
        supported: true,
        contact: first
          ? {
              name: first.name?.[0],
              email: first.email?.[0],
              tel: first.tel?.[0],
            }
          : undefined,
      };
    } catch {
      return { supported: true };
    }
  }, []);

  const requestAllPermissions = useCallback(async () => {
    await requestNotificationPermission();
    await requestCameraPermission();
    await requestLocationPermission();
    dismissPrompt();
  }, [
    requestNotificationPermission,
    requestCameraPermission,
    requestLocationPermission,
    dismissPrompt,
  ]);

  return (
    <DevicePermissionsContext.Provider
      value={{
        statuses,
        promptOpen,
        openPrompt: () => setPromptOpen(true),
        closePrompt: dismissPrompt,
        detectedLocation,
        requestNotificationPermission,
        requestCameraPermission,
        requestLocationPermission,
        requestContactsAccess,
        requestAllPermissions,
        dismissPrompt,
      }}
    >
      {children}
    </DevicePermissionsContext.Provider>
  );
};

export function useDevicePermissions(): DevicePermissionsContextValue {
  const ctx = useContext(DevicePermissionsContext);
  if (!ctx) {
    return {
      statuses: {
        notifications: 'prompt',
        camera: 'prompt',
        location: 'prompt',
        contacts: 'unsupported',
      },
      promptOpen: false,
      openPrompt: () => {},
      closePrompt: () => {},
      detectedLocation: null,
      requestNotificationPermission: async () => 'prompt',
      requestCameraPermission: async () => 'prompt',
      requestLocationPermission: async () => 'prompt',
      requestContactsAccess: async () => ({ supported: false }),
      requestAllPermissions: async () => {},
      dismissPrompt: () => {},
    };
  }
  return ctx;
}
