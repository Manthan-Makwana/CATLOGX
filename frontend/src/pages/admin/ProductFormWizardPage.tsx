import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  AlertTriangle,
  Sparkles,
  Check,
  Star,
} from 'lucide-react';
import {
  fetchAdminProductById,
  createAdminProduct,
  updateAdminProduct,
} from '../../services/catalogApi';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { formatCurrency } from '../../utils/format';
import {
  Button,
  FormField,
  inputBaseClass,
  StatusBadge,
} from '../../components/ui/Primitives';
import type {
  CategoryItem,
  CollectionItem,
  ProductImage,
  ProductSpecification,
  ProductVariant,
} from '../../types/catalog';

const STEPS = [
  'Basic Info',
  'Category & Specs',
  'Pricing & Stock',
  'Images & Variants',
  'SEO & Status',
  'Review & Publish',
];

interface WizardFormState {
  name: string;
  slug: string;
  sku: string;
  barcode: string;
  brand: string;
  shortDescription: string;
  detailedDescription: string;
  categoryId: string;
  subcategoryId: string;
  collectionIds: string[];
  tagsInput: string;
  specifications: ProductSpecification[];
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  taxRate: number;
  stockManagementMode: 'product' | 'variant';
  stockQuantity: number;
  lowStockThreshold: number;
  images: ProductImage[];
  variants: ProductVariant[];
  seoTitle: string;
  seoDescription: string;
  status: 'draft' | 'published' | 'archived';
  isFeatured: boolean;
}

const DEFAULT_STATE: WizardFormState = {
  name: '',
  slug: '',
  sku: '',
  barcode: '',
  brand: 'CatalogX Studio',
  shortDescription: '',
  detailedDescription: '',
  categoryId: '',
  subcategoryId: '',
  collectionIds: [],
  tagsInput: '',
  specifications: [
    { key: 'Material', value: '', unit: '' },
    { key: 'Dimensions', value: '', unit: 'mm' },
  ],
  costPrice: 0,
  mrp: 0,
  sellingPrice: 0,
  taxRate: 0,
  stockManagementMode: 'product',
  stockQuantity: 0,
  lowStockThreshold: 5,
  images: [],
  variants: [],
  seoTitle: '',
  seoDescription: '',
  status: 'draft',
  isFeatured: false,
};

export const ProductFormWizardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardFormState>(DEFAULT_STATE);
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Image input state
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageAlt, setNewImageAlt] = useState('');

  // Visual Variant Builder attributes
  const [varSizes, setVarSizes] = useState('S, M, L');
  const [varColors, setVarColors] = useState('Obsidian, Chalk');
  const [varMaterial, setVarMaterial] = useState('');

  const { data: categoriesRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<CategoryItem[]>('/categories'),
  });
  const { data: collectionsRes } = useQuery({
    queryKey: ['admin-collections'],
    queryFn: () => apiRequest<CollectionItem[]>('/collections'),
  });
  const { data: existingRes, isLoading: loadingExisting } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => fetchAdminProductById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!existingRes?.data) return;
    const p = existingRes.data;
    const catId =
      typeof p.categoryId === 'object' ? p.categoryId?._id : p.categoryId || '';
    const subId =
      typeof p.subcategoryId === 'object'
        ? p.subcategoryId?._id ?? ''
        : p.subcategoryId ?? '';
    const colIds = (p.collectionIds ?? []).map((c: any) =>
      typeof c === 'object' ? c._id : c
    );

    setForm({
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      barcode: p.barcode ?? '',
      brand: p.brand ?? 'CatalogX Studio',
      shortDescription: p.shortDescription ?? '',
      detailedDescription: p.detailedDescription ?? '',
      categoryId: catId,
      subcategoryId: subId,
      collectionIds: colIds,
      tagsInput: (p.tags ?? []).join(', '),
      specifications: p.specifications ?? [],
      costPrice: p.costPrice ?? 0,
      mrp: p.mrp,
      sellingPrice: p.sellingPrice,
      taxRate: p.taxRate ?? 0,
      stockManagementMode: p.stockManagementMode ?? 'product',
      stockQuantity: p.stockQuantity ?? 0,
      lowStockThreshold: p.lowStockThreshold ?? 5,
      images: p.images ?? [],
      variants: p.variants ?? [],
      seoTitle: p.seoTitle ?? '',
      seoDescription: p.seoDescription ?? '',
      status: p.status === 'deleted' ? 'draft' : p.status,
      isFeatured: Boolean(p.isFeatured),
    });
    setDirty(false);
  }, [existingRes]);

  // Warn before abandoning unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const categories = categoriesRes?.data ?? [];
  const rootCategories = categories.filter((c) => !c.parentId);
  const subcategories = categories.filter((c) => c.parentId === form.categoryId);
  const collections = collectionsRes?.data ?? [];

  const updateField = <K extends keyof WizardFormState>(
    key: K,
    value: WizardFormState[K]
  ) => {
    setDirty(true);
    setStepError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // Live Health Score estimate in wizard
  const liveHealthScore = useMemo(() => {
    let score = 0;
    if (form.name.trim().length >= 3 && form.sku.trim().length >= 3) score += 10;
    if (form.shortDescription.trim().length >= 20 && form.detailedDescription.trim().length >= 50)
      score += 15;
    else if (form.shortDescription.trim().length >= 10 || form.detailedDescription.trim().length >= 25)
      score += 7;
    if (form.images.length >= 2) score += 20;
    else if (form.images.length === 1) score += 12;
    if (form.categoryId) score += 10;
    if (form.sellingPrice > 0 && form.mrp >= form.sellingPrice && form.sellingPrice >= form.costPrice)
      score += 15;
    else if (form.sellingPrice > 0) score += 8;
    if (form.stockQuantity >= 0 && form.lowStockThreshold > 0) score += 10;
    const validSpecs = form.specifications.filter((s) => s.key.trim() && s.value.trim());
    if (validSpecs.length >= 2) score += 10;
    else if (validSpecs.length === 1) score += 5;
    if (form.seoTitle.trim().length >= 10 && form.seoDescription.trim().length >= 30) score += 10;
    else if (form.seoTitle.trim() || form.seoDescription.trim()) score += 5;
    return score;
  }, [form]);

  const validateCurrentStep = (): boolean => {
    if (step === 0) {
      if (form.name.trim().length < 2) {
        setStepError('Product name must be at least 2 characters.');
        return false;
      }
      if (form.sku.trim().length < 2) {
        setStepError('Unique SKU is required (at least 2 characters).');
        return false;
      }
    }
    if (step === 1) {
      if (!form.categoryId) {
        setStepError('Please select a primary category.');
        return false;
      }
    }
    if (step === 2) {
      if (form.sellingPrice < 0 || form.mrp < 0 || form.costPrice < 0) {
        setStepError('Prices cannot be negative.');
        return false;
      }
      if (form.mrp < form.sellingPrice) {
        setStepError('MRP must be greater than or equal to Selling Price.');
        return false;
      }
      if (form.stockQuantity < 0 || !Number.isInteger(Number(form.stockQuantity))) {
        setStepError('Stock quantity must be a non-negative integer.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const generateVariantCombinations = () => {
    const sizes = varSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = varColors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const materials = varMaterial
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const sizeList = sizes.length > 0 ? sizes : [''];
    const colorList = colors.length > 0 ? colors : [''];
    const matList = materials.length > 0 ? materials : [''];

    const existingSkus = new Set(form.variants.map((v) => v.sku.toUpperCase()));
    const newVariants: ProductVariant[] = [...form.variants];
    const baseSku = (form.sku || 'CX-VAR').toUpperCase();

    for (const size of sizeList) {
      for (const color of colorList) {
        for (const mat of matList) {
          const parts = [size, color, mat].filter(Boolean);
          if (parts.length === 0) continue;
          const variantName = parts.join(' / ');
          const code = parts
            .map((p) => p.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase())
            .join('-');
          const sku = `${baseSku}-${code}`;
          if (existingSkus.has(sku)) continue;
          existingSkus.add(sku);
          newVariants.push({
            sku,
            name: variantName,
            attributes: {
              ...(size ? { size } : {}),
              ...(color ? { color } : {}),
              ...(mat ? { material: mat } : {}),
            },
            price: form.sellingPrice || 0,
            stockQuantity: 10,
            isActive: true,
          });
        }
      }
    }

    updateField('variants', newVariants);
    if (newVariants.length > 0) {
      updateField('stockManagementMode', 'variant');
    }
    showToast(`Generated ${newVariants.length} total variant(s)`, 'success');
  };

  const addImage = () => {
    const url = newImageUrl.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      showToast('Enter a valid http:// or https:// image URL', 'error');
      return;
    }
    const nextImages: ProductImage[] = [
      ...form.images,
      {
        url,
        alt: newImageAlt.trim() || form.name,
        isCover: form.images.length === 0,
        order: form.images.length,
      },
    ];
    updateField('images', nextImages);
    setNewImageUrl('');
    setNewImageAlt('');
  };

  const submitProduct = async (overrideStatus?: 'draft' | 'published') => {
    if (!form.name.trim() || !form.sku.trim() || !form.categoryId) {
      setStepError('Name, SKU, and Category are required before saving.');
      return;
    }
    if (form.mrp < form.sellingPrice) {
      setStepError('MRP must be greater than or equal to Selling Price.');
      return;
    }

    setSubmitting(true);
    setStepError(null);
    try {
      const payload = {
        name: form.name.trim(),
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        sku: form.sku.trim().toUpperCase(),
        barcode: form.barcode.trim(),
        brand: form.brand.trim() || 'CatalogX Studio',
        shortDescription: form.shortDescription.trim(),
        detailedDescription: form.detailedDescription.trim(),
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || null,
        collectionIds: form.collectionIds,
        tags: form.tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        specifications: form.specifications.filter((s) => s.key.trim() && s.value.trim()),
        costPrice: Number(form.costPrice),
        mrp: Number(form.mrp),
        sellingPrice: Number(form.sellingPrice),
        taxRate: Number(form.taxRate),
        stockManagementMode: form.stockManagementMode,
        stockQuantity:
          form.stockManagementMode === 'variant' && form.variants.length > 0
            ? form.variants
                .filter((v) => v.isActive)
                .reduce((acc, v) => acc + Number(v.stockQuantity || 0), 0)
            : Number(form.stockQuantity),
        lowStockThreshold: Number(form.lowStockThreshold),
        images: form.images,
        variants: form.variants,
        seoTitle: form.seoTitle.trim(),
        seoDescription: form.seoDescription.trim(),
        status: overrideStatus ?? form.status,
        isFeatured: form.isFeatured,
      };

      if (isEdit && id) {
        await updateAdminProduct(id, payload);
        showToast('Product updated in MongoDB', 'success');
      } else {
        await createAdminProduct(payload);
        showToast('Product created in MongoDB', 'success');
      }

      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      navigate('/admin/products');
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (isEdit && loadingExisting) {
    return <div className="h-96 bg-card border border-border animate-pulse" />;
  }

  const belowCost = form.sellingPrice < form.costPrice;
  const grossProfit = form.sellingPrice - form.costPrice;
  const grossMargin =
    form.sellingPrice > 0 ? Math.round((grossProfit / form.sellingPrice) * 1000) / 10 : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <Link
            to="/admin/products"
            className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Back to Products
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">
            {isEdit ? `Edit: ${form.name || 'Product'}` : 'Product Creation Wizard'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="border border-border px-3 py-2 text-xs font-mono">
            Health Score:{' '}
            <span className={liveHealthScore >= 80 ? 'text-success font-bold' : 'text-accent font-bold'}>
              {liveHealthScore}/100
            </span>
          </div>
          <Button
            variant="secondary"
            loading={submitting}
            onClick={() => void submitProduct('draft')}
          >
            Save as Draft
          </Button>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`p-3 border text-left transition-colors ${
              idx === step
                ? 'border-accent bg-card text-foreground'
                : idx < step
                  ? 'border-border bg-muted/40 text-foreground'
                  : 'border-border bg-card/40 text-muted-foreground'
            }`}
          >
            <span className="block text-[10px] font-mono uppercase text-accent">
              Step 0{idx + 1}
            </span>
            <span className="text-xs font-medium truncate block mt-0.5">{label}</span>
          </button>
        ))}
      </div>

      {stepError && (
        <div role="alert" className="border border-danger bg-danger/10 p-4 text-sm text-danger">
          {stepError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Body */}
        <div className="lg:col-span-8 border border-border bg-card p-6 space-y-6">
          {step === 0 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold">01. Basic Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Product Name" required>
                  <input
                    className={inputBaseClass}
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Kanso Cantilever Desk Lamp"
                  />
                </FormField>
                <FormField label="Unique SKU" required helperText="Automatically uppercased">
                  <input
                    className={`${inputBaseClass} font-mono uppercase`}
                    value={form.sku}
                    onChange={(e) => updateField('sku', e.target.value.toUpperCase())}
                    placeholder="e.g. CX-LGT-009"
                  />
                </FormField>
                <FormField label="Brand">
                  <input
                    className={inputBaseClass}
                    value={form.brand}
                    onChange={(e) => updateField('brand', e.target.value)}
                  />
                </FormField>
                <FormField label="Barcode / EAN (Private)">
                  <input
                    className={`${inputBaseClass} font-mono`}
                    value={form.barcode}
                    onChange={(e) => updateField('barcode', e.target.value)}
                  />
                </FormField>
              </div>
              <FormField label="URL Slug" helperText="Leave blank to auto-generate from name">
                <input
                  className={`${inputBaseClass} font-mono`}
                  value={form.slug}
                  onChange={(e) => updateField('slug', e.target.value)}
                />
              </FormField>
              <FormField label="Short Description" helperText="20+ characters recommended">
                <textarea
                  rows={2}
                  className={`${inputBaseClass} min-h-[80px]`}
                  value={form.shortDescription}
                  onChange={(e) => updateField('shortDescription', e.target.value)}
                />
              </FormField>
              <FormField label="Detailed Description" helperText="50+ characters recommended">
                <textarea
                  rows={5}
                  className={`${inputBaseClass} min-h-[140px]`}
                  value={form.detailedDescription}
                  onChange={(e) => updateField('detailedDescription', e.target.value)}
                />
              </FormField>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-semibold">
                02. Category, Collections & Specifications
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Primary Category" required>
                  <select
                    className={inputBaseClass}
                    value={form.categoryId}
                    onChange={(e) => {
                      updateField('categoryId', e.target.value);
                      updateField('subcategoryId', '');
                    }}
                  >
                    <option value="">Select Category…</option>
                    {rootCategories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Subcategory">
                  <select
                    className={inputBaseClass}
                    value={form.subcategoryId}
                    onChange={(e) => updateField('subcategoryId', e.target.value)}
                    disabled={subcategories.length === 0}
                  >
                    <option value="">None</option>
                    {subcategories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-muted-foreground font-medium block">
                  Collections
                </span>
                <div className="flex flex-wrap gap-2">
                  {collections.map((col) => {
                    const checked = form.collectionIds.includes(col._id);
                    return (
                      <button
                        key={col._id}
                        type="button"
                        onClick={() =>
                          updateField(
                            'collectionIds',
                            checked
                              ? form.collectionIds.filter((x) => x !== col._id)
                              : [...form.collectionIds, col._id]
                          )
                        }
                        className={`min-h-[40px] px-3 border text-xs font-mono flex items-center gap-1.5 ${
                          checked
                            ? 'border-accent bg-accent text-accent-foreground font-semibold'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <FormField label="Search Tags" helperText="Comma-separated keywords">
                <input
                  className={inputBaseClass}
                  value={form.tagsInput}
                  onChange={(e) => updateField('tagsInput', e.target.value)}
                  placeholder="minimal, aluminum, studio"
                />
              </FormField>

              <div className="space-y-3 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.08em] text-muted-foreground font-medium">
                    Technical Specifications
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateField('specifications', [
                        ...form.specifications,
                        { key: '', value: '', unit: '' },
                      ])
                    }
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Row
                  </Button>
                </div>
                {form.specifications.map((spec, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      placeholder="Key (e.g. Weight)"
                      value={spec.key}
                      onChange={(e) => {
                        const next = [...form.specifications];
                        next[idx] = { ...next[idx], key: e.target.value };
                        updateField('specifications', next);
                      }}
                      className="col-span-4 min-h-[44px] bg-input border border-border px-3 text-sm"
                    />
                    <input
                      placeholder="Value"
                      value={spec.value}
                      onChange={(e) => {
                        const next = [...form.specifications];
                        next[idx] = { ...next[idx], value: e.target.value };
                        updateField('specifications', next);
                      }}
                      className="col-span-5 min-h-[44px] bg-input border border-border px-3 text-sm"
                    />
                    <input
                      placeholder="Unit"
                      value={spec.unit ?? ''}
                      onChange={(e) => {
                        const next = [...form.specifications];
                        next[idx] = { ...next[idx], unit: e.target.value };
                        updateField('specifications', next);
                      }}
                      className="col-span-2 min-h-[44px] bg-input border border-border px-2 text-sm"
                    />
                    <button
                      type="button"
                      aria-label="Remove specification"
                      onClick={() =>
                        updateField(
                          'specifications',
                          form.specifications.filter((_, i) => i !== idx)
                        )
                      }
                      className="col-span-1 border border-border flex items-center justify-center text-danger"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-semibold">03. Pricing & Inventory</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Cost Price (INR - Private)" required>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={`${inputBaseClass} font-mono`}
                    value={form.costPrice}
                    onChange={(e) => updateField('costPrice', Number(e.target.value))}
                  />
                </FormField>
                <FormField label="MRP (INR)" required>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={`${inputBaseClass} font-mono`}
                    value={form.mrp}
                    onChange={(e) => updateField('mrp', Number(e.target.value))}
                  />
                </FormField>
                <FormField label="Selling Price (INR)" required>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={`${inputBaseClass} font-mono`}
                    value={form.sellingPrice}
                    onChange={(e) => updateField('sellingPrice', Number(e.target.value))}
                  />
                </FormField>
                <FormField label="Optional Tax Rate (%)" helperText="Defaults to 0% if not applicable">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    className={`${inputBaseClass} font-mono`}
                    value={form.taxRate}
                    onChange={(e) => updateField('taxRate', Number(e.target.value))}
                  />
                </FormField>
              </div>

              {belowCost && (
                <div className="border border-danger bg-danger/10 p-4 flex items-center gap-3 text-sm text-danger">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>
                    Warning: Selling price ({formatCurrency(form.sellingPrice)}) is below cost
                    price ({formatCurrency(form.costPrice)}). Gross Margin: {grossMargin}%.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 border border-border p-4 font-mono text-xs">
                <div>
                  <span className="text-muted-foreground block">GROSS PROFIT / UNIT</span>
                  <span className="text-base font-bold">{formatCurrency(grossProfit)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">GROSS MARGIN</span>
                  <span className="text-base font-bold">{grossMargin}%</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">CUSTOMER SAVINGS</span>
                  <span className="text-base font-bold">
                    {formatCurrency(Math.max(0, form.mrp - form.sellingPrice))}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border">
                <FormField label="Stock Tracking Mode">
                  <select
                    className={inputBaseClass}
                    value={form.stockManagementMode}
                    onChange={(e) =>
                      updateField('stockManagementMode', e.target.value as 'product' | 'variant')
                    }
                  >
                    <option value="product">Product Level</option>
                    <option value="variant">Variant Level (Auto-Summed)</option>
                  </select>
                </FormField>
                <FormField label="Stock Quantity">
                  <input
                    type="number"
                    min={0}
                    disabled={form.stockManagementMode === 'variant' && form.variants.length > 0}
                    className={`${inputBaseClass} font-mono`}
                    value={form.stockQuantity}
                    onChange={(e) => updateField('stockQuantity', Math.floor(Number(e.target.value)))}
                  />
                </FormField>
                <FormField label="Low Stock Alert Threshold">
                  <input
                    type="number"
                    min={0}
                    className={`${inputBaseClass} font-mono`}
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      updateField('lowStockThreshold', Math.floor(Number(e.target.value)))
                    }
                  />
                </FormField>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8">
              {/* Images */}
              <div className="space-y-4">
                <h2 className="font-display text-xl font-semibold">04. Imagery & Variants</h2>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    placeholder="https://... product image URL"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className={`${inputBaseClass} flex-1`}
                  />
                  <input
                    type="text"
                    placeholder="Alt text"
                    value={newImageAlt}
                    onChange={(e) => setNewImageAlt(e.target.value)}
                    className={`${inputBaseClass} sm:w-44`}
                  />
                  <Button variant="filled" onClick={addImage}>
                    Add Image
                  </Button>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {form.images.map((img, idx) => (
                      <div key={`${img.url}-${idx}`} className="border border-border bg-background p-2 space-y-2">
                        <div className="aspect-square bg-muted overflow-hidden">
                          <img src={img.url} alt={img.alt || ''} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'images',
                                form.images.map((item, i) => ({ ...item, isCover: i === idx }))
                              )
                            }
                            className={`text-[10px] font-mono uppercase px-2 py-1 border ${
                              img.isCover ? 'border-accent text-accent' : 'border-border text-muted-foreground'
                            }`}
                          >
                            <Star className="w-3 h-3 inline mr-1" />
                            {img.isCover ? 'Cover' : 'Set Cover'}
                          </button>
                          <button
                            type="button"
                            aria-label="Remove image"
                            onClick={() =>
                              updateField(
                                'images',
                                form.images.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-danger p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Visual Variant Builder */}
              <div className="space-y-4 pt-6 border-t border-border">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-lg font-semibold">Visual Variant Builder</h3>
                    <p className="text-xs text-muted-foreground">
                      Generate SKU combinations automatically from Size, Color, and Material options.
                    </p>
                  </div>
                  <Button variant="secondary" onClick={generateVariantCombinations}>
                    <Sparkles className="w-4 h-4" /> Generate Matrix
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Sizes (comma-separated)">
                    <input
                      className={inputBaseClass}
                      value={varSizes}
                      onChange={(e) => setVarSizes(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Colors (comma-separated)">
                    <input
                      className={inputBaseClass}
                      value={varColors}
                      onChange={(e) => setVarColors(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Materials (optional)">
                    <input
                      className={inputBaseClass}
                      value={varMaterial}
                      onChange={(e) => setVarMaterial(e.target.value)}
                    />
                  </FormField>
                </div>

                {form.variants.length > 0 && (
                  <div className="border border-border divide-y divide-border">
                    {form.variants.map((v, idx) => (
                      <div key={v.sku} className="p-3 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-4">
                            <p className="text-sm font-medium">{v.name}</p>
                            <p className="text-[11px] font-mono text-muted-foreground">{v.sku}</p>
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="number"
                              min={0}
                              aria-label={`Price for ${v.name}`}
                              value={v.price}
                              onChange={(e) => {
                                const next = [...form.variants];
                                next[idx] = { ...next[idx], price: Number(e.target.value) };
                                updateField('variants', next);
                              }}
                              className="w-full min-h-[40px] bg-input border border-border px-2.5 text-sm font-mono"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="number"
                              min={0}
                              aria-label={`Stock for ${v.name}`}
                              value={v.stockQuantity}
                              onChange={(e) => {
                                const next = [...form.variants];
                                next[idx] = {
                                  ...next[idx],
                                  stockQuantity: Math.floor(Number(e.target.value)),
                                };
                                updateField('variants', next);
                              }}
                              className="w-full min-h-[40px] bg-input border border-border px-2.5 text-sm font-mono"
                            />
                          </div>
                          <div className="sm:col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  'variants',
                                  form.variants.filter((_, i) => i !== idx)
                                )
                              }
                              className="w-9 h-9 border border-border flex items-center justify-center text-danger"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-8">
                            <input
                              type="url"
                              placeholder="Variant-specific Image URL (switches gallery when selected)"
                              aria-label={`Variant image URL for ${v.name}`}
                              value={v.imageUrl ?? ''}
                              onChange={(e) => {
                                const next = [...form.variants];
                                next[idx] = { ...next[idx], imageUrl: e.target.value };
                                updateField('variants', next);
                              }}
                              className="w-full min-h-[36px] bg-input border border-border px-2.5 text-xs font-mono"
                            />
                          </div>
                          <div className="sm:col-span-4 flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Swatch Hex (e.g. #18181B)"
                              aria-label={`Swatch color hex for ${v.name}`}
                              value={v.attributes?.colorHex ?? ''}
                              onChange={(e) => {
                                const next = [...form.variants];
                                next[idx] = {
                                  ...next[idx],
                                  attributes: {
                                    ...(next[idx].attributes ?? {}),
                                    colorHex: e.target.value,
                                  },
                                };
                                updateField('variants', next);
                              }}
                              className="w-full min-h-[36px] bg-input border border-border px-2.5 text-xs font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold">05. SEO & Publication</h2>
              <FormField label="SEO Title" helperText="10+ characters recommended">
                <input
                  className={inputBaseClass}
                  value={form.seoTitle}
                  onChange={(e) => updateField('seoTitle', e.target.value)}
                />
              </FormField>
              <FormField label="SEO Meta Description" helperText="30+ characters recommended">
                <textarea
                  rows={3}
                  className={`${inputBaseClass} min-h-[90px]`}
                  value={form.seoDescription}
                  onChange={(e) => updateField('seoDescription', e.target.value)}
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Publication Status">
                  <select
                    className={inputBaseClass}
                    value={form.status}
                    onChange={(e) =>
                      updateField('status', e.target.value as 'draft' | 'published' | 'archived')
                    }
                  >
                    <option value="draft">Draft (Hidden from public)</option>
                    <option value="published">Published (Live on storefront)</option>
                    <option value="archived">Archived</option>
                  </select>
                </FormField>
                <div className="flex items-center gap-3 pt-6">
                  <input
                    id="featured-toggle"
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => updateField('isFeatured', e.target.checked)}
                    className="w-5 h-5 accent-[#FF3D00]"
                  />
                  <label htmlFor="featured-toggle" className="text-sm font-medium">
                    Feature on Public Homepage
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-semibold">06. Review & Publish</h2>
              <div className="border border-border p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-semibold">{form.name || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SKU</span>
                  <span className="font-mono">{form.sku || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Selling Price / MRP</span>
                  <span className="font-mono">
                    {formatCurrency(form.sellingPrice)} / {formatCurrency(form.mrp)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Variants</span>
                  <span className="font-mono">{form.variants.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Images</span>
                  <span className="font-mono">{form.images.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Projected Health Score</span>
                  <StatusBadge
                    label={`${liveHealthScore}/100`}
                    tone={liveHealthScore >= 80 ? 'success' : 'warning'}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  loading={submitting}
                  onClick={() => void submitProduct('draft')}
                >
                  Save as Draft
                </Button>
                <Button
                  variant="filled"
                  size="lg"
                  loading={submitting}
                  onClick={() => void submitProduct('published')}
                >
                  {isEdit ? 'Save & Publish' : 'Create & Publish Product'}
                </Button>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              variant="secondary"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </Button>
            {step < STEPS.length - 1 ? (
              <Button variant="filled" onClick={handleNext}>
                Next Step <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                variant="filled"
                loading={submitting}
                onClick={() => void submitProduct()}
              >
                {isEdit ? 'Save Changes' : 'Save Product'}
              </Button>
            )}
          </div>
        </div>

        {/* Live Storefront Card Preview */}
        <aside className="lg:col-span-4 space-y-4">
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground">
            Live Storefront Preview
          </p>
          <div className="border border-border bg-card">
            <div className="aspect-[4/5] bg-muted overflow-hidden">
              {form.images[0]?.url ? (
                <img
                  src={form.images[0].url}
                  alt={form.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
                  NO COVER IMAGE
                </div>
              )}
            </div>
            <div className="p-4 space-y-2 border-t border-border">
              <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                <span>{form.brand || 'CatalogX Studio'}</span>
                <span>{form.sku || 'SKU-PENDING'}</span>
              </div>
              <p className="font-display text-lg font-semibold">
                {form.name || 'Untitled Product'}
              </p>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="font-mono text-base font-semibold">
                  {formatCurrency(form.sellingPrice || 0)}
                </span>
                {form.mrp > form.sellingPrice && (
                  <span className="font-mono text-xs text-muted-foreground line-through">
                    {formatCurrency(form.mrp)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
