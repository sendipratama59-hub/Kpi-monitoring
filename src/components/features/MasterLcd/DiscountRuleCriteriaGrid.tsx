import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import { DEFAULT_COLUMNS, MasterLcdItem } from './types';
import { DiscountMultiSelectDropdown } from './DiscountMultiSelectDropdown';
import {
  DiscountColumnDescriptor,
  PrimaryFilterField,
  buildDiscountColumnDescriptors,
  extractDiscountColumnOptions
} from './discountColumnHelpers';

interface DiscountRuleCriteriaGridProps {
  items: MasterLcdItem[];
  visibleKeys?: string[];
  availableBrandsHp?: string[];
  primaryValues: Record<PrimaryFilterField, string[]>;
  onPrimaryChange: (field: PrimaryFilterField, vals: string[]) => void;
  extraValues: Record<string, string[]>;
  onExtraChange: (colKey: string, vals: string[]) => void;
  onResetAll: () => void;
}

export function DiscountRuleCriteriaGrid({
  items,
  visibleKeys,
  availableBrandsHp = [],
  primaryValues,
  onPrimaryChange,
  extraValues,
  onExtraChange,
  onResetAll
}: DiscountRuleCriteriaGridProps) {
  const [headerFilterTab, setHeaderFilterTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [headerSearch, setHeaderSearch] = useState('');

  const activeKeySet = useMemo(() => {
    const keys =
      visibleKeys && visibleKeys.length > 0
        ? visibleKeys
        : DEFAULT_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key);
    return new Set(keys);
  }, [visibleKeys]);

  const descriptors = useMemo(() => buildDiscountColumnDescriptors(items), [items]);

  const optionsByColumn = useMemo(
    () => extractDiscountColumnOptions(items, descriptors, availableBrandsHp),
    [items, descriptors, availableBrandsHp]
  );

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    descriptors.forEach((d) => {
      if (activeKeySet.has(d.key)) active++;
      else inactive++;
    });
    return { total: descriptors.length, active, inactive };
  }, [descriptors, activeKeySet]);

  const filteredDescriptors = useMemo(() => {
    const q = headerSearch.trim().toLowerCase();
    return descriptors.filter((d) => {
      const isActive = activeKeySet.has(d.key);
      if (headerFilterTab === 'active' && !isActive) return false;
      if (headerFilterTab === 'inactive' && isActive) return false;
      if (q && !d.label.toLowerCase().includes(q) && !d.key.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [descriptors, activeKeySet, headerFilterTab, headerSearch]);

  const customFilterCount = useMemo(() => {
    let count = 0;
    (['brandHp', 'statusLcd', 'oled', 'brandLcd'] as PrimaryFilterField[]).forEach((f) => {
      if (!primaryValues[f].includes('ALL')) count++;
    });
    Object.values(extraValues).forEach((vals) => {
      if (vals && !vals.includes('ALL')) count++;
    });
    return count;
  }, [primaryValues, extraValues]);

  const getSelectedForDescriptor = (desc: DiscountColumnDescriptor): string[] => {
    if (desc.primaryField) return primaryValues[desc.primaryField];
    return extraValues[desc.key] || ['ALL'];
  };

  const handleChangeForDescriptor = (desc: DiscountColumnDescriptor, vals: string[]) => {
    if (desc.primaryField) {
      onPrimaryChange(desc.primaryField, vals);
    } else {
      onExtraChange(desc.key, vals);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Header Filter Tabs + Search + Reset */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setHeaderFilterTab('all')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors border ${
              headerFilterTab === 'all'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Semua Header ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setHeaderFilterTab('active')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors border ${
              headerFilterTab === 'active'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Aktif di Tabel ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => setHeaderFilterTab('inactive')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors border ${
              headerFilterTab === 'inactive'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tidak Aktif / Tersembunyi ({counts.inactive})
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 sm:w-44">
            <input
              type="text"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder="Cari header kolom..."
              className="w-full pl-6 pr-5 py-1 text-[11px] bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            {headerSearch && (
              <button
                type="button"
                onClick={() => setHeaderSearch('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {customFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md shrink-0 transition-colors"
              title="Kembalikan semua filter header ke Semua"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset ({customFilterCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* All Column Criteria Dropdowns */}
      {filteredDescriptors.length === 0 ? (
        <div className="p-4 text-center text-xs text-slate-400 bg-white border border-dashed border-slate-200 rounded-lg">
          Tidak ada header kolom yang cocok dengan pencarian &quot;{headerSearch}&quot;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredDescriptors.map((desc) => {
            const isColActive = activeKeySet.has(desc.key);
            const badge = desc.isCustomRaw ? 'Custom' : isColActive ? 'Aktif' : 'Nonaktif';

            return (
              <DiscountMultiSelectDropdown
                key={desc.key}
                label={`${desc.label}:`}
                labelBadge={badge}
                allOptionLabel={desc.allOptionLabel}
                options={optionsByColumn[desc.key] || []}
                selectedValues={getSelectedForDescriptor(desc)}
                onChange={(vals) => handleChangeForDescriptor(desc, vals)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
