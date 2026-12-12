import { Link } from 'react-router-dom';
import { Check, Crown, Info } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export default function PricingPage() {
  const { user } = useAuth();

  return (
    <AppShell title="Тарифы">
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
            Тарифы Free и Premium
          </h1>
          <p className="text-sm text-[#6C5863] mt-1">
            Подготовленная архитектура подписок в таблице{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#FAF6F4] text-xs">public.subscriptions</code>{' '}
            с серверной проверкой лимитов в PostgreSQL RLS.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl font-semibold">Free</h2>
                <span className="text-sm font-medium text-[#6C5863]">0 € / мес</span>
              </div>
              <p className="text-sm text-[#6C5863]">
                Всё необходимое для тёплых открыток и гостевых сюрпризов.
              </p>
              <ul className="space-y-2.5 text-sm text-[#3F2E39]">
                {[
                  'Гостевые открытки и секретные ссылки управления',
                  'До 10 сохранённых сюрпризов в аккаунте',
                  'До 2 фотографий в каждой открытке',
                  'Базовые шаблоны, письма в будущее и игры для двоих',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#3F7A5B] mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              to="/create/card"
              className="block text-center py-3 rounded-xl border border-[#2A1E26]/15 text-sm font-medium hover:bg-[#FAF6F4]"
            >
              {user?.plan === 'free' ? 'Ваш текущий тариф' : 'Создать бесплатно'}
            </Link>
          </div>

          <div className="bg-gradient-to-b from-[#FDF6F8] to-white rounded-3xl border border-[#C85C78]/30 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl font-semibold text-[#A6425D] inline-flex items-center gap-2">
                  <Crown className="w-6 h-6" />
                  <span>Premium</span>
                </h2>
                <span className="text-sm font-medium text-[#A6425D]">Подписка пары</span>
              </div>
              <p className="text-sm text-[#6C5863]">
                Безлимитный архив, расширенные альбомы и эксклюзивные шаблоны.
              </p>
              <ul className="space-y-2.5 text-sm text-[#3F2E39]">
                {[
                  'Безлимитное хранение открыток и писем в будущее',
                  'До 10 фотографий высокого качества в каждом сюрпризе',
                  'Все премиум-шаблоны (Годовщина, День рождения)',
                  'Расширенный приватный фотоальбом пары',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#A6425D] mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white border border-[#2A1E26]/10 p-4 flex items-start gap-3 text-xs text-[#6C5863]">
              <Info className="w-4 h-4 text-[#7A69A6] shrink-0 mt-0.5" />
              <span>
                Фиктивная оплата отключена. В продакшене статус в таблице{' '}
                <code>subscriptions</code> обновляется только через проверенный серверный webhook платёжного провайдера (Stripe / LemonSqueezy) с <code>service_role</code>.
              </span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
