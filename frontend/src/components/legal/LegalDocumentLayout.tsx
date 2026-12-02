import React from 'react';
import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { fetchPublicSettings } from '../../services/catalogApi';
import { Button } from '../ui/Primitives';

interface LegalDocumentLayoutProps {
  badge: string;
  title: string;
  effectiveDate: string;
  version?: string;
  summary: string;
  children: React.ReactNode;
}

export const LegalDocumentLayout: React.FC<LegalDocumentLayoutProps> = ({
  badge,
  title,
  effectiveDate,
  version = 'v2.0',
  summary,
  children,
}) => {
  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });
  const settings = data?.data;
  const entityName = settings?.businessName || 'CatalogX Studio';

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `px-3.5 py-2 border text-xs font-mono uppercase tracking-[0.08em] transition-colors ${
      isActive
        ? 'border-accent bg-accent text-accent-foreground font-semibold'
        : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground'
    }`;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div className="border-b border-border pb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
            {badge}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-muted-foreground">
            <span>
              Version {version} · Effective {effectiveDate} · Entity: {entityName}
            </span>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </div>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.04em]">
          {title}
        </h1>
        <p className="text-base text-muted-foreground max-w-3xl leading-relaxed">{summary}</p>

        <nav aria-label="Legal documents" className="flex flex-wrap gap-2 pt-3">
          <NavLink to="/legal/terms" className={tabClass}>
            Terms &amp; Conditions
          </NavLink>
          <NavLink to="/legal/privacy" className={tabClass}>
            Privacy Policy
          </NavLink>
          <NavLink to="/legal/cookies" className={tabClass}>
            Cookie Policy
          </NavLink>
          <NavLink to="/legal/acceptable-use" className={tabClass}>
            Acceptable Use
          </NavLink>
        </nav>
      </div>

      <article className="max-w-4xl space-y-10 text-sm sm:text-base text-foreground/90 leading-relaxed">
        {children}
      </article>
    </div>
  );
};
