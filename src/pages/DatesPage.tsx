import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarHeart, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createDateItem, deleteDateItem, fetchDates } from '../lib/lovioService';
import type { ImportantDate } from '../types/lovio';

function describeDateDelta(dateStr: string) {
  const target = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Сегодня!';
  if (diffDays > 0) return `Через ${diffDays} дн.`;
  return `${Math.abs(diffDays)} дн. назад`;
}

export default function DatesPage() {
  const { user, isDemoMode } = useAuth();
  const { notify } = useToast();

  const [dates, setDates] = useState<ImportantDate[]>([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [kind, setKind] = useState<ImportantDate['kind']>('anniversary');
  const [remindDaysBefore, setRemindDaysBefore] = useState(3);

  useEffect(() => {
    if (!user) return;
    fetchDates(isDemoMode).then(setDates).catch(() => {});
  }, [user, isDemoMode]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      const created = await createDateItem(
        { title, date, kind, remindDaysBefore },
        user,
        isDemoMode
      );
      setDates((prev) => [...prev, created]);
      setTitle('');
      notify('Важная дата добавлена.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось добавить дату.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDateItem(id, isDemoMode);
      setDates((prev) => prev.filter((d) => d.id !== id));
      notify('Дата удалена.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления.', 'error');
    }
  };

  return (
    <AppShell title="Наши даты">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
            Даты отношений и счётчики
          </h1>
          <p className="text-sm text-[#6C5863] mt-1">
            Храните даты знакомства, годовщины, дни рождения и будущие встречи.
          </p>
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <p className="text-sm text-[#6C5863]">Войдите, чтобы сохранять важные даты вашей пары.</p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              Войти
            </Link>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleAdd}
              className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Событие</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="Например, День первой встречи"
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Дата</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Тип</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ImportantDate['kind'])}
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2.5 text-sm bg-white"
                >
                  <option value="met">Знакомство</option>
                  <option value="anniversary">Годовщина</option>
                  <option value="birthday">День рождения</option>
                  <option value="meeting">Встреча</option>
                  <option value="other">Особая дата</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить</span>
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dates.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#2A1E26]/10 p-5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A6425D]">
                      <CalendarHeart className="w-4 h-4" />
                      <span className="tabular-nums">{describeDateDelta(item.date)}</span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6C5863] tabular-nums">{item.date}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Удалить дату"
                    className="p-2 rounded-xl text-[#8C7782] hover:text-[#A6425D]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
