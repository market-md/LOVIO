import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  adminDeletePostcard,
  adminModerateReport,
  adminToggleUserBan,
  adminUpdateTemplate,
  fetchAdminOverview,
} from '../lib/lovioService';
import type { AdminOverviewData } from '../types/lovio';

export default function AdminPage() {
  const { user, isSupabaseMode } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);

  const loadOverview = async () => {
    if (!isSupabaseMode || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOverview();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Доступ запрещён: проверка роли администратора выполняется на сервере.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [user?.id, isSupabaseMode]);

  const handleToggleTemplate = async (id: string, enabled: boolean) => {
    try {
      await adminUpdateTemplate(id, { enabled: !enabled });
      notify('Шаблон обновлён.');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка.', 'error');
    }
  };

  const handleReport = async (
    id: string,
    status: 'resolved' | 'dismissed',
    blockSurprise: boolean
  ) => {
    try {
      await adminModerateReport(id, status, blockSurprise);
      notify('Жалоба обработана.');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка.', 'error');
    }
  };

  const handleBan = async (userId: string, currentlyBanned: boolean) => {
    try {
      await adminToggleUserBan(userId, !currentlyBanned);
      notify(!currentlyBanned ? 'Пользователь заблокирован.' : 'Блокировка снята.');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка.', 'error');
    }
  };

  const handleDeletePostcard = async (postcardId: string) => {
    try {
      await adminDeletePostcard(postcardId);
      notify('Публикация удалена.');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка.', 'error');
    }
  };

  return (
    <AppShell title="Администрирование">
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Административная панель
            </h1>
            <p className="text-xs text-[#6C5863]">
              Роль проверяется строго на сервере в Edge Function <code>admin-actions</code> через{' '}
              <code>profiles.role = &apos;admin&apos;</code>.
            </p>
          </div>
        </div>

        {!isSupabaseMode ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 space-y-3">
            <h2 className="font-display text-2xl font-semibold">Требуется подключение Supabase</h2>
            <p className="text-sm text-[#6C5863]">
              Админ-панель работает только с реальной серверной проверкой JWT и роли в PostgreSQL.
            </p>
          </div>
        ) : !user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <p className="text-sm text-[#6C5863]">Войдите под учётной записью администратора.</p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              Войти
            </Link>
          </div>
        ) : loading ? (
          <div className="py-12 text-center text-sm text-[#6C5863]">
            Проверяем права администратора на сервере…
          </div>
        ) : error || !data ? (
          <div className="bg-white rounded-3xl border border-[#C85C78]/25 p-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#A6425D]">
              Доступ ограничен
            </h2>
            <p className="text-sm text-[#5A4852]">{error}</p>
            <div className="rounded-2xl bg-[#FAF6F4] p-4 text-xs text-[#5A4852] space-y-1">
              <p className="font-semibold">Как назначить администратора в Supabase SQL Editor:</p>
              <code className="block font-mono bg-white p-2 rounded-lg border border-[#2A1E26]/10 mt-1">
                UPDATE public.profiles SET role = &apos;admin&apos; WHERE email = &apos;ваш@email&apos;;
              </code>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Пользователи', value: data.stats.usersCount },
                { label: 'Открытки', value: data.stats.surprisesCount },
                { label: 'Пары', value: data.stats.couplesCount },
                { label: 'Воспоминания', value: data.stats.memoriesCount },
                { label: 'Игры', value: data.stats.gamesCount },
                { label: 'Открытые жалобы', value: data.stats.openReportsCount },
              ].map((s) => (
                <div
                  key={s.label}
                  className="bg-white rounded-2xl border border-[#2A1E26]/10 p-4"
                >
                  <p className="text-2xl font-semibold tabular-nums text-[#2A1E26]">{s.value}</p>
                  <p className="text-xs text-[#6C5863] mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Templates */}
            <section className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Управление шаблонами</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.templates.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[#2A1E26]/10 p-4 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold">{t.nameRu}</p>
                      <p className="text-xs text-[#6C5863]">{t.tier}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTemplate(t.id, t.enabled)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        t.enabled
                          ? 'bg-[#E8F5EE] text-[#2D6A4F]'
                          : 'bg-[#FAF6F4] text-[#6C5863]'
                      }`}
                    >
                      {t.enabled ? 'Вкл' : 'Выкл'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Reports */}
            <section className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Жалобы и модерация</h2>
              {data.reports.length === 0 ? (
                <p className="text-sm text-[#6C5863]">Жалоб пока нет.</p>
              ) : (
                <div className="space-y-3">
                  {data.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl bg-[#FAF6F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-[#6C5863] font-mono">
                          Токен: {rep.publicToken} · Статус: {rep.status}
                        </p>
                        <p className="text-sm text-[#2A1E26]">{rep.reason}</p>
                      </div>
                      {rep.status === 'open' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleReport(rep.id, 'dismissed', false)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#2A1E26]/15 text-xs"
                          >
                            Отклонить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReport(rep.id, 'resolved', true)}
                            className="px-3 py-1.5 rounded-lg bg-[#A6425D] text-white text-xs"
                          >
                            Заблокировать открытку
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Users & Postcards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold">Пользователи</h2>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {data.users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6F4]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {u.name} · {u.role}
                        </p>
                        <p className="text-xs text-[#6C5863] truncate">{u.email}</p>
                      </div>
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleBan(u.id, Boolean(u.banned))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#2A1E26]/15 text-xs"
                        >
                          <Ban className="w-3.5 h-3.5 text-[#A6425D]" />
                          <span>{u.banned ? 'Разблокировать' : 'Бан'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold">Последние публикации</h2>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {data.surprises.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6F4]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{s.title}</p>
                        <p className="text-xs text-[#6C5863] truncate">
                          {s.senderName} → {s.recipientName} · {s.isGuest ? 'Гость' : 'Аккаунт'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePostcard(s.id)}
                        className="p-2 rounded-lg text-[#A6425D] hover:bg-white"
                        aria-label="Удалить публикацию"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
