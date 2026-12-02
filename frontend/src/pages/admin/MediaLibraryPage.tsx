import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Link2, Trash2, Copy, AlertCircle } from 'lucide-react';
import { apiRequest, API_BASE_URL, getAccessToken } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { Button, FormField, inputBaseClass, EmptyState } from '../../components/ui/Primitives';

interface MediaAssetItem {
  _id: string;
  url: string;
  thumbnailUrl: string;
  provider: 'cloudinary' | 'external_url';
  filename: string;
  mimeType: string;
  alt?: string;
  createdAt: string;
}

export const MediaLibraryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [urlInput, setUrlInput] = useState('');
  const [altInput, setAltInput] = useState('');
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-media'],
    queryFn: () =>
      apiRequest<MediaAssetItem[]>('/media') as Promise<{
        data: MediaAssetItem[];
        meta?: { cloudinaryConfigured?: boolean };
      }>,
  });

  const assets = data?.data ?? [];
  const cloudinaryConfigured = Boolean(data?.meta?.cloudinaryConfigured);

  const addUrlMutation = useMutation({
    mutationFn: () =>
      apiRequest('/media/url', {
        method: 'POST',
        body: { url: urlInput.trim(), alt: altInput.trim() },
      }),
    onSuccess: async () => {
      showToast('External image URL saved', 'success');
      setUrlInput('');
      setAltInput('');
      await queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Invalid URL', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/media/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      showToast('Asset deleted', 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append('files', f));
      const token = getAccessToken();
      const res = await fetch(`${API_BASE_URL}/media/upload`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Upload failed');
      showToast(json.message || 'Uploaded to Cloudinary', 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
          Persistent Asset Governance
        </p>
        <h1 className="font-display text-3xl font-bold mt-1">Media Library</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cloudinary Upload Card */}
        <div className="border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Cloudinary Direct Upload</h2>
            <span className="text-xs font-mono text-muted-foreground">
              {cloudinaryConfigured ? 'CONNECTED' : 'NOT CONFIGURED'}
            </span>
          </div>

          {!cloudinaryConfigured ? (
            <div className="border border-warning/60 bg-warning/10 p-4 text-xs text-warning flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Direct cloud media upload is not configured for this workspace. File upload is
                currently disabled; you can register validated HTTPS image URLs on the right.
              </span>
            </div>
          ) : null}

          <label
            className={`border border-dashed border-border p-8 flex flex-col items-center justify-center text-center gap-2 ${
              cloudinaryConfigured
                ? 'cursor-pointer hover:border-accent'
                : 'opacity-40 cursor-not-allowed'
            }`}
          >
            <Upload className="w-6 h-6 text-accent" strokeWidth={1.5} />
            <span className="text-sm font-medium">
              {uploading ? 'Uploading to Cloudinary…' : 'Select JPEG, PNG, WEBP or AVIF (Max 5MB)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={!cloudinaryConfigured || uploading}
              onChange={(e) => void handleFileUpload(e.target.files)}
              className="hidden"
            />
          </label>
        </div>

        {/* External Validated URL Card */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addUrlMutation.mutate();
          }}
          className="border border-border bg-card p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold">Register Validated Image URL</h2>
          <FormField label="HTTPS Image URL" required>
            <input
              required
              type="url"
              className={inputBaseClass}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://images.unsplash.com/..."
            />
          </FormField>
          <FormField label="Alt Description">
            <input
              className={inputBaseClass}
              value={altInput}
              onChange={(e) => setAltInput(e.target.value)}
              placeholder="Studio product angle"
            />
          </FormField>
          <Button type="submit" variant="filled" loading={addUrlMutation.isPending}>
            <Link2 className="w-4 h-4" /> Save to Media Library
          </Button>
        </form>
      </div>

      {/* Asset Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-square bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          title="No media assets stored yet"
          description="Upload images via Cloudinary or register validated HTTPS image URLs above."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {assets.map((asset) => (
            <div key={asset._id} className="border border-border bg-card flex flex-col">
              <div className="aspect-square bg-muted overflow-hidden">
                <img
                  src={asset.thumbnailUrl || asset.url}
                  alt={asset.alt || asset.filename}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3 space-y-2 border-t border-border">
                <p className="text-xs font-mono truncate">{asset.filename}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      void navigator.clipboard.writeText(asset.url);
                      showToast('Image URL copied', 'success');
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy URL
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => deleteMutation.mutate(asset._id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
