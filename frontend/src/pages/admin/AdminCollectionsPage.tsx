import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit3 } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import type { CollectionItem } from '../../types/catalog';
import {
  Button,
  FormField,
  inputBaseClass,
  StatusBadge,
  EmptyState,
  ConfirmDialog,
} from '../../components/ui/Primitives';

export const AdminCollectionsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<CollectionItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [type, setType] = useState<'featured' | 'seasonal' | 'editorial' | 'standard'>('featured');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isFeatured, setIsFeatured] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-collections'],
    queryFn: () => apiRequest<CollectionItem[]>('/collections'),
  });

  const collections = data?.data ?? [];

  const resetForm = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setCoverImage('');
    setType('featured');
    setDisplayOrder(0);
    setIsFeatured(true);
    setIsPublished(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: name.trim(),
        description: description.trim(),
        coverImage: coverImage.trim(),
        type,
        displayOrder: Number(displayOrder),
        isFeatured,
        isPublished,
      };
      if (editing) {
        return apiRequest(`/collections/${editing._id}`, { method: 'PATCH', body });
      }
      return apiRequest('/collections', { method: 'POST', body });
    },
    onSuccess: async () => {
      showToast(editing ? 'Collection updated' : 'Collection created', 'success');
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ['admin-collections'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/collections/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      showToast('Collection deleted', 'success');
      setDeleteId(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-collections'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const startEdit = (col: CollectionItem) => {
    setEditing(col);
    setName(col.name);
    setDescription(col.description ?? '');
    setCoverImage(col.coverImage ?? '');
    setType(col.type);
    setDisplayOrder(col.displayOrder);
    setIsFeatured(col.isFeatured);
    setIsPublished(col.isPublished);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">Curation</p>
        <h1 className="font-display text-3xl font-bold mt-1">Collections</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="lg:col-span-4 border border-border bg-card p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-lg font-semibold">
            {editing ? `Edit: ${editing.name}` : 'New Collection'}
          </h2>
          <FormField label="Collection Name" required>
            <input required className={inputBaseClass} value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Type">
              <select
                className={inputBaseClass}
                value={type}
                onChange={(e) => setType(e.target.value as any)}
              >
                <option value="featured">Featured</option>
                <option value="seasonal">Seasonal</option>
                <option value="editorial">Editorial</option>
                <option value="standard">Standard</option>
              </select>
            </FormField>
            <FormField label="Display Order">
              <input
                type="number"
                min={0}
                className={`${inputBaseClass} font-mono`}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
              />
            </FormField>
          </div>
          <FormField label="Cover Image URL">
            <input
              type="url"
              className={inputBaseClass}
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
            />
          </FormField>
          <FormField label="Description">
            <textarea
              rows={3}
              className={`${inputBaseClass} min-h-[84px]`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-[#FF3D00]"
              />
              Featured
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="accent-[#FF3D00]"
              />
              Published
            </label>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" variant="filled" loading={saveMutation.isPending} className="flex-1">
              <Plus className="w-4 h-4" /> {editing ? 'Update' : 'Create'}
            </Button>
            {editing && (
              <Button type="button" variant="secondary" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {isLoading ? (
            <div className="h-48 bg-card border border-border animate-pulse" />
          ) : collections.length === 0 ? (
            <EmptyState
              title="No collections yet"
              description="Group products into seasonal or editorial collections."
            />
          ) : (
            collections.map((col) => (
              <div
                key={col._id}
                className="border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-display font-semibold text-base">{col.name}</p>
                    <StatusBadge label={col.type} tone="accent" />
                    <StatusBadge
                      label={col.isPublished ? 'Published' : 'Hidden'}
                      tone={col.isPublished ? 'success' : 'default'}
                    />
                  </div>
                  <p className="text-xs font-mono text-muted-foreground mt-1">
                    Order #{col.displayOrder} · {col.productCount ?? 0} product(s)
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => startEdit(col)}>
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setDeleteId(col._id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete collection?"
        description="Products in this collection will remain intact but will be unlinked from the collection."
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
      />
    </div>
  );
};
