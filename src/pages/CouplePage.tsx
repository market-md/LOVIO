import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Link2, Save, Trash2, Users } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createCoupleInvite, updateCoupleSpace } from '../lib/lovioService';

export default function CouplePage() {
  const { user, couple, refreshMe, updateUserProfile, deleteAccount, isDemoMode } = useAuth();
  const { notify, confirmAction } = useToast();

  const [profileName, setProfileName] = useState(user?.name || '');
  const [coupleName, setCoupleName] = useState(couple?.name || '');
  const [startedAt, setStartedAt] = useState(
    couple?.startedAt || new Date().toISOString().slice(0, 10)
  );
  const [inviteUrl, setInviteUrl] = useState(
    couple?.inviteCode ? `/invite/${couple.inviteCode}` : ''
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserProfile({ name: profileName });
      notify('Профиль обновлён.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка обновления.', 'error');
    }
  };

  const handleCreateInvite = async () => {
    try {
      const res = await createCoupleInvite(
        { name: coupleName || undefined, startedAt },
        isDemoMode
      );
      setInviteUrl(res.inviteUrl);
      await refreshMe();
      notify('Пригласительная ссылка создана.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось создать приглашение.', 'error');
    }
  };

  const handleSaveCouple = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple) return;
    try {
      await updateCoupleSpace(couple.id, { name: coupleName, startedAt }, isDemoMode);
      await refreshMe();
      notify('Настройки пространства пары сохранены.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось обновить.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    const ok = await confirmAction({
      title: 'Удалить аккаунт и все личные данные?',
      message: 'Все ваши открытки, приватные фотографии и записи будут удалены безвозвратно.',
      confirmLabel: 'Удалить аккаунт',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteAccount();
      notify('Аккаунт удалён.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось удалить аккаунт.', 'error');
    }
  };

  const fullInviteUrl = inviteUrl
    ? `${window.location.origin}${window.location.pathname}#${inviteUrl}`
    : '';

  return (
    <AppShell title="Наше пространство">
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
            Пространство пары и профиль
          </h1>
          <p className="text-sm text-[#6C5863] mt-1">
            Пригласите партнёра по безопасной одноразовой ссылке для общего альбома, дат и уведомлений.
          </p>
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold">Личный кабинет</h2>
            <p className="text-sm text-[#6C5863]">
              Войдите или создайте аккаунт по email и паролю, чтобы объединиться с партнёром.
            </p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
            >
              Войти / Регистрация
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Couple Space */}
            <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold">Пространство пары</h2>
                  <p className="text-xs text-[#6C5863]">
                    {couple
                      ? `Участники: ${couple.members.map((m) => m.name).join(' и ')}`
                      : 'Пока без пары — создайте приглашение'}
                  </p>
                </div>
              </div>

              {couple && (
                <form onSubmit={handleSaveCouple} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5A4852] mb-1">
                      Название пары
                    </label>
                    <input
                      value={coupleName}
                      onChange={(e) => setCoupleName(e.target.value)}
                      className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5A4852] mb-1">
                      Дата начала отношений
                    </label>
                    <input
                      type="date"
                      value={startedAt}
                      onChange={(e) => setStartedAt(e.target.value)}
                      className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2A1E26] text-white text-xs font-medium min-h-[40px]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Сохранить параметры</span>
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-[#2A1E26]/8 space-y-3">
                <button
                  type="button"
                  onClick={handleCreateInvite}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-xs sm:text-sm font-medium min-h-[44px]"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Создать ссылку-приглашение</span>
                </button>

                {fullInviteUrl && (
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={fullInviteUrl}
                      className="flex-1 rounded-xl bg-[#FAF6F4] border border-[#2A1E26]/10 px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(fullInviteUrl);
                        notify('Ссылка-приглашение скопирована.');
                      }}
                      className="p-2.5 rounded-xl bg-[#F8E9EE] text-[#A6425D]"
                      aria-label="Копировать ссылку"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Personal Profile */}
            <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold">Личный профиль</h2>
                <p className="text-xs text-[#6C5863] mt-0.5">
                  {user.email} · Тариф: {user.plan === 'premium' ? 'Premium' : 'Free'}
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">Ваше имя</label>
                  <input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2A1E26] text-white text-xs font-medium min-h-[40px]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Обновить имя</span>
                </button>
              </form>

              <div className="pt-4 border-t border-[#2A1E26]/8">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#A6425D]/30 text-[#A6425D] text-xs font-medium hover:bg-[#F8E9EE]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Удалить аккаунт</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
