import { MasterLcdItem } from './types';

export type MasterLcdTargetField =
  | 'kode_lcd'
  | 'brand_hp'
  | 'nama_lcd'
  | 'model_lcd'
  | 'brand_'
  | 'packing'
  | 'harga_box'
  | 'harga_pcs'
  | 'stock'
  | 'status_lcd'
  | 'oled_soft_oled'
  | 'iphone_new'
  | 'batrai_iphone';

export type ColumnMappingRecord = Record<MasterLcdTargetField, string>;

export interface MasterLcdFieldMeta {
  key: MasterLcdTargetField;
  label: string;
  group: 'main' | 'extra';
  hint?: string;
}

export const MASTER_LCD_FIELD_META: MasterLcdFieldMeta[] = [
  { key: 'kode_lcd', label: 'Kode LCD', group: 'main', hint: 'Wajib/Utama' },
  { key: 'brand_hp', label: 'Brand HP', group: 'main', hint: 'Contoh: OPPO, SAMSUNG' },
  { key: 'nama_lcd', label: 'Nama LCD / Barang', group: 'main', hint: 'Nama lengkap produk' },
  { key: 'model_lcd', label: 'Model HP / LCD', group: 'main', hint: 'Tipe / Model HP' },
  { key: 'brand_', label: 'Brand LCD (VIVAN/XPAS)', group: 'main', hint: 'Auto-deteksi jika kosong' },
  { key: 'packing', label: 'Isi / Box (Packing)', group: 'main', hint: 'Jumlah pcs per box' },
  { key: 'harga_box', label: 'Harga / Box', group: 'main' },
  { key: 'harga_pcs', label: 'Harga / Pcs', group: 'main' },
  { key: 'stock', label: 'Stok', group: 'main' },
  { key: 'status_lcd', label: 'Status LCD', group: 'extra' },
  { key: 'oled_soft_oled', label: 'OLED / Soft OLED', group: 'extra' },
  { key: 'iphone_new', label: 'iPhone New', group: 'extra' },
  { key: 'batrai_iphone', label: 'Baterai iPhone', group: 'extra' }
];

export const EMPTY_COLUMN_MAPPING: ColumnMappingRecord = {
  kode_lcd: '',
  brand_hp: '',
  nama_lcd: '',
  model_lcd: '',
  brand_: '',
  packing: '',
  harga_box: '',
  harga_pcs: '',
  stock: '',
  status_lcd: '',
  oled_soft_oled: '',
  iphone_new: '',
  batrai_iphone: ''
};

export function normalizeHeaderKey(rawKey: string): string {
  return rawKey.trim().toLowerCase().replace(/[\s/.-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

function findMatchingHeader(columns: string[], exactAliases: string[], excludeKeys: string[] = []): string {
  const normalizedPairs = columns.map((col) => ({
    raw: col,
    norm: normalizeHeaderKey(col),
    compact: normalizeHeaderKey(col).replace(/_/g, '')
  }));

  for (const alias of exactAliases) {
    const aliasNorm = normalizeHeaderKey(alias);
    const aliasCompact = aliasNorm.replace(/_/g, '');
    const found = normalizedPairs.find(
      (p) =>
        !excludeKeys.includes(p.raw) &&
        (p.norm === aliasNorm || p.compact === aliasCompact)
    );
    if (found) return found.raw;
  }

  return '';
}

export function autoDetectColumnMapping(columns: string[]): ColumnMappingRecord {
  const mapping: ColumnMappingRecord = { ...EMPTY_COLUMN_MAPPING };

  mapping.kode_lcd = findMatchingHeader(columns, ['kode_lcd', 'kode', 'item_code', 'kode_barang', 'sku', 'code']);
  mapping.nama_lcd = findMatchingHeader(columns, ['nama_lcd', 'nama_barang', 'nama', 'nama_produk', 'deskripsi']);
  mapping.brand_hp = findMatchingHeader(columns, ['brand_hp', 'merk_hp', 'brandhp']);
  mapping.model_lcd = findMatchingHeader(columns, ['model_lcd', 'model', 'type', 'tipe', 'model_hp']);

  // Brand LCD: check explicit aliases first, excluding brand_hp
  let detectedBrandLcd = findMatchingHeader(
    columns,
    ['brand_lcd', 'brand_', 'brand', 'brandlcd', 'merk_lcd', 'merk', 'brand_barang'],
    mapping.brand_hp ? [mapping.brand_hp] : []
  );
  if (!detectedBrandLcd) {
    detectedBrandLcd =
      columns.find((col) => {
        const norm = normalizeHeaderKey(col);
        return (norm.includes('brand') || norm.includes('merk')) && !norm.includes('hp');
      }) || '';
  }
  mapping.brand_ = detectedBrandLcd;

  mapping.packing = findMatchingHeader(columns, ['packing', 'isi_box', 'isi', 'isi_per_box', 'qty_box']);
  mapping.harga_box = findMatchingHeader(columns, ['harga_box', 'hargabox', 'hrg_box', 'price_box']);
  mapping.harga_pcs = findMatchingHeader(columns, ['harga_pcs', 'hargapcs', 'hrg_pcs', 'price_pcs', 'harga']);
  mapping.stock = findMatchingHeader(columns, ['stock', 'stok', 'qty', 'saldo', 'jumlah']);
  mapping.status_lcd = findMatchingHeader(columns, ['status_lcd', 'status']);
  mapping.oled_soft_oled = findMatchingHeader(columns, ['oled_soft_oled', 'oled', 'soft_oled', 'jenis_oled', 'jenis']);
  mapping.iphone_new = findMatchingHeader(columns, ['iphone_new']);
  mapping.batrai_iphone = findMatchingHeader(columns, ['batrai_iphone', 'baterai_iphone', 'battery_iphone']);

  return mapping;
}

export function cleanText(val: any): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[【〔〈「『]/g, '[')
    .replace(/[】〕〉」』]/g, ']')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .trim();
}

export function parseNumber(val: any): number {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleanStr = String(val).replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
}

export function parseMasterLcdRows(
  rawRows: Record<string, any>[],
  mapping: ColumnMappingRecord
): {
  items: MasterLcdItem[];
  brandCounts: { vivan: number; xpas: number; other: number };
} {
  let vivan = 0;
  let xpas = 0;
  let other = 0;

  const getCell = (row: Record<string, any>, field: MasterLcdTargetField) => {
    const colKey = mapping[field];
    if (!colKey) return '';
    return row[colKey];
  };

  const items: MasterLcdItem[] = rawRows
    .map((row) => {
      const kodeLcd = cleanText(getCell(row, 'kode_lcd'));
      const namaLcd = cleanText(getCell(row, 'nama_lcd'));
      const brandHp = cleanText(getCell(row, 'brand_hp')).toUpperCase();
      const modelLcd = cleanText(getCell(row, 'model_lcd'));

      const rawBrand = cleanText(getCell(row, 'brand_'));
      let brand = rawBrand.toUpperCase();

      // Standardize brand name
      if (brand.includes('XPAS') || brand.includes('X-PAS') || brand === 'XP') {
        brand = 'XPAS';
      } else if (brand.includes('VIVAN') || brand === 'VSA') {
        brand = 'VIVAN';
      }

      // Autodetect brand from nama_lcd or model_lcd if still empty
      if (!brand) {
        const upperNama = `${namaLcd} ${modelLcd}`.toUpperCase();
        if (
          upperNama.includes('XPAS') ||
          upperNama.includes('X-PAS') ||
          upperNama.includes('XP-') ||
          upperNama.startsWith('XPAS')
        ) {
          brand = 'XPAS';
        } else if (
          upperNama.includes('VIVAN') ||
          upperNama.startsWith('VSA') ||
          upperNama.startsWith('VIVAN')
        ) {
          brand = 'VIVAN';
        } else {
          brand = rawBrand || 'LAINNYA';
        }
      }

      if (brand === 'VIVAN') vivan++;
      else if (brand === 'XPAS') xpas++;
      else other++;

      return {
        kode_lcd: kodeLcd,
        brand_hp: brandHp,
        status_lcd: cleanText(getCell(row, 'status_lcd')),
        oled_soft_oled: cleanText(getCell(row, 'oled_soft_oled')),
        iphone_new: cleanText(getCell(row, 'iphone_new')),
        batrai_iphone: cleanText(getCell(row, 'batrai_iphone')),
        nama_lcd: namaLcd,
        model_lcd: modelLcd,
        packing: parseNumber(getCell(row, 'packing')),
        harga_box: parseNumber(getCell(row, 'harga_box')),
        harga_pcs: parseNumber(getCell(row, 'harga_pcs')),
        stock: parseNumber(getCell(row, 'stock')),
        brand_: brand,
        raw_data: row
      };
    })
    .filter((item) => item.kode_lcd || item.nama_lcd);

  return {
    items,
    brandCounts: { vivan, xpas, other }
  };
}
