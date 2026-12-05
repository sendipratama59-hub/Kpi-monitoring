import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Upload, X, FileSpreadsheet, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../../../services/supabase';
import {
  ColumnMappingRecord,
  EMPTY_COLUMN_MAPPING,
  MasterLcdTargetField,
  autoDetectColumnMapping,
  parseMasterLcdRows
} from './uploadMappingUtils';
import { MasterLcdUploadMappingPanel } from './MasterLcdUploadMappingPanel';

interface MasterLcdUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
}

export function MasterLcdUploadModal({
  isOpen,
  onClose,
  onUploadSuccess
}: MasterLcdUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [availableColumns, setAvailableColumns] = useState<string[]>([]);

  const [mappingMode, setMappingMode] = useState<'auto' | 'manual'>('auto');
  const [columnMapping, setColumnMapping] = useState<ColumnMappingRecord>({ ...EMPTY_COLUMN_MAPPING });

  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMode, setUploadMode] = useState<'replace' | 'append'>('replace');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { items: parsedData, brandCounts } = useMemo(() => {
    if (rawRows.length === 0) {
      return { items: [], brandCounts: { vivan: 0, xpas: 0, other: 0 } };
    }
    return parseMasterLcdRows(rawRows, columnMapping);
  }, [rawRows, columnMapping]);

  if (!isOpen) return null;

  const resetState = () => {
    setFile(null);
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setRawRows([]);
    setAvailableColumns([]);
    setMappingMode('auto');
    setColumnMapping({ ...EMPTY_COLUMN_MAPPING });
    setIsProcessingFile(false);
    setIsUploading(false);
    setUploadProgress(0);
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (isUploading) return;
    resetState();
    onClose();
  };

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
    const worksheet = wb.Sheets[sheetName];
    if (!worksheet) {
      throw new Error(`Sheet "${sheetName}" tidak ditemukan.`);
    }

    const rows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
    if (!rows || rows.length === 0) {
      setRawRows([]);
      setAvailableColumns([]);
      setColumnMapping({ ...EMPTY_COLUMN_MAPPING });
      throw new Error(`Sheet "${sheetName}" kosong atau tidak memiliki data yang valid.`);
    }

    const colSet = new Set<string>();
    rows.slice(0, 5).forEach((row) => {
      Object.keys(row || {}).forEach((key) => {
        if (key && key.trim().length > 0) {
          colSet.add(key);
        }
      });
    });
    const cols = Array.from(colSet);

    setRawRows(rows);
    setAvailableColumns(cols);
    const detected = autoDetectColumnMapping(cols);
    setColumnMapping(detected);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setErrorMsg(null);
    setFile(selectedFile);
    setIsProcessingFile(true);

    try {
      const buffer = await selectedFile.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      if (!wb.SheetNames || wb.SheetNames.length === 0) {
        throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
      }

      const firstSheetName = wb.SheetNames[0];
      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      setSelectedSheet(firstSheetName);
      loadSheet(wb, firstSheetName);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal memproses file Excel.');
      setWorkbook(null);
      setSheetNames([]);
      setRawRows([]);
      setAvailableColumns([]);
    } finally {
      setIsProcessingFile(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    setErrorMsg(null);
    setSelectedSheet(sheetName);
    if (!workbook) return;
    try {
      loadSheet(workbook, sheetName);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal membaca sheet Excel.');
    }
  };

  const handleColumnMappingChange = (field: MasterLcdTargetField, colName: string) => {
    setErrorMsg(null);
    setColumnMapping((prev) => ({ ...prev, [field]: colName }));
  };

  const handleResetAutoMapping = () => {
    setErrorMsg(null);
    setColumnMapping(autoDetectColumnMapping(availableColumns));
  };

  const handleUploadToDatabase = async () => {
    if (parsedData.length === 0) {
      setErrorMsg('Tidak ditemukan baris data dengan Kode LCD atau Nama LCD yang valid. Periksa Mapping Header Manual jika header berbeda.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMsg(null);

    try {
      // If replace mode, clear old master_lcd records first
      if (uploadMode === 'replace') {
        const { error: deleteErr } = await supabase
          .from('master_lcd')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');
        if (deleteErr) {
          console.warn('Delete warning:', deleteErr);
        }
      }

      // Batch insert in chunks of 200
      const CHUNK_SIZE = 200;
      const total = parsedData.length;
      let inserted = 0;

      for (let i = 0; i < total; i += CHUNK_SIZE) {
        const chunk = parsedData.slice(i, i + CHUNK_SIZE).map((item) => ({
          kode_lcd: item.kode_lcd,
          brand_hp: item.brand_hp,
          status_lcd: item.status_lcd || null,
          oled_soft_oled: item.oled_soft_oled || null,
          iphone_new: item.iphone_new || null,
          batrai_iphone: item.batrai_iphone || null,
          nama_lcd: item.nama_lcd,
          model_lcd: item.model_lcd,
          packing: item.packing || 0,
          harga_box: item.harga_box || 0,
          harga_pcs: item.harga_pcs || 0,
          stock: item.stock || 0,
          brand_: item.brand_ || 'LAINNYA',
          brand_lcd: item.brand_ || 'LAINNYA',
          raw_data: item.raw_data || null,
          updated_at: new Date().toISOString()
        }));

        const { error: insertErr } = await supabase.from('master_lcd').insert(chunk);

        if (insertErr) {
          throw new Error(`Gagal menyimpan batch data: ${insertErr.message}`);
        }

        inserted += chunk.length;
        setUploadProgress(Math.min(100, Math.round((inserted / total) * 100)));
      }

      onUploadSuccess();
      handleClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Terjadi kesalahan saat mengunggah data ke Supabase.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Upload Master LCD</h3>
              <p className="text-xs text-slate-500">
                Unggah file master pricelist LCD dengan mapping header otomatis atau manual
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isUploading}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>{errorMsg}</div>
            </div>
          )}

          {/* Dropzone */}
          <div className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl p-5 text-center transition-colors bg-slate-50/50">
            <input
              type="file"
              id="master-lcd-file-input"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
              disabled={isUploading || isProcessingFile}
              className="hidden"
            />
            <label
              htmlFor="master-lcd-file-input"
              className="cursor-pointer flex flex-col items-center justify-center gap-2"
            >
              <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-slate-800">
                {file ? file.name : 'Pilih atau Tarik File Excel Master LCD'}
              </div>
              <p className="text-xs text-slate-500 max-w-md">
                Mendukung format .xlsx, .xls, .csv dengan deteksi header otomatis maupun mapping kolom manual
              </p>
              <span className="mt-1 inline-flex items-center px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-2xs">
                {file ? 'Ganti File' : 'Browse File'}
              </span>
            </label>
          </div>

          {isProcessingFile && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Menganalisis &amp; memvalidasi struktur Excel...
            </div>
          )}

          {/* Header Mapping Panel (Auto / Manual) */}
          {rawRows.length > 0 && !isProcessingFile && (
            <MasterLcdUploadMappingPanel
              sheetNames={sheetNames}
              selectedSheet={selectedSheet}
              onSheetChange={handleSheetChange}
              availableColumns={availableColumns}
              mappingMode={mappingMode}
              onMappingModeChange={setMappingMode}
              columnMapping={columnMapping}
              onColumnMappingChange={handleColumnMappingChange}
              onResetAutoMapping={handleResetAutoMapping}
              previewItems={parsedData}
            />
          )}

          {/* Warning if rawRows exist but parsedData is empty due to unmapped kode_lcd / nama_lcd */}
          {rawRows.length > 0 && parsedData.length === 0 && !isProcessingFile && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                Belum ada baris valid yang terbaca. Pastikan minimal kolom <strong>Kode LCD</strong> atau{' '}
                <strong>Nama LCD</strong> dipetakan pada mode <strong>Mapping Manual</strong>.
              </div>
            </div>
          )}

          {/* Preview Parsed Summary */}
          {parsedData.length > 0 && !isProcessingFile && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  Data Siap Disimpan
                </span>
                <span className="bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                  Total: {parsedData.length.toLocaleString()} Baris
                </span>
              </div>

              {/* Breakdown Brands */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-2xs">
                  <span className="text-[11px] text-slate-500 font-medium block">Brand VIVAN</span>
                  <span className="text-base font-extrabold text-indigo-600">
                    {brandCounts.vivan.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 block">Item LCD</span>
                </div>
                <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-2xs">
                  <span className="text-[11px] text-slate-500 font-medium block">Brand XPAS</span>
                  <span className="text-base font-extrabold text-emerald-600">
                    {brandCounts.xpas.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 block">Item LCD</span>
                </div>
                <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-2xs">
                  <span className="text-[11px] text-slate-500 font-medium block">Brand Lainnya</span>
                  <span className="text-base font-extrabold text-amber-600">
                    {brandCounts.other.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 block">Item LCD</span>
                </div>
              </div>

              {/* Upload Mode */}
              <div className="pt-2 border-t border-slate-200">
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Mode Penyimpanan Database:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label
                    className={`flex items-center gap-2 p-2 border rounded-lg cursor-pointer transition-all ${
                      uploadMode === 'replace'
                        ? 'bg-indigo-50 border-indigo-300 font-semibold text-indigo-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="replace"
                      checked={uploadMode === 'replace'}
                      onChange={() => setUploadMode('replace')}
                    />
                    <span>Ganti Semua Data (Replace)</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 p-2 border rounded-lg cursor-pointer transition-all ${
                      uploadMode === 'append'
                        ? 'bg-indigo-50 border-indigo-300 font-semibold text-indigo-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="append"
                      checked={uploadMode === 'append'}
                      onChange={() => setUploadMode('append')}
                    />
                    <span>Tambah Data Baru (Append)</span>
                  </label>
                </div>
              </div>

              {/* Progress Bar */}
              {isUploading && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span>Menyimpan ke Supabase...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between rounded-b-xl">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleUploadToDatabase}
            disabled={parsedData.length === 0 || isUploading || isProcessingFile}
            className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan ({uploadProgress}%)...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Simpan {parsedData.length.toLocaleString()} Baris ke Database</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
