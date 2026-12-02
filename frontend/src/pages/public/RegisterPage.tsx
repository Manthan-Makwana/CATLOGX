import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus, ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/ui/ToastProvider';
import { Button, FormField, inputBaseClass } from '../../components/ui/Primitives';

const schema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'User ID must be at least 3 characters')
    .max(30, 'User ID cannot exceed 30 characters')
    .regex(/^[a-z0-9._-]+$/, 'Lowercase letters, numbers, dots, underscores, or hyphens only'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type Values = z.infer<typeof schema>;

export const RegisterPage: React.FC = () => {
  const { register: registerAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      await registerAccount(values);
      showToast('Account created successfully', 'success');
      navigate('/account', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="max-w-md mx-auto border border-border bg-card p-6 sm:p-8 space-y-6">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex items-center gap-2 text-accent text-xs font-mono uppercase tracking-[0.14em]">
            <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            <span>Create Member Profile</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">Register</h1>
          <p className="text-sm text-muted-foreground">
            Choose a unique User ID (editable anytime from your profile) to save preferences and
            enquiries.
          </p>
        </div>

        {serverError && (
          <div role="alert" className="border border-danger bg-danger/10 p-3.5 text-sm text-danger">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Full Name" htmlFor="reg-name" error={errors.name?.message} required>
            <input id="reg-name" className={inputBaseClass} {...register('name')} />
          </FormField>

          <FormField
            label="User ID (Editable Handle)"
            htmlFor="reg-username"
            error={errors.username?.message}
            helperText="3-30 lowercase characters: a-z, 0-9, ., _, -"
            required
          >
            <input
              id="reg-username"
              placeholder="e.g. aarav_design"
              className={`${inputBaseClass} font-mono lowercase`}
              {...register('username')}
            />
          </FormField>

          <FormField label="Email Address" htmlFor="reg-email" error={errors.email?.message} required>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className={inputBaseClass}
              {...register('email')}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="reg-password"
            error={errors.password?.message}
            helperText="Minimum 8 characters"
            required
          >
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              className={inputBaseClass}
              {...register('password')}
            />
          </FormField>

          <p className="text-xs text-muted-foreground leading-relaxed">
            By creating an account, you agree to our{' '}
            <Link to="/legal/terms" className="text-foreground underline hover:text-accent">
              Terms &amp; Conditions
            </Link>
            ,{' '}
            <Link to="/legal/privacy" className="text-foreground underline hover:text-accent">
              Privacy Policy
            </Link>
            , and{' '}
            <Link to="/legal/cookies" className="text-foreground underline hover:text-accent">
              Cookie Policy
            </Link>
            .
          </p>

          <Button type="submit" variant="filled" size="lg" loading={isSubmitting} className="w-full">
            Create Account
          </Button>
        </form>

        <div className="border-t border-border pt-4 flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">Already have an account?</span>
          <Link to="/login" className="text-accent hover:underline inline-flex items-center gap-1">
            Sign In <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
