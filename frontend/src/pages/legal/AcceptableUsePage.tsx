import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicSettings } from '../../services/catalogApi';
import { LegalDocumentLayout } from '../../components/legal/LegalDocumentLayout';

export const AcceptableUsePage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });
  const email = data?.data?.supportEmail || 'concierge@catalogx.studio';

  return (
    <LegalDocumentLayout
      badge="Enterprise Security & Compliance · AUP"
      title="Acceptable Use & API Security Policy"
      effectiveDate="December 1, 2026"
      version="v2.0"
      summary="This Acceptable Use Policy (AUP) establishes mandatory security, technical, and ethical boundaries governing all visitors, registered Members, and API integrations interacting with CatalogX."
    >
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">1. Scope &amp; Incorporation</h2>
        <p className="text-muted-foreground">
          This AUP is incorporated into and forms part of our Terms &amp; Conditions. It applies
          to all interactions with the CatalogX storefront, authentication endpoints, search
          interfaces, QR Passports, and downloadable media assets.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          2. Prohibited Network &amp; Application Conduct
        </h2>
        <ul className="list-disc list-inside space-y-2 text-muted-foreground">
          <li>
            <strong className="text-foreground">Unauthorized Access &amp; RBAC Probing:</strong>{' '}
            Attempting to access administrative routes (`/admin/*`), escalate a `customer` role to
            staff roles, enumerate ObjectIds, or bypass authentication cookies or JWT validation.
          </li>
          <li>
            <strong className="text-foreground">Injection &amp; Malicious Payloads:</strong>{' '}
            Submitting NoSQL query operators (`$` keys, `__proto__`), cross-site scripting (XSS)
            payloads, oversized request bodies, or unsupported executable files disguised as images
            or spreadsheets.
          </li>
          <li>
            <strong className="text-foreground">Denial of Service &amp; Brute Force:</strong>{' '}
            Launching automated credential stuffing, flooding `/api/v1/auth/login` or
            `/api/v1/public/events`, or attempting to circumvent Express rate-limit windows.
          </li>
          <li>
            <strong className="text-foreground">
              Automated Scraping &amp; AI/LLM Harvesting:
            </strong>{' '}
            Deploying bots, crawlers, or headless scripts to bulk-extract SKU catalogs, pricing
            matrices, product photography, or technical specifications beyond standard paginated
            browsing (`limit &le; 100`), or using extracted Catalogue Content to train competing
            machine-learning or generative AI models without written authorization.
          </li>
          <li>
            <strong className="text-foreground">Identity Misrepresentation:</strong> Registering
            deceptive User IDs (`username`), impersonating brand manufacturers, or submitting fake
            WhatsApp enquiries.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          3. System Monitoring &amp; Security Logging
        </h2>
        <p className="text-muted-foreground">
          We reserve the right to monitor API traffic patterns, enforce dynamic rate limits, and
          maintain immutable security audit logs for authentication attempts, profile edits,
          account deletions, and administrative mutations to preserve platform integrity.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          4. Enforcement, Immediate Suspension &amp; Cooperation
        </h2>
        <p className="text-muted-foreground">
          Suspected violations of this AUP may result in immediate IP throttling, revocation of
          active refresh sessions, suspension or permanent termination of the offending Member
          Account without prior notice, and reporting to law enforcement authorities where required
          by law.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">5. Abuse &amp; Vulnerability Reporting</h2>
        <p className="text-muted-foreground">
          If you discover a security vulnerability or witness abuse of the Platform, please report
          it responsibly to <span className="font-mono text-foreground">{email}</span> with
          reproduction details so our engineering team can remediate promptly.
        </p>
      </section>
    </LegalDocumentLayout>
  );
};
