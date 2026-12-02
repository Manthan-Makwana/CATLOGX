import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Primitives';

export const NotFoundPage: React.FC = () => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center space-y-5">
    <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">Error 404</p>
    <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-[-0.04em]">
      Page Not Found
    </h1>
    <p className="text-sm text-muted-foreground max-w-md">
      The requested route does not exist in the public catalogue or administration studio.
    </p>
    <div className="flex flex-wrap gap-3 pt-2">
      <Link to="/">
        <Button variant="filled">Go Home</Button>
      </Link>
      <Link to="/catalog">
        <Button variant="secondary">Browse Catalogue</Button>
      </Link>
    </div>
  </div>
);
