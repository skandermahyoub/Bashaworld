/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Admin Command Center User Guide & Designer Image Specs
 */

import React from 'react';
import {
  BookOpen,
  PackagePlus,
  Image as ImageIcon,
  ShoppingCart,
  ShieldCheck,
  Ruler,
  ArrowLeft,
  Layers,
  Wallet,
  Boxes,
  HelpCircle,
} from 'lucide-react';
import { useApp, AdminTab } from '../../../context/AppContext';

export const AdminGuideTab: React.FC = () => {
  const { setAdminTab } = useApp();

  const jumpTo = (tab: AdminTab) => {
    setAdminTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const imageSpecs = [
    {
      location: 'شرائح السلايدر الرئيسية (Hero Slider)',
      dimensions: '1600 × 700 بكسل',
      ratio: 'أفقية عريضة (16:7)',
      notes: 'اجعل المنتج أو النص الرئيسي في منتصف التصميم حتى لا يُقص على شاشات الموبايل.',
      tab: 'hero_slides' as AdminTab,
    },
    {
      location: 'صور المنتجات (الرئيسية والمعرض)',
      dimensions: '1000 × 1000 بكسل',
      ratio: 'مربعة (1:1)',
      notes: 'تظهر في البطاقات والبحث والسلة. يُفضل خلفية نظيفة وإضاءة واضحة للمنتج.',
      tab: 'products' as AdminTab,
    },
    {
      location: 'بنرات العروض الإعلانية',
      dimensions: '1200 × 675 بكسل',
      ratio: 'أفقية (16:9)',
      notes: 'تظهر في شريط العروض بالصفحة الرئيسية؛ اترك مساحة مريحة للنصوص والخصم.',
      tab: 'offers' as AdminTab,
    },
    {
      location: 'صور أغلفة الأقسام الخمسة',
      dimensions: '1200 × 900 بكسل',
      ratio: 'أفقية (4:3)',
      notes: 'تُمثل واجهة كل متجر (شيشة، فيب، عطور، زهور، حيوانات أليفة).',
      tab: 'settings' as AdminTab,
    },
    {
      location: 'أغلفة مقالات مجلة الباشا',
      dimensions: '1200 × 800 بكسل',
      ratio: 'أفقية (3:2)',
      notes: 'صورة غلاف جذابة للمقال الإعلاني أو التثقيفي في كاروسال المجلة.',
      tab: 'magazine' as AdminTab,
    },
    {
      location: 'الشعار الرسمي للمنصة',
      dimensions: '660 × 660 بكسل',
      ratio: 'مربعة PNG شفافة',
      notes: 'يوجد نسختان مضبوطتان تلقائياً للوضع الفاتح والوضع الداكن في الهيدر والفوتر.',
      tab: 'settings' as AdminTab,
    },
  ];

  const workflows = [
    {
      title: '1. إضافة أو تعديل منتج جديد بسهولة',
      icon: PackagePlus,
      actionLabel: 'فتح إدارة المنتجات',
      tab: 'products' as AdminTab,
      steps: [
        'ادخل إلى قسم «المنتجات والأسعار» واضغط «إضافة منتج تجاري جديد».',
        'اختر المتجر أولاً من الأزرار الخمسة في الأعلى (الباشا شيشة، فيب، عطور، زهور وهدايا، أو حيوانات أليفة) ليظهر لك النموذج المخصص لهذا المتجر.',
        'أدخل اسم المنتج بالعربي، اختر التصنيف الرئيسي والتصنيف الفرعي، وسعر البيع والتكلفة والكمية.',
        'ستجد الحقول المخصصة لتخصص المتجر (مثل النيكوتين والواط للفيب، أو حجم العطر والتركيز للعطور) في نفس الشاشة بدون تنقل معقد.',
        'ارفع صورة المنتج الرئيسية ثم أضف صور المعرض الإضافية، واضغط «توليد» بجانب الباركود إذا لم يكن للمنتج باركود جاهز، ثم احفظ.',
      ],
    },
    {
      title: '2. إدارة السلايدر والعروض والمحتوى الإعلاني',
      icon: ImageIcon,
      actionLabel: 'فتح السلايدر والبنرات',
      tab: 'hero_slides' as AdminTab,
      steps: [
        'من القائمة الرئيسية اختر مجموعة «التسويق والمحتوى» للوصول إلى السلايدر، العروض، الكوبونات، استطلاعات الرأي، والمجلة.',
        'عند إضافة شريحة سلايدر أو إعلان أو مقال أو تعديل غلاف قسم، يمكنك الضغط مباشرة على «رفع صورة من الجهاز» مع الالتزام بالمقاس الموضح.',
        'يتم ضغط الصورة تلقائياً لتعمل بسرعة فائقة على هواتف العملاء دون إبطاء المتجر.',
      ],
    },
    {
      title: '3. متابعة الطلبات وتأكيد التحويلات المالية',
      icon: ShoppingCart,
      actionLabel: 'فتح الطلبات والمبيعات',
      tab: 'orders' as AdminTab,
      steps: [
        'تصل جميع طلبات المتجر إلى «الطلبات والمبيعات» بحالة (قيد التأكيد) مع تفاصيل العنوان وموقع GPS.',
        'إذا دفع العميل عبر محفظة رقمية (الكريمي، جوالي، ون كاش...) ستجد رقم المرجع وصورة الإيصال للمراجعة والاعتماد.',
        'قم بتغيير حالة الطلب خطوة بخطوة (مؤكد ← قيد التجهيز ← جاهز للشحن ← خرج للتوصيل ← تم التسليم)، أو اسنده لمندوب التوصيل.',
      ],
    },
    {
      title: '4. الجرد والمخزون وصلاحيات فريق العمل',
      icon: ShieldCheck,
      actionLabel: 'فتح الصلاحيات والفريق',
      tab: 'team' as AdminTab,
      steps: [
        'من «الكتالوج والمخزون» يمكنك مراقبة الأصناف منخفضة المخزون، إصدار أوامر توريد للموردين، وإجراء جرد وتسوية الفروقات.',
        'لتعيين موظف جديد (مدير، كاشير، أمين مستودع، مندوب): اطلب منه فتح القائمة الرئيسية وتسجيل الدخول بالبريد الإلكتروني أو حساب Google ثم نسخ معرف UID وإرساله لك.',
        'أضف الـ UID في «الصلاحيات والتدقيق» واختر الدور المطلوب ليفتح له فقط الأقسام المسموح بها في النظام.',
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-pink-400">
            <BookOpen className="w-6 h-6" />
            <h1 className="text-xl sm:text-2xl font-black text-white">دليل استخدام لوحة التحكم والصور</h1>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
            مرجع عملي مبسط لصاحب المتجر ومدير التشغيل يوضح طريقة استخدام أقسام الإدارة خطوة بخطوة، بالإضافة إلى جدول مقاسات الصور المعتمدة للمصممين.
          </p>
        </div>

        <button
          type="button"
          onClick={() => jumpTo('products')}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-black flex items-center gap-2 shrink-0 transition"
        >
          <PackagePlus className="w-4 h-4" />
          <span>ابدأ بإضافة منتج</span>
        </button>
      </div>

      {/* Quick Role & Menu Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {[
          {
            title: 'الرئيسية والمبيعات',
            desc: 'مركز القيادة، متابعة الطلبات، التوصيل، المرتجعات وبيانات العملاء.',
            icon: Layers,
            tab: 'orders' as AdminTab,
          },
          {
            title: 'الكتالوج والمخزون',
            desc: 'إضافة المنتجات بأسعارها، مراقبة المخزون، الجرد، الفروع والموردين.',
            icon: Boxes,
            tab: 'products' as AdminTab,
          },
          {
            title: 'التسويق والمحتوى',
            desc: 'شرائح السلايدر، بنرات العروض، الكوبونات، التصويت ومجلة الباشا.',
            icon: ImageIcon,
            tab: 'hero_slides' as AdminTab,
          },
          {
            title: 'المالية والإعدادات',
            desc: 'التقارير المالية، المصروفات، المحافظ الرقمية، مناطق عدن وتخصيص الهوية.',
            icon: Wallet,
            tab: 'wallets' as AdminTab,
          },
        ].map((g) => {
          const Icon = g.icon;
          return (
            <button
              key={g.title}
              type="button"
              onClick={() => jumpTo(g.tab)}
              className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-pink-500/60 text-right space-y-2 transition group"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-pink-400" />
                <ArrowLeft className="w-4 h-4 text-zinc-600 group-hover:text-pink-400 transition" />
              </div>
              <h3 className="text-sm font-black text-white">{g.title}</h3>
              <p className="text-[11px] text-zinc-400 leading-relaxed">{g.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Designer Image Dimensions Reference Table */}
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 overflow-hidden">
        <div className="p-5 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Ruler className="w-5 h-5 text-pink-400" />
              <span>دليل مقاسات الصور المطلوبة للمصمم</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              التزم بهذه المقاسات عند تصميم البنرات وصور المنتجات لضمان ظهورها بوضوح تام على الجوال والكمبيوتر بدون قص.
            </p>
          </div>
          <span className="text-[11px] font-bold text-pink-300 bg-pink-500/10 border border-pink-500/30 px-3 py-1 rounded-xl shrink-0">
            الحد الموصى به للحجم: أقل من 2 MB (JPG / PNG / WebP)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 font-bold">
              <tr>
                <th className="p-3.5">مكان الصورة في المتجر</th>
                <th className="p-3.5">المقاس المطلوب (بالبكسل)</th>
                <th className="p-3.5">النسبة والشكل</th>
                <th className="p-3.5">ملاحظة مهمة للمصمم</th>
                <th className="p-3.5 text-left">انتقال</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {imageSpecs.map((spec) => (
                <tr key={spec.location} className="hover:bg-zinc-800/30 transition">
                  <td className="p-3.5 font-extrabold text-white">{spec.location}</td>
                  <td className="p-3.5 font-mono font-black text-pink-400 tabular-nums whitespace-nowrap">
                    {spec.dimensions}
                  </td>
                  <td className="p-3.5 text-zinc-300 font-semibold whitespace-nowrap">{spec.ratio}</td>
                  <td className="p-3.5 text-zinc-400 leading-relaxed">{spec.notes}</td>
                  <td className="p-3.5 text-left whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => jumpTo(spec.tab)}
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

      {/* Step-by-Step Operational Workflows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {workflows.map((wf) => {
          const Icon = wf.icon;
          return (
            <div key={wf.title} className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Icon className="w-5 h-5 text-pink-400 shrink-0" />
                    <span>{wf.title}</span>
                  </h3>
                </div>
                <ol className="space-y-2 text-xs text-zinc-300 leading-relaxed list-decimal list-inside">
                  {wf.steps.map((step, idx) => (
                    <li key={idx} className="marker:text-pink-400 marker:font-black">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => jumpTo(wf.tab)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-pink-600 text-zinc-200 hover:text-white text-xs font-bold transition inline-flex items-center gap-1.5"
                >
                  <span>{wf.actionLabel}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Tips Box */}
      <div className="p-4 rounded-2xl bg-pink-500/10 border border-pink-500/30 flex items-start gap-3 text-xs text-pink-200">
        <HelpCircle className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-black text-white">نصيحة يومية لمدير التشغيل:</p>
          <p className="text-zinc-300 leading-relaxed">
            على الموبايل أو التابلت استخدم زر <strong>«القائمة الرئيسية»</strong> أعلى لوحة التحكم للتنقل السريع بين المجموعات الخمس (المبيعات، الكتالوج والمخزون، التسويق والمحتوى، المالية، والإعدادات) دون الحاجة للتمرير الأفقي.
          </p>
        </div>
      </div>
    </div>
  );
};
