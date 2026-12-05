import { DEFAULT_COLUMNS, DiscountRule, DiscountType, MasterLcdItem } from './types';
import { getItemColumnFilterValue } from './discountUtils';

export type PrimaryFilterField = 'brandHp' | 'statusLcd' | 'oled' | 'brandLcd';

export interface DiscountColumnDescriptor {
  key: string;
  label: string;
  primaryField?: PrimaryFilterField;
  allOptionLabel: string;
  format?: 'text' | 'number' | 'currency' | 'badge';
  isCustomRaw?: boolean;
}

const PRIMARY_FIELD_MAP: Record<string, { field: PrimaryFilterField; allLabel: string }> = {
  brand_hp: { field: 'brandHp', allLabel: 'Semua Brand HP' },
  status_lcd: { field: 'statusLcd', allLabel: 'Semua Status' },
  oled_soft_oled: { field: 'oled', allLabel: 'Semua Jenis' },
  brand_: { field: 'brandLcd', allLabel: 'Semua (VIVAN & XPAS)' }
};

const EXCLUDED_FROM_DISCOUNT_FILTER = new Set(['applied_discount_text']);

function normalizeColId(str: string): string {
  return str.trim().toLowerCase().replace(/[\s/.-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

/**
 * Builds the list of all header columns available for custom discount filtering:
 * all standard Master LCD columns (both active and inactive in table) plus any extra raw_data columns.
 */
export function buildDiscountColumnDescriptors(items: MasterLcdItem[]): DiscountColumnDescriptor[] {
  const baseDescriptors: DiscountColumnDescriptor[] = DEFAULT_COLUMNS
    .filter((col) => !EXCLUDED_FROM_DISCOUNT_FILTER.has(col.key))
    .map((col) => {
      const primary = PRIMARY_FIELD_MAP[col.key];
      return {
        key: col.key,
        label: col.label,
        primaryField: primary?.field,
        allOptionLabel: primary?.allLabel || `Semua ${col.label}`,
        format: col.format
      };
    });

  // Put the 4 primary discount criteria first, followed by all remaining active/inactive headers in DEFAULT_COLUMNS order
  const primaryOrder = ['brand_hp', 'status_lcd', 'oled_soft_oled', 'brand_'];
  const orderedBase = [
    ...primaryOrder
      .map((k) => baseDescriptors.find((d) => d.key === k))
      .filter((d): d is DiscountColumnDescriptor => Boolean(d)),
    ...baseDescriptors.filter((d) => !primaryOrder.includes(d.key))
  ];

  // Detect any extra custom columns in raw_data that don't duplicate standard columns
  const knownNormalizedKeys = new Set<string>([
    ...DEFAULT_COLUMNS.map((c) => normalizeColId(c.key)),
    ...DEFAULT_COLUMNS.map((c) => normalizeColId(c.label)),
    'brand',
    'brand_lcd',
    'stok',
    'isi',
    'isi_box',
    'model',
    'nama',
    'nama_barang',
    'kode',
    'status',
    'oled'
  ]);

  const customRawKeys = new Set<string>();
  const sampleLimit = Math.min(items.length, 30);
  for (let i = 0; i < sampleLimit; i++) {
    const rawData = items[i]?.raw_data;
    if (rawData && typeof rawData === 'object') {
      Object.keys(rawData).forEach((rawKey) => {
        if (!rawKey || rawKey.startsWith('__EMPTY')) return;
        const norm = normalizeColId(rawKey);
        if (norm && !knownNormalizedKeys.has(norm)) {
          customRawKeys.add(rawKey);
        }
      });
    }
  }

  const customDescriptors: DiscountColumnDescriptor[] = Array.from(customRawKeys)
    .sort((a, b) => a.localeCompare(b))
    .map((rawKey) => ({
      key: `raw_data:${rawKey}`,
      label: rawKey,
      allOptionLabel: `Semua ${rawKey}`,
      format: 'text',
      isCustomRaw: true
    }));

  return [...orderedBase, ...customDescriptors];
}

/**
 * Extracts distinct sorted option lists for every descriptor from items.
 */
export function extractDiscountColumnOptions(
  items: MasterLcdItem[],
  descriptors: DiscountColumnDescriptor[],
  fallbackBrandsHp: string[] = []
): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  descriptors.forEach((desc) => {
    const valueSet = new Set<string>();

    items.forEach((item) => {
      if (desc.key === 'brand_') {
        const b = String(item.brand_ || item.brand_lcd || '').trim().toUpperCase();
        if (b) {
          if (b.includes('XPAS') || b.includes('X-PAS') || b === 'XP') valueSet.add('XPAS');
          else if (b.includes('VIVAN') || b === 'VSA') valueSet.add('VIVAN');
          else valueSet.add(b);
        }
      } else if (desc.key === 'brand_hp') {
        const hp = String(item.brand_hp || '').trim().toUpperCase();
        valueSet.add(hp || '(Kosong)');
      } else {
        const val = getItemColumnFilterValue(item, desc.key);
        valueSet.add(val);
      }
    });

    if (desc.key === 'brand_') {
      valueSet.add('VIVAN');
      valueSet.add('XPAS');
    }

    if (desc.key === 'brand_hp' && items.length === 0 && fallbackBrandsHp.length > 0) {
      fallbackBrandsHp.forEach((b) => valueSet.add(b.trim().toUpperCase()));
    }

    const list = Array.from(valueSet);
    list.sort((a, b) => {
      if (a === '(Kosong)') return 1;
      if (b === '(Kosong)') return -1;
      if (desc.format === 'number' || desc.format === 'currency') {
        const numA = parseFloat(a.replace(/[^0-9.-]/g, '')) || 0;
        const numB = parseFloat(b.replace(/[^0-9.-]/g, '')) || 0;
        if (numA !== numB) return numA - numB;
      }
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });

    result[desc.key] = list;
  });

  return result;
}

export function toTargetStr(vals: string[]): string {
  if (!vals || vals.length === 0) return 'NONE';
  if (vals.includes('ALL')) return 'ALL';
  return vals.join(',');
}

export function normalizeExtraColumnFilters(
  extraValues: Record<string, string[]>
): Record<string, string[]> | undefined {
  const cleaned: Record<string, string[]> = {};
  for (const [key, vals] of Object.entries(extraValues)) {
    if (!vals) continue;
    if (vals.includes('ALL')) continue;
    cleaned[key] = vals.length === 0 ? ['NONE'] : vals;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export function hasEmptyFilterSelection(
  primaryValues: Record<PrimaryFilterField, string[]>,
  extraValues: Record<string, string[]>
): boolean {
  if (
    toTargetStr(primaryValues.brandHp) === 'NONE' ||
    toTargetStr(primaryValues.statusLcd) === 'NONE' ||
    toTargetStr(primaryValues.oled) === 'NONE' ||
    toTargetStr(primaryValues.brandLcd) === 'NONE'
  ) {
    return true;
  }
  return Object.values(extraValues).some((vals) => Array.isArray(vals) && vals.length === 0);
}

export function buildRuleFromSelections(params: {
  id: string;
  primaryValues: Record<PrimaryFilterField, string[]>;
  extraValues: Record<string, string[]>;
  discountType: DiscountType;
  discountValue: number;
  isActive: boolean;
}): DiscountRule {
  return {
    id: params.id,
    targetBrandLcd: toTargetStr(params.primaryValues.brandLcd),
    targetBrandHp: toTargetStr(params.primaryValues.brandHp),
    targetStatusLcd: toTargetStr(params.primaryValues.statusLcd),
    targetOled: toTargetStr(params.primaryValues.oled),
    extraColumnFilters: normalizeExtraColumnFilters(params.extraValues),
    discountType: params.discountType,
    discountValue: params.discountValue,
    isActive: params.isActive
  };
}

export function getDiscountColumnLabel(colKey: string): string {
  if (colKey.startsWith('raw_data:')) return colKey.slice('raw_data:'.length);
  return DEFAULT_COLUMNS.find((c) => c.key === colKey)?.label || colKey;
}

export function formatMultiTag(val: string | string[]): string {
  const parts = Array.isArray(val)
    ? val.map((s) => s.trim()).filter(Boolean)
    : val.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 3) return parts.join(', ');
  return `${parts.slice(0, 3).join(', ')} (+${parts.length - 3})`;
}

export function isGlobalAllRule(rule: DiscountRule): boolean {
  const hasExtra =
    rule.extraColumnFilters &&
    Object.values(rule.extraColumnFilters).some((vals) => vals && !vals.includes('ALL'));
  return (
    rule.targetBrandHp === 'ALL' &&
    rule.targetStatusLcd === 'ALL' &&
    rule.targetOled === 'ALL' &&
    rule.targetBrandLcd === 'ALL' &&
    !hasExtra
  );
}
