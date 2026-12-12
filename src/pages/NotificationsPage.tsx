import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { markAllNotificationsRead, markNotificationRead } from '../lib/lovioService';

export default function NotificationsPage() {
  const { user, notifications, refreshNotifications, isDemoMode } = useAuth();

  const handleMarkOne = async (id: string) => {
    await markNotificationRead(id, isDemoMode);
    await refreshNotifications();
  };

  const handleMarkAll = async () => {
    if (!user) return;
    await markAllNotificationsRead(user.id, isDemoMode);
    await refreshNotifications();
  };

  return (
    <AppShell title="Уведомления">
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Уведомления
            </h1>
            <p className="text-sm text-[#6C5863] mt-1">
              События вашей пары, новые игры и приглашения.
            </p>
          </div>
          {user && notifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F8E9EE] text-[#A6425D] text-xs font-medium min-h-[40px]"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Отметить все прочитанными</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <p className="text-sm text-[#6C5863]">Войдите, чтобы получать персональные уведомления.</p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              Войти
            </Link>
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center text-sm text-[#6C5863]">
            Пока нет уведомлений.
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-5 flex items-start justify-between gap-4 ${
                  item.read
                    ? 'bg-white border-[#2A1E26]/8'
                    : 'bg-[#FDF7F9] border-[#C85C78]/25'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#2A1E26]">{item.title}</p>
                    <p className="text-xs sm:text-sm text-[#5A4852]">{item.body}</p>
                    {item.link && (
                      <Link
                        to={item.link}
                        className="inline-block text-xs font-medium text-[#A6425D] hover:underline pt-1"
                      >
                        Перейти →
                      </Link>
                    )}
                  </div>
                </div>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkOne(item.id)}
                    className="text-xs text-[#A6425D] hover:underline shrink-0"
                  >
                    Прочитано
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
