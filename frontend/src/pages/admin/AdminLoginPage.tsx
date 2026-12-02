import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ThemeToggleButton } from '../../hooks/useTheme';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button, FormField, inputBaseClass } from '../../components/ui/Primitives';

const loginSchema = z.object({
  email: z.string().email('Enter a valid administrator email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;

export const AdminLoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const from =
    (location.state as { from?: string } | null)?.from || '/admin/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to authenticate with CatalogX API'
      );
    }
  };

  return (
    <div className="min-h-screen grain-surface bg-background flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-[1200px] w-full mx-auto relative z-10 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Public Catalogue
        </Link>
        <ThemeToggleButton />
      </div>

      <div className="max-w-md w-full mx-auto relative z-10 border border-border bg-card p-6 sm:p-8 space-y-6">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="pb-1">
            <BrandLogo size="sm" badge="STUDIO" />
          </div>
          <div className="flex items-center gap-2 text-accent text-xs font-mono uppercase tracking-[0.14em]">
            <Shield className="w-4 h-4" strokeWidth={1.5} />
            <span>Authorized Personnel</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">
            Studio Sign In
          </h1>
          <p className="text-sm text-muted-foreground">
            Protected workspace for catalog, inventory, pricing, and analytics governance.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="border border-danger bg-danger/10 p-3.5 text-sm text-danger"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            label="Email Address"
            htmlFor="login-email"
            error={errors.email?.message}
            required
          >
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className={inputBaseClass}
              {...register('email')}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="login-password"
            error={errors.password?.message}
            required
          >
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={inputBaseClass}
              {...register('password')}
            />
          </FormField>

          <Button
            type="submit"
            variant="filled"
            size="lg"
            loading={isSubmitting}
            className="w-full"
          >
            Sign In to Studio
          </Button>
        </form>

        <p className="text-xs font-mono text-muted-foreground border-t border-border pt-4">
          Protected workspace. Contact your organization administrator if you require access.
        </p>
      </div>

      <div className="max-w-[1200px] w-full mx-auto text-xs font-mono text-muted-foreground relative z-10">
        CatalogX · Curate. Manage. Showcase.
      </div>
    </div>
  );
};
