import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicSettings } from '../../services/catalogApi';
import { LegalDocumentLayout } from '../../components/legal/LegalDocumentLayout';

export const TermsOfServicePage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });
  const s = data?.data;
  const company = s?.businessName || 'CatalogX Studio';
  const email = s?.supportEmail || 'concierge@catalogx.studio';
  const address =
    s?.address && s.address !== '42 Design District, Bengaluru 560001, India'
      ? s.address
      : 'Raghunandan Infotech, Gondal 360311, India';

  return (
    <LegalDocumentLayout
      badge="Master Legal Agreement · Global Terms of Use"
      title="Terms & Conditions of Use"
      effectiveDate="December 1, 2026"
      version="v2.0"
      summary={`These Terms & Conditions ("Terms") constitute a legally binding agreement between you ("User", "Member", or "Customer Organization") and ${company} ("Company", "we", "us") governing your access to and use of the CatalogX web storefront, member account portals, downloadable digital dossiers, QR Passports, and RESTful application interfaces (collectively, the "Platform").`}
    >
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          1. Acceptance of Terms &amp; Authority to Contract
        </h2>
        <p className="text-muted-foreground">
          By accessing, browsing, creating a Member Account, downloading a PDF catalogue, scanning a
          Product QR Passport, or initiating an enquiry through the Platform, you confirm that you
          have read, understood, and agree to be bound by these Terms, as well as our{' '}
          <Link to="/legal/privacy" className="text-accent underline">
            Global Privacy Policy
          </Link>
          ,{' '}
          <Link to="/legal/cookies" className="text-accent underline">
            Cookie &amp; Storage Policy
          </Link>
          , and{' '}
          <Link to="/legal/acceptable-use" className="text-accent underline">
            Acceptable Use Policy
          </Link>{' '}
          (each incorporated herein by reference).
        </p>
        <p className="text-muted-foreground">
          If you access or use the Platform on behalf of a corporation, partnership, architectural
          practice, or other legal entity, you represent and warrant that you have full legal
          authority to bind that entity to these Terms. If you do not agree, you must cease using
          the Platform immediately.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">2. Key Definitions</h2>
        <ul className="list-disc list-inside space-y-1.5 text-muted-foreground">
          <li>
            <strong className="text-foreground">&ldquo;Catalogue Content&rdquo;</strong> means all
            product records, SKUs, variant matrices, technical specifications, pricing figures,
            images, collections, QR Passports, and PDF lookbooks published on the Platform.
          </li>
          <li>
            <strong className="text-foreground">&ldquo;Member Account&rdquo;</strong> means a
            registered public user profile carrying the `customer` role for saving wishlists,
            comparisons, and viewing history across devices.
          </li>
          <li>
            <strong className="text-foreground">&ldquo;User ID&rdquo;</strong> means the unique,
            editable alphanumeric handle (`username`) chosen by a Member for identification and
            authentication.
          </li>
          <li>
            <strong className="text-foreground">&ldquo;Authorized Personnel&rdquo;</strong> means
            internal administrators, catalog managers, inventory managers, and viewers expressly
            provisioned by {company} to govern Catalogue Content.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          3. Eligibility, Member Accounts &amp; Editable User IDs
        </h2>
        <p className="text-muted-foreground">
          You must be at least 18 years of age (or the age of legal majority in your jurisdiction)
          to register a Member Account. When registering, you agree to supply truthful, accurate,
          and complete information. Your editable User ID (`username`) must not impersonate any
          third party, infringe trademarks, or contain deceptive or offensive language.
        </p>
        <p className="text-muted-foreground">
          You are solely responsible for safeguarding your account password and all activities
          occurring under your User ID or email session. You must notify{' '}
          <span className="font-mono text-foreground">{email}</span> immediately upon suspecting
          unauthorized session access or credential compromise.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          4. Role Separation &amp; Administrative Boundaries
        </h2>
        <p className="text-muted-foreground">
          The Platform enforces strict role-based access control (RBAC). Public registration grants
          strictly standard Member (`customer`) privileges and never grants access to internal
          pricing costs, supplier metrics, inventory ledgers, audit logs, or administrative APIs.
          Any attempt to probe, escalate, or circumvent RBAC boundaries constitutes a material
          breach of these Terms and our Acceptable Use Policy.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          5. Non-Transactional Nature, Pricing &amp; Product Availability Disclaimer
        </h2>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Invitation to Enquire Only:</strong> CatalogX is an
          intelligent product discovery, technical specification, and catalogue showcase platform.
          It does <strong className="text-foreground">not</strong> process financial payments,
          issue binding invoices, or form purchase contracts online. Displayed Maximum Retail Prices
          (MRP), Selling Prices, discount percentages, tax rates, and stock availability badges
          are provided strictly for informational and procurement-evaluation purposes and do not
          constitute a legally binding offer for sale.
        </p>
        <p className="text-muted-foreground">
          {company} reserves the right to correct typographical errors, update SKU pricing, adjust
          variant stock counts, or discontinue or archive any listed product at any time without
          liability. Binding commercial terms, applicable taxes (GST/VAT/duties), shipping, and
          warranties are governed exclusively by separate written quotations or commercial invoices.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          6. External Enquiries &amp; Third-Party Communications
        </h2>
        <p className="text-muted-foreground">
          When you select &ldquo;Enquire on WhatsApp&rdquo; or email links, the Platform generates
          a pre-filled message containing the selected product name, variant, SKU, and public URL
          and hands off communication to third-party messaging providers. Recording an outbound
          enquiry click in our analytics does not guarantee inventory reservation or order
          acceptance. Third-party platforms are governed by their own independent legal agreements.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          7. Intellectual Property Rights &amp; Limited License
        </h2>
        <p className="text-muted-foreground">
          All right, title, and interest in and to the Platform—including its software source code,
          API schemas, UI/UX design system, typography arrangements, trademarks, logos, product
          photography, technical datasheets, QR Passport formats, and PDF catalogue layouts—are
          owned by {company} or its licensors and protected by international copyright, trademark,
          and trade secret laws.
        </p>
        <p className="text-muted-foreground">
          Subject to your compliance with these Terms, we grant you a limited, non-exclusive,
          non-transferable, revocable license to view, compare, download PDF specification sheets,
          and share public product links solely for personal evaluation or legitimate commercial
          sourcing.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          8. Platform Telemetry &amp; Aggregated Analytics Rights
        </h2>
        <p className="text-muted-foreground">
          Subject to your consent choices under our Cookie Policy, {company} may collect and
          compile anonymized, aggregated statistics regarding product views, search terms, and
          zero-result catalog queries to improve inventory availability and Platform performance.
          Such aggregated datasets do not identify individual natural persons.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          9. Account Suspension, Termination &amp; Self-Service Deletion
        </h2>
        <p className="text-muted-foreground">
          You may terminate your Member Account at any time via the self-service &ldquo;Delete My
          Account&rdquo; control in <Link to="/account" className="text-accent underline">/account</Link>{' '}
          upon confirming your password. Upon deletion, all active refresh sessions are revoked and
          your personal profile and synced Wishlist/Compare records are permanently removed.
        </p>
        <p className="text-muted-foreground">
          {company} reserves the right to suspend or terminate any account immediately, without
          prior notice, if we reasonably determine you have violated these Terms, breached our
          Acceptable Use Policy, engaged in automated scraping, or posed a security risk.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          10. Service Availability &amp; Changes to Platform
        </h2>
        <p className="text-muted-foreground">
          While we engineer the Platform for high availability, we do not warrant uninterrupted,
          error-free operation. We may perform scheduled maintenance, apply security patches,
          modify API endpoints, or deprecate non-essential features at our discretion.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">11. Disclaimer of Warranties</h2>
        <p className="text-muted-foreground">
          TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE PLATFORM AND ALL CATALOGUE CONTENT
          ARE PROVIDED &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE,&rdquo; WITH ALL FAULTS AND
          WITHOUT WARRANTY OF ANY KIND. {company.toUpperCase()} EXPRESSLY DISCLAIMS ALL IMPLIED
          WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, ACCURACY, AND
          NON-INFRINGEMENT. SOME JURISDICTIONS DO NOT ALLOW EXCLUSIONS OF IMPLIED WARRANTIES, SO
          CERTAIN LIMITATIONS MAY NOT APPLY TO YOU.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">12. Limitation of Liability</h2>
        <p className="text-muted-foreground">
          TO THE FULLEST EXTENT PERMITTED BY LAW, NEITHER {company.toUpperCase()} NOR ITS
          OFFICERS, EMPLOYEES, AFFILIATES, OR INFRASTRUCTURE PROVIDERS SHALL BE LIABLE FOR ANY
          INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, INCLUDING
          LOSS OF PROFITS, REVENUE, DATA, OR BUSINESS OPPORTUNITY, ARISING OUT OF OR RELATED TO
          YOUR USE OF THE PLATFORM, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. OUR TOTAL
          AGGREGATE LIABILITY FOR ANY CLAIM ARISING UNDER THESE TERMS SHALL NOT EXCEED ONE HUNDRED
          US DOLLARS (USD \$100) OR THE EQUIVALENT IN LOCAL CURRENCY (INR ₹8,500), EXCEPT WHERE
          LIABILITY CANNOT BE LAWFULLY LIMITED (SUCH AS GROSS NEGLIGENCE, FRAUD, OR WILLFUL
          MISCONDUCT).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">13. Indemnification &amp; Force Majeure</h2>
        <p className="text-muted-foreground">
          You agree to defend, indemnify, and hold harmless {company} and its affiliates from any
          third-party claims, damages, fines, and reasonable legal fees arising from your misuse of
          the Platform, violation of applicable laws, or breach of these Terms. Neither party
          shall be liable for delays or failures caused by events beyond reasonable control,
          including natural disasters, cloud provider outages, acts of government, cyberattacks, or
          telecommunications failures.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          14. Export Compliance, Governing Law &amp; Dispute Resolution
        </h2>
        <p className="text-muted-foreground">
          You agree to comply with all applicable international export control and trade sanctions
          laws when accessing the Platform or exporting technical data. Subject to mandatory
          consumer protection laws in your country of residence, these Terms are governed by the
          laws of India, with exclusive venue in the competent courts of Gondal / Rajkot, Gujarat.
          Before initiating formal proceedings, the parties agree to attempt good-faith informal
          resolution for thirty (30) days by emailing{' '}
          <span className="font-mono text-foreground">{email}</span>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          15. Severability, Assignment, Entire Agreement &amp; Notices
        </h2>
        <p className="text-muted-foreground">
          If any provision of these Terms is held unenforceable, the remaining provisions remain in
          full force. You may not assign your rights under these Terms without our written consent;
          we may assign our rights in connection with a merger, acquisition, or corporate
          reorganization. These Terms, together with the incorporated policies above, constitute
          the entire agreement between you and {company}. Official legal notices may be sent to{' '}
          <span className="font-mono text-foreground">{email}</span> or {address}.
        </p>
      </section>
    </LegalDocumentLayout>
  );
};
