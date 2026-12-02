import React, { useState } from 'react';
import { Bell, Camera, MapPin, Users, X, ShieldCheck, CheckCircle2 } from 'lucide-react';
import {
  useDevicePermissions,
  type BrowserPermissionState,
} from '../../hooks/useDevicePermissions';
import { useToast } from '../ui/ToastProvider';
import { Button, StatusBadge } from '../ui/Primitives';

function permissionTone(state: BrowserPermissionState) {
  if (state === 'granted') return 'success';
  if (state === 'denied') return 'danger';
  if (state === 'unsupported') return 'default';
  return 'warning';
}

export const DevicePermissionsManager: React.FC = () => {
  const {
    statuses,
    promptOpen,
    closePrompt,
    detectedLocation,
    requestNotificationPermission,
    requestCameraPermission,
    requestLocationPermission,
    requestContactsAccess,
    requestAllPermissions,
  } = useDevicePermissions();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  if (!promptOpen) return null;

  const handleEnableAll = async () => {
    setBusy(true);
    try {
      await requestAllPermissions();
      showToast('Device permission preferences updated', 'success');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Browser & Device Permissions Setup"
      className="fixed inset-0 z-[65] bg-black/80 flex items-center justify-center p-4"
    >
      <div className="bg-card border border-border max-w-xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-border pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-accent">
              <ShieldCheck className="w-4 h-4" />
              <span>Interactive Browser Permissions</span>
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">
              Enable Device Features
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Allow browser permissions for live restock/price alerts, QR camera scanning, localized delivery ETA, and quick contact autofill.
            </p>
          </div>
          <button
            type="button"
            onClick={closePrompt}
            aria-label="Close permissions dialog"
            className="w-9 h-9 border border-border flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {/* Notifications */}
          <div className="border border-border p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Push Notifications</span>
                  <StatusBadge
                    label={statuses.notifications.toUpperCase()}
                    tone={permissionTone(statuses.notifications)}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Instant desktop alerts for Back-in-Stock, Price Drops, Quotes, and Support replies.
                </p>
              </div>
            </div>
            <Button
              variant={statuses.notifications === 'granted' ? 'secondary' : 'filled'}
              size="sm"
              onClick={() => void requestNotificationPermission()}
            >
              {statuses.notifications === 'granted' ? 'Allowed' : 'Allow'}
            </Button>
          </div>

          {/* Camera */}
          <div className="border border-border p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Camera className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Camera Access</span>
                  <StatusBadge
                    label={statuses.camera.toUpperCase()}
                    tone={permissionTone(statuses.camera)}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Scan Product QR Passports and attach live product inspection photos.
                </p>
              </div>
            </div>
            <Button
              variant={statuses.camera === 'granted' ? 'secondary' : 'filled'}
              size="sm"
              onClick={() => void requestCameraPermission()}
            >
              {statuses.camera === 'granted' ? 'Allowed' : 'Allow'}
            </Button>
          </div>

          {/* Location */}
          <div className="border border-border p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Location Access</span>
                  <StatusBadge
                    label={statuses.location.toUpperCase()}
                    tone={permissionTone(statuses.location)}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {detectedLocation
                    ? `Approx ${detectedLocation.distanceKm} km from studio · Est. ${detectedLocation.estimatedDays}`
                    : 'Calculate delivery lead times and distance to our Gondal studio.'}
                </p>
              </div>
            </div>
            <Button
              variant={statuses.location === 'granted' ? 'secondary' : 'filled'}
              size="sm"
              onClick={() => void requestLocationPermission()}
            >
              {statuses.location === 'granted' ? 'Allowed' : 'Allow'}
            </Button>
          </div>

          {/* Contacts */}
          <div className="border border-border p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Contacts Picker</span>
                  <StatusBadge
                    label={statuses.contacts.toUpperCase()}
                    tone={permissionTone(statuses.contacts)}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Auto-fill Name, Email &amp; Phone from device contacts (supported mobile browsers).
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void requestContactsAccess().then((res) => {
                  if (!res.supported) {
                    showToast(
                      'Contacts Picker API is available on supported Android/mobile Chrome browsers',
                      'info'
                    );
                  }
                });
              }}
            >
              {statuses.contacts === 'unsupported' ? 'Mobile Only' : 'Access'}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-border">
          <Button variant="secondary" onClick={closePrompt}>
            Ask Later
          </Button>
          <Button variant="filled" loading={busy} onClick={() => void handleEnableAll()}>
            <CheckCircle2 className="w-4 h-4" /> Enable All Permissions
          </Button>
        </div>
      </div>
    </div>
  );
};
