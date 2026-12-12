import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Edit3, ExternalLink, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteMySurprise,
  fetchMySurprises,
  updateMySurprise,
} from '../lib/lovioService';
import type { Surprise } from '../types/lovio';

export default function CreationsPage() {
  const { user, isDemoMode } = useAuth();
  const { notify, confirmAction } = useToast();
  const [items, setItems] = useState<Surprise[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Surprise | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMessage, setEditMessage] = useState('');

  const load = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchMySurprises(user.id, isDemoMode);
      setItems(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось загрузить творения.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user?.id, isDemoMode]);

  const handleCopy = (token: string) => {
    const url = `${window.location.origin}${window.location.pathname}#/card/${token}`;
    navigator.clipboard.writeText(url);
    notify('Ссылка скопирована.');
  };

  const handleTogglePublished = async (item: Surprise) => {
    try {
      const updated = await updateMySurprise(
        item.id,
        { isPublished: !(item.isPublished !== false) },
        isDemoMode
      );
      setItems((prev) => prev.map((s) => (s.id === item.id ? { ...s, isPublished: updated.isPublished } : s)));
      notify(updated.isPublished ? 'Открытка опубликована.' : 'Открытка скрыта от публичного доступа.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка обновления.', 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updateMySurprise(
        editing.id,
        { title: editTitle, message: editMessage },
        isDemoMode
      );
      setItems((prev) =>
        prev.map((s) =>
          s.id === editing.id ? { ...s, title: editTitle, message: editMessage } : s
        )
      );
      setEditing(null);
      notify('Изменения сохранены.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmAction({
      title: 'Удалить этот сюрприз?',
      message: 'Публичная ссылка перестанет работать.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteMySurprise(id, isDemoMode);
      setItems((prev) => prev.filter((s) => s.id !== id));
      notify('Удалено.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления.', 'error');
    }
  };

  return (
    <AppShell title="Мои творения">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Мои творения
            </h1>
            <p className="text-sm text-[#6C5863] mt-1">
              Все ваши открытки, письма в будущее, коробочки секретов и книги причин.
            </p>
          </div>
          <Link
            to="/create/card"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[44px] self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Создать новый</span>
          </Link>
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold">Войдите, чтобы видеть архив творений</h2>
            <p className="text-sm text-[#6C5863]">
              Гостевые открытки управляются через секретную ссылку управления, выданную при создании.
            </p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              Войти или зарегистрироваться
            </Link>
          </div>
        ) : loading ? (
          <div className="py-12 text-center text-sm text-[#6C5863]">Загружаем архив…</div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-3">
            <p className="text-sm text-[#6C5863]">У вас пока нет сохранённых сюрпризов.</p>
            <Link
              to="/create/card"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
            >
              Создать первую открытку
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#2A1E26]/10 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#6C5863]">
                    <span>
                      Для {item.recipientName} · {item.type}
                    </span>
                    <span className="tabular-nums">Просмотров: {item.viewsCount}</span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#6C5863] line-clamp-2">{item.message}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#2A1E26]/8">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.publicToken)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8E9EE] text-[#A6425D] text-xs font-medium"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Ссылка</span>
                  </button>
                  <Link
                    to={`/card/${item.publicToken}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A1E26]/12 text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Открыть</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setEditTitle(item.title);
                      setEditMessage(item.message);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A1E26]/12 text-xs font-medium"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Изменить</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublished(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A1E26]/12 text-xs font-medium"
                  >
                    {item.isPublished !== false ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Опубликовано</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Скрыто</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Удалить"
                    className="ml-auto p-1.5 rounded-lg text-[#A6425D] hover:bg-[#F8E9EE]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {editing && (
          <div className="fixed inset-0 z-50 bg-[#2A1E26]/40 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveEdit}
              className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 max-w-lg w-full space-y-4"
            >
              <h2 className="font-display text-2xl font-semibold">Редактировать творение</h2>
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Заголовок</label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Текст</label>
                <textarea
                  value={editMessage}
                  onChange={(e) => setEditMessage(e.target.value)}
                  rows={5}
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl text-sm text-[#6C5863]"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
