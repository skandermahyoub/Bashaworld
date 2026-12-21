/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Admin Interactive Polls CMS
 */

import React, { useState, useMemo } from 'react';
import { BarChart3, Plus, Edit2, Trash2, Check, X, ShieldAlert } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Poll, PollOption } from '../../../types';

export const PollsTab: React.FC = () => {
  const { refreshData, refreshCounter, showToast, confirmAction } = useApp();
  const { can } = useAuth();

  const polls = useMemo(() => StorageService.getPolls(), [refreshCounter]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState<Poll | null>(null);

  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [endsAt, setEndsAt] = useState('2026-12-31');
  const [active, setActive] = useState(true);
  const [options, setOptions] = useState<PollOption[]>([
    { id: 'opt-1', text: '', votes: 0 },
    { id: 'opt-2', text: '', votes: 0 },
  ]);

  if (!can('coupons.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإدارة استطلاعات الرأي</p>
      </div>
    );
  }

  const openAdd = () => {
    setEditingPoll(null);
    setQuestion('');
    setDescription('');
    setEndsAt('2026-12-31');
    setActive(true);
    setOptions([
      { id: `opt-${Date.now()}-1`, text: '', votes: 0 },
      { id: `opt-${Date.now()}-2`, text: '', votes: 0 },
    ]);
    setIsModalOpen(true);
  };

  const openEdit = (poll: Poll) => {
    setEditingPoll(poll);
    setQuestion(poll.question);
    setDescription(poll.description || '');
    setEndsAt(poll.endsAt || '2026-12-31');
    setActive(poll.active);
    setOptions(poll.options.length > 0 ? poll.options : [{ id: `opt-${Date.now()}`, text: '', votes: 0 }]);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validOptions = options.filter((o) => o.text.trim().length > 0);
    if (!question.trim() || validOptions.length < 2) {
      showToast({ type: 'warning', title: 'أدخل نص السؤال وخيارين على الأقل' });
      return;
    }

    const poll: Poll = {
      id: editingPoll ? editingPoll.id : `poll-${Date.now()}`,
      question: question.trim(),
      description: description.trim() || undefined,
      options: validOptions.map((o) => ({
        id: o.id,
        text: o.text.trim(),
        votes: Number(o.votes) || 0,
      })),
      active,
      endsAt: endsAt || undefined,
      createdAt: editingPoll ? editingPoll.createdAt : new Date().toISOString().split('T')[0],
    };

    StorageService.savePoll(poll);
    refreshData();
    setIsModalOpen(false);
    showToast({ type: 'success', title: editingPoll ? 'تم تحديث الاستطلاع' : 'تم إنشاء الاستطلاع بنجاح' });
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'حذف الاستطلاع',
      message: 'هل تريد حذف هذا الاستطلاع نهائياً؟',
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deletePoll(id);
        refreshData();
        showToast({ type: 'info', title: 'تم حذف الاستطلاع' });
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-pink-400" />
            <span>استطلاعات الرأي وتصويت العملاء</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            أدر الأسئلة التفاعلية التي تظهر للزوار في الصفحة الرئيسية وتابع نتائج التصويت الفورية
          </p>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg shadow-pink-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>إنشاء استطلاع جديد</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {polls.map((poll) => {
          const total = poll.options.reduce((s, o) => s + (o.votes || 0), 0);
          return (
            <div key={poll.id} className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black mb-1.5 ${
                      poll.active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {poll.active ? 'نشط' : 'مغلق'}
                  </span>
                  <h3 className="text-sm font-black text-white">{poll.question}</h3>
                  {poll.description && <p className="text-[11px] text-zinc-400 mt-1">{poll.description}</p>}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => openEdit(poll)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(poll.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {poll.options.map((opt) => {
                  const pct = total > 0 ? Math.round(((opt.votes || 0) / total) * 100) : 0;
                  return (
                    <div key={opt.id} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-200 font-bold">{opt.text}</span>
                        <span className="text-pink-400 font-mono font-bold">
                          {pct}% ({opt.votes})
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-950 overflow-hidden border border-zinc-800">
                        <div
                          className="h-full bg-gradient-to-l from-pink-500 to-rose-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 border-t border-zinc-800">
                <span>إجمالي الأصوات: {total}</span>
                {poll.endsAt && <span className="font-mono">ينتهي: {poll.endsAt}</span>}
              </div>
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white">
                {editingPoll ? 'تعديل الاستطلاع' : 'إنشاء استطلاع رأي جديد'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-bold">سؤال الاستطلاع *</label>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="مثال: ما النكهة التي تتمنى توفيرها الأسبوع القادم؟"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                required
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-bold">وصف مختصر (اختياري)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-zinc-400 font-bold">خيارات التصويت (2 إلى 6 خيارات)</label>
                {options.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((prev) => [...prev, { id: `opt-${Date.now()}-${prev.length + 1}`, text: '', votes: 0 }])
                    }
                    className="text-pink-400 font-bold hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة خيار</span>
                  </button>
                )}
              </div>

              {options.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) =>
                      setOptions((prev) => prev.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o)))
                    }
                    placeholder={`الخيار ${idx + 1}`}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                    required={idx < 2}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 rounded-lg bg-rose-500/15 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">تاريخ الانتهاء</label>
                <input
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-zinc-300 font-bold cursor-pointer pt-5">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-pink-500 w-4 h-4"
                />
                <span>استطلاع نشط الآن</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>حفظ الاستطلاع</span>
              </button>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
