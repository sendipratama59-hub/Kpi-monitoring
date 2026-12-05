import React, { useState } from 'react';
import { Sparkles, SlidersHorizontal, RotateCcw, Layers, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import { MasterLcdItem } from './types';
import {
  ColumnMappingRecord,
  MASTER_LCD_FIELD_META,
  MasterLcdTargetField
} from './uploadMappingUtils';

interface MasterLcdUploadMappingPanelProps {
  sheetNames: string[];
  selectedSheet: string;
  onSheetChange: (sheetName: string) => void;
  availableColumns: string[];
  mappingMode: 'auto' | 'manual';
  onMappingModeChange: (mode: 'auto' | 'manual') => void;
  columnMapping: ColumnMappingRecord;
  onColumnMappingChange: (field: MasterLcdTargetField, colName: string) => void;
  onResetAutoMapping: () => void;
  previewItems: MasterLcdItem[];
}

export function MasterLcdUploadMappingPanel({
  sheetNames,
  selectedSheet,
  onSheetChange,
  availableColumns,
  mappingMode,
  onMappingModeChange,
  columnMapping,
  onColumnMappingChange,
  onResetAutoMapping,
  previewItems
}: MasterLcdUploadMappingPanelProps) {
  const [showExtraFields, setShowExtraFields] = useState(false);

  const mainFields = MASTER_LCD_FIELD_META.filter((f) => f.group === 'main');
  const extraFields = MASTER_LCD_FIELD_META.filter((f) => f.group === 'extra');

  const mappedCount = MASTER_LCD_FIELD_META.filter((f) => Boolean(columnMapping[f.key])).length;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
      {/* Mode Switcher & Sheet Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200">
        <div>
          <span className="text-xs font-bold text-slate-800 block">
            Pengaturan Mapping Header Excel:
          </span>
          <span className="text-[11px] text-slate-500">
            {mappedCount} dari {MASTER_LCD_FIELD_META.length} kolom terpetakan ({availableColumns.length} kolom ditemukan di Excel)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => {
              onMappingModeChange('auto');
              onResetAutoMapping();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
              mappingMode === 'auto'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Otomatis</span>
          </button>
          <button
            type="button"
            onClick={() => onMappingModeChange('manual')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
              mappingMode === 'manual'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Mapping Manual</span>
          </button>
        </div>
      </div>

      {/* Sheet selector when Excel has multiple sheets */}
      {sheetNames.length > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg p-2.5">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            Pilih Sheet Excel:
          </span>
          <select
            value={selectedSheet}
            onChange={(e) => onSheetChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-800 w-full sm:w-64"
          >
            {sheetNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Auto Mode Compact Summary */}
      {mappingMode === 'auto' && (
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              Header Excel dideteksi otomatis. Jika nama kolom di file Anda berbeda, klik{' '}
              <button
                type="button"
                onClick={() => onMappingModeChange('manual')}
                className="text-indigo-600 font-bold hover:underline"
              >
                Mapping Manual
              </button>
              .
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MASTER_LCD_FIELD_META.map((field) => {
              const mappedCol = columnMapping[field.key];
              if (!mappedCol && field.group === 'extra') return null;
              return (
                <span
                  key={field.key}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                    mappedCol
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <span className="font-bold">{field.label}:</span>
                  <span>{mappedCol || (field.key === 'brand_' ? 'Auto-deteksi' : 'Belum terdeteksi')}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Mapping Grid */}
      {mappingMode === 'manual' && (
        <div className="bg-white border border-indigo-200 rounded-xl p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-950">
              Cocokkan Kolom Database dengan Header Excel Anda:
            </span>
            <button
              type="button"
              onClick={onResetAutoMapping}
              className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1 rounded-md transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Deteksi Ulang Otomatis
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {mainFields.map((field) => {
              const val = columnMapping[field.key];
              return (
                <div key={field.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">
                      {field.label}
                    </label>
                    {field.hint && (
                      <span className="text-[10px] text-slate-400">{field.hint}</span>
                    )}
                  </div>
                  <select
                    value={val}
                    onChange={(e) => onColumnMappingChange(field.key, e.target.value)}
                    className={`w-full px-2.5 py-1.5 text-xs border rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      val
                        ? 'bg-emerald-50/40 border-emerald-300 text-slate-800'
                        : 'bg-slate-50 border-slate-300 text-slate-500'
                    }`}
                  >
                    <option value="">
                      {field.key === 'brand_'
                        ? '-- Auto-deteksi dari Nama/Model LCD --'
                        : '-- Tidak Dipilih / Kosongkan --'}
                    </option>
                    {availableColumns.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          {/* Collapsible Extra Fields */}
          <div className="pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowExtraFields(!showExtraFields)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-indigo-600 transition-colors"
            >
              {showExtraFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>Kolom Tambahan Opsional (Status LCD, OLED, iPhone New, Baterai)</span>
            </button>

            {showExtraFields && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
                {extraFields.map((field) => {
                  const val = columnMapping[field.key];
                  return (
                    <div key={field.key} className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        {field.label}
                      </label>
                      <select
                        value={val}
                        onChange={(e) => onColumnMappingChange(field.key, e.target.value)}
                        className={`w-full px-2.5 py-1.5 text-xs border rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                          val
                            ? 'bg-emerald-50/40 border-emerald-300 text-slate-800'
                            : 'bg-slate-50 border-slate-300 text-slate-500'
                        }`}
                      >
                        <option value="">-- Tidak Dipilih / Kosongkan --</option>
                        {availableColumns.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sample 3-Row Preview Table */}
      {previewItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              Pratinjau 3 Baris Pertama Hasil Mapping:
            </span>
          </div>
          <div className="overflow-x-auto w-full">
            <table className="w-full text-[11px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <th className="px-2 py-1 font-bold whitespace-nowrap">Kode LCD</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap">Brand</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap">Brand HP</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap">Nama / Model</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap text-right">Hrg Box</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap text-right">Hrg Pcs</th>
                  <th className="px-2 py-1 font-bold whitespace-nowrap text-right">Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewItems.slice(0, 3).map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-2 py-1 font-mono text-slate-700 whitespace-nowrap">{item.kode_lcd || '-'}</td>
                    <td className="px-2 py-1 font-bold text-indigo-700 whitespace-nowrap">{item.brand_ || '-'}</td>
                    <td className="px-2 py-1 text-slate-700 whitespace-nowrap">{item.brand_hp || '-'}</td>
                    <td className="px-2 py-1 text-slate-600 max-w-[180px] truncate">
                      {item.model_lcd || item.nama_lcd || '-'}
                    </td>
                    <td className="px-2 py-1 text-right font-mono text-slate-700 whitespace-nowrap">
                      {item.harga_box.toLocaleString('id-ID')}
                    </td>
                    <td className="px-2 py-1 text-right font-mono text-slate-700 whitespace-nowrap">
                      {item.harga_pcs.toLocaleString('id-ID')}
                    </td>
                    <td className="px-2 py-1 text-right font-mono text-slate-700 whitespace-nowrap">
                      {item.stock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
