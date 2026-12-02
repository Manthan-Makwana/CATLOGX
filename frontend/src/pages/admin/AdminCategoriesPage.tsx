import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit3, FolderTree } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import type { CategoryItem } from '../../types/catalog';
import {
  Button,
  FormField,
  inputBaseClass,
  StatusBadge,
  EmptyState,
} from '../../components/ui/Primitives';

export const AdminCategoriesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [reassignId, setReassignId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<CategoryItem[]>('/categories'),
  });

  const categories = data?.data ?? [];

  const resetForm = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setParentId('');
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: name.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        parentId: parentId || null,
      };
      if (editing) {
        return apiRequest<CategoryItem>(`/categories/${editing._id}`, {
          method: 'PATCH',
          body,
        });
      }
      return apiRequest<CategoryItem>('/categories', { method: 'POST', body });
    },
    onSuccess: async () => {
      showToast(editing ? 'Category updated' : 'Category created', 'success');
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reassign }: { id: string; reassign?: string }) =>
      apiRequest(`/categories/${id}`, {
        method: 'DELETE',
        body: reassign ? { reassignToCategoryId: reassign } : {},
      }),
    onSuccess: async () => {
      showToast('Category deleted', 'success');
      setDeleteTarget(null);
      setReassignId('');
      await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete blocked', 'error'),
  });

  const startEdit = (cat: CategoryItem) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setImageUrl(cat.imageUrl ?? '');
    setParentId(cat.parentId ?? '');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">Taxonomy</p>
        <h1 className="font-display text-3xl font-bold mt-1">Categories & Subcategories</h1>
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
            {editing ? `Edit: ${editing.name}` : 'New Category'}
          </h2>
          <FormField label="Category Name" required>
            <input
              required
              className={inputBaseClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <FormField label="Parent Category (Optional)">
            <select
              className={inputBaseClass}
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">None (Root Category)</option>
              {categories
                .filter((c) => c._id !== editing?._id)
                .map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </FormField>
          <FormField label="Cover Image URL">
            <input
              type="url"
              className={inputBaseClass}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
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
          <div className="flex gap-2 pt-2">
            <Button type="submit" variant="filled" loading={saveMutation.isPending} className="flex-1">
              <Plus className="w-4 h-4" />
              {editing ? 'Update' : 'Create'}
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
          ) : categories.length === 0 ? (
            <EmptyState
              title="No categories created"
              description="Create your first product category using the form."
            />
          ) : (
            categories.map((cat) => {
              const parentName = categories.find((p) => p._id === cat.parentId)?.name;
              return (
                <div
                  key={cat._id}
                  className="border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FolderTree className="w-5 h-5 text-accent shrink-0" strokeWidth={1.5} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-semibold">{cat.name}</p>
                        {parentName && <StatusBadge label={`Sub of ${parentName}`} />}
                      </div>
                      <p className="text-xs font-mono text-muted-foreground">
                        /{cat.slug} · {cat.productCount ?? 0} product(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => startEdit(cat)}>
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setDeleteTarget(cat);
                        setReassignId('');
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-bold">Delete "{deleteTarget.name}"?</h3>
            <p className="text-sm text-muted-foreground">
              This category currently has {deleteTarget.productCount ?? 0} linked product(s).
              {(deleteTarget.productCount ?? 0) > 0 &&
                ' Select a replacement category to safely reassign those products before deletion.'}
            </p>
            {(deleteTarget.productCount ?? 0) > 0 && (
              <FormField label="Reassign Products To" required>
                <select
                  className={inputBaseClass}
                  value={reassignId}
                  onChange={(e) => setReassignId(e.target.value)}
                >
                  <option value="">Choose target category…</option>
                  {categories
                    .filter((c) => c._id !== deleteTarget._id)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </FormField>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteMutation.isPending}
                onClick={() =>
                  deleteMutation.mutate({
                    id: deleteTarget._id,
                    reassign: reassignId || undefined,
                  })
                }
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
