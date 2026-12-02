import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Share2, Copy, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../ui/ToastProvider';
import { createMyShortlist } from '../../services/engagementApi';
import type { ProductItem } from '../../types/catalog';
import { Button, FormField, inputBaseClass } from '../ui/Primitives';

export const CreateShortlistModal: React.FC<{
  open: boolean;
  onClose: () => void;
  products: ProductItem[];
  defaultTitle?: string;
}> = ({ open, onClose, products, defaultTitle = 'Curated Project Shortlist' }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [title, setTitle] = useState(defaultTitle);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [createdShareCode, setCreatedShareCode] = useState<string | null>(null);

  if (!open) return null;

  const shareUrl =
    createdShareCode && typeof window !== 'undefined'
      ? `${window.location.origin}/s/${createdShareCode}`
      : createdShareCode
        ? `/s/${createdShareCode}`
        : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (products.length === 0) return;
    setSaving(true);
    try {
      const res = await createMyShortlist({
        title: title.trim(),
        notes: notes.trim(),
        isPublic: true,
        items: products.map((p) => ({
          productId: p._id,
          quantity: 1,
        })),
      });
      setCreatedShareCode(res.data.shareCode);
      showToast('Shareable project shortlist created', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create shortlist', 'error');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    showToast('Shortlist link copied to clipboard', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save shareable project shortlist"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border max-w-lg w-full p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-border pb-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
              Collaboration & Spec Sharing
            </p>
            <h3 className="font-display text-xl font-bold mt-0.5">
              Save as Shareable Shortlist
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="py-5 space-y-4 text-center">
            <Lock className="w-8 h-8 text-accent mx-auto" />
            <p className="text-sm text-muted-foreground">
              Sign in to generate permanent, shareable project shortlists linked to your account.
            </p>
            <div className="flex justify-center gap-2">
              <Link to="/login" onClick={onClose}>
                <Button variant="filled">Sign In</Button>
              </Link>
              <Link to="/register" onClick={onClose}>
                <Button variant="secondary">Create Account</Button>
              </Link>
            </div>
          </div>
        ) : createdShareCode ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-success">
              <CheckCircle2 className="w-5 h-5" />
              <span className="font-mono text-xs uppercase tracking-[0.1em]">
                Ready to share · Code {createdShareCode}
              </span>
            </div>
            <div className="flex gap-2">
              <input readOnly value={shareUrl} className={`${inputBaseClass} font-mono text-xs`} />
              <Button variant="secondary" onClick={() => void copyLink()}>
                <Copy className="w-4 h-4" /> Copy
              </Button>
            </div>
            <div className="flex justify-between pt-2">
              <Link to={`/s/${createdShareCode}`} onClick={onClose}>
                <Button variant="filled">Open Shared Board</Button>
              </Link>
              <Button variant="secondary" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs font-mono text-muted-foreground">
              Packaging {products.length} product(s) into a live public spec link.
            </p>
            <FormField label="Project / Shortlist Title *" htmlFor="sl-title">
              <input
                id="sl-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Studio Fit-Out Q3 2026"
                className={inputBaseClass}
              />
            </FormField>
            <FormField label="Notes for Client or Team" htmlFor="sl-notes">
              <textarea
                id="sl-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Include room allocation, finish preferences, or budget notes..."
                className="w-full bg-input border border-border p-3 text-sm text-foreground focus:outline-none focus:border-accent"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="filled" type="submit" loading={saving}>
                <Share2 className="w-4 h-4" /> Create Share Link
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
