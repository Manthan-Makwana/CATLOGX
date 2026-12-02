import React from 'react';
import { Settings2 } from 'lucide-react';
import { LegalDocumentLayout } from '../../components/legal/LegalDocumentLayout';
import {
  useCookieConsent,
  hasGlobalPrivacyControl,
} from '../../hooks/useCookieConsent';
import { Button } from '../../components/ui/Primitives';

export const CookiePolicyPage: React.FC = () => {
  const { consent, openModal } = useCookieConsent();
  const gpcDetected = hasGlobalPrivacyControl();

  return (
    <LegalDocumentLayout
      badge="ePrivacy Directive · GDPR · CCPA/CPRA"
      title="Cookie & Browser Storage Policy"
      effectiveDate="December 1, 2026"
      version="v2.0"
      summary="This Cookie & Browser Storage Policy explains exactly what first-party cookies, browser local storage entries, and privacy signals CatalogX uses across our web application, why each exists, and how you can exercise granular control."
    >
      <div className="border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-[0.1em] text-accent">
            Live Preference Status
          </p>
          <p className="text-sm text-muted-foreground">
            {gpcDetected
              ? 'Global Privacy Control (GPC) browser signal detected: optional analytics automatically disabled.'
              : consent
                ? `Strictly Necessary: Active · Functional Storage: ${consent.functional ? 'Enabled' : 'Disabled'} · Analytics: ${consent.analytics ? 'Enabled' : 'Disabled'}`
                : 'No preference saved yet (optional analytics remain paused until accepted).'}
          </p>
        </div>
        <Button variant="filled" onClick={openModal}>
          <Settings2 className="w-4 h-4" /> Manage Cookie Preferences
        </Button>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          1. Scope &amp; Technologies Covered
        </h2>
        <p className="text-muted-foreground">
          This Policy applies to all pages and portals of CatalogX. When we refer to
          &ldquo;cookies&rdquo;, we include both first-party HTTP cookies set by our API server and
          equivalent HTML5 browser `localStorage` keys used to maintain display preferences or
          consent records.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          2. Cookie Categorization (Granular Consent)
        </h2>
        <ul className="list-disc list-inside space-y-2 text-muted-foreground">
          <li>
            <strong className="text-foreground">Strictly Necessary (Essential):</strong> Required
            for secure authentication session rotation, rate-limit protection, and storing your
            privacy consent choices. These cannot be switched off without breaking sign-in.
          </li>
          <li>
            <strong className="text-foreground">Functional Storage:</strong> Remembers your
            Day/Night visual theme preference and temporary unauthenticated guest shortlists (which
            are automatically purged whenever a user logs in or logs out).
          </li>
          <li>
            <strong className="text-foreground">Catalog Engagement Analytics:</strong> Records
            anonymized product views, shares, and QR scans using one-way hashed session tokens so
            merchandising teams understand product demand. Controlled directly by your consent
            banner or GPC signal.
          </li>
          <li>
            <strong className="text-foreground">
              Targeting / Third-Party Advertising Cookies:
            </strong>{' '}
            <strong className="text-foreground">None deployed.</strong> CatalogX does not load
            cross-site ad pixels, social tracking beacons, or third-party retargeting scripts.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          3. First-Party vs. Third-Party Cookie Inventory
        </h2>
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                <th className="p-3">Identifier</th>
                <th className="p-3">Mechanism</th>
                <th className="p-3">Party</th>
                <th className="p-3">Category</th>
                <th className="p-3">Lifespan</th>
                <th className="p-3">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted-foreground">
              <tr>
                <td className="p-3 font-mono text-foreground">catalogx_refresh</td>
                <td className="p-3">HttpOnly Secure Cookie</td>
                <td className="p-3">First-Party</td>
                <td className="p-3">Strictly Necessary</td>
                <td className="p-3">7 days (revoked on logout)</td>
                <td className="p-3">Encrypted rotating session token for member &amp; studio auth</td>
              </tr>
              <tr>
                <td className="p-3 font-mono text-foreground">catalogx_cookie_consent_v1</td>
                <td className="p-3">localStorage</td>
                <td className="p-3">First-Party</td>
                <td className="p-3">Strictly Necessary</td>
                <td className="p-3">Persistent until cleared</td>
                <td className="p-3">Stores your consent flags, version &amp; timestamp</td>
              </tr>
              <tr>
                <td className="p-3 font-mono text-foreground">catalogx_theme</td>
                <td className="p-3">localStorage</td>
                <td className="p-3">First-Party</td>
                <td className="p-3">Functional</td>
                <td className="p-3">Persistent until cleared</td>
                <td className="p-3">Preserves Day (light) or Night (dark) visual mode</td>
              </tr>
              <tr>
                <td className="p-3 font-mono text-foreground">catalogx_guest_*</td>
                <td className="p-3">localStorage</td>
                <td className="p-3">First-Party</td>
                <td className="p-3">Functional</td>
                <td className="p-3">Cleared on login &amp; logout</td>
                <td className="p-3">Temporary shortlist for unauthenticated guests only</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          4. Global Privacy Control (GPC) &amp; Opt-Out Signals
        </h2>
        <p className="text-muted-foreground">
          In compliance with California (CPRA), Colorado, and international privacy standards,
          CatalogX automatically reads your browser&apos;s{' '}
          <code className="font-mono text-foreground">navigator.globalPrivacyControl</code> signal.
          When GPC is enabled in your browser, optional engagement analytics tracking is suppressed
          automatically regardless of prior consent banners.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          5. Managing Cookies in Your Web Browser
        </h2>
        <p className="text-muted-foreground">
          You may withdraw consent anytime via the <strong className="text-foreground">Cookie Settings</strong>{' '}
          button in the footer or manage cookies directly through your browser:
        </p>
        <ul className="list-disc list-inside space-y-1.5 text-muted-foreground">
          <li>
            <strong className="text-foreground">Google Chrome:</strong> Settings &rarr; Privacy and
            security &rarr; Third-party cookies / Site data.
          </li>
          <li>
            <strong className="text-foreground">Apple Safari:</strong> Settings &rarr; Privacy
            &rarr; Manage Website Data.
          </li>
          <li>
            <strong className="text-foreground">Mozilla Firefox:</strong> Settings &rarr; Privacy
            &amp; Security &rarr; Cookies and Site Data.
          </li>
          <li>
            <strong className="text-foreground">Microsoft Edge:</strong> Settings &rarr; Cookies
            and site permissions &rarr; Manage and delete cookies.
          </li>
        </ul>
      </section>
    </LegalDocumentLayout>
  );
};
