import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, UserPlus } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { useAuth } from '../../hooks/useAuth';
import type { AuthUser, BusinessSettings, UserRole } from '../../types/catalog';
import { Button, FormField, inputBaseClass, StatusBadge } from '../../components/ui/Primitives';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [form, setForm] = useState<BusinessSettings>({
    businessName: 'CatalogX Studio',
    tagline: 'Curate. Manage. Showcase.',
    whatsappNumber: '919876543210',
    supportEmail: 'concierge@catalogx.studio',
    address: '',
    currency: 'INR',
    defaultLowStockThreshold: 5,
    businessLogoUrl: '',
    catalogueFooterNote: '',
    enablePublicEnquiry: true,
    enforcePublishHealthGate: false,
    minPublishHealthScore: 60,
    requireImageToPublish: false,
  });

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<UserRole>('catalog_manager');

  const { data: settingsRes } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<BusinessSettings>('/settings'),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<AuthUser[]>('/auth/users'),
    enabled: user?.role === 'admin',
  });

  useEffect(() => {
    if (settingsRes?.data) {
      setForm(settingsRes.data);
    }
  }, [settingsRes]);

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      apiRequest('/settings', {
        method: 'PATCH',
        body: {
          businessName: form.businessName,
          tagline: form.tagline,
          whatsappNumber: form.whatsappNumber,
          supportEmail: form.supportEmail,
          address: form.address,
          currency: form.currency,
          defaultLowStockThreshold: Number(form.defaultLowStockThreshold ?? 5),
          businessLogoUrl: form.businessLogoUrl,
          catalogueFooterNote: form.catalogueFooterNote,
          enablePublicEnquiry: form.enablePublicEnquiry,
          enforcePublishHealthGate: Boolean(form.enforcePublishHealthGate),
          minPublishHealthScore: Number(form.minPublishHealthScore ?? 60),
          requireImageToPublish: Boolean(form.requireImageToPublish),
        },
      }),
    onSuccess: async () => {
      showToast('Business settings saved', 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      await queryClient.invalidateQueries({ queryKey: ['public-settings'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  const createUserMutation = useMutation({
    mutationFn: () =>
      apiRequest('/auth/users', {
        method: 'POST',
        body: {
          name: staffName.trim(),
          email: staffEmail.trim(),
          password: staffPassword,
          role: staffRole,
        },
      }),
    onSuccess: async () => {
      showToast('Staff account created', 'success');
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Failed to add user', 'error'),
  });

  const users = usersRes?.data ?? [];

  return (
    <div className="space-y-10">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">Configuration</p>
        <h1 className="font-display text-3xl font-bold mt-1">Studio Settings & Access</h1>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSettingsMutation.mutate();
        }}
        className="border border-border bg-card p-6 space-y-5"
      >
        <h2 className="font-display text-xl font-semibold">Business & Enquiry Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Business Name">
            <input
              className={inputBaseClass}
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            />
          </FormField>
          <FormField label="Tagline">
            <input
              className={inputBaseClass}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </FormField>
          <FormField label="WhatsApp Enquiry Number (with country code)">
            <input
              className={`${inputBaseClass} font-mono`}
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
            />
          </FormField>
          <FormField label="Support Email">
            <input
              type="email"
              className={inputBaseClass}
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            />
          </FormField>
          <FormField label="Default Currency">
            <input
              className={`${inputBaseClass} font-mono uppercase`}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
            />
          </FormField>
          <FormField label="Default Low-Stock Threshold">
            <input
              type="number"
              min={0}
              className={`${inputBaseClass} font-mono`}
              value={form.defaultLowStockThreshold ?? 5}
              onChange={(e) =>
                setForm({ ...form, defaultLowStockThreshold: Number(e.target.value) })
              }
            />
          </FormField>
        </div>

        <FormField label="Studio Address">
          <input
            className={inputBaseClass}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </FormField>

        <FormField label="Catalogue PDF Footer Note">
          <input
            className={inputBaseClass}
            value={form.catalogueFooterNote}
            onChange={(e) => setForm({ ...form, catalogueFooterNote: e.target.value })}
          />
        </FormField>

        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={form.enablePublicEnquiry}
            onChange={(e) => setForm({ ...form, enablePublicEnquiry: e.target.checked })}
            className="accent-[#FF3D00]"
          />
          Enable WhatsApp enquiry button on public product pages
        </label>

        <div className="border-t border-border pt-4 space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            API Publish Readiness Gate
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={Boolean(form.enforcePublishHealthGate)}
                onChange={(e) =>
                  setForm({ ...form, enforcePublishHealthGate: e.target.checked })
                }
                className="accent-[#FF3D00]"
              />
              Enforce minimum Health Score before publishing
            </label>
            <FormField label="Minimum Required Health Score (0-100)">
              <input
                type="number"
                min={0}
                max={100}
                disabled={!form.enforcePublishHealthGate}
                className={`${inputBaseClass} font-mono`}
                value={form.minPublishHealthScore ?? 60}
                onChange={(e) =>
                  setForm({ ...form, minPublishHealthScore: Number(e.target.value) })
                }
              />
            </FormField>
          </div>
          <label className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              disabled={!form.enforcePublishHealthGate}
              checked={Boolean(form.requireImageToPublish)}
              onChange={(e) =>
                setForm({ ...form, requireImageToPublish: e.target.checked })
              }
              className="accent-[#FF3D00]"
            />
            Require at least 1 product image before publishing
          </label>
        </div>

        <Button
          type="submit"
          variant="filled"
          loading={saveSettingsMutation.isPending}
          disabled={user?.role !== 'admin'}
        >
          <Save className="w-4 h-4" /> Save Business Settings
        </Button>
      </form>

      {/* Staff Provisioning (Admin Only) */}
      {user?.role === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createUserMutation.mutate();
            }}
            className="lg:col-span-5 border border-border bg-card p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Provision Staff Account</h2>
            <FormField label="Full Name" required>
              <input
                required
                className={inputBaseClass}
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
              />
            </FormField>
            <FormField label="Email" required>
              <input
                required
                type="email"
                className={inputBaseClass}
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Temporary Password (min 8 chars)" required>
              <input
                required
                type="password"
                minLength={8}
                className={inputBaseClass}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
              />
            </FormField>
            <FormField label="Role">
              <select
                className={inputBaseClass}
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as UserRole)}
              >
                <option value="catalog_manager">Catalog Manager</option>
                <option value="inventory_manager">Inventory Manager</option>
                <option value="viewer">Viewer (Read Only)</option>
                <option value="admin">Administrator</option>
              </select>
            </FormField>
            <Button type="submit" variant="filled" loading={createUserMutation.isPending}>
              <UserPlus className="w-4 h-4" /> Create Staff Account
            </Button>
          </form>

          <div className="lg:col-span-7 border border-border bg-card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Studio Users ({users.length})</h2>
            <div className="divide-y divide-border">
              {users.map((u) => (
                <div key={u._id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs font-mono text-muted-foreground">{u.email}</p>
                  </div>
                  <StatusBadge label={u.role} tone={u.role === 'admin' ? 'accent' : 'default'} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
