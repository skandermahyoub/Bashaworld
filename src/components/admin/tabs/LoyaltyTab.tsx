/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Admin Loyalty Program Customization Studio
 * Allows the store owner to fully customize program identity, earn/redeem valuation,
 * eligibility rules, membership tiers, terms & conditions, live simulation, and bulk campaigns.
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Award,
  Save,
  RotateCcw,
  Sliders,
  Crown,
  Calculator,
  Gift,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  AlertTriangle,
  Sparkles,
  Users,
  ShieldCheck,
  Store as StoreIcon,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { StorageService } from '../../../services/storage';
import { Customer, LoyaltyProgramConfig, LoyaltyTierRule, StoreId } from '../../../types';
import {
  DEFAULT_LOYALTY_CONFIG,
  evaluateCartLoyalty,
  getEffectiveLoyaltyConfig,
  syncLegacyLoyaltyFields,
} from '../../../utils/loyaltyEngine';

type StudioSection = 'rules' | 'tiers' | 'simulator' | 'campaign';

const TIER_ACCENTS: Record<LoyaltyTierRule['id'], { border: string; text: string; badge: string }> = {
  bronze: {
    border: 'border-zinc-700',
    text: 'text-zinc-300',
    badge: 'الفئة الأولى',
  },
  silver: {
    border: 'border-slate-500/40',
    text: 'text-slate-200',
    badge: 'الفئة الثانية',
  },
  gold: {
    border: 'border-amber-500/40',
    text: 'text-amber-300',
    badge: 'الفئة الثالثة',
  },
  vip: {
    border: 'border-pink-500/40',
    text: 'text-pink-300',
    badge: 'أعلى فئة',
  },
};

export const LoyaltyTab: React.FC = () => {
  const {
    settings,
    updateSettings,
    stores,
    formatPrice,
    showToast,
    refreshData,
    refreshCounter,
    confirmAction,
    currentUser,
  } = useApp();

  const savedConfig = useMemo(() => getEffectiveLoyaltyConfig(settings), [settings]);
  const [draft, setDraft] = useState<LoyaltyProgramConfig>(savedConfig);
  const [activeSection, setActiveSection] = useState<StudioSection>('rules');
  const [newTermText, setNewTermText] = useState('');

  // Simulator State
  const [simOrderSubtotal, setSimOrderSubtotal] = useState<number>(25000);
  const [simShippingFee, setSimShippingFee] = useState<number>(2000);
  const [simTier, setSimTier] = useState<Customer['tier']>('silver');
  const [simPointsBalance, setSimPointsBalance] = useState<number>(120);
  const [simHasCoupon, setSimHasCoupon] = useState<boolean>(false);
  const [simIsFirstOrder, setSimIsFirstOrder] = useState<boolean>(false);

  // Bulk Points Campaign State
  const [campaignTarget, setCampaignTarget] = useState<'all' | Customer['tier']>('all');
  const [campaignPoints, setCampaignPoints] = useState<number>(25);
  const [campaignReason, setCampaignReason] = useState<string>('مكافأة ولاء خاصة من إدارة عالم الباشا');

  useEffect(() => {
    setDraft(savedConfig);
  }, [savedConfig]);

  const customers = useMemo(() => StorageService.getCustomers(), [refreshCounter]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedConfig),
    [draft, savedConfig]
  );

  // Live Program KPIs
  const metrics = useMemo(() => {
    const totalPoints = customers.reduce((sum, c) => sum + (c.loyaltyPoints || 0), 0);
    const totalLiabilityYER = Math.round(totalPoints * draft.redeemPointValue);
    const vipAndGoldCount = customers.filter((c) => c.tier === 'vip' || c.tier === 'gold').length;
    const tierCounts: Record<Customer['tier'], number> = {
      bronze: 0,
      silver: 0,
      gold: 0,
      vip: 0,
    };
    customers.forEach((c) => {
      tierCounts[c.tier] = (tierCounts[c.tier] || 0) + 1;
    });
    return {
      totalPoints,
      totalLiabilityYER,
      vipAndGoldCount,
      tierCounts,
    };
  }, [customers, draft.redeemPointValue]);

  const handleSave = () => {
    if (!draft.programTitle.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم أو موضوع برنامج الولاء' });
      return;
    }
    if (draft.earnSpendAmount < 1 || draft.earnPointsPerStep < 1 || draft.redeemPointValue <= 0) {
      showToast({ type: 'warning', title: 'يرجى إدخال قيم صحيحة وموجبة لكسب واستبدال النقاط' });
      return;
    }

    const updatedSettings = syncLegacyLoyaltyFields(settings, draft);
    updateSettings(updatedSettings);
    StorageService.logAudit(
      currentUser.name,
      currentUser.role,
      'تحديث برنامج الولاء',
      draft.programTitle,
      savedConfig.enabled ? 'مفعل' : 'متوقف',
      `${draft.enabled ? 'مفعل' : 'متوقف'} · 1 ${draft.pointUnitName} = ${draft.redeemPointValue} ر.ي`
    );
    showToast({
      type: 'success',
      title: 'تم حفظ وتفعيل إعدادات برنامج الولاء مباشرة',
      message: 'ستُطبق الشروط والقيم الجديدة فوراً على السلة ونقطة البيع وحسابات العملاء.',
    });
  };

  const handleResetDefaults = () => {
    confirmAction({
      title: 'استعادة الإعدادات الافتراضية لبرنامج الولاء',
      message: 'سيتم استرجاع القيم والشروط وفئات العضوية الافتراضية في النموذج. يمكنك مراجعتها قبل الحفظ.',
      confirmLabel: 'استعادة الافتراضي',
      variant: 'warning',
      onConfirm: () => {
        setDraft(DEFAULT_LOYALTY_CONFIG);
        showToast({ type: 'info', title: 'تمت استعادة الإعدادات الافتراضية — اضغط حفظ لتفعيلها' });
      },
    });
  };

  const updateField = <K extends keyof LoyaltyProgramConfig>(
    key: K,
    value: LoyaltyProgramConfig[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateTier = (tierId: LoyaltyTierRule['id'], patch: Partial<LoyaltyTierRule>) => {
    setDraft((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, ...patch } : t)),
    }));
  };

  const toggleApplicableStore = (storeId: StoreId) => {
    setDraft((prev) => {
      const exists = prev.applicableStores.includes(storeId);
      const next = exists
        ? prev.applicableStores.filter((id) => id !== storeId)
        : [...prev.applicableStores, storeId];
      return { ...prev, applicableStores: next };
    });
  };

  const handleAddTerm = () => {
    const clean = newTermText.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      termsAndConditions: [...prev.termsAndConditions, clean],
    }));
    setNewTermText('');
  };

  const handleUpdateTerm = (index: number, value: string) => {
    setDraft((prev) => ({
      ...prev,
      termsAndConditions: prev.termsAndConditions.map((t, idx) => (idx === index ? value : t)),
    }));
  };

  const handleMoveTerm = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= draft.termsAndConditions.length) return;
    setDraft((prev) => {
      const arr = [...prev.termsAndConditions];
      const [item] = arr.splice(index, 1);
      arr.splice(nextIdx, 0, item);
      return { ...prev, termsAndConditions: arr };
    });
  };

  const handleDeleteTerm = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      termsAndConditions: prev.termsAndConditions.filter((_, idx) => idx !== index),
    }));
  };

  // Simulator Evaluation using current draft (live preview even before saving)
  const simResult = useMemo(() => {
    const fakeCustomer: Customer = {
      id: 'sim-customer',
      name: 'عميل تجريبي',
      phone: '777000000',
      ordersCount: simIsFirstOrder ? 0 : 4,
      totalSpent: 0,
      averageOrderValue: 0,
      loyaltyPoints: simPointsBalance,
      tier: simTier,
      walletBalance: 0,
      tags: [],
      createdAt: new Date().toISOString().split('T')[0],
    };

    const cartStoreIds: StoreId[] =
      draft.applicableStores.length > 0 ? [draft.applicableStores[0]] : ['perfume'];

    return evaluateCartLoyalty({
      customer: fakeCustomer,
      cartSubtotal: Math.max(0, simOrderSubtotal),
      cartDiscount: simHasCoupon ? Math.round(simOrderSubtotal * 0.1) : 0,
      shippingFee: Math.max(0, simShippingFee),
      hasCoupon: simHasCoupon,
      cartStoreIds,
      config: draft,
      formatPrice,
    });
  }, [simOrderSubtotal, simShippingFee, simTier, simPointsBalance, simHasCoupon, simIsFirstOrder, draft, formatPrice]);

  // Bulk Campaign Affected Customers
  const campaignCustomers = useMemo(
    () =>
      campaignTarget === 'all'
        ? customers
        : customers.filter((c) => c.tier === campaignTarget),
    [customers, campaignTarget]
  );

  const handleRunCampaign = () => {
    if (!campaignPoints || campaignPoints === 0) {
      showToast({ type: 'warning', title: 'أدخل عدد النقاط المطلوب منحه أو خصمه (غير صفري)' });
      return;
    }
    if (campaignCustomers.length === 0) {
      showToast({ type: 'warning', title: 'لا يوجد عملاء ضمن الفئة المختارة حالياً' });
      return;
    }

    const actionVerb = campaignPoints > 0 ? `منح +${campaignPoints}` : `خصم ${Math.abs(campaignPoints)}`;
    confirmAction({
      title: 'تأكيد تنفيذ حملة نقاط الولاء',
      message: `سيتم ${actionVerb} ${draft.pointUnitName} لعدد ${campaignCustomers.length} عميل (${
        campaignTarget === 'all'
          ? 'جميع العملاء'
          : draft.tiers.find((t) => t.id === campaignTarget)?.nameAr || campaignTarget
      }). هل تود المتابعة؟`,
      confirmLabel: 'تنفيذ الحملة الآن',
      variant: campaignPoints < 0 ? 'danger' : 'default',
      onConfirm: () => {
        campaignCustomers.forEach((cust) => {
          const nextPoints = Math.max(0, (cust.loyaltyPoints || 0) + campaignPoints);
          StorageService.saveCustomer({ ...cust, loyaltyPoints: nextPoints });
        });
        StorageService.logAudit(
          currentUser.name,
          currentUser.role,
          'حملة نقاط ولاء جماعية',
          `${campaignCustomers.length} عميل`,
          campaignReason,
          `${actionVerb} ${draft.pointUnitName}`
        );
        refreshData();
        showToast({
          type: 'success',
          title: 'تم تنفيذ حملة النقاط بنجاح',
          message: `تم تحديث أرصدة ${campaignCustomers.length} عميل فوراً.`,
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-pink-400 shrink-0" />
            <h2 className="text-lg sm:text-xl font-black text-white">تخصيص برنامج ونقاط الولاء</h2>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            تحكم كامل بموضوع البرنامج، قيمة الكسب والاستبدال، حدود الطلبات، فئات العضوية، والشروط الظاهرة للعملاء — أي تعديل يُطبق فورياً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => updateField('enabled', !draft.enabled)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2 ${
              draft.enabled
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{draft.enabled ? 'البرنامج مفعل للعملاء' : 'البرنامج متوقف مؤقتاً'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>افتراضي</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold flex items-center gap-2 transition"
          >
            <Save className="w-4 h-4" />
            <span>{isDirty ? 'حفظ وتفعيل التعديلات' : 'محفوظ ومفعل'}</span>
          </button>
        </div>
      </div>

      {isDirty && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>لديك تعديلات غير محفوظة على قواعد برنامج الولاء — اضغط «حفظ وتفعيل التعديلات» لتطبيقها مباشرة.</span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[11px] shrink-0"
          >
            حفظ الآن
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-zinc-400 block">إجمالي رصيد نقاط العملاء</span>
          <p className="text-xl font-black text-white font-mono tabular-nums">
            {metrics.totalPoints.toLocaleString()} <span className="text-xs font-bold text-pink-400">{draft.pointUnitName}</span>
          </p>
          <p className="text-[11px] text-zinc-500 font-mono tabular-nums">
            التزام الخصم المكافئ: {formatPrice(metrics.totalLiabilityYER)}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-zinc-400 block">معدل كسب النقاط الأساسي</span>
          <p className="text-base font-black text-white font-mono tabular-nums">
            كل {formatPrice(draft.earnSpendAmount)} = {draft.earnPointsPerStep} {draft.pointUnitName}
          </p>
          <p className="text-[11px] text-zinc-500">
            أدنى طلب للكسب: {draft.minOrderToEarn > 0 ? formatPrice(draft.minOrderToEarn) : 'بدون حد أدنى'}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-zinc-400 block">قيمة النقطة عند الاستبدال</span>
          <p className="text-base font-black text-emerald-400 font-mono tabular-nums">
            1 {draft.pointUnitName} = {formatPrice(draft.redeemPointValue)}
          </p>
          <p className="text-[11px] text-zinc-500 font-mono tabular-nums">
            100 {draft.pointUnitName} = {formatPrice(draft.redeemPointValue * 100)} · سقف {draft.maxRedeemPercentOfOrder}%
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-zinc-400 block">أعضاء الفئات المميزة</span>
          <p className="text-xl font-black text-white font-mono tabular-nums">
            {metrics.vipAndGoldCount} <span className="text-xs font-normal text-zinc-400">من {customers.length} عميل</span>
          </p>
          <p className="text-[11px] text-zinc-500">
            VIP: {metrics.tierCounts.vip} · ذهبي: {metrics.tierCounts.gold} · فضي: {metrics.tierCounts.silver}
          </p>
        </div>
      </div>

      {/* Studio Section Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-3">
        {[
          { id: 'rules' as const, label: 'الهوية والقواعد والشروط', icon: Sliders },
          { id: 'tiers' as const, label: 'فئات العضوية والمضاعفات', icon: Crown },
          { id: 'simulator' as const, label: 'محاكي الولاء المباشر', icon: Calculator },
          { id: 'campaign' as const, label: 'حملة منح نقاط سريعة', icon: Gift },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition border ${
                active
                  ? 'bg-pink-600 text-white border-pink-500'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: Identity, Valuation Rules, Scope & Terms */}
      {activeSection === 'rules' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left / Primary Column (7 cols) */}
          <div className="xl:col-span-7 space-y-5">
            {/* Identity & Topic */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-white">موضوع وهوية برنامج الولاء</h3>
                  <p className="text-[11px] text-zinc-400">يظهر هذا الاسم والوصف للعملاء في سلة التسوق وصفحة الحساب.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-zinc-400 mb-1.5 font-bold">اسم / موضوع البرنامج *</label>
                  <input
                    type="text"
                    value={draft.programTitle}
                    onChange={(e) => updateField('programTitle', e.target.value)}
                    placeholder="مثال: نادي الباشا للمكافآت الملكية"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">مسمى وحدة النقطة *</label>
                  <input
                    type="text"
                    value={draft.pointUnitName}
                    onChange={(e) => updateField('pointUnitName', e.target.value)}
                    placeholder="مثال: نقطة / نجمة"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-zinc-400 mb-1.5 font-bold">وصف تعريفي يظهر للعملاء</label>
                  <textarea
                    rows={2}
                    value={draft.programSubtitle}
                    onChange={(e) => updateField('programSubtitle', e.target.value)}
                    placeholder="اشرح للعميل فائدة البرنامج بأسلوبك الخاص..."
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-pink-500 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Valuation & Math Rules */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-extrabold text-white">تسعير النقاط وقواعد الكسب والاستبدال</h3>
                <p className="text-[11px] text-zinc-400">
                  تُدخل المبالغ بالعملة الأساسية للمتجر (ريال يمني جديد YER) ويتم تحويلها تلقائياً عند العرض بالريال القديم أو السعودي أو الدولار.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">مبلغ الشراء لكل خطوة (ر.ي جديد)</label>
                  <input
                    type="number"
                    min={1}
                    value={draft.earnSpendAmount}
                    onChange={(e) => updateField('earnSpendAmount', Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                    ≈ {formatPrice(draft.earnSpendAmount, 'SAR')} | {formatPrice(draft.earnSpendAmount, 'YER_OLD')}
                  </span>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">عدد النقاط المكتسبة لكل خطوة</label>
                  <input
                    type="number"
                    min={1}
                    value={draft.earnPointsPerStep}
                    onChange={(e) => updateField('earnPointsPerStep', Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <span className="text-[10px] text-zinc-500 block mt-1">
                    النتيجة: {draft.earnPointsPerStep} {draft.pointUnitName} لكل {draft.earnSpendAmount.toLocaleString()} ر.ي
                  </span>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">قيمة كل 1 {draft.pointUnitName} (ر.ي جديد)</label>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={draft.redeemPointValue}
                    onChange={(e) => updateField('redeemPointValue', Math.max(0.1, Number(e.target.value) || 1))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2.5 text-emerald-400 font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                    100 {draft.pointUnitName} = {formatPrice(draft.redeemPointValue * 100, 'SAR')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs pt-2 border-t border-zinc-800/80">
                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">أدنى قيمة طلب لكسب النقاط (ر.ي)</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.minOrderToEarn}
                    onChange={(e) => updateField('minOrderToEarn', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                    {draft.minOrderToEarn === 0 ? 'كل الطلبات مؤهلة' : formatPrice(draft.minOrderToEarn)}
                  </span>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">أدنى قيمة طلب للاستبدال (ر.ي)</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.minOrderToRedeem}
                    onChange={(e) => updateField('minOrderToRedeem', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                    {draft.minOrderToRedeem === 0 ? 'بدون حد أدنى' : formatPrice(draft.minOrderToRedeem)}
                  </span>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">أدنى رصيد نقاط للاستبدال</label>
                  <input
                    type="number"
                    min={1}
                    value={draft.minPointsToRedeem}
                    onChange={(e) => updateField('minPointsToRedeem', Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">سقف الخصم بالنقاط (% من الطلب)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={draft.maxRedeemPercentOfOrder}
                    onChange={(e) =>
                      updateField(
                        'maxRedeemPercentOfOrder',
                        Math.max(1, Math.min(100, Number(e.target.value) || 100))
                      )
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">نقاط ترحيبية لأول طلب للعميل</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.welcomeBonusPoints}
                    onChange={(e) => updateField('welcomeBonusPoints', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1.5 font-bold">صلاحية النقاط بالأيام (0 = دائمة)</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.expiryDays}
                    onChange={(e) => updateField('expiryDays', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              {/* Policy Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80 text-xs">
                <label className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer hover:border-zinc-700">
                  <input
                    type="checkbox"
                    checked={draft.allowWithCoupons}
                    onChange={(e) => updateField('allowWithCoupons', e.target.checked)}
                    className="mt-0.5 accent-pink-600"
                  />
                  <div>
                    <span className="font-bold text-white block">السماح بالدمج مع كوبونات الخصم</span>
                    <span className="text-[11px] text-zinc-500">
                      إذا أُلغي التحديد، لا يمكن للعميل استبدال النقاط عند تفعيل كوبون خصم.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer hover:border-zinc-700">
                  <input
                    type="checkbox"
                    checked={draft.earnOnShipping}
                    onChange={(e) => updateField('earnOnShipping', e.target.checked)}
                    className="mt-0.5 accent-pink-600"
                  />
                  <div>
                    <span className="font-bold text-white block">احتساب رسوم التوصيل ضمن النقاط</span>
                    <span className="text-[11px] text-zinc-500">
                      عند الإيقاف، تُحتسب النقاط على قيمة المنتجات الصافية فقط دون الشحن.
                    </span>
                  </div>
                </label>
              </div>

              {/* Applicable Stores Scope */}
              <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <StoreIcon className="w-3.5 h-3.5 text-pink-400" />
                    <span>الأقسام المشمولة ببرنامج الولاء</span>
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {draft.applicableStores.length === 0
                      ? 'الكل مشمول (جميع المتاجر الخمسة)'
                      : `مشمول ${draft.applicableStores.length} أقسام محددة`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateField('applicableStores', [])}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      draft.applicableStores.length === 0
                        ? 'bg-pink-600 text-white border-pink-500'
                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    جميع المتاجر
                  </button>
                  {stores.map((store) => {
                    const selected = draft.applicableStores.includes(store.id);
                    return (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => toggleApplicableStore(store.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 ${
                          selected
                            ? 'bg-pink-500/20 text-pink-300 border-pink-500/40'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{store.nameAr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right / Terms & Conditions Editor (5 cols) */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-extrabold text-white">شروط وأحكام البرنامج (قابلة للتعديل اليدوي)</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  اكتب الشروط التي تريد عرضها للعميل في صفحة حسابه. يمكنك إضافة، تعديل، ترتيب أو حذف أي شرط.
                </p>
              </div>

              <div className="space-y-2.5">
                {draft.termsAndConditions.map((term, index) => (
                  <div
                    key={index}
                    className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-start gap-2"
                  >
                    <span className="text-[11px] font-mono text-zinc-500 mt-2 w-5 text-center shrink-0">
                      {index + 1}.
                    </span>
                    <textarea
                      rows={2}
                      value={term}
                      onChange={(e) => handleUpdateTerm(index, e.target.value)}
                      className="flex-1 bg-transparent text-xs text-zinc-200 focus:outline-none resize-none leading-relaxed"
                    />
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveTerm(index, -1)}
                        disabled={index === 0}
                        title="تحريك لأعلى"
                        className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveTerm(index, 1)}
                        disabled={index === draft.termsAndConditions.length - 1}
                        title="تحريك لأسفل"
                        className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTerm(index)}
                        title="حذف الشرط"
                        className="p-1 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {draft.termsAndConditions.length === 0 && (
                  <p className="text-xs text-zinc-500 text-center py-6 border border-dashed border-zinc-800 rounded-xl">
                    لا توجد شروط مضافة حالياً. أضف أول شرط أدناه.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-zinc-800 flex gap-2">
                <input
                  type="text"
                  value={newTermText}
                  onChange={(e) => setNewTermText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTerm();
                    }
                  }}
                  placeholder="أضف شرطاً أو بنداً جديداً للعملاء..."
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
                />
                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </div>
            </div>

            {/* Live Customer Card Preview */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-pink-400" />
                  <span>معاينة ما يراه العميل</span>
                </span>
                <span className="text-[10px] text-zinc-500">تحديث فوري</span>
              </div>
              <div className="p-4 rounded-xl bg-zinc-950 border border-pink-500/25 space-y-2.5 text-xs">
                <p className="font-black text-white text-sm">{draft.programTitle || 'برنامج الولاء'}</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{draft.programSubtitle}</p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                    <span className="text-zinc-500 block">الكسب</span>
                    <span className="font-bold text-white font-mono">
                      كل {formatPrice(draft.earnSpendAmount)} = {draft.earnPointsPerStep} {draft.pointUnitName}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                    <span className="text-zinc-500 block">الاستبدال</span>
                    <span className="font-bold text-emerald-400 font-mono">
                      1 {draft.pointUnitName} = {formatPrice(draft.redeemPointValue)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Membership Tiers & Multipliers */}
      {activeSection === 'tiers' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-400 leading-relaxed">
            حدد أسماء الفئات الأربع، والحد الأدنى لإجمالي مشتريات العميل (بالريال اليمني الجديد YER) للترقية التلقائية، ومضاعف كسب النقاط لكل فئة.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draft.tiers.map((tier) => {
              const accent = TIER_ACCENTS[tier.id];
              const count = metrics.tierCounts[tier.id] || 0;
              return (
                <div
                  key={tier.id}
                  className={`bg-zinc-900 border ${accent.border} rounded-2xl p-5 space-y-4`}
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Crown className={`w-4 h-4 ${accent.text}`} />
                      <span className={`text-sm font-black ${accent.text}`}>{tier.nameAr}</span>
                      <span className="text-[11px] text-zinc-500">({accent.badge})</span>
                    </div>
                    <span className="text-xs font-mono text-zinc-400">
                      {count} عميل حالياً
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block text-zinc-400 mb-1 font-bold">اسم الفئة الظاهر للعميل</label>
                      <input
                        type="text"
                        value={tier.nameAr}
                        onChange={(e) => updateTier(tier.id, { nameAr: e.target.value })}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                      />
                    </div>

                    <div>
                      <label className="block text-zinc-400 mb-1 font-bold">
                        حد الإنفاق للترقية (ر.ي جديد)
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={tier.id === 'bronze'}
                        value={tier.minTotalSpent}
                        onChange={(e) =>
                          updateTier(tier.id, { minTotalSpent: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left disabled:opacity-50 focus:outline-none focus:border-pink-500"
                      />
                      <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                        {tier.id === 'bronze'
                          ? 'الفئة الافتراضية لكل عميل جديد'
                          : `≈ ${formatPrice(tier.minTotalSpent, 'SAR')} | ${formatPrice(tier.minTotalSpent, 'YER_OLD')}`}
                      </span>
                    </div>

                    <div>
                      <label className="block text-zinc-400 mb-1 font-bold">مضاعف كسب النقاط (×)</label>
                      <input
                        type="number"
                        min={0.5}
                        max={10}
                        step={0.25}
                        value={tier.earnMultiplier}
                        onChange={(e) =>
                          updateTier(tier.id, {
                            earnMultiplier: Math.max(0.5, Math.min(10, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono text-left focus:outline-none focus:border-pink-500"
                      />
                      <span className="text-[10px] text-zinc-500 block mt-1">
                        يكسب {(draft.earnPointsPerStep * tier.earnMultiplier).toFixed(2).replace(/\.00$/, '')}{' '}
                        {draft.pointUnitName} لكل خطوة
                      </span>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-zinc-400 mb-1 font-bold">ملخص ميزة الفئة للعميل</label>
                      <input
                        type="text"
                        value={tier.perkSummary}
                        onChange={(e) => updateTier(tier.id, { perkSummary: e.target.value })}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-pink-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: Live Interactive Simulator */}
      {activeSection === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 text-xs">
            <div className="border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-extrabold text-white">اختبار ومحاكاة قواعدك قبل التفعيل</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                أدخل بيانات طلب افتراضي للتأكد من دقة احتساب النقاط والخصم وسقف الاستبدال.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">قيمة المنتجات في السلة (ر.ي جديد)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={simOrderSubtotal}
                  onChange={(e) => setSimOrderSubtotal(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
                />
                <span className="text-[10px] text-zinc-500 block mt-1 font-mono">
                  {formatPrice(simOrderSubtotal)}
                </span>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-bold">رسوم التوصيل (ر.ي جديد)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={simShippingFee}
                  onChange={(e) => setSimShippingFee(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-bold">فئة العميل التجريبي</label>
                <select
                  value={simTier}
                  onChange={(e) => setSimTier(e.target.value as Customer['tier'])}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                >
                  {draft.tiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameAr} ({t.earnMultiplier}×)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-bold">رصيد نقاط العميل الحالي</label>
                <input
                  type="number"
                  min={0}
                  value={simPointsBalance}
                  onChange={(e) => setSimPointsBalance(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simHasCoupon}
                  onChange={(e) => setSimHasCoupon(e.target.checked)}
                  className="accent-pink-600"
                />
                <span className="font-bold text-zinc-200">العميل استخدم كوبون خصم (10%)</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simIsFirstOrder}
                  onChange={(e) => setSimIsFirstOrder(e.target.checked)}
                  className="accent-pink-600"
                />
                <span className="font-bold text-zinc-200">هذا أول طلب للعميل (مكافأة ترحيبية)</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="border-b border-zinc-800 pb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">نتيجة المحاكاة الفورية</h3>
              <span className="text-[11px] font-mono text-zinc-400">
                {draft.enabled ? 'البرنامج مفعل' : 'البرنامج متوقف'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
                <span className="text-zinc-400 block">النقاط المكتسبة من الطلب</span>
                <p className="text-2xl font-black text-emerald-400 font-mono tabular-nums">
                  +{simResult.earnedPointsOnOrder.toLocaleString()} {draft.pointUnitName}
                </p>
                {simResult.welcomeBonusApplied > 0 && (
                  <p className="text-[11px] text-emerald-300">
                    تشمل +{simResult.welcomeBonusApplied} {draft.pointUnitName} ترحيبية
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
                <span className="text-zinc-400 block">أقصى خصم مسموح بالنقاط</span>
                <p className="text-2xl font-black text-pink-400 font-mono tabular-nums">
                  {formatPrice(simResult.maxDiscountYER)}
                </p>
                <p className="text-[11px] text-zinc-400 font-mono">
                  يستهلك {simResult.maxPointsToUse.toLocaleString()} {draft.pointUnitName}
                </p>
              </div>
            </div>

            {simResult.eligibleToRedeem ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs">
                العميل مؤهل لاستبدال النقاط على هذا الطلب. الإجمالي النهائي بعد الخصم:{' '}
                <strong className="font-mono">
                  {formatPrice(
                    Math.max(
                      0,
                      simOrderSubtotal -
                        (simHasCoupon ? Math.round(simOrderSubtotal * 0.1) : 0) -
                        simResult.maxDiscountYER +
                        simShippingFee
                    )
                  )}
                </strong>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs">
                {simResult.ineligibleReason ||
                  (!draft.enabled
                    ? 'البرنامج متوقف حالياً، لن يتم كسب أو استبدال أي نقاط.'
                    : 'لا توجد نقاط قابلة للاستبدال على هذا الطلب التجريبي.')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: Quick Bulk Bonus Points Campaign */}
      {activeSection === 'campaign' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 max-w-3xl space-y-5 text-xs">
          <div className="border-b border-zinc-800 pb-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-pink-400" />
              <span>منح أو تعديل نقاط جماعي لعملاء المتجر</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-1">
              مثالي لحملات الأعياد والمناسبات أو مكافأة عملاء فئة معينة بنقاط إضافية فورية تُسجل في سجل التدقيق.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1.5 font-bold">الفئة المستهدفة</label>
              <select
                value={campaignTarget}
                onChange={(e) => setCampaignTarget(e.target.value as 'all' | Customer['tier'])}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white"
              >
                <option value="all">جميع العملاء ({customers.length} عميل)</option>
                {draft.tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameAr} ({metrics.tierCounts[t.id] || 0} عميل)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1.5 font-bold">
                عدد النقاط (موجب للإضافة / سالب للخصم)
              </label>
              <input
                type="number"
                value={campaignPoints}
                onChange={(e) => setCampaignPoints(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-left"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-zinc-400 mb-1.5 font-bold">عنوان / سبب الحملة (لسجل التدقيق)</label>
              <input
                type="text"
                value={campaignReason}
                onChange={(e) => setCampaignReason(e.target.value)}
                placeholder="مثال: مكافأة رمضان لعملاء عالم الباشا"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-pink-400 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-bold text-white">
                  العملاء المشمولون: <span className="font-mono text-pink-400">{campaignCustomers.length}</span> عميل
                </p>
                <p className="text-[11px] text-zinc-400 font-mono">
                  إجمالي النقاط: {(campaignCustomers.length * campaignPoints).toLocaleString()} {draft.pointUnitName} (≈{' '}
                  {formatPrice(Math.abs(campaignCustomers.length * campaignPoints * draft.redeemPointValue))})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunCampaign}
              disabled={campaignCustomers.length === 0 || campaignPoints === 0}
              className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs disabled:opacity-40 transition shrink-0"
            >
              تنفيذ الحملة الآن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
