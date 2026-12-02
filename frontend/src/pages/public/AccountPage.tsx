import React, { useState, useEffect } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Save,
  LogOut,
  Shield,
  X,
  Heart,
  GitCompareArrows,
  Bell,
  FileText,
  Share2,
  Copy,
  ExternalLink,
  LifeBuoy,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useCatalogPreferences } from '../../hooks/useCatalogPreferences';
import { useDevicePermissions } from '../../hooks/useDevicePermissions';
import { useToast } from '../../components/ui/ToastProvider';
import {
  fetchMyEnquiries,
  fetchMyAlerts,
  deleteMyAlert,
  fetchMyNotifications,
  markAllMyNotificationsRead,
  fetchMyShortlists,
  deleteMyShortlist,
  fetchMySupportTickets,
} from '../../services/engagementApi';
import { formatCurrency, formatDate, getCoverImage } from '../../utils/format';
import { AnimatedDeleteButton } from '../../components/ui/AnimatedDeleteButton';
import { Button, FormField, inputBaseClass, StatusBadge } from '../../components/ui/Primitives';

export const AccountPage: React.FC = () => {
  const { user, isLoading, updateProfile, deleteAccount, logout } = useAuth();
  const {
    wishlist,
    compareList,
    toggleWishlist,
    removeFromCompare,
    isSyncing,
  } = useCatalogPreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    statuses: permStatuses,
    openPrompt: openPermissionsModal,
    requestAllPermissions,
  } = useDevicePermissions();

  const { data: enquiriesRes } = useQuery({
    queryKey: ['my-enquiries', user?._id],
    queryFn: fetchMyEnquiries,
    enabled: Boolean(user),
  });
  const { data: alertsRes } = useQuery({
    queryKey: ['my-alerts', user?._id],
    queryFn: fetchMyAlerts,
    enabled: Boolean(user),
  });
  const { data: notificationsRes } = useQuery({
    queryKey: ['my-notifications', user?._id],
    queryFn: fetchMyNotifications,
    enabled: Boolean(user),
  });
  const { data: shortlistsRes } = useQuery({
    queryKey: ['my-shortlists', user?._id],
    queryFn: fetchMyShortlists,
    enabled: Boolean(user),
  });
  const { data: supportRes } = useQuery({
    queryKey: ['my-support-tickets', user?._id],
    queryFn: fetchMySupportTickets,
    enabled: Boolean(user),
  });

  const removeAlertMut = useMutation({
    mutationFn: (id: string) => deleteMyAlert(id),
    onSuccess: () => {
      showToast('Alert cancelled', 'info');
      void queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
    },
  });
  const markAllReadMut = useMutation({
    mutationFn: markAllMyNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });
  const removeShortlistMut = useMutation({
    mutationFn: (id: string) => deleteMyShortlist(id),
    onSuccess: () => {
      showToast('Shortlist removed', 'info');
      void queryClient.invalidateQueries({ queryKey: ['my-shortlists'] });
    },
  });

  const myEnquiries = enquiriesRes?.data ?? [];
  const myAlerts = alertsRes?.data ?? [];
  const myNotifications = notificationsRes?.data?.items ?? [];
  const myShortlists = shortlistsRes?.data ?? [];
  const myTickets = supportRes?.data ?? [];

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setUsername(user.username ?? '');
    setEmail(user.email);
    setPhone(user.phone ?? '');
    setBio(user.bio ?? '');
  }, [user]);

  if (isLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-20 flex justify-center">
        <div className="w-7 h-7 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: '/account' }} replace />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        ...(username.trim() ? { username: username.trim().toLowerCase() } : {}),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        bio: bio.trim(),
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Profile & User ID updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      await deleteAccount(deletePassword);
      showToast('Your account has been permanently deleted', 'info');
      navigate('/', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Deletion failed', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.15em] text-accent">
            Member Profile
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1">
            {user.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="text-xs font-mono text-muted-foreground">
              User ID: @{user.username || 'unset'}
            </span>
            <StatusBadge label={user.role} tone="accent" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role !== 'customer' && (
            <Link to="/admin/dashboard">
              <Button variant="secondary">
                <Shield className="w-4 h-4" /> Studio Workspace
              </Button>
            </Link>
          )}
          <Button variant="secondary" onClick={() => void handleLogout()}>
            <LogOut className="w-4 h-4" /> Sign Out
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 border border-border bg-card p-6 space-y-5"
        >
          <h2 className="font-display text-xl font-semibold border-b border-border pb-3">
            Identity & Profile Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="User ID (Editable Handle)"
              htmlFor="acc-username"
              helperText="Unique lowercase handle used for sign-in"
              required
            >
              <input
                id="acc-username"
                required
                minLength={3}
                maxLength={30}
                pattern="[a-z0-9._-]+"
                className={`${inputBaseClass} font-mono lowercase`}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
              />
            </FormField>

            <FormField label="Full Name" htmlFor="acc-name" required>
              <input
                id="acc-name"
                required
                minLength={2}
                className={inputBaseClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>

            <FormField label="Email Address" htmlFor="acc-email" required>
              <input
                id="acc-email"
                required
                type="email"
                className={inputBaseClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField label="Phone (Optional)" htmlFor="acc-phone">
              <input
                id="acc-phone"
                className={`${inputBaseClass} font-mono`}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Bio / Studio Note (Optional)" htmlFor="acc-bio">
            <textarea
              id="acc-bio"
              rows={2}
              className={`${inputBaseClass} min-h-[76px]`}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </FormField>

          <div className="pt-4 border-t border-border space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-[0.1em] text-muted-foreground">
              Change Password (Leave blank to keep current password)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Current Password" htmlFor="acc-curr-pw">
                <input
                  id="acc-curr-pw"
                  type="password"
                  className={inputBaseClass}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </FormField>
              <FormField label="New Password (8+ chars)" htmlFor="acc-new-pw">
                <input
                  id="acc-new-pw"
                  type="password"
                  minLength={8}
                  className={inputBaseClass}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          <Button type="submit" variant="filled" loading={saving}>
            <Save className="w-4 h-4" /> Save Profile Changes
          </Button>
        </form>

        <div className="lg:col-span-4 space-y-6">
          <div className="border border-border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Synced Across Devices</h2>
              {isSyncing && (
                <span className="text-[11px] font-mono text-accent">Syncing…</span>
              )}
            </div>
            <div className="space-y-2 text-sm font-mono">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Wishlist Items</span>
                <Link to="/wishlist" className="text-accent hover:underline">
                  {wishlist.length}
                </Link>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Compare Tray</span>
                <Link to="/compare" className="text-accent hover:underline">
                  {compareList.length} / 4
                </Link>
              </div>
            </div>
          </div>

          <div className="border border-danger/50 bg-card p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-danger">Danger Zone</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Permanently delete your user account and revoke all active sessions. This action
              cannot be undone.
            </p>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs font-mono text-danger uppercase tracking-[0.08em]">
                Delete My Account
              </span>
              <AnimatedDeleteButton
                label="Delete"
                ariaLabel="Delete My Account"
                onClick={() => setDeleteOpen(true)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Synced Account Wishlist & Compare Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4 border-t border-border">
        <div className="border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Heart className="w-4 h-4 text-accent" strokeWidth={1.5} />
              Your Synced Wishlist ({wishlist.length})
            </h2>
            <Link to="/wishlist" className="text-xs font-mono text-accent hover:underline">
              Open Full Wishlist →
            </Link>
          </div>
          {wishlist.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No saved products in your wishlist yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {wishlist.map((item) => {
                const img = getCoverImage(item.images);
                return (
                  <div key={item._id} className="py-3 flex items-center justify-between gap-3">
                    <Link
                      to={`/products/${item.slug}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <div className="w-12 h-12 bg-muted border border-border shrink-0 overflow-hidden">
                        {img && <img src={img} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate group-hover:text-accent">
                          {item.name}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {item.sku} · {formatCurrency(item.sellingPrice, item.currency)}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(item)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="text-xs font-mono text-danger hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-accent" strokeWidth={1.5} />
              Your Synced Compare Tray ({compareList.length}/4)
            </h2>
            <Link to="/compare" className="text-xs font-mono text-accent hover:underline">
              Compare Side by Side →
            </Link>
          </div>
          {compareList.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No products selected for comparison on this account yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {compareList.map((item) => {
                const img = getCoverImage(item.images);
                return (
                  <div key={item._id} className="py-3 flex items-center justify-between gap-3">
                    <Link
                      to={`/products/${item.slug}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <div className="w-12 h-12 bg-muted border border-border shrink-0 overflow-hidden">
                        {img && <img src={img} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate group-hover:text-accent">
                          {item.name}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {item.sku} · {formatCurrency(item.sellingPrice, item.currency)}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCompare(item._id)}
                      aria-label={`Remove ${item.name} from compare`}
                      className="text-xs font-mono text-danger hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Member Enquiries, Shortlists, Alerts & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4 border-t border-border">
        {/* Notifications & Price/Restock Alerts */}
        <div className="border border-border bg-card p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-accent" strokeWidth={1.5} />
              Stock & Price Alerts ({myAlerts.length})
            </h2>
            {myNotifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={() => markAllReadMut.mutate()}
                className="text-xs font-mono text-accent hover:underline"
              >
                Mark All Read
              </button>
            )}
          </div>

          {myNotifications.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-muted-foreground">
                Recent Triggered Updates
              </p>
              <div className="border border-border divide-y divide-border max-h-48 overflow-y-auto">
                {myNotifications.slice(0, 6).map((n) => (
                  <Link
                    key={n._id}
                    to={n.linkUrl || '/account'}
                    className={`block p-3 hover:bg-muted/30 ${n.isRead ? 'opacity-75' : 'border-l-2 border-accent'}`}
                  >
                    <p className="text-xs font-semibold">{n.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {myAlerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No active Restock or Price-Drop watches. Enable them on any product page.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {myAlerts.map((alert) => {
                const prod = typeof alert.productId === 'object' ? alert.productId : null;
                return (
                  <div key={alert._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={prod ? `/products/${prod.slug}` : '/catalog'}
                        className="text-sm font-medium hover:text-accent block truncate"
                      >
                        {prod?.name || 'Catalog Item'}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <StatusBadge
                          label={alert.alertType === 'back_in_stock' ? 'Back in Stock' : 'Price Drop'}
                          tone={alert.status === 'triggered' ? 'success' : 'accent'}
                        />
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {alert.status.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAlertMut.mutate(alert._id)}
                      className="text-xs font-mono text-danger hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Shareable Shortlists */}
        <div className="border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Share2 className="w-4 h-4 text-accent" strokeWidth={1.5} />
              Shareable Project Shortlists ({myShortlists.length})
            </h2>
            <Link to="/wishlist" className="text-xs font-mono text-accent hover:underline">
              Create from Wishlist →
            </Link>
          </div>
          {myShortlists.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Save your Wishlist or Compare Tray as a shareable project link for clients or teams.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {myShortlists.map((sl) => (
                <div key={sl._id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/s/${sl.shareCode}`}
                      className="text-sm font-medium hover:text-accent inline-flex items-center gap-1 truncate"
                    >
                      {sl.title} <ExternalLink className="w-3 h-3" />
                    </Link>
                    <p className="text-xs font-mono text-muted-foreground">
                      {sl.shareCode} · {sl.items.length} item(s) · {sl.viewCount} views
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(`${window.location.origin}/s/${sl.shareCode}`);
                        showToast('Share link copied', 'success');
                      }}
                      className="text-xs font-mono text-foreground hover:text-accent inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <AnimatedDeleteButton
                      size="sm"
                      label="Delete"
                      ariaLabel={`Delete shortlist ${sl.title}`}
                      onClick={() => removeShortlistMut.mutate(sl._id)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submitted Quote Requests */}
      <div className="border border-border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4 text-accent" strokeWidth={1.5} />
            My Quote Requests &amp; Enquiries ({myEnquiries.length})
          </h2>
        </div>
        {myEnquiries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven&apos;t submitted any formal quote requests yet. Use &quot;Request Formal Quote&quot; on any product, wishlist, or compare tray.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {myEnquiries.map((enq) => (
              <div key={enq._id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold">{enq.enquiryNumber}</span>
                    <StatusBadge
                      label={enq.status.toUpperCase()}
                      tone={
                        enq.status === 'quoted'
                          ? 'success'
                          : enq.status === 'contacted'
                            ? 'accent'
                            : enq.status === 'closed'
                              ? 'default'
                              : 'warning'
                      }
                    />
                    <span className="text-xs font-mono text-muted-foreground">
                      {formatDate(enq.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm">
                    {enq.items.map((i) => `${i.productName} (×${i.quantity})`).join(', ')}
                  </p>
                </div>
                {enq.quotedTotal !== null && (
                  <div className="font-mono text-right shrink-0">
                    <span className="text-[10px] uppercase text-muted-foreground block">
                      Studio Quote
                    </span>
                    <span className="text-sm font-bold text-success">
                      {formatCurrency(enq.quotedTotal)}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Support Tickets & Complaints */}
      <div className="border border-border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-accent" strokeWidth={1.5} />
            My Support Tickets &amp; Complaints ({myTickets.length})
          </h2>
          <Link to="/contact" className="text-xs font-mono text-accent hover:underline">
            Raise New Ticket →
          </Link>
        </div>
        {myTickets.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No support queries or complaints logged under this account yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {myTickets.map((tkt) => (
              <div key={tkt._id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-accent">
                      {tkt.ticketNumber}
                    </span>
                    <StatusBadge
                      label={tkt.status.toUpperCase()}
                      tone={
                        tkt.status === 'resolved'
                          ? 'success'
                          : tkt.status === 'investigating'
                            ? 'accent'
                            : tkt.status === 'closed'
                              ? 'default'
                              : 'warning'
                      }
                    />
                    {tkt.isComplaint && <StatusBadge label="Complaint" tone="danger" />}
                    <span className="text-xs font-mono text-muted-foreground uppercase">
                      {tkt.priority}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    {formatDate(tkt.createdAt)}
                  </span>
                </div>
                <p className="font-medium text-sm">{tkt.subject}</p>
                {tkt.productSku && (
                  <p className="text-xs font-mono text-muted-foreground">
                    SKU: {tkt.productSku}
                    {tkt.orderOrBatchRef ? ` · Ref: ${tkt.orderOrBatchRef}` : ''}
                  </p>
                )}
                {tkt.resolutionReply && (
                  <div className="border-l-2 border-accent pl-3 py-1 bg-muted/20">
                    <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-accent">
                      Official Resolution Reply
                    </p>
                    <p className="text-xs text-foreground/90 mt-0.5 whitespace-pre-line">
                      {tkt.resolutionReply}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Device & Browser Permissions */}
      <div className="border border-border bg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-accent" strokeWidth={1.5} />
            Device &amp; Browser Permissions
          </h2>
          <div className="flex flex-wrap gap-2">
            <StatusBadge
              label={`Notifications: ${permStatuses.notifications}`}
              tone={permStatuses.notifications === 'granted' ? 'success' : 'default'}
            />
            <StatusBadge
              label={`Camera: ${permStatuses.camera}`}
              tone={permStatuses.camera === 'granted' ? 'success' : 'default'}
            />
            <StatusBadge
              label={`Location: ${permStatuses.location}`}
              tone={permStatuses.location === 'granted' ? 'success' : 'default'}
            />
            <StatusBadge
              label={`Contacts: ${permStatuses.contacts}`}
              tone={permStatuses.contacts === 'granted' ? 'success' : 'default'}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={openPermissionsModal}>
            Manage Individual
          </Button>
          <Button
            variant="filled"
            size="sm"
            onClick={() => void requestAllPermissions()}
          >
            Enable All Permissions
          </Button>
        </div>
      </div>

      {/* Password-Confirmed Account Deletion Modal */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Account Deletion"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleDeleteAccount}
            className="bg-card border border-border max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-xl font-bold text-danger">Delete Account</h3>
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                aria-label="Cancel deletion"
                className="w-8 h-8 border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Enter your current password to permanently delete <strong className="text-foreground">{user.email}</strong>.
            </p>
            <FormField label="Current Password" required>
              <input
                type="password"
                required
                autoFocus
                className={inputBaseClass}
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={deleting}>
                Permanently Delete
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
