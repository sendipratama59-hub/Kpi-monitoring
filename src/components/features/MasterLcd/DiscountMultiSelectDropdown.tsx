import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

interface DiscountMultiSelectDropdownProps {
  label: string;
  labelBadge?: 'Aktif' | 'Nonaktif' | 'Custom';
  allOptionLabel: string;
  options: string[];
  selectedValues: string[]; // e.g. ['ALL'] or ['IPHONE', 'SAMSUNG']
  onChange: (selected: string[]) => void;
  placeholder?: string;
  className?: string;
}

const MAX_RENDERED_OPTIONS = 150;

export function DiscountMultiSelectDropdown({
  label,
  labelBadge,
  allOptionLabel,
  options,
  selectedValues,
  onChange,
  className = ''
}: DiscountMultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAllSelected = useMemo(() => {
    if (!selectedValues || selectedValues.length === 0) return false;
    if (selectedValues.includes('ALL')) return true;
    if (options.length > 0 && options.every(opt => selectedValues.includes(opt))) return true;
    return false;
  }, [selectedValues, options]);

  const selectedCount = useMemo(() => {
    if (isAllSelected) return options.length;
    return selectedValues.filter(v => options.includes(v)).length;
  }, [isAllSelected, selectedValues, options]);

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase();
    return options.filter(opt => opt.toLowerCase().includes(q));
  }, [options, searchQuery]);

  const visibleOptions = useMemo(() => {
    return filteredOptions.slice(0, MAX_RENDERED_OPTIONS);
  }, [filteredOptions]);

  const toggleAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange(['ALL']);
    }
  };

  const toggleOption = (opt: string) => {
    if (isAllSelected) {
      const allOthers = options.filter(o => o !== opt);
      onChange(allOthers);
    } else {
      let next: string[];
      if (selectedValues.includes(opt)) {
        next = selectedValues.filter(o => o !== opt);
      } else {
        next = [...selectedValues, opt];
      }

      if (options.length > 0 && next.length === options.length) {
        onChange(['ALL']);
      } else {
        onChange(next);
      }
    }
  };

  const displayLabel = useMemo(() => {
    if (isAllSelected) return allOptionLabel;
    if (selectedValues.length === 0) return 'Pilih minimal 1 (0)';
    if (selectedValues.length === 1) return selectedValues[0];
    if (selectedValues.length <= 2) return selectedValues.join(', ');
    return `${selectedValues.length} item dipilih`;
  }, [isAllSelected, allOptionLabel, selectedValues]);

  const isEmpty = !isAllSelected && selectedValues.length === 0;

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && (
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <label className="block text-[11px] font-semibold text-slate-700 truncate" title={label}>
            {label}
          </label>
          {labelBadge && (
            <span
              className={`text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0 ${
                labelBadge === 'Aktif'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : labelBadge === 'Custom'
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                  : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}
            >
              {labelBadge}
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs border rounded-lg bg-white hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium text-left ${
          isEmpty
            ? 'border-amber-400 text-amber-700 bg-amber-50/40'
            : !isAllSelected
            ? 'border-indigo-400 text-indigo-900 bg-indigo-50/20'
            : 'border-slate-300 text-slate-800'
        }`}
      >
        <span className="truncate pr-1">{displayLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white rounded-xl shadow-xl border border-slate-200 text-xs overflow-hidden flex flex-col min-w-[210px]">
          {/* Search bar if many options */}
          {options.length > 5 && (
            <div className="p-1.5 border-b border-slate-100 bg-slate-50">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={`Cari ${label.replace(':', '')}...`}
                  className="w-full pl-6 pr-5 py-1 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-48 overflow-y-auto p-1 space-y-0.5">
            {/* All Checkbox Option */}
            <label className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-indigo-50/60 cursor-pointer font-bold text-indigo-900 border-b border-slate-100">
              <div className="flex items-center gap-2 truncate">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleAll}
                  className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 shrink-0"
                />
                <span className="truncate">{allOptionLabel}</span>
              </div>
              <span className="text-[10px] font-mono text-indigo-600 shrink-0 ml-1">
                {selectedCount}/{options.length}
              </span>
            </label>

            {/* Individual Options */}
            {visibleOptions.length === 0 ? (
              <div className="px-2 py-3 text-center text-slate-400 text-[11px]">
                Tidak ada opsi cocok
              </div>
            ) : (
              <>
                {visibleOptions.map(opt => {
                  const isChecked = isAllSelected || selectedValues.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`flex items-center justify-between px-2 py-1 rounded cursor-pointer text-slate-700 transition-colors ${
                        isChecked ? 'bg-indigo-50/40 text-indigo-900 font-medium' : 'hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate pr-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleOption(opt)}
                          className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 shrink-0"
                        />
                        <span className="truncate" title={opt}>{opt}</span>
                      </div>
                    </label>
                  );
                })}
                {filteredOptions.length > MAX_RENDERED_OPTIONS && (
                  <div className="px-2 py-1.5 text-[10px] text-center text-slate-400 bg-slate-50 rounded mt-1">
                    Menampilkan {MAX_RENDERED_OPTIONS} dari {filteredOptions.length.toLocaleString()} opsi. Gunakan pencarian di atas untuk hasil spesifik.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
