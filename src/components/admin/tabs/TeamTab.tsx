/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Real Supabase Staff Accounts & RBAC Management
 */

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  UserCheck,
  Plus,
  Edit2,
  Lock,
  User,
  Clock,
  Shield,
  Key,
  X,
  Check,
  Building2,
  AlertTriangle,
  Info,
  Copy,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { AuthService } from '../../../services/authService';
import { StorageService } from '../../../services/storage';
import { AuditLog, StoreId } from '../../../types';
import { UserProfile, UserRole, ROLE_DEFINITIONS } from '../../../types/auth';
import { ChangePasswordModal } from '../ChangePasswordModal';

export const TeamTab: React.FC = () => {
  const { stores, refreshData, showToast, confirmAction } = useApp();
  const { authUser, userProfile, role, realRole, can } = useAuth();

  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [cloudAuditLogs, setCloudAuditLogs] = useState<AuditLog[]>([]);
  const [isLoadingStaff, setIsLoadingStaff] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<UserProfile | null>(null);

  // Form State
  const [formUid, setFormUid] = useState('');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('cashier');
  const [formStoreId, setFormStoreId] = useState<StoreId | 'all'>('all');
  const [formActive, setFormActive] = useState(true);

  const localAuditLogs = StorageService.getAuditLogs().slice(0, 30);
  const auditLogs = cloudAuditLogs.length > 0 ? cloudAuditLogs : localAuditLogs;

  // Load real staff and cloud audit logs from Supabase
  const loadStaff = async () => {
    if (!can('team.view')) {
      setIsLoadingStaff(false);
      return;
    }
    setIsLoadingStaff(true);
    try {
      const realStaff = await AuthService.getStaffUsers();
      if (realStaff.length > 0) {
        setStaffUsers(realStaff);
      } else if (userProfile) {
        setStaffUsers([userProfile]);
      }
      if (can('audit.view')) {
        try {
          const logs = await AuthService.getCloudAuditLogs();
          setCloudAuditLogs(logs);
        } catch (auditErr) {
          console.warn('Could not load cloud audit logs:', auditErr);
        }
      }
    } catch (err) {
      console.warn('Could not load staff list from Supabase:', err);
    } finally {
      setIsLoadingStaff(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [userProfile, role]);

  const handleOpenAdd = () => {
    setFormUid('');
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormRole('cashier');
    setFormStoreId('all');
    setFormActive(true);
    setSelectedStaff(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (u: UserProfile) => {
    setFormUid(u.uid);
    setFormName(u.displayName);
    setFormEmail(u.email || '');
    setFormPhone(u.phone || '');
    setFormRole(u.role);
    setFormStoreId((u.storeId as StoreId | 'all') || 'all');
    setFormActive(u.active);
    setSelectedStaff(u);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!can('team.manage')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإدارة حسابات الموظفين' });
      return;
    }
    if (!formName.trim() || !formUid.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم الموظف ومعرف الـ UID من Supabase Auth' });
      return;
    }

    // Role safety check: Only Owner can create, assign, or edit an Owner account
    if ((formRole === 'owner' || selectedStaff?.role === 'owner') && realRole !== 'owner') {
      showToast({ type: 'error', title: 'فقط مالك النظام (Owner) يمكنه تعديل أو تعيين حساب مالك' });
      return;
    }

    try {
      if (selectedStaff) {
        await AuthService.updateStaffProfile(selectedStaff.uid, {
          displayName: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          phone: formPhone.trim(),
          role: formRole,
          storeId: formStoreId,
          active: formActive,
          avatar: formRole === 'owner' ? '👑' : formRole === 'admin' ? '💼' : formRole === 'cashier' ? '💳' : '👤',
        });
      } else {
        const profileToSave: UserProfile = {
          uid: formUid.trim(),
          displayName: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          phone: formPhone.trim(),
          role: formRole,
          storeId: formStoreId,
          active: formActive,
          avatar: formRole === 'owner' ? '👑' : formRole === 'admin' ? '💼' : formRole === 'cashier' ? '💳' : '👤',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await AuthService.createProfileDocument(profileToSave);
      }

      await AuthService.logAuditToCloud({
        userName: userProfile?.displayName || authUser?.email || 'Admin',
        userRole: realRole || 'admin',
        action: selectedStaff ? 'تحديث صلاحيات موظف' : 'ربط حساب موظف جديد',
        entity: `${formName.trim()} (${formUid.trim()})`,
        oldValue: selectedStaff ? `${selectedStaff.role} (${selectedStaff.active ? 'active' : 'disabled'})` : '',
        newValue: `${formRole} (${formActive ? 'active' : 'disabled'})`,
      });

      await loadStaff();
      refreshData();
      setIsModalOpen(false);
      showToast({
        type: 'success',
        title: selectedStaff ? 'تم تحديث صلاحيات الموظف في Supabase' : 'تم ربط الموظف بقاعدة بيانات Supabase بنجاح',
      });
    } catch (err: unknown) {
      const error = err as Error;
      showToast({ type: 'error', title: `فشل الحفظ: ${error.message}` });
    }
  };

  const handleCopyUid = (uid: string) => {
    navigator.clipboard.writeText(uid);
    showToast({ type: 'info', title: 'تم نسخ الـ UID إلى الحافظة' });
  };

  const handleDeleteStaff = (u: UserProfile) => {
    if (realRole !== 'owner') {
      showToast({ type: 'error', title: 'فقط مالك النظام يمكنه إزالة حسابات الموظفين' });
      return;
    }
    if (authUser?.uid === u.uid) {
      showToast({ type: 'warning', title: 'لا يمكنك حذف حسابك الشخصي أثناء تسجيل الدخول' });
      return;
    }
    confirmAction({
      title: 'إزالة موظف من الفريق',
      message: `هل أنت متأكد من فصل صلاحيات الموظف "${u.displayName}" وحذف ملفه الوظيفي من جدول الصلاحيات؟`,
      confirmLabel: 'فصل وإزالة',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await AuthService.deleteStaffProfile(u.uid);
          await AuthService.logAuditToCloud({
            userName: userProfile?.displayName || authUser?.email || 'Owner',
            userRole: realRole || 'owner',
            action: 'إزالة موظف من فريق العمل',
            entity: `${u.displayName} (${u.uid})`,
            oldValue: u.role,
            newValue: 'removed',
          });
          await loadStaff();
          refreshData();
          showToast({ type: 'info', title: `تم فصل الموظف "${u.displayName}" بنجاح` });
        } catch (err) {
          showToast({
            type: 'error',
            title: 'تعذر حذف الموظف',
            message: err instanceof Error ? err.message : 'تحقق من الاتصال بـ Supabase',
          });
        }
      },
    });
  };

  if (!can('team.view')) {
    return (
      <div className="p-10 rounded-3xl bg-zinc-900 border border-rose-500/30 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-black text-white">غير مصرح لك بعرض فريق العمل والصلاحيات</h2>
        <p className="text-xs text-zinc-400">هذه الشاشة متاحة فقط للمالك (Owner) والمدير العام (Admin).</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-pink-400" />
            <span>فريق العمل والصلاحيات الحقيقية (Supabase RBAC)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إدارة الموظفين الحقيقيين المرتبطين بـ Supabase Authentication وجدول الصلاحيات (<code className="font-mono">public.profiles</code>)
          </p>
        </div>

        {can('team.manage') && (
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>ربط موظف جديد (UID)</span>
          </button>
        )}
      </div>

      {/* Owner Bootstrap & Current Session Information Card */}
      <div className="rounded-3xl bg-zinc-900/90 border border-zinc-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-pink-400 font-bold text-xs">
            <Info className="w-4 h-4" />
            <span>بيانات جلسة المصادقة الحالية (Supabase Auth Session):</span>
          </div>
          {authUser && (
            <button
              type="button"
              onClick={() => setIsChangePasswordOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Lock className="w-3.5 h-3.5 text-pink-400" />
              <span>تغيير كلمة مرور حسابي</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-zinc-950 p-3 rounded-2xl border border-zinc-850">
          <div>
            <span className="text-zinc-500 block text-[10px]">البريد الإلكتروني الموثق:</span>
            <span className="text-white font-mono font-bold truncate block">{authUser?.email || 'غير مسجل'}</span>
          </div>
          <div>
            <span className="text-zinc-500 block text-[10px]">معرف المستخدم الحقيقي (UID):</span>
            <div className="flex items-center gap-1.5">
              <span className="text-pink-400 font-mono text-[11px] truncate">{authUser?.uid || '—'}</span>
              {authUser?.uid && (
                <button
                  onClick={() => handleCopyUid(authUser.uid)}
                  className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded"
                  title="نسخ الـ UID"
                >
                  <Copy className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          <div>
            <span className="text-zinc-500 block text-[10px]">الدور الموثق في Supabase:</span>
            <span className="font-extrabold text-white">
              {role ? ROLE_DEFINITIONS[role]?.labelAr : 'لا يوجد سجل دور بعد (Unassigned)'}
            </span>
          </div>
        </div>

        <div className="text-[11px] text-zinc-400 bg-pink-500/5 border border-pink-500/20 p-3 rounded-xl leading-relaxed">
          <span className="font-bold text-pink-400">آلية تحديد المالك الأولي (Owner Bootstrap):</span>
          <p className="mt-1">
            تتم حماية الصلاحيات عبر سياسات الأمان (RLS) في PostgreSQL؛ وعند تسجيل بريد المالك المعتمد تلقائياً أو عبر ترقية سجل في جدول <code className="font-mono text-pink-300">public.profiles</code> إلى <code className="font-mono text-pink-300">role = 'owner'</code>، يستطيع المالك من هذه الشاشة ربط باقي موظفي الشركة (كاشير، مدير، مسؤول مستودع، مندوب) بكل سهولة.
          </p>
        </div>
      </div>

      {/* Staff Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {staffUsers.map((u) => {
          const isCurrent = authUser?.uid === u.uid;
          const assignedStore = stores.find((s) => s.id === u.storeId);
          const meta = ROLE_DEFINITIONS[u.role] || ROLE_DEFINITIONS.cashier;

          return (
            <div
              key={u.uid}
              className={`p-5 rounded-3xl bg-zinc-900 border transition flex flex-col justify-between space-y-4 ${
                isCurrent ? 'border-pink-500/80 shadow-lg shadow-pink-500/10' : 'border-zinc-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-pink-400 font-black text-sm">
                      {u.displayName.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                        <span>{u.displayName}</span>
                        {isCurrent && (
                          <span className="text-[9px] bg-pink-600 text-white font-extrabold px-1.5 py-0.2 rounded-full">
                            أنت
                          </span>
                        )}
                      </h3>
                      <span className="text-xs text-zinc-400 font-mono">{u.email || u.phone}</span>
                    </div>
                  </div>

                  {can('team.manage') && (realRole === 'owner' || u.role !== 'owner') && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(u)}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                        title="تعديل الصلاحيات"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {realRole === 'owner' && !isCurrent && (
                        <button
                          onClick={() => handleDeleteStaff(u)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition"
                          title="فصل وإزالة الموظف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 text-xs text-zinc-300 bg-zinc-950 p-3 rounded-2xl border border-zinc-850">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">الدور المعتمد:</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeColor}`}>
                      {meta.labelAr.split(' ')[0]}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">القسم المعين:</span>
                    <span className="font-bold text-white">
                      {assignedStore ? assignedStore.nameAr : 'كافة المتاجر'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">معرف الـ UID:</span>
                    <span className="font-mono text-zinc-400 text-[10px] truncate max-w-[140px]">{u.uid}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">الحالة التشغيلية:</span>
                    <span className={`text-[10px] font-bold ${u.active ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {u.active ? 'نشط ومصرح له' : 'معطل مؤقتاً'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Security Audit Log */}
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-pink-400" />
            <h3 className="font-bold text-sm text-white">سجل التدقيق والرقابة الأمني (Audit Log)</h3>
          </div>
          <span className="text-xs text-zinc-500">سجل الأحداث والعمليات المحمية</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-3">الموظف</th>
                <th className="p-3">الدور</th>
                <th className="p-3">نوع الإجراء / العملية</th>
                <th className="p-3">الهدف / المعرف</th>
                <th className="p-3 font-mono">الوقت والتاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-800/30">
                  <td className="p-3 font-bold text-white">{log.userName}</td>
                  <td className="p-3 text-zinc-400">{log.userRole}</td>
                  <td className="p-3 text-pink-300 font-semibold">{log.action}</td>
                  <td className="p-3 font-mono text-zinc-400">{log.entity}</td>
                  <td className="p-3 font-mono text-zinc-500 text-[11px]">
                    {log.date} {log.time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-pink-400" />
                <span>{selectedStaff ? 'تعديل صلاحيات الموظف' : 'ربط حساب موظف جديد في Supabase'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-right">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">
                  معرف المستخدم في Supabase Auth (UID): <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={!!selectedStaff}
                  value={formUid}
                  onChange={(e) => setFormUid(e.target.value)}
                  placeholder="مثال: 550e8400-e29b-41d4-a716-446655440000"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-500 disabled:opacity-50"
                />
                <span className="text-[10px] text-zinc-500 mt-1 block">
                  يمكن للموظف نسخ الـ UID الخاص به بعد إنشاء حسابه وتسجيل الدخول، أو نسخه من قسم Authentication في Supabase.
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">
                  اسم الموظف الكامل: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">البريد الإلكتروني:</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="emp@company.com"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+967..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">
                    الدور والصلاحية (Role): <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-pink-400 font-bold focus:outline-none focus:border-pink-500"
                  >
                    <option value="cashier">كاشير مبيعات (Cashier)</option>
                    <option value="inventory_manager">مسؤول مستودع (Inventory Manager)</option>
                    <option value="delivery">مندوب توصيل (Delivery)</option>
                    <option value="admin">مدير عام (Admin)</option>
                    {realRole === 'owner' && <option value="owner">مالك النظام (Owner)</option>}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">المتجر / الفرع المعين:</label>
                  <select
                    value={formStoreId}
                    onChange={(e) => setFormStoreId(e.target.value as StoreId | 'all')}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="all">كافة المتاجر الخمسة</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>{s.nameAr}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="activeCheck"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="rounded border-zinc-800 bg-zinc-950 text-pink-500 focus:ring-pink-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="activeCheck" className="text-xs text-zinc-300 font-medium cursor-pointer">
                  الحساب نشط ويحق له تسجيل الدخول واستخدام صلاحياته
                </label>
              </div>

              <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold transition shadow-lg shadow-pink-500/10"
                >
                  حفظ في Supabase
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
};
