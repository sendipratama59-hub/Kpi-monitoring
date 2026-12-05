import React, { useState, useMemo } from 'react';
import { Percent, Plus, Trash2, AlertCircle, Sliders, X } from 'lucide-react';
import { DiscountRule, DiscountType, MasterLcdItem } from '../types';
import { DiscountRuleCriteriaGrid } from '../DiscountRuleCriteriaGrid';
import { matchesDiscountRule } from '../discountUtils';
import {
  PrimaryFilterField,
  buildRuleFromSelections,
  formatMultiTag,
  getDiscountColumnLabel,
  hasEmptyFilterSelection,
  isGlobalAllRule
} from '../discountColumnHelpers';

interface TemplateDiscountConfigProps {
  discountRules: DiscountRule[];
  onChangeDiscountRules: (rules: DiscountRule[]) => void;
  availableBrandsHp: string[];
  items?: MasterLcdItem[];
  visibleKeys?: string[];
}

const DEFAULT_PRIMARY_VALUES: Record<PrimaryFilterField, string[]> = {
  brandHp: ['ALL'],
  statusLcd: ['ALL'],
  oled: ['ALL'],
  brandLcd: ['ALL']
};

export function TemplateDiscountConfig({
  discountRules,
  onChangeDiscountRules,
  availableBrandsHp,
  items = [],
  visibleKeys
}: TemplateDiscountConfigProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form State for new rule (all active + inactive column headers)
  const [primaryValues, setPrimaryValues] = useState<Record<PrimaryFilterField, string[]>>(DEFAULT_PRIMARY_VALUES);
  const [extraValues, setExtraValues] = useState<Record<string, string[]>>({});
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(5);

  const handlePrimaryChange = (field: PrimaryFilterField, vals: string[]) => {
    setPrimaryValues((prev) => ({ ...prev, [field]: vals }));
  };

  const handleExtraChange = (colKey: string, vals: string[]) => {
    setExtraValues((prev) => {
      if (vals.includes('ALL')) {
        const next = { ...prev };
        delete next[colKey];
        return next;
      }
      return { ...prev, [colKey]: vals };
    });
  };

  const handleResetCriteria = () => {
    setPrimaryValues(DEFAULT_PRIMARY_VALUES);
    setExtraValues({});
  };

  // Preview match count
  const previewMatchCount = useMemo(() => {
    if (items.length === 0) return 0;
    const mockRule = buildRuleFromSelections({
      id: 'preview',
      primaryValues,
      extraValues,
      discountType,
      discountValue: Number(discountValue) || 0,
      isActive: true
    });
    return items.filter((item) => matchesDiscountRule(item, mockRule)).length;
  }, [items, primaryValues, extraValues, discountType, discountValue]);

  const handleToggleRule = (id: string) => {
    onChangeDiscountRules(
      discountRules.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
    );
  };

  const handleDeleteRule = (id: string) => {
    onChangeDiscountRules(discountRules.filter((r) => r.id !== id));
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (hasEmptyFilterSelection(primaryValues, extraValues)) {
      setFormError('Pilih minimal 1 item pada setiap header kolom yang dipilih (jangan biarkan 0 terpilih).');
      return;
    }

    const numVal = Number(discountValue);
    if (!numVal || numVal <= 0) {
      setFormError('Masukkan nilai diskon lebih besar dari 0.');
      return;
    }

    if (discountType === 'percentage' && numVal > 100) {
      setFormError('Persentase diskon tidak boleh lebih dari 100%.');
      return;
    }

    const newRule = buildRuleFromSelections({
      id: `rule_tmpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      primaryValues,
      extraValues,
      discountType,
      discountValue: numVal,
      isActive: true
    });

    onChangeDiscountRules([newRule, ...discountRules]);
    setShowAddForm(false);
    setDiscountValue(5);
  };

  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5 text-rose-600" />
            <span>Aturan Diskon Template:</span>
          </span>
          <span className="text-[11px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-100">
            {discountRules.filter((r) => r.isActive).length} Aktif dari {discountRules.length} Aturan
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm(!showAddForm);
            setFormError(null);
          }}
          className="flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-md transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Batal Tambah' : 'Tambah Aturan Diskon'}</span>
        </button>
      </div>

      {/* Add New Rule Form */}
      {showAddForm && (
        <form onSubmit={handleAddRule} className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-3">
          {formError && (
            <div className="p-2.5 bg-white border border-rose-300 rounded-lg text-xs text-rose-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="p-0.5 text-rose-400 hover:text-rose-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-rose-600" />
              Buat Aturan Diskon Baru:
            </span>
            {items.length > 0 && (
              <span className="text-[11px] font-semibold text-rose-700">
                Target:{' '}
                <strong className={previewMatchCount === 0 ? 'text-rose-600' : 'text-indigo-700'}>
                  {previewMatchCount.toLocaleString()}
                </strong>{' '}
                item
              </span>
            )}
          </div>

          {/* All Active & Inactive Column Headers */}
          <DiscountRuleCriteriaGrid
            items={items}
            visibleKeys={visibleKeys}
            availableBrandsHp={availableBrandsHp}
            primaryValues={primaryValues}
            onPrimaryChange={handlePrimaryChange}
            extraValues={extraValues}
            onExtraChange={handleExtraChange}
            onResetAll={handleResetCriteria}
          />

          {/* Type, Value & Save */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-rose-200/70">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Tipe Diskon:</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium"
              >
                <option value="percentage">Persentase (%)</option>
                <option value="nominal_pcs">Nominal (Rp/pcs)</option>
                <option value="nominal_box">Nominal (Rp/box)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Nilai Diskon:</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-bold"
                  placeholder={discountType === 'percentage' ? 'Contoh: 5' : 'Contoh: 10000'}
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-colors shrink-0 flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Rules list */}
      {discountRules.length === 0 ? (
        <div className="py-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
          <AlertCircle className="w-5 h-5 mx-auto mb-1 text-slate-300" />
          Tidak ada aturan diskon dalam template ini (harga normal).
        </div>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {discountRules.map((rule) => {
            const matchCount =
              items.length > 0
                ? items.filter((i) => matchesDiscountRule(i, { ...rule, isActive: true })).length
                : null;
            const extraEntries = Object.entries(rule.extraColumnFilters || {}).filter(
              ([, vals]) => vals && !vals.includes('ALL')
            );

            return (
              <div
                key={rule.id}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition-colors ${
                  rule.isActive
                    ? 'bg-rose-50/40 border-rose-200 text-slate-800'
                    : 'bg-slate-50 border-slate-200 text-slate-400 opacity-70'
                }`}
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 bg-rose-100 text-rose-700 font-black text-xs rounded-md">
                      {rule.discountType === 'percentage'
                        ? `Diskon ${rule.discountValue}%`
                        : rule.discountType === 'nominal_pcs'
                        ? `-Rp ${rule.discountValue.toLocaleString()}/pcs`
                        : `-Rp ${rule.discountValue.toLocaleString()}/box`}
                    </span>

                    {rule.targetBrandLcd !== 'ALL' && (
                      <span
                        className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-bold rounded"
                        title={rule.targetBrandLcd}
                      >
                        Brand: {formatMultiTag(rule.targetBrandLcd)}
                      </span>
                    )}

                    {rule.targetBrandHp !== 'ALL' && (
                      <span
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-semibold rounded"
                        title={rule.targetBrandHp}
                      >
                        HP: {formatMultiTag(rule.targetBrandHp)}
                      </span>
                    )}

                    {rule.targetStatusLcd && rule.targetStatusLcd !== 'ALL' && (
                      <span
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-semibold rounded"
                        title={rule.targetStatusLcd}
                      >
                        Status: {formatMultiTag(rule.targetStatusLcd)}
                      </span>
                    )}

                    {rule.targetOled && rule.targetOled !== 'ALL' && (
                      <span
                        className="px-2 py-0.5 bg-purple-50 text-purple-700 text-[10px] font-semibold rounded"
                        title={rule.targetOled}
                      >
                        OLED: {formatMultiTag(rule.targetOled)}
                      </span>
                    )}

                    {extraEntries.map(([colKey, vals]) => (
                      <span
                        key={colKey}
                        className="px-2 py-0.5 bg-sky-50 text-sky-700 text-[10px] font-semibold rounded border border-sky-100"
                        title={vals.join(', ')}
                      >
                        {getDiscountColumnLabel(colKey)}: {formatMultiTag(vals)}
                      </span>
                    ))}

                    {isGlobalAllRule(rule) && (
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-bold rounded">
                        Semua Item LCD
                      </span>
                    )}
                  </div>

                  {matchCount !== null && (
                    <div className="text-[10px] text-slate-400">
                      Berlaku untuk <strong>{matchCount.toLocaleString()}</strong> item produk
                      {!rule.isActive && ' (Nonaktif)'}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule.id)}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded transition-colors ${
                      rule.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {rule.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                    title="Hapus Aturan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
