import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import type { UserRole } from '../../types/catalog';
import { Button } from '../ui/Primitives';

const STAFF_ROLES: UserRole[] = [
  'admin',
  'catalog_manager',
  'inventory_manager',
  'viewer',
];

export const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}> = ({ children, allowedRoles }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono uppercase tracking-[0.15em] text-muted-foreground">
            Verifying Session
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const permitted = allowedRoles ?? STAFF_ROLES;
  if (!permitted.includes(user.role)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-xs font-mono uppercase tracking-[0.15em] text-danger">403 Forbidden</p>
        <h1 className="font-display text-3xl font-bold">Restricted Workspace</h1>
        <p className="text-sm text-muted-foreground max-w-md">
          Your account (<span className="font-mono text-foreground">{user.role}</span>) does not
          have permission to access this workspace.
        </p>
        <Link to={user.role === 'customer' ? '/catalog' : '/admin/dashboard'}>
          <Button variant="secondary">
            {user.role === 'customer' ? 'Return to Catalogue' : 'Return to Dashboard'}
          </Button>
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
