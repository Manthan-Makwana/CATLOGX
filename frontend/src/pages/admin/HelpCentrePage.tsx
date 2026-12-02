import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Primitives';

export const HelpCentrePage: React.FC = () => (
  <div className="space-y-8">
    <div className="border-b border-border pb-6">
      <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">Documentation</p>
      <h1 className="font-display text-3xl font-bold mt-1">Studio Help Centre</h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="border border-border bg-card p-6 space-y-3">
        <h2 className="font-display text-xl font-semibold">Quick Onboarding</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
          <li>Create categories and collections under the Catalogue sidebar section.</li>
          <li>Launch the 6-step Product Creation Wizard to add SKU, pricing, variants, and imagery.</li>
          <li>Review the Product Health Score (target 80+/100) before setting status to Published.</li>
          <li>Use Smart Insights and Inventory to keep stock thresholds accurate.</li>
          <li>Export PDF catalogues or download QR Passports for print distribution.</li>
        </ol>
        <div className="pt-2">
          <Link to="/admin/products/new">
            <Button variant="filled" size="sm">Launch Product Wizard</Button>
          </Link>
        </div>
      </div>

      <div className="border border-border bg-card p-6 space-y-3">
        <h2 className="font-display text-xl font-semibold">Role Permissions (RBAC)</h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>
            <span className="font-mono text-foreground">admin</span>: Full access across products,
            settings, user provisioning, Developer Centre, and permanent deletion.
          </li>
          <li>
            <span className="font-mono text-foreground">catalog_manager</span>: Create/edit/publish
            products, categories, collections, media, and bulk imports.
          </li>
          <li>
            <span className="font-mono text-foreground">inventory_manager</span>: View catalog and
            execute atomic stock adjustments & inventory reports.
          </li>
          <li>
            <span className="font-mono text-foreground">viewer</span>: Read-only inspection across
            analytics, products, inventory, and audit logs.
          </li>
        </ul>
        <p className="text-xs font-mono text-accent pt-2">
          Tip: Press Ctrl + K (or Cmd + K) anywhere in Admin Studio to open the Command Palette.
        </p>
      </div>
    </div>
  </div>
);
