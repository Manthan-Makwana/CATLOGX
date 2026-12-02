import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogIn, ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button, FormField, inputBaseClass } from '../../components/ui/Primitives';

const schema = z.object({
  identifier: z.string().trim().min(3, 'Enter your Email or User ID'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type Values = z.infer<typeof schema>;

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from || '/account';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      const signedIn = await login(values.identifier, values.password);
      if (signedIn.role !== 'customer' && from === '/account') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="max-w-md mx-auto border border-border bg-card p-6 sm:p-8 space-y-6">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex items-center gap-2 text-accent text-xs font-mono uppercase tracking-[0.14em]">
            <LogIn className="w-4 h-4" strokeWidth={1.5} />
            <span>CatalogX Account</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">Sign In</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your Email address or editable User ID to manage your profile and
            catalogue preferences.
          </p>
        </div>

        {serverError && (
          <div role="alert" className="border border-danger bg-danger/10 p-3.5 text-sm text-danger">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            label="Email or User ID"
            htmlFor="member-identifier"
            error={errors.identifier?.message}
            required
          >
            <input
              id="member-identifier"
              type="text"
              autoComplete="username"
              placeholder="name@example.com or user_id"
              className={inputBaseClass}
              {...register('identifier')}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="member-password"
            error={errors.password?.message}
            required
          >
            <input
              id="member-password"
              type="password"
              autoComplete="current-password"
              className={inputBaseClass}
              {...register('password')}
            />
          </FormField>

          <Button type="submit" variant="filled" size="lg" loading={isSubmitting} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="border-t border-border pt-4 flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">New to CatalogX?</span>
          <Link to="/register" className="text-accent hover:underline inline-flex items-center gap-1">
            Create Account <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
