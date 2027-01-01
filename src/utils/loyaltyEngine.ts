/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Customizable Loyalty Program Engine
 * Evaluates earn rules, redemption caps, tier multipliers, welcome bonuses, and terms.
 */

import { AppSettings, Customer, LoyaltyProgramConfig, LoyaltyTierRule, StoreId } from '../types';

export const DEFAULT_LOYALTY_TIERS: LoyaltyTierRule[] = [
  {
    id: 'bronze',
    nameAr: 'عضوية البداية',
    minTotalSpent: 0,
    earnMultiplier: 1,
    perkSummary: 'اكسب نقاطك الأساسية على كل عملية شراء مؤهلة.',
  },
  {
    id: 'silver',
    nameAr: 'العضوية الفضية',
    minTotalSpent: 40000,
    earnMultiplier: 1.25,
    perkSummary: 'مضاعف نقاط 1.25× على جميع مشترياتك في المتجر.',
  },
  {
    id: 'gold',
    nameAr: 'العضوية الذهبية',
    minTotalSpent: 100000,
    earnMultiplier: 1.5,
    perkSummary: 'مضاعف نقاط 1.5× وأولوية في العروض الموسمية.',
  },
  {
    id: 'vip',
    nameAr: 'عضوية VIP الملكية',
    minTotalSpent: 250000,
    earnMultiplier: 2,
    perkSummary: 'مضاعف نقاط 2× مضاعف ومزايا حصرية لكبار عملاء عالم الباشا.',
  },
];

export const DEFAULT_LOYALTY_CONFIG: LoyaltyProgramConfig = {
  enabled: true,
  programTitle: 'نادي الباشا للمكافآت الملكية',
  programSubtitle: 'اكسب نقاطاً مع كل طلب واستبدلها بخصم فوري على مشترياتك القادمة من جميع أقسام عالم الباشا',
  pointUnitName: 'نقطة',
  earnSpendAmount: 1000,
  earnPointsPerStep: 1,
  redeemPointValue: 10,
  minOrderToEarn: 2000,
  minOrderToRedeem: 5000,
  minPointsToRedeem: 10,
  maxRedeemPercentOfOrder: 50,
  welcomeBonusPoints: 15,
  allowWithCoupons: true,
  earnOnShipping: false,
  applicableStores: [],
  expiryDays: 0,
  termsAndConditions: [
    'تُضاف النقاط تلقائياً إلى حساب العميل فور إتمام الطلب الإلكتروني أو الشراء من نقطة البيع.',
    'يمكن استبدال النقاط كخصم مباشر من سلة التسوق عند بلوغ الحد الأدنى للنقاط وقيمة الطلب.',
    'تتضاعف سرعة جمع النقاط تلقائياً كلما ارتقت عضويتك إلى الفضية أو الذهبية أو الملكية VIP.',
    'النقاط غير قابلة للتحويل النقدي وتُستخدم حصراً للخصم على مشتريات عالم الباشا.',
    'يحق لإدارة المتجر تحديث شروط وقيمة النقاط بما يضمن أفضل تجربة للعملاء.',
  ],
  tiers: DEFAULT_LOYALTY_TIERS,
};

const TIER_ORDER: LoyaltyTierRule['id'][] = ['bronze', 'silver', 'gold', 'vip'];

export function normalizeLoyaltyConfig(
  raw?: Partial<LoyaltyProgramConfig> | null,
  legacyPointsRatio?: number,
  legacyRedeemRatio?: number
): LoyaltyProgramConfig {
  const baseEarnSpend =
    raw?.earnSpendAmount && raw.earnSpendAmount > 0
      ? raw.earnSpendAmount
      : legacyPointsRatio && legacyPointsRatio > 0
      ? legacyPointsRatio
      : DEFAULT_LOYALTY_CONFIG.earnSpendAmount;

  const baseRedeemValue =
    raw?.redeemPointValue && raw.redeemPointValue > 0
      ? raw.redeemPointValue
      : legacyRedeemRatio && legacyRedeemRatio > 0
      ? legacyRedeemRatio
      : DEFAULT_LOYALTY_CONFIG.redeemPointValue;

  const mergedTiers: LoyaltyTierRule[] = TIER_ORDER.map((tierId) => {
    const fallback = DEFAULT_LOYALTY_TIERS.find((t) => t.id === tierId)!;
    const savedTier = Array.isArray(raw?.tiers) ? raw!.tiers.find((t) => t.id === tierId) : undefined;
    return {
      id: tierId,
      nameAr: savedTier?.nameAr?.trim() || fallback.nameAr,
      minTotalSpent:
        tierId === 'bronze'
          ? 0
          : Math.max(0, Number(savedTier?.minTotalSpent ?? fallback.minTotalSpent) || 0),
      earnMultiplier: Math.max(
        0.5,
        Math.min(10, Number(savedTier?.earnMultiplier ?? fallback.earnMultiplier) || fallback.earnMultiplier)
      ),
      perkSummary: savedTier?.perkSummary?.trim() || fallback.perkSummary,
    };
  });

  return {
    enabled: raw?.enabled ?? DEFAULT_LOYALTY_CONFIG.enabled,
    programTitle: raw?.programTitle?.trim() || DEFAULT_LOYALTY_CONFIG.programTitle,
    programSubtitle: raw?.programSubtitle?.trim() || DEFAULT_LOYALTY_CONFIG.programSubtitle,
    pointUnitName: raw?.pointUnitName?.trim() || DEFAULT_LOYALTY_CONFIG.pointUnitName,
    earnSpendAmount: Math.max(1, Number(baseEarnSpend) || DEFAULT_LOYALTY_CONFIG.earnSpendAmount),
    earnPointsPerStep: Math.max(1, Number(raw?.earnPointsPerStep ?? DEFAULT_LOYALTY_CONFIG.earnPointsPerStep) || 1),
    redeemPointValue: Math.max(0.1, Number(baseRedeemValue) || DEFAULT_LOYALTY_CONFIG.redeemPointValue),
    minOrderToEarn: Math.max(0, Number(raw?.minOrderToEarn ?? DEFAULT_LOYALTY_CONFIG.minOrderToEarn) || 0),
    minOrderToRedeem: Math.max(0, Number(raw?.minOrderToRedeem ?? DEFAULT_LOYALTY_CONFIG.minOrderToRedeem) || 0),
    minPointsToRedeem: Math.max(1, Number(raw?.minPointsToRedeem ?? DEFAULT_LOYALTY_CONFIG.minPointsToRedeem) || 1),
    maxRedeemPercentOfOrder: Math.max(
      1,
      Math.min(100, Number(raw?.maxRedeemPercentOfOrder ?? DEFAULT_LOYALTY_CONFIG.maxRedeemPercentOfOrder) || 100)
    ),
    welcomeBonusPoints: Math.max(0, Number(raw?.welcomeBonusPoints ?? DEFAULT_LOYALTY_CONFIG.welcomeBonusPoints) || 0),
    allowWithCoupons: raw?.allowWithCoupons ?? DEFAULT_LOYALTY_CONFIG.allowWithCoupons,
    earnOnShipping: raw?.earnOnShipping ?? DEFAULT_LOYALTY_CONFIG.earnOnShipping,
    applicableStores: Array.isArray(raw?.applicableStores) ? raw!.applicableStores : [],
    expiryDays: Math.max(0, Number(raw?.expiryDays ?? DEFAULT_LOYALTY_CONFIG.expiryDays) || 0),
    termsAndConditions:
      Array.isArray(raw?.termsAndConditions)
        ? raw!.termsAndConditions.filter((t) => typeof t === 'string' && t.trim().length > 0)
        : DEFAULT_LOYALTY_CONFIG.termsAndConditions,
    tiers: mergedTiers,
  };
}

export function getEffectiveLoyaltyConfig(settings?: Partial<AppSettings> | null): LoyaltyProgramConfig {
  return normalizeLoyaltyConfig(
    settings?.loyaltyConfig,
    settings?.loyaltyPointsRatio,
    settings?.loyaltyRedeemRatio
  );
}

/**
 * Keeps legacy scalar fields (`loyaltyPointsRatio`, `loyaltyRedeemRatio`) synchronized
 * with `loyaltyConfig` for backward compatibility with older RPCs or reports.
 */
export function syncLegacyLoyaltyFields(
  settings: AppSettings,
  config: LoyaltyProgramConfig
): AppSettings {
  const normalized = normalizeLoyaltyConfig(config);
  const effectiveRatio = Math.max(
    1,
    Math.round(normalized.earnSpendAmount / Math.max(1, normalized.earnPointsPerStep))
  );
  return {
    ...settings,
    loyaltyPointsRatio: effectiveRatio,
    loyaltyRedeemRatio: normalized.redeemPointValue,
    loyaltyConfig: normalized,
  };
}

export function getSortedTiers(config: LoyaltyProgramConfig): LoyaltyTierRule[] {
  return [...config.tiers].sort((a, b) => a.minTotalSpent - b.minTotalSpent);
}

export function resolveTierRule(totalSpent: number, config: LoyaltyProgramConfig): LoyaltyTierRule {
  const sorted = getSortedTiers(config);
  let matched = sorted[0] || DEFAULT_LOYALTY_TIERS[0];
  for (const tier of sorted) {
    if (totalSpent >= tier.minTotalSpent) {
      matched = tier;
    }
  }
  return matched;
}

export function getTierMetaById(
  tierId: Customer['tier'] | string | undefined,
  config: LoyaltyProgramConfig
): LoyaltyTierRule {
  return (
    config.tiers.find((t) => t.id === tierId) ||
    config.tiers.find((t) => t.id === 'bronze') ||
    DEFAULT_LOYALTY_TIERS[0]
  );
}

export function getNextTierProgress(totalSpent: number, config: LoyaltyProgramConfig): {
  currentTier: LoyaltyTierRule;
  nextTier: LoyaltyTierRule | null;
  remainingToNext: number;
  progressPercent: number;
} {
  const sorted = getSortedTiers(config);
  const currentTier = resolveTierRule(totalSpent, config);
  const currentIndex = sorted.findIndex((t) => t.id === currentTier.id);
  const nextTier = currentIndex >= 0 && currentIndex < sorted.length - 1 ? sorted[currentIndex + 1] : null;

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      remainingToNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, nextTier.minTotalSpent - currentTier.minTotalSpent);
  const progressed = Math.max(0, totalSpent - currentTier.minTotalSpent);
  return {
    currentTier,
    nextTier,
    remainingToNext: Math.max(0, nextTier.minTotalSpent - totalSpent),
    progressPercent: Math.min(100, Math.round((progressed / span) * 100)),
  };
}

export function storesMatchLoyaltyScope(
  storeIds: StoreId[] | undefined,
  config: LoyaltyProgramConfig
): boolean {
  if (!config.applicableStores || config.applicableStores.length === 0) return true;
  if (!storeIds || storeIds.length === 0) return true;
  return storeIds.some((id) => config.applicableStores.includes(id));
}

export interface CalculateEarnedPointsParams {
  subtotal: number;
  total: number;
  shippingFee?: number;
  customerTier?: Customer['tier'];
  isFirstOrder?: boolean;
  storeIds?: StoreId[];
  config: LoyaltyProgramConfig;
}

export function calculateEarnedPoints({
  subtotal,
  total,
  shippingFee = 0,
  customerTier = 'bronze',
  isFirstOrder = false,
  storeIds,
  config,
}: CalculateEarnedPointsParams): {
  basePoints: number;
  multipliedPoints: number;
  welcomeBonus: number;
  totalEarned: number;
  tierRule: LoyaltyTierRule;
  eligible: boolean;
} {
  const tierRule = getTierMetaById(customerTier, config);

  if (!config.enabled) {
    return {
      basePoints: 0,
      multipliedPoints: 0,
      welcomeBonus: 0,
      totalEarned: 0,
      tierRule,
      eligible: false,
    };
  }

  if (!storesMatchLoyaltyScope(storeIds, config)) {
    return {
      basePoints: 0,
      multipliedPoints: 0,
      welcomeBonus: 0,
      totalEarned: 0,
      tierRule,
      eligible: false,
    };
  }

  const eligibleAmount = config.earnOnShipping
    ? Math.max(0, total)
    : Math.max(0, total - Math.max(0, shippingFee));

  const qualifiesForEarn = subtotal >= config.minOrderToEarn && eligibleAmount > 0;
  const steps = qualifiesForEarn ? Math.floor(eligibleAmount / Math.max(1, config.earnSpendAmount)) : 0;
  const basePoints = steps * Math.max(1, config.earnPointsPerStep);
  const multipliedPoints = Math.floor(basePoints * tierRule.earnMultiplier);
  const welcomeBonus = isFirstOrder && qualifiesForEarn ? Math.max(0, config.welcomeBonusPoints) : 0;

  return {
    basePoints,
    multipliedPoints,
    welcomeBonus,
    totalEarned: multipliedPoints + welcomeBonus,
    tierRule,
    eligible: qualifiesForEarn,
  };
}

export interface EvaluateCartLoyaltyParams {
  customer?: Customer;
  cartSubtotal: number;
  cartDiscount: number;
  shippingFee: number;
  hasCoupon: boolean;
  cartStoreIds: StoreId[];
  config: LoyaltyProgramConfig;
  formatPrice: (yerAmount: number) => string;
}

export interface CartLoyaltyEvaluation {
  enabled: boolean;
  eligibleToRedeem: boolean;
  ineligibleReason?: string;
  maxDiscountYER: number;
  maxPointsToUse: number;
  pointsBalance: number;
  earnedPointsOnOrder: number;
  welcomeBonusApplied: number;
  tierRule: LoyaltyTierRule;
}

export function evaluateCartLoyalty({
  customer,
  cartSubtotal,
  cartDiscount,
  shippingFee,
  hasCoupon,
  cartStoreIds,
  config,
  formatPrice,
}: EvaluateCartLoyaltyParams): CartLoyaltyEvaluation {
  const tierRule = getTierMetaById(customer?.tier || 'bronze', config);
  const pointsBalance = Math.max(0, customer?.loyaltyPoints || 0);

  if (!config.enabled) {
    return {
      enabled: false,
      eligibleToRedeem: false,
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: 0,
      welcomeBonusApplied: 0,
      tierRule,
    };
  }

  const inScope = storesMatchLoyaltyScope(cartStoreIds, config);
  const netBeforeLoyalty = Math.max(0, cartSubtotal - cartDiscount);

  const earnCalc = calculateEarnedPoints({
    subtotal: cartSubtotal,
    total: netBeforeLoyalty + shippingFee,
    shippingFee,
    customerTier: customer?.tier || 'bronze',
    isFirstOrder: !customer || customer.ordersCount === 0,
    storeIds: cartStoreIds,
    config,
  });

  if (!customer || pointsBalance <= 0) {
    return {
      enabled: true,
      eligibleToRedeem: false,
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: earnCalc.totalEarned,
      welcomeBonusApplied: earnCalc.welcomeBonus,
      tierRule,
    };
  }

  if (!inScope) {
    return {
      enabled: true,
      eligibleToRedeem: false,
      ineligibleReason: 'سلة التسوق لا تحتوي على منتجات من الأقسام المشمولة ببرنامج الولاء.',
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: earnCalc.totalEarned,
      welcomeBonusApplied: earnCalc.welcomeBonus,
      tierRule,
    };
  }

  if (hasCoupon && !config.allowWithCoupons) {
    return {
      enabled: true,
      eligibleToRedeem: false,
      ineligibleReason: 'لا يمكن دمج نقاط الولاء مع كوبون خصم في نفس الطلب حسب شروط البرنامج.',
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: earnCalc.totalEarned,
      welcomeBonusApplied: earnCalc.welcomeBonus,
      tierRule,
    };
  }

  if (pointsBalance < config.minPointsToRedeem) {
    return {
      enabled: true,
      eligibleToRedeem: false,
      ineligibleReason: `الحد الأدنى للاستبدال هو ${config.minPointsToRedeem} ${config.pointUnitName} (رصيدك الحالي ${pointsBalance}).`,
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: earnCalc.totalEarned,
      welcomeBonusApplied: earnCalc.welcomeBonus,
      tierRule,
    };
  }

  if (cartSubtotal < config.minOrderToRedeem) {
    return {
      enabled: true,
      eligibleToRedeem: false,
      ineligibleReason: `يتطلب استبدال النقاط طلباً بقيمة ${formatPrice(config.minOrderToRedeem)} على الأقل.`,
      maxDiscountYER: 0,
      maxPointsToUse: 0,
      pointsBalance,
      earnedPointsOnOrder: earnCalc.totalEarned,
      welcomeBonusApplied: earnCalc.welcomeBonus,
      tierRule,
    };
  }

  const maxPercentCapYER = Math.floor((netBeforeLoyalty * config.maxRedeemPercentOfOrder) / 100);
  const pointsValueYER = Math.floor(pointsBalance * config.redeemPointValue);
  const maxDiscountYER = Math.max(0, Math.min(netBeforeLoyalty, maxPercentCapYER, pointsValueYER));
  const maxPointsToUse =
    maxDiscountYER > 0
      ? Math.min(pointsBalance, Math.ceil(maxDiscountYER / Math.max(0.1, config.redeemPointValue)))
      : 0;

  return {
    enabled: true,
    eligibleToRedeem: maxDiscountYER > 0 && maxPointsToUse > 0,
    maxDiscountYER,
    maxPointsToUse,
    pointsBalance,
    earnedPointsOnOrder: earnCalc.totalEarned,
    welcomeBonusApplied: earnCalc.welcomeBonus,
    tierRule,
  };
}
