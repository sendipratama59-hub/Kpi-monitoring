import React, { useState, useMemo, useEffect } from 'react';
import { MasterLcdItem, DiscountRule, DiscountType } from './types';
import { matchesDiscountRule } from './discountUtils';
import { DiscountRuleCriteriaGrid } from './DiscountRuleCriteriaGrid';
import {
  PrimaryFilterField,
  buildRuleFromSelections,
  formatMultiTag,
  getDiscountColumnLabel,
  hasEmptyFilterSelection,
  isGlobalAllRule
} from './discountColumnHelpers';
import {
  Percent,
  Plus,
  Trash2,
  X,
  CheckCircle,
  RotateCcw,
  Sparkles,
  Sliders,
  Info,
  AlertCircle
} from 'lucide-react';

interface MasterLcdDiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: DiscountRule[];
  onSaveRules: (rules: DiscountRule[]) => void;
  items: MasterLcdItem[];
  visibleKeys?: string[];
}

const DEFAULT_PRIMARY_VALUES: Record<PrimaryFilterField, string[]> = {
  brandHp: ['ALL'],
  statusLcd: ['ALL'],
  oled: ['ALL'],
  brandLcd: ['ALL']
};

export function MasterLcdDiscountModal({
  isOpen,
  onClose,
  rules,
  onSaveRules,
  items,
  visibleKeys
}: MasterLcdDiscountModalProps) {
  const [localRules, setLocalRules] = useState<DiscountRule[]>(rules);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLocalRules(rules);
      setFormError(null);
    }
  }, [isOpen, rules]);

  // Form State for new rule (all active + inactive column headers)
  const [primaryValues, setPrimaryValues] = useState<Record<PrimaryFilterField, string[]>>(DEFAULT_PRIMARY_VALUES);
  const [extraValues, setExtraValues] = useState<Record<string, string[]>>({});
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(5);

  // Quick global discount state
  const [quickGlobalPercent, setQuickGlobalPercent] = useState<string>('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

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

  // Preview how many items match the current form before adding
  const previewMatchCount = useMemo(() => {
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

  if (!isOpen) return null;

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
      id: `rule_${Date.now()}`,
      primaryValues,
      extraValues,
      discountType,
      discountValue: numVal,
      isActive: true
    });

    setLocalRules((prev) => [newRule, ...prev]);
    setDiscountValue(5);
  };

  const handleApplyQuickGlobal = () => {
    setFormError(null);
    const val = parseFloat(quickGlobalPercent);
    if (isNaN(val) || val <= 0 || val > 100) {
      setFormError('Masukkan persentase diskon global antara 0.1% hingga 100%.');
      return;
    }

    const globalRule: DiscountRule = {
      id: `global_${Date.now()}`,
      name: `Diskon Global ${val}%`,
      targetBrandLcd: 'ALL',
      targetBrandHp: 'ALL',
      targetStatusLcd: 'ALL',
      targetOled: 'ALL',
      discountType: 'percentage',
      discountValue: val,
      isActive: true
    };

    setLocalRules((prev) => [globalRule, ...prev]);
    setQuickGlobalPercent('');
  };

  const handleToggleRule = (id: string) => {
    setLocalRules((prev) => prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r)));
  };

  const handleDeleteRule = (id: string) => {
    setLocalRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSaveAndClose = () => {
    onSaveRules(localRules);
    onClose();
  };

  const handleConfirmResetAll = () => {
    setLocalRules([]);
    onSaveRules([]);
    setShowResetConfirm(false);
  };

  const xpasRulesCount = localRules.filter((r) =>
    r.targetBrandLcd.split(',').map((s) => s.trim().toUpperCase()).includes('XPAS')
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Atur Diskon &amp; Harga Otomatis</h3>
              <p className="text-xs text-slate-500">
                Pilih kriteria dari seluruh header kolom (aktif maupun tidak aktif) untuk mengatur diskon custom
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between gap-2">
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

          {/* Quick Global Preset */}
          <div className="bg-gradient-to-r from-rose-50 to-orange-50 border border-rose-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-500 shrink-0" />
              <div>
                <span className="text-xs font-bold text-slate-800 block">Diskon Cepat untuk Semua LCD:</span>
                <span className="text-[11px] text-slate-500">Terapkan persentase diskon langsung ke seluruh item</span>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-28">
                <input
                  type="number"
                  min="0.1"
                  max="100"
                  step="any"
                  placeholder="Contoh: 5"
                  value={quickGlobalPercent}
                  onChange={(e) => setQuickGlobalPercent(e.target.value)}
                  className="w-full pl-3 pr-7 py-1.5 text-xs bg-white border border-rose-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 font-bold text-slate-800"
                />
                <span className="absolute right-2.5 top-2 text-xs font-bold text-slate-400">%</span>
              </div>
              <button
                type="button"
                onClick={handleApplyQuickGlobal}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-2xs transition-colors shrink-0"
              >
                Terapkan Semua
              </button>
            </div>
          </div>

          {/* Form Create Specific Rule */}
          <form onSubmit={handleAddRule} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-indigo-600" />
                Tambah Aturan Diskon Khusus:
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Target:{' '}
                <strong className={previewMatchCount === 0 ? 'text-rose-600' : 'text-indigo-600'}>
                  {previewMatchCount.toLocaleString()}
                </strong>{' '}
                item
              </span>
            </div>

            {/* All Active & Inactive Column Headers */}
            <DiscountRuleCriteriaGrid
              items={items}
              visibleKeys={visibleKeys}
              primaryValues={primaryValues}
              onPrimaryChange={handlePrimaryChange}
              extraValues={extraValues}
              onExtraChange={handleExtraChange}
              onResetAll={handleResetCriteria}
            />

            {/* Discount Type & Value */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tipe Diskon:
                </label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="percentage">Persen (%)</option>
                  <option value="nominal_pcs">Nominal per Pcs (Rp)</option>
                  <option value="nominal_box">Nominal per Box (Rp)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Nilai Diskon:
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-bold"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* List of Active Rules */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Daftar Aturan Diskon ({localRules.length}):
              </span>
              {localRules.length > 0 && (
                showResetConfirm ? (
                  <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg animate-in fade-in zoom-in-95 duration-100">
                    <span className="text-[11px] font-bold text-rose-800">Hapus semua aturan?</span>
                    <button
                      type="button"
                      onClick={handleConfirmResetAll}
                      className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] rounded transition-colors"
                    >
                      Ya, Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(false)}
                      className="px-2 py-0.5 bg-white border border-slate-300 text-slate-700 font-bold text-[10px] rounded hover:bg-slate-50 transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(true)}
                    className="text-[11px] text-red-600 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <RotateCcw className="w-3 h-3" /> Hapus Semua Aturan
                  </button>
                )
              )}
            </div>

            {/* Note for multi-tier discounts */}
            {xpasRulesCount > 1 && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800 flex items-start gap-2">
                <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Pemberitahuan Multi-Tier Diskon XPAS:</span>
                  <p className="mt-0.5 text-emerald-700">
                    Tersedia {xpasRulesCount} variasi diskon XPAS. Pada menu <strong>Ekspor Excel</strong>, Anda bisa memilih diskon mana yang ingin digunakan, atau otomatis mengekspor kedua tier menjadi sheet terpisah.
                  </p>
                </div>
              </div>
            )}

            {localRules.length === 0 ? (
              <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                Belum ada aturan diskon yang ditambahkan. Harga masih menggunakan harga master asli.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {localRules.map((rule) => {
                  const matchCount = items.filter((item) => matchesDiscountRule(item, { ...rule, isActive: true })).length;
                  const extraEntries = Object.entries(rule.extraColumnFilters || {}).filter(
                    ([, vals]) => vals && !vals.includes('ALL')
                  );

                  return (
                    <div
                      key={rule.id}
                      className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 transition-all ${
                        rule.isActive ? 'bg-white border-slate-200 shadow-2xs' : 'bg-slate-50 border-slate-200 opacity-60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* Discount Badge */}
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-700 font-black text-xs rounded-md">
                            {rule.discountType === 'percentage'
                              ? `Diskon ${rule.discountValue}%`
                              : rule.discountType === 'nominal_pcs'
                              ? `-Rp ${rule.discountValue.toLocaleString()}/pcs`
                              : `-Rp ${rule.discountValue.toLocaleString()}/box`}
                          </span>

                          {rule.targetBrandLcd !== 'ALL' && (
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[11px] font-bold rounded" title={rule.targetBrandLcd}>
                              Brand: {formatMultiTag(rule.targetBrandLcd)}
                            </span>
                          )}

                          {rule.targetBrandHp !== 'ALL' && (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] font-semibold rounded" title={rule.targetBrandHp}>
                              HP: {formatMultiTag(rule.targetBrandHp)}
                            </span>
                          )}

                          {rule.targetStatusLcd !== 'ALL' && (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] font-semibold rounded" title={rule.targetStatusLcd}>
                              Status: {formatMultiTag(rule.targetStatusLcd)}
                            </span>
                          )}

                          {rule.targetOled !== 'ALL' && (
                            <span className="px-2 py-0.5 bg-purple-50 text-purple-700 text-[11px] font-semibold rounded" title={rule.targetOled}>
                              OLED: {formatMultiTag(rule.targetOled)}
                            </span>
                          )}

                          {extraEntries.map(([colKey, vals]) => (
                            <span
                              key={colKey}
                              className="px-2 py-0.5 bg-sky-50 text-sky-700 text-[11px] font-semibold rounded border border-sky-100"
                              title={vals.join(', ')}
                            >
                              {getDiscountColumnLabel(colKey)}: {formatMultiTag(vals)}
                            </span>
                          ))}

                          {isGlobalAllRule(rule) && (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[11px] font-bold rounded">
                              Semua Item LCD
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-400">
                          Berlaku untuk <strong>{matchCount.toLocaleString()}</strong> item produk
                          {!rule.isActive && ' (Nonaktif)'}
                        </div>
                      </div>

                      {/* Rule Actions */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleToggleRule(rule.id)}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded transition-colors ${
                            rule.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {rule.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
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
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveAndClose}
            className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 shadow-md transition-all"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Terapkan ({localRules.filter((r) => r.isActive).length} Aturan Aktif)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
