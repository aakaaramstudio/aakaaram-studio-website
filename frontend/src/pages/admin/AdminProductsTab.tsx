import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, Upload, X, Sparkles } from 'lucide-react';
import { apiFetch, formatINR, uploadFile } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { Category, CustomizationField, CustomizationFieldType, ProductSummary } from '../../types';

const FIELD_TYPES: { value: CustomizationFieldType; label: string; hasOptions: boolean }[] = [
  { value: 'text', label: 'Text Input', hasOptions: false },
  { value: 'textarea', label: 'Special Instructions (Textarea)', hasOptions: false },
  { value: 'select', label: 'Dropdown Selection', hasOptions: true },
  { value: 'color', label: 'Color Swatches', hasOptions: true },
  { value: 'radio', label: 'Radio Buttons', hasOptions: true },
  { value: 'size', label: 'Size Selection', hasOptions: true },
  { value: 'multiselect', label: 'Multiple Checkboxes', hasOptions: true },
  { value: 'image_upload', label: 'Image Upload', hasOptions: false },
  { value: 'file_upload', label: 'Reference File Upload (STL/PDF/etc.)', hasOptions: false },
];

interface EditableProduct {
  id?: number;
  category_id: number;
  sku: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  price_inr: string;
  discount_price_inr: string;
  dimensions: string;
  weight_grams: string;
  available_colors_text: string;
  material: string;
  manufacturing_days: string;
  stock_qty: string;
  stock_status: 'in_stock' | 'made_to_order' | 'out_of_stock';
  shipping_info: string;
  is_customizable: boolean;
  is_featured: boolean;
  is_bestseller: boolean;
  is_published: boolean;
  is_sample: boolean;
  images: { image_url: string; alt_text?: string; is_primary?: boolean }[];
  customization_fields: Partial<CustomizationField>[];
}

export const AdminProductsTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { categories, notify, refreshBootstrap } = useStore();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<EditableProduct | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await apiFetch<{ ok: true; products: ProductSummary[] }>(
      `/admin/products${search ? `?q=${encodeURIComponent(search)}` : ''}`
    );
    setProducts(res.products || []);
  };

  useEffect(() => {
    load().catch(console.error);
  }, [search]);

  const openNew = () => {
    setEditing({
      category_id: categories[0]?.id || 1,
      sku: `AAK-${Math.floor(1000 + Math.random() * 9000)}`,
      name: '',
      slug: '',
      short_description: '',
      description: '',
      price_inr: '999',
      discount_price_inr: '',
      dimensions: '',
      weight_grams: '',
      available_colors_text: 'Warm Ivory, Burnt Orange, Matte Charcoal',
      material: 'Matte PLA+',
      manufacturing_days: '3-5 business days',
      stock_qty: '15',
      stock_status: 'made_to_order',
      shipping_info: 'Pan-India insured shipping in 4-7 days',
      is_customizable: false,
      is_featured: false,
      is_bestseller: false,
      is_published: true,
      is_sample: false,
      images: [],
      customization_fields: [],
    });
  };

  const openEdit = async (id: number) => {
    const res = await apiFetch<{ ok: true; product: any }>(`/admin/products/${id}`);
    const p = res.product;
    setEditing({
      id: p.id,
      category_id: p.category_id,
      sku: p.sku,
      name: p.name,
      slug: p.slug,
      short_description: p.short_description || '',
      description: p.description || '',
      price_inr: String(p.price_inr),
      discount_price_inr: p.discount_price_inr !== null ? String(p.discount_price_inr) : '',
      dimensions: p.dimensions || '',
      weight_grams: p.weight_grams !== null ? String(p.weight_grams) : '',
      available_colors_text: (p.available_colors || []).join(', '),
      material: p.material || 'PLA+',
      manufacturing_days: p.manufacturing_days || '3-5 business days',
      stock_qty: String(p.stock_qty ?? 10),
      stock_status: p.stock_status || 'made_to_order',
      shipping_info: p.shipping_info || '',
      is_customizable: Boolean(p.is_customizable),
      is_featured: Boolean(p.is_featured),
      is_bestseller: Boolean(p.is_bestseller),
      is_published: Boolean(p.is_published),
      is_sample: Boolean(p.is_sample),
      images: (p.images || []).map((im: any) => ({
        image_url: im.image_url,
        alt_text: im.alt_text,
        is_primary: Boolean(im.is_primary),
      })),
      customization_fields: p.customization_fields || [],
    });
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || !editing) return;
    try {
      const uploaded = [];
      for (const f of Array.from(files)) {
        const meta = await uploadFile('/admin/upload', f, { bucket: 'products' });
        uploaded.push({ image_url: meta.url, alt_text: editing.name || meta.original_name, is_primary: editing.images.length === 0 });
      }
      setEditing({ ...editing, images: [...editing.images, ...uploaded] });
      notify('Image(s) uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const payload = {
        ...editing,
        price_inr: Number(editing.price_inr),
        discount_price_inr: editing.discount_price_inr ? Number(editing.discount_price_inr) : null,
        weight_grams: editing.weight_grams ? Number(editing.weight_grams) : null,
        stock_qty: Number(editing.stock_qty || 0),
        available_colors: editing.available_colors_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editing.id) {
        await apiFetch(`/admin/products/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/admin/products', { method: 'POST', body: JSON.stringify(payload) });
      }
      notify('Product saved!');
      setEditing(null);
      await load();
      await refreshBootstrap();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this product permanently?')) return;
    await apiFetch(`/admin/products/${id}`, { method: 'DELETE' });
    notify('Product deleted.', 'info');
    await load();
    onChanged?.();
  };

  const handleDeleteSamples = async () => {
    if (!window.confirm('Delete ALL sample products flagged is_sample=1?')) return;
    const res = await apiFetch<{ ok: true; deleted_count: number }>('/admin/products/samples', { method: 'DELETE' });
    notify(`Removed ${res.deleted_count} sample product(s).`, 'info');
    await load();
    onChanged?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name or SKU..."
          className="studio-input max-w-sm"
        />
        <div className="flex flex-wrap gap-2.5">
          {products.some((p) => p.is_sample) && (
            <button
              type="button"
              onClick={handleDeleteSamples}
              className="px-4 py-2.5 rounded-xl border border-amber-700/30 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition"
            >
              Delete All Sample Products
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="px-5 py-2.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      {/* Product Table */}
      <div className="studio-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream/60 text-xs uppercase tracking-wider text-warmgray border-b border-charcoal/10">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Flags</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/10">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-cream/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <img src={p.primary_image} alt="" className="w-11 h-11 rounded-lg object-cover bg-cream shrink-0" />
                    <div>
                      <div className="font-semibold text-charcoal">{p.name}</div>
                      <div className="text-xs text-warmgray">{p.sku}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-warmgray">{p.category_name}</td>
                <td className="px-4 py-3 tabular-nums font-medium">
                  {formatINR(p.effective_price_inr)}
                  {p.discount_price_inr && <span className="text-xs text-warmgray line-through ml-1.5">{formatINR(p.price_inr)}</span>}
                </td>
                <td className="px-4 py-3 text-xs">
                  <span className="capitalize">{p.stock_status.replace(/_/g, ' ')}</span> ({p.stock_qty})
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1 text-[10px] font-semibold">
                    {!p.is_published && <span className="px-2 py-0.5 rounded bg-red-100 text-red-800">Draft</span>}
                    {p.is_customizable && <span className="px-2 py-0.5 rounded bg-burnt/15 text-burnt">Custom</span>}
                    {p.is_bestseller && <span className="px-2 py-0.5 rounded bg-bronze/15 text-bronze">Best Seller</span>}
                    {p.is_sample && <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">Sample</span>}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button type="button" onClick={() => openEdit(p.id)} className="p-2 rounded-lg hover:bg-cream text-charcoal" title="Edit">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-red-700" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-4xl bg-ivory rounded-3xl border border-charcoal/10 shadow-studioLg my-8 overflow-hidden">
            <div className="px-6 py-4 bg-offwhite border-b border-charcoal/10 flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-charcoal">
                {editing.id ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-2 rounded-full hover:bg-cream">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="studio-label">Product Name *</label>
                  <input type="text" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">SKU *</label>
                  <input type="text" required value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} className="studio-input uppercase" />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="studio-label">Category *</label>
                  <select value={editing.category_id} onChange={(e) => setEditing({ ...editing, category_id: Number(e.target.value) })} className="studio-input">
                    {categories.map((c: Category) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="studio-label">Price (INR ₹) *</label>
                  <input type="number" required min="1" step="0.01" value={editing.price_inr} onChange={(e) => setEditing({ ...editing, price_inr: e.target.value })} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">Discount Price (INR ₹)</label>
                  <input type="number" min="0" step="0.01" value={editing.discount_price_inr} onChange={(e) => setEditing({ ...editing, discount_price_inr: e.target.value })} className="studio-input" placeholder="Optional" />
                </div>
              </div>

              <div>
                <label className="studio-label">Short Description</label>
                <input type="text" value={editing.short_description} onChange={(e) => setEditing({ ...editing, short_description: e.target.value })} className="studio-input" />
              </div>

              <div>
                <label className="studio-label">Full Description *</label>
                <textarea rows={4} required value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="studio-input" />
              </div>

              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="studio-label">Material</label>
                  <input type="text" value={editing.material} onChange={(e) => setEditing({ ...editing, material: e.target.value })} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">Dimensions</label>
                  <input type="text" value={editing.dimensions} onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })} className="studio-input" placeholder="15 × 15 × 20 cm" />
                </div>
                <div>
                  <label className="studio-label">Weight (grams)</label>
                  <input type="number" value={editing.weight_grams} onChange={(e) => setEditing({ ...editing, weight_grams: e.target.value })} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">Mfg Lead Time</label>
                  <input type="text" value={editing.manufacturing_days} onChange={(e) => setEditing({ ...editing, manufacturing_days: e.target.value })} className="studio-input" />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="studio-label">Availability Status</label>
                  <select value={editing.stock_status} onChange={(e) => setEditing({ ...editing, stock_status: e.target.value as EditableProduct['stock_status'] })} className="studio-input">
                    <option value="in_stock">In Stock</option>
                    <option value="made_to_order">Made to Order</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
                <div>
                  <label className="studio-label">Stock Quantity</label>
                  <input type="number" value={editing.stock_qty} onChange={(e) => setEditing({ ...editing, stock_qty: e.target.value })} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">Available Colors (Comma Separated)</label>
                  <input type="text" value={editing.available_colors_text} onChange={(e) => setEditing({ ...editing, available_colors_text: e.target.value })} className="studio-input" />
                </div>
              </div>

              {/* Images */}
              <div className="space-y-3 rounded-2xl bg-offwhite border border-charcoal/10 p-4">
                <div className="flex items-center justify-between">
                  <label className="studio-label mb-0">Product Photographs</label>
                  <label className="px-3.5 py-2 rounded-xl bg-cream hover:bg-beige text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-burnt" /> Upload Photos
                    <input type="file" multiple accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => handleImageUpload(e.target.files)} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-3">
                  {editing.images.map((im, idx) => (
                    <div key={idx} className="relative w-24 h-24 rounded-xl overflow-hidden border border-charcoal/15 bg-cream group">
                      <img src={im.image_url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, images: editing.images.filter((_, i) => i !== idx) })}
                        className="absolute top-1 right-1 p-1 rounded-full bg-charcoal/80 text-ivory opacity-0 group-hover:opacity-100 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} className="accent-burnt" />
                  Published
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editing.is_bestseller} onChange={(e) => setEditing({ ...editing, is_bestseller: e.target.checked })} className="accent-burnt" />
                  Best Seller
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editing.is_featured} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} className="accent-burnt" />
                  Featured
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-burnt">
                  <input type="checkbox" checked={editing.is_customizable} onChange={(e) => setEditing({ ...editing, is_customizable: e.target.checked })} className="accent-burnt" />
                  <Sparkles className="w-3.5 h-3.5" /> Enable Product Customization
                </label>
              </div>

              {/* Dynamic Customization Field Builder */}
              {editing.is_customizable && (
                <div className="rounded-2xl bg-cream/60 border border-charcoal/10 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-serif text-xl font-semibold text-charcoal">Customization Field Builder</h4>
                      <p className="text-xs text-warmgray">Configure fields shown to customers on this product page.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          customization_fields: [
                            ...editing.customization_fields,
                            { label: '', field_key: '', field_type: 'text', is_required: false, base_price_delta: 0, options: [] },
                          ],
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-charcoal text-ivory text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Field
                    </button>
                  </div>

                  {editing.customization_fields.map((f, fIdx) => {
                    const typeMeta = FIELD_TYPES.find((t) => t.value === f.field_type);
                    return (
                      <div key={fIdx} className="rounded-xl bg-offwhite border border-charcoal/10 p-4 space-y-3">
                        <div className="grid sm:grid-cols-12 gap-3 items-center">
                          <input
                            type="text"
                            placeholder="Field Label (e.g. Custom Name)"
                            value={f.label || ''}
                            onChange={(e) => {
                              const next = [...editing.customization_fields];
                              next[fIdx] = { ...f, label: e.target.value };
                              setEditing({ ...editing, customization_fields: next });
                            }}
                            className="studio-input sm:col-span-4 py-2"
                          />
                          <select
                            value={f.field_type || 'text'}
                            onChange={(e) => {
                              const next = [...editing.customization_fields];
                              next[fIdx] = { ...f, field_type: e.target.value as CustomizationFieldType };
                              setEditing({ ...editing, customization_fields: next });
                            }}
                            className="studio-input sm:col-span-4 py-2"
                          >
                            {FIELD_TYPES.map((t) => (
                              <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            placeholder="+INR"
                            value={f.base_price_delta ?? 0}
                            onChange={(e) => {
                              const next = [...editing.customization_fields];
                              next[fIdx] = { ...f, base_price_delta: Number(e.target.value || 0) };
                              setEditing({ ...editing, customization_fields: next });
                            }}
                            className="studio-input sm:col-span-2 py-2"
                            title="Base surcharge in INR"
                          />
                          <div className="sm:col-span-2 flex items-center justify-between gap-2">
                            <label className="text-xs flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(f.is_required)}
                                onChange={(e) => {
                                  const next = [...editing.customization_fields];
                                  next[fIdx] = { ...f, is_required: e.target.checked };
                                  setEditing({ ...editing, customization_fields: next });
                                }}
                                className="accent-burnt"
                              />
                              Req
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({
                                  ...editing,
                                  customization_fields: editing.customization_fields.filter((_, i) => i !== fIdx),
                                })
                              }
                              className="text-red-700 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {typeMeta?.hasOptions && (
                          <div className="pl-3 border-l-2 border-burnt/30 space-y-2">
                            <div className="flex items-center justify-between text-xs text-warmgray">
                              <span>Options (Label, Value, Optional Hex, +INR)</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...editing.customization_fields];
                                  const opts = [...(f.options || []), { label: '', value: '', hex: '#C85A32', price_delta: 0 }];
                                  next[fIdx] = { ...f, options: opts };
                                  setEditing({ ...editing, customization_fields: next });
                                }}
                                className="text-burnt font-semibold hover:underline"
                              >
                                + Add Option
                              </button>
                            </div>
                            {(f.options || []).map((opt, oIdx) => (
                              <div key={oIdx} className="grid grid-cols-12 gap-2 items-center">
                                <input
                                  type="text"
                                  placeholder="Label"
                                  value={opt.label}
                                  onChange={(e) => {
                                    const next = [...editing.customization_fields];
                                    const opts = [...(f.options || [])];
                                    const val = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                                    opts[oIdx] = { ...opt, label: e.target.value, value: opt.value || val };
                                    next[fIdx] = { ...f, options: opts };
                                    setEditing({ ...editing, customization_fields: next });
                                  }}
                                  className="studio-input col-span-4 py-1.5 text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="key"
                                  value={opt.value}
                                  onChange={(e) => {
                                    const next = [...editing.customization_fields];
                                    const opts = [...(f.options || [])];
                                    opts[oIdx] = { ...opt, value: e.target.value };
                                    next[fIdx] = { ...f, options: opts };
                                    setEditing({ ...editing, customization_fields: next });
                                  }}
                                  className="studio-input col-span-3 py-1.5 text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="#Hex"
                                  value={opt.hex || ''}
                                  onChange={(e) => {
                                    const next = [...editing.customization_fields];
                                    const opts = [...(f.options || [])];
                                    opts[oIdx] = { ...opt, hex: e.target.value };
                                    next[fIdx] = { ...f, options: opts };
                                    setEditing({ ...editing, customization_fields: next });
                                  }}
                                  className="studio-input col-span-2 py-1.5 text-xs"
                                />
                                <input
                                  type="number"
                                  placeholder="+₹"
                                  value={opt.price_delta}
                                  onChange={(e) => {
                                    const next = [...editing.customization_fields];
                                    const opts = [...(f.options || [])];
                                    opts[oIdx] = { ...opt, price_delta: Number(e.target.value || 0) };
                                    next[fIdx] = { ...f, options: opts };
                                    setEditing({ ...editing, customization_fields: next });
                                  }}
                                  className="studio-input col-span-2 py-1.5 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...editing.customization_fields];
                                    next[fIdx] = { ...f, options: (f.options || []).filter((_, i) => i !== oIdx) };
                                    setEditing({ ...editing, customization_fields: next });
                                  }}
                                  className="col-span-1 text-red-700"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-offwhite border-t border-charcoal/10 flex justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className="px-5 py-2.5 rounded-xl border border-charcoal/20 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold">
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
