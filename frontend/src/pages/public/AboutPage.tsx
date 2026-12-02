import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export const AboutPage: React.FC = () => (
  <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
    <div className="border-b border-border pb-10 space-y-4">
      <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
        About CatalogX
      </p>
      <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-[-0.04em] max-w-3xl">
        Precision product intelligence meets editorial presentation.
      </h1>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
      <div className="md:col-span-5">
        <p className="font-editorial italic text-2xl text-muted-foreground">
          “Curate. Manage. Showcase.”
        </p>
      </div>
      <div className="md:col-span-7 space-y-5 text-base text-muted-foreground leading-relaxed">
        <p>
          CatalogX is engineered as a unified product catalogue platform connecting a public
          discovery storefront with an operational Admin Studio backed by persistent MongoDB
          Atlas storage and real-time aggregation pipelines.
        </p>
        <p>
          Every public listing strips internal cost structures and administrative controls while
          exposing technical specifications, variant availability, side-by-side comparison,
          scannable QR passports, and instant enquiry workflows.
        </p>
        <div className="pt-4">
          <Link to="/catalog" className="editorial-link">
            Explore the Catalogue <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </div>
  </div>
);
