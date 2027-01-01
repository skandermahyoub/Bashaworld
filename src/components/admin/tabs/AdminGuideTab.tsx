/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Role-Personalized Interactive User Guide
 * Automatically adapts to each user's role & permissions (Owner, Admin, Cashier, Inventory, Delivery).
 * Owners & Admins can also preview or print any staff role's handbook for training.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ArrowLeft,
  CheckCircle2,
  Circle,
  ShieldCheck,
  AlertCircle,
  Ruler,
  Printer,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  Keyboard,
  HelpCircle,
  UserCheck,
} from 'lucide-react';
import { useApp, AdminTab, MainView } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { ROLE_DEFINITIONS } from '../../../types/auth';
import {
  DESIGNER_IMAGE_SPECS,
  GUIDE_ROLE_ORDER,
  GuideRoleId,
  ROLE_GUIDES,
} from '../../../data/roleGuides';

const CHECKLIST_STORAGE_KEY = 'albasha_role_guide_checklist_v1';

interface AdminGuideTabProps {
  forcedRole?: GuideRoleId;
  onNavigateDone?: () => void;
}

export const AdminGuideTab: React.FC<AdminGuideTabProps> = ({ forcedRole, onNavigateDone }) => {
  const { setAdminTab, setMainView } = useApp();
  const { role, realRole, userProfile, authUser } = useAuth();

  const currentUserRole: GuideRoleId = forcedRole || role || realRole || 'owner';
  const canBrowseAllRoles =
    !forcedRole && (role === 'owner' || role === 'admin' || realRole === 'owner' || realRole === 'admin');

  const [selectedGuideRole, setSelectedGuideRole] = useState<GuideRoleId>(currentUserRole);
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    setSelectedGuideRole(currentUserRole);
    setOpenFaqIdx(0);
  }, [currentUserRole]);

  const activeGuide = ROLE_GUIDES[selectedGuideRole] || ROLE_GUIDES.owner;
  const isViewingOwnRole = selectedGuideRole === currentUserRole;

  const toggleChecklistItem = (id: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetRoleChecklist = () => {
    setCheckedMap((prev) => {
      const next = { ...prev };
      activeGuide.dailyChecklist.forEach((item) => {
        delete next[item.id];
      });
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const completedChecklistCount = useMemo(
    () => activeGuide.dailyChecklist.filter((item) => checkedMap[item.id]).length,
    [activeGuide, checkedMap]
  );
  const checklistPercent = activeGuide.dailyChecklist.length
    ? Math.round((completedChecklistCount / activeGuide.dailyChecklist.length) * 100)
    : 0;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredWorkflows = useMemo(() => {
    if (!normalizedQuery) return activeGuide.workflows;
    return activeGuide.workflows.filter(
      (wf) =>
        wf.title.toLowerCase().includes(normalizedQuery) ||
        wf.summary.toLowerCase().includes(normalizedQuery) ||
        wf.steps.some((s) => s.toLowerCase().includes(normalizedQuery)) ||
        (wf.proTip || '').toLowerCase().includes(normalizedQuery)
    );
  }, [activeGuide.workflows, normalizedQuery]);

  const filteredFaqs = useMemo(() => {
    if (!normalizedQuery) return activeGuide.faqs;
    return activeGuide.faqs.filter(
      (f) => f.q.toLowerCase().includes(normalizedQuery) || f.a.toLowerCase().includes(normalizedQuery)
    );
  }, [activeGuide.faqs, normalizedQuery]);

  const filteredChecklist = useMemo(() => {
    if (!normalizedQuery) return activeGuide.dailyChecklist;
    return activeGuide.dailyChecklist.filter(
      (c) => c.label.toLowerCase().includes(normalizedQuery) || c.hint.toLowerCase().includes(normalizedQuery)
    );
  }, [activeGuide.dailyChecklist, normalizedQuery]);

  const handleJump = (tab?: AdminTab, view?: MainView) => {
    if (view) {
      setMainView(view);
      onNavigateDone?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (tab) {
      setMainView('admin');
      setAdminTab(tab);
      onNavigateDone?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrintGuide = () => {
    window.print();
  };

  const effectiveRoleLabel =
    currentUserRole !== 'customer'
      ? ROLE_DEFINITIONS[currentUserRole]?.labelAr || currentUserRole
      : 'دليل العميل';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-pink-400 shrink-0" />
              <h1 className="text-xl sm:text-2xl font-black text-white">{activeGuide.titleAr}</h1>
              {isViewingOwnRole && (
                <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-pink-500/15 text-pink-300 border border-pink-500/35 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>دليلك المخصص لصلاحيتك</span>
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-3xl">{activeGuide.tagline}</p>
            {(userProfile?.displayName || authUser?.email) && (
              <p className="text-[11px] text-zinc-500">
                المستخدم الحالي: <strong className="text-zinc-300">{userProfile?.displayName || authUser?.email}</strong> · الصلاحية:{' '}
                <strong className="text-pink-400">{effectiveRoleLabel}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث داخل الدليل..."
                className="w-52 sm:w-60 bg-zinc-950 border border-zinc-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
              />
            </div>

            <button
              type="button"
              onClick={handlePrintGuide}
              className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Printer className="w-3.5 h-3.5 text-pink-400" />
              <span>طباعة الدليل</span>
            </button>
          </div>
        </div>

        {/* Role Switcher — Visible ONLY to Owner & Admin for staff training */}
        {canBrowseAllRoles && (
          <div className="pt-3 border-t border-zinc-800 space-y-2 print:hidden">
            <span className="text-[11px] font-bold text-zinc-400 block">
              استعراض أدلة جميع الصلاحيات (متاح للمالك والمدير العام لتدريب الموظفين):
            </span>
            <div className="flex flex-wrap gap-2">
              {GUIDE_ROLE_ORDER.map((rId) => {
                const g = ROLE_GUIDES[rId];
                const isSelected = selectedGuideRole === rId;
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => {
                      setSelectedGuideRole(rId);
                      setOpenFaqIdx(0);
                      setSearchQuery('');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                      isSelected
                        ? 'bg-pink-600 text-white border-pink-500'
                        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    {g.shortLabelAr}
                    {rId === currentUserRole ? ' (أنت)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Role Welcome Note */}
        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 leading-relaxed flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
          <span>{activeGuide.welcomeNote}</span>
        </div>
      </div>

      {/* Permissions Scope & Boundaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
          <h2 className="text-sm font-black text-white flex items-center gap-2 border-b border-zinc-800 pb-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>صلاحياتك ومهامك الأساسية</span>
          </h2>
          <ul className="space-y-2 text-xs text-zinc-300">
            {activeGuide.canDo.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
          <h2 className="text-sm font-black text-white flex items-center gap-2 border-b border-zinc-800 pb-2.5">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span>حدود الصلاحية وتنبيهات مهمة</span>
          </h2>
          <ul className="space-y-2 text-xs text-zinc-300">
            {activeGuide.boundaries.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {activeGuide.keyboardShortcuts && activeGuide.keyboardShortcuts.length > 0 && (
            <div className="pt-3 border-t border-zinc-800 space-y-2">
              <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <Keyboard className="w-3.5 h-3.5 text-pink-400" />
                <span>اختصارات لوحة المفاتيح السريعة</span>
              </h3>
              <div className="space-y-1.5">
                {activeGuide.keyboardShortcuts.map((sc) => (
                  <div key={sc.keys} className="flex items-center justify-between text-xs bg-zinc-950 px-3 py-1.5 rounded-lg border border-zinc-800">
                    <span className="text-zinc-300">{sc.desc}</span>
                    <kbd className="px-2 py-0.5 rounded bg-zinc-800 text-pink-300 font-mono text-[11px] font-bold">
                      {sc.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Screen Shortcuts (Only when user is viewing their own role or is Owner/Admin) */}
      {activeGuide.quickLinks.length > 0 && (isViewingOwnRole || canBrowseAllRoles) && (
        <div className="space-y-3 print:hidden">
          <h2 className="text-sm font-black text-white">انتقال سريع لأقسام عملك</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeGuide.quickLinks.map((link) => (
              <button
                key={link.title}
                type="button"
                onClick={() => handleJump(link.tab, link.view)}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-pink-500/60 text-right space-y-1.5 transition group"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-white">{link.title}</h3>
                  <ArrowLeft className="w-4 h-4 text-zinc-600 group-hover:text-pink-400 transition shrink-0" />
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{link.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Daily / Onboarding Checklist */}
      {filteredChecklist.length > 0 && (
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div>
              <h2 className="text-sm font-black text-white">قائمة المهام اليومية التفاعلية ({activeGuide.shortLabelAr})</h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                اضغط على كل مهمة بعد إنجازها لمتابعة روتينك اليومي بسهولة.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono font-bold text-pink-400 tabular-nums">
                {completedChecklistCount} / {activeGuide.dailyChecklist.length} ({checklistPercent}%)
              </span>
              {completedChecklistCount > 0 && (
                <button
                  type="button"
                  onClick={resetRoleChecklist}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold flex items-center gap-1 print:hidden"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>تصفير</span>
                </button>
              )}
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${checklistPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredChecklist.map((item) => {
              const checked = Boolean(checkedMap[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(item.id)}
                  className={`p-3.5 rounded-xl border text-right flex items-start gap-2.5 transition ${
                    checked
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-bold leading-relaxed ${
                        checked ? 'text-emerald-200 line-through opacity-85' : 'text-white'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">{item.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step-by-Step Operational Playbooks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-white">خطوات العمل التفصيلية ({filteredWorkflows.length})</h2>
        </div>

        {filteredWorkflows.length === 0 ? (
          <div className="p-8 rounded-2xl bg-zinc-900 border border-zinc-800 text-center text-xs text-zinc-400">
            لا توجد نتائج مطابقة للبحث «{searchQuery}» داخل هذا الدليل.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredWorkflows.map((wf) => (
              <div
                key={wf.id}
                className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="border-b border-zinc-800 pb-2.5">
                    <h3 className="text-sm font-black text-white">{wf.title}</h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{wf.summary}</p>
                  </div>

                  <ol className="space-y-2 text-xs text-zinc-300 leading-relaxed list-decimal list-inside">
                    {wf.steps.map((step, idx) => (
                      <li key={idx} className="marker:text-pink-400 marker:font-black">
                        {step}
                      </li>
                    ))}
                  </ol>

                  {wf.proTip && (
                    <div className="p-2.5 rounded-xl bg-pink-500/10 border border-pink-500/25 text-[11px] text-pink-200 leading-relaxed">
                      <strong className="text-pink-300">نصيحة عملية:</strong> {wf.proTip}
                    </div>
                  )}
                </div>

                {wf.actionLabel && (wf.tab || wf.view) && (isViewingOwnRole || canBrowseAllRoles) && (
                  <div className="pt-1 print:hidden">
                    <button
                      type="button"
                      onClick={() => handleJump(wf.tab, wf.view)}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-pink-600 text-zinc-200 hover:text-white text-xs font-bold transition inline-flex items-center gap-1.5"
                    >
                      <span>{wf.actionLabel}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Designer Image Dimensions Reference Table (Owner & Admin Only) */}
      {activeGuide.showImageSpecs && !normalizedQuery && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
          <div className="p-5 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Ruler className="w-4 h-4 text-pink-400" />
                <span>دليل مقاسات الصور المعتمدة للمصمم</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                التزم بهذه المقاسات لضمان ظهور البنرات وصور المنتجات بوضوح تام على الجوال والكمبيوتر بدون قص.
              </p>
            </div>
            <span className="text-[11px] font-bold text-zinc-300 bg-zinc-950 border border-zinc-800 px-3 py-1 rounded-lg shrink-0">
              الحجم الموصى به: أقل من 2 MB (JPG / PNG / WebP)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 font-bold">
                <tr>
                  <th className="p-3.5">مكان الصورة</th>
                  <th className="p-3.5">المقاس (بكسل)</th>
                  <th className="p-3.5">النسبة</th>
                  <th className="p-3.5">ملاحظة للمصمم</th>
                  <th className="p-3.5 text-left print:hidden">انتقال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {DESIGNER_IMAGE_SPECS.map((spec) => (
                  <tr key={spec.location} className="hover:bg-zinc-800/30 transition">
                    <td className="p-3.5 font-extrabold text-white">{spec.location}</td>
                    <td className="p-3.5 font-mono font-black text-pink-400 tabular-nums whitespace-nowrap">
                      {spec.dimensions}
                    </td>
                    <td className="p-3.5 text-zinc-300 font-semibold whitespace-nowrap">{spec.ratio}</td>
                    <td className="p-3.5 text-zinc-400 leading-relaxed">{spec.notes}</td>
                    <td className="p-3.5 text-left whitespace-nowrap print:hidden">
                      <button
                        type="button"
                        onClick={() => handleJump(spec.tab)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-pink-600 text-zinc-200 hover:text-white text-[11px] font-bold transition"
                      >
                        فتح القسم
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role-Specific FAQ Accordion */}
      {filteredFaqs.length > 0 && (
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
          <h2 className="text-sm font-black text-white flex items-center gap-2 border-b border-zinc-800 pb-2.5">
            <HelpCircle className="w-4 h-4 text-pink-400" />
            <span>الأسئلة الشائعة وحلول سريعة</span>
          </h2>
          <div className="space-y-2">
            {filteredFaqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full p-3.5 text-right flex items-center justify-between gap-3 text-xs font-bold text-white hover:bg-zinc-900/60 transition"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-pink-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-1 text-xs text-zinc-400 leading-relaxed border-t border-zinc-800/70">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
