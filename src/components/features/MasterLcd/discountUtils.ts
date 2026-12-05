import { MasterLcdItem, DiscountRule } from './types';

/**
 * Checks if a discount rule's targetBrandLcd includes the requested brand (or ALL)
 */
export function ruleTargetsBrand(
  rule: DiscountRule,
  brand: 'VIVAN' | 'XPAS',
  includeAll: boolean = true
): boolean {
  const raw = String(rule.targetBrandLcd || 'ALL').trim().toUpperCase();
  const tokens = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (tokens.includes('NONE') || tokens.length === 0) return false;
  if (includeAll && tokens.includes('ALL')) return true;
  if (brand === 'XPAS') {
    return tokens.some((t) => t.includes('XPAS') || t.includes('X-PAS') || t === 'XP');
  }
  return tokens.some((t) => t.includes('VIVAN') || t === 'VSA');
}

/**
 * Extracts normalized string representation of any column value from an item
 * (always using base prices for harga_box / harga_pcs so discount calculation stays deterministic)
 */
export function getItemColumnFilterValue(item: MasterLcdItem, colKey: string): string {
  let raw: any;
  if (colKey.startsWith('raw_data:')) {
    const rawKey = colKey.slice('raw_data:'.length);
    raw = item.raw_data?.[rawKey];
  } else if (colKey === 'harga_box') {
    raw = item.original_harga_box !== undefined ? item.original_harga_box : item.harga_box;
  } else if (colKey === 'harga_pcs') {
    raw = item.original_harga_pcs !== undefined ? item.original_harga_pcs : item.harga_pcs;
  } else if (colKey === 'brand_') {
    raw = item.brand_ || item.brand_lcd;
  } else {
    raw = (item as any)[colKey];
  }

  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return '(Kosong)';
  }
  return String(raw).trim();
}

/**
 * Checks if a Master LCD item matches the criteria of a discount rule
 */
export function matchesDiscountRule(item: MasterLcdItem, rule: DiscountRule): boolean {
  if (!rule.isActive) return false;

  const parseTargets = (val?: string): string[] => {
    if (!val) return ['ALL'];
    return val.split(',').map((s) => s.trim()).filter(Boolean);
  };

  // 1. Check Brand LCD (VIVAN vs XPAS)
  if (rule.targetBrandLcd && rule.targetBrandLcd !== 'ALL') {
    const targets = parseTargets(rule.targetBrandLcd).map((t) => t.toUpperCase());
    if (targets.includes('NONE') || targets.length === 0) return false;
    if (!targets.includes('ALL')) {
      const rawBrand = String(item.brand_ || item.brand_lcd || '').trim().toUpperCase();
      const itemBrand = rawBrand === '' ? '(KOSONG)' : rawBrand;
      const matchesAny = targets.some((t) => {
        if (t === 'VIVAN') return itemBrand.includes('VIVAN') || itemBrand === 'VSA';
        if (t === 'XPAS') return itemBrand.includes('XPAS') || itemBrand.includes('X-PAS') || itemBrand === 'XP';
        return itemBrand === t;
      });
      if (!matchesAny) return false;
    }
  }

  // 2. Check Brand HP (IPHONE, SAMSUNG, REALME, etc.)
  if (rule.targetBrandHp && rule.targetBrandHp !== 'ALL') {
    const targets = parseTargets(rule.targetBrandHp).map((t) => t.toUpperCase());
    if (targets.includes('NONE') || targets.length === 0) return false;
    if (!targets.includes('ALL')) {
      const rawHp = String(item.brand_hp || '').trim().toUpperCase();
      const itemHp = rawHp === '' ? '(KOSONG)' : rawHp;
      if (!targets.includes(itemHp)) {
        return false;
      }
    }
  }

  // 3. Check Status LCD (exact match to avoid 'upgrade' matching 'nonupgrade')
  if (rule.targetStatusLcd && rule.targetStatusLcd !== 'ALL') {
    const targets = parseTargets(rule.targetStatusLcd).map((t) => t.toLowerCase());
    if (targets.includes('none') || targets.length === 0) return false;
    if (!targets.includes('all')) {
      const rawStatus = String(item.status_lcd || '').trim().toLowerCase();
      const itemStatus = rawStatus === '' ? '(kosong)' : rawStatus;
      if (!targets.includes(itemStatus)) {
        return false;
      }
    }
  }

  // 4. Check OLED / Soft OLED (exact match to avoid 'oled' matching 'soft oled')
  if (rule.targetOled && rule.targetOled !== 'ALL') {
    const targets = parseTargets(rule.targetOled).map((t) => t.toLowerCase());
    if (targets.includes('none') || targets.length === 0) return false;
    if (!targets.includes('all')) {
      const rawOled = String(item.oled_soft_oled || '').trim().toLowerCase();
      const itemOled = rawOled === '' ? '(kosong)' : rawOled;
      if (!targets.includes(itemOled)) {
        return false;
      }
    }
  }

  // 5. Check all extra column filters (both active and inactive headers)
  if (rule.extraColumnFilters) {
    for (const [colKey, selectedValues] of Object.entries(rule.extraColumnFilters)) {
      if (!selectedValues) continue;
      if (selectedValues.length === 0 || selectedValues.includes('NONE')) return false;
      if (selectedValues.includes('ALL')) continue;

      const normalizedTargets = selectedValues.map((v) => v.trim().toLowerCase());
      const itemVal = getItemColumnFilterValue(item, colKey).toLowerCase();
      if (!normalizedTargets.includes(itemVal)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Applies active discount rules to a single item and returns the updated item
 */
export function calculateItemDiscount(item: MasterLcdItem, rules: DiscountRule[]): MasterLcdItem {
  // Always preserve original base prices
  const origPcs = item.original_harga_pcs !== undefined ? item.original_harga_pcs : (item.harga_pcs || 0);
  const origBox = item.original_harga_box !== undefined ? item.original_harga_box : (item.harga_box || 0);

  const activeRules = rules.filter((r) => r.isActive && r.discountValue > 0);
  if (activeRules.length === 0) {
    return {
      ...item,
      harga_pcs: origPcs,
      harga_box: origBox,
      original_harga_pcs: origPcs,
      original_harga_box: origBox,
      applied_discount_text: undefined,
      discount_amount_pcs: 0
    };
  }

  // Find all matching rules
  const matchingRules = activeRules.filter((rule) => matchesDiscountRule(item, rule));

  if (matchingRules.length === 0) {
    return {
      ...item,
      harga_pcs: origPcs,
      harga_box: origBox,
      original_harga_pcs: origPcs,
      original_harga_box: origBox,
      applied_discount_text: undefined,
      discount_amount_pcs: 0
    };
  }

  // Deduplicate rules with identical targeting scope so alternate tiers do not compound unintentionally
  const appliedScopes = new Set<string>();
  const effectiveRules: DiscountRule[] = [];
  for (const rule of matchingRules) {
    const extraScope = rule.extraColumnFilters
      ? Object.keys(rule.extraColumnFilters)
          .sort()
          .map((k) => `${k}=${(rule.extraColumnFilters![k] || []).join('|')}`)
          .join(';')
      : '';
    const scopeKey = `${rule.targetBrandLcd}_${rule.targetBrandHp}_${rule.targetStatusLcd}_${rule.targetOled}_${extraScope}`;
    if (!appliedScopes.has(scopeKey)) {
      appliedScopes.add(scopeKey);
      effectiveRules.push(rule);
    }
  }

  // Apply matching rules
  let currentPcs = origPcs;
  let currentBox = origBox;
  const discountTexts: string[] = [];

  for (const rule of effectiveRules) {
    if (rule.discountType === 'percentage') {
      const discountPercent = Math.min(100, Math.max(0, rule.discountValue));
      currentPcs = Math.round(currentPcs * (1 - discountPercent / 100));
      if (item.packing && item.packing > 0) {
        currentBox = currentPcs * item.packing;
      } else {
        currentBox = Math.round(currentBox * (1 - discountPercent / 100));
      }
      discountTexts.push(`${discountPercent}%`);
    } else if (rule.discountType === 'nominal_pcs') {
      const discountNominal = Math.max(0, rule.discountValue);
      currentPcs = Math.max(0, currentPcs - discountNominal);
      if (item.packing && item.packing > 0) {
        currentBox = currentPcs * item.packing;
      } else {
        currentBox = Math.max(0, currentBox - discountNominal);
      }
      discountTexts.push(`-Rp ${discountNominal.toLocaleString()}`);
    } else if (rule.discountType === 'nominal_box') {
      const discountNominal = Math.max(0, rule.discountValue);
      currentBox = Math.max(0, currentBox - discountNominal);
      if (item.packing && item.packing > 0) {
        currentPcs = Math.round(currentBox / item.packing);
      } else {
        currentPcs = currentBox;
      }
      discountTexts.push(`-Rp ${discountNominal.toLocaleString()}/box`);
    }
  }

  const discountAmount = Math.max(0, origPcs - currentPcs);

  return {
    ...item,
    harga_pcs: currentPcs,
    harga_box: currentBox,
    original_harga_pcs: origPcs,
    original_harga_box: origBox,
    applied_discount_text: discountTexts.join(', '),
    discount_amount_pcs: discountAmount
  };
}

/**
 * Applies discount rules to an array of items
 */
export function applyDiscountsToItems(items: MasterLcdItem[], rules: DiscountRule[]): MasterLcdItem[] {
  return items.map((item) => calculateItemDiscount(item, rules));
}
