import React, { useState } from 'react';
import { Upload, CheckCircle2, FileText, Loader2 } from 'lucide-react';
import { formatINR, uploadFile } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { CustomizationField, UploadedFileMeta } from '../../types';

interface CustomizationBuilderProps {
  fields: CustomizationField[];
  values: Record<string, string | string[]>;
  uploads: Record<string, UploadedFileMeta>;
  onChangeValue: (key: string, val: string | string[]) => void;
  onChangeUpload: (key: string, file: UploadedFileMeta) => void;
  onRemoveUpload?: (key: string) => void;
}

export const CustomizationBuilder: React.FC<CustomizationBuilderProps> = ({
  fields,
  values,
  uploads,
  onChangeValue,
  onChangeUpload,
  onRemoveUpload,
}) => {
  const { notify } = useStore();
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const handleFilePick = async (field: CustomizationField, file?: File) => {
    if (!file) return;
    setUploadingKey(field.field_key);
    try {
      const uploaded = await uploadFile('/uploads/customization', file);
      onChangeUpload(field.field_key, uploaded);
      notify(`Uploaded "${uploaded.original_name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl bg-cream/60 border border-charcoal/10 p-5">
      <div className="flex items-center justify-between border-b border-charcoal/10 pb-3">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-charcoal">Personalize Your Piece</h3>
          <p className="text-xs text-warmgray mt-0.5">
            Live pricing updates automatically as you tailor each option.
          </p>
        </div>
      </div>

      {fields.map((field) => {
        const current = values[field.field_key];
        const uploaded = uploads[field.field_key];

        return (
          <div key={field.id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="studio-label mb-0">
                {field.label}
                {field.is_required && <span className="text-burnt ml-1">*</span>}
              </label>
              {field.base_price_delta > 0 && (
                <span className="text-xs font-medium text-burnt tabular-nums">
                  +{formatINR(field.base_price_delta)}
                </span>
              )}
            </div>

            {field.field_type === 'text' && (
              <input
                type="text"
                maxLength={field.max_length || undefined}
                placeholder={field.placeholder || ''}
                value={typeof current === 'string' ? current : ''}
                onChange={(e) => onChangeValue(field.field_key, e.target.value)}
                className="studio-input"
              />
            )}

            {field.field_type === 'textarea' && (
              <textarea
                rows={3}
                maxLength={field.max_length || undefined}
                placeholder={field.placeholder || ''}
                value={typeof current === 'string' ? current : ''}
                onChange={(e) => onChangeValue(field.field_key, e.target.value)}
                className="studio-input resize-none"
              />
            )}

            {field.field_type === 'select' && (
              <select
                value={typeof current === 'string' ? current : ''}
                onChange={(e) => onChangeValue(field.field_key, e.target.value)}
                className="studio-input"
              >
                <option value="">Select an option...</option>
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                    {opt.price_delta > 0 ? ` (+${formatINR(opt.price_delta)})` : ''}
                  </option>
                ))}
              </select>
            )}

            {field.field_type === 'color' && (
              <div className="flex flex-wrap gap-2.5">
                {field.options.map((opt) => {
                  const active = current === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeValue(field.field_key, opt.value)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition ${
                        active
                          ? 'border-burnt bg-burnt/10 text-charcoal ring-2 ring-burnt/20'
                          : 'border-charcoal/15 bg-offwhite text-charcoal hover:border-charcoal/40'
                      }`}
                    >
                      {opt.hex && (
                        <span
                          className="w-4 h-4 rounded-full border border-charcoal/20 shrink-0"
                          style={{ backgroundColor: opt.hex }}
                        />
                      )}
                      <span>{opt.label}</span>
                      {opt.price_delta > 0 && (
                        <span className="text-burnt tabular-nums">+{formatINR(opt.price_delta)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {(field.field_type === 'radio' || field.field_type === 'size') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {field.options.map((opt) => {
                  const active = current === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeValue(field.field_key, opt.value)}
                      className={`text-left px-4 py-3 rounded-xl border text-xs transition flex items-center justify-between gap-2 ${
                        active
                          ? 'border-burnt bg-offwhite text-charcoal font-semibold ring-2 ring-burnt/20'
                          : 'border-charcoal/15 bg-offwhite/70 text-charcoal hover:border-charcoal/40'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.price_delta > 0 && (
                        <span className="text-burnt font-semibold tabular-nums shrink-0">
                          +{formatINR(opt.price_delta)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {field.field_type === 'multiselect' && (
              <div className="space-y-2">
                {field.options.map((opt) => {
                  const arr = Array.isArray(current) ? current : [];
                  const checked = arr.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs cursor-pointer transition ${
                        checked
                          ? 'border-burnt bg-offwhite text-charcoal font-medium'
                          : 'border-charcoal/15 bg-offwhite/60 text-charcoal'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...arr, opt.value]
                              : arr.filter((v) => v !== opt.value);
                            onChangeValue(field.field_key, next);
                          }}
                          className="accent-burnt w-4 h-4 rounded"
                        />
                        {opt.label}
                      </span>
                      {opt.price_delta > 0 && (
                        <span className="text-burnt font-semibold tabular-nums">
                          +{formatINR(opt.price_delta)}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}

            {(field.field_type === 'image_upload' || field.field_type === 'file_upload') && (
              <div className="rounded-xl border border-dashed border-charcoal/25 bg-offwhite p-4">
                <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    {uploadingKey === field.field_key ? (
                      <Loader2 className="w-5 h-5 text-burnt animate-spin shrink-0" />
                    ) : uploaded ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    ) : (
                      <Upload className="w-5 h-5 text-bronze shrink-0" />
                    )}
                    <div className="text-xs">
                      {uploaded ? (
                        <span className="font-semibold text-charcoal flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-burnt" />
                          {uploaded.original_name}
                        </span>
                      ) : (
                        <span className="text-warmgray">
                          {field.field_type === 'image_upload'
                            ? 'Click to upload JPG, PNG or WebP (max 10 MB)'
                            : 'Click to upload STL, OBJ, 3MF, PDF, or Image'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {uploaded && !field.is_required && onRemoveUpload && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onRemoveUpload(field.field_key);
                        }}
                        className="px-3 py-2 rounded-lg border border-charcoal/15 text-xs font-medium text-warmgray hover:text-red-700 hover:border-red-200 transition"
                      >
                        Remove
                      </button>
                    )}
                    <span className="px-3.5 py-2 rounded-lg bg-cream text-xs font-semibold text-charcoal hover:bg-beige transition text-center">
                      {uploaded ? 'Replace File' : 'Choose File'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept={
                      field.field_type === 'image_upload'
                        ? '.jpg,.jpeg,.png,.webp'
                        : '.stl,.obj,.3mf,.pdf,.svg,.jpg,.jpeg,.png,.webp'
                    }
                    className="hidden"
                    onChange={(e) => handleFilePick(field, e.target.files?.[0])}
                  />
                </label>
              </div>
            )}

            {field.help_text && (
              <p className="text-[11px] text-warmgray">{field.help_text}</p>
            )}
          </div>
        );
      })}
    </div>
  );
};
