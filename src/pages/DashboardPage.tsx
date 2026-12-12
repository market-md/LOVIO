import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookHeart,
  CalendarHeart,
  Clock,
  Gamepad2,
  Heart,
  Images,
  Mail,
  PackageOpen,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { fetchDates, fetchMemories, fetchMySurprises } from '../lib/lovioService';
import type { ImportantDate, MemoryItem, Surprise } from '../types/lovio';

export default function DashboardPage() {
  const { user, couple, unreadCount, isDemoMode } = useAuth();
  const [surprises, setSurprises] = useState<Surprise[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [dates, setDates] = useState<ImportantDate[]>([]);

  useEffect(() => {
    if (!user) return;
    fetchMySurprises(user.id, isDemoMode).then(setSurprises).catch(() => {});
    fetchMemories(user, isDemoMode).then(setMemories).catch(() => {});
    fetchDates(isDemoMode).then(setDates).catch(() => {});
  }, [user, isDemoMode]);

  const daysTogether = couple?.startedAt
    ? Math.max(
        1,
        Math.floor((Date.now() - new Date(couple.startedAt).getTime()) / (1000 * 60 * 60 * 24))
      )
    : null;

  return (
    <AppShell title="Главная">
      <div className="space-y-8">
        {/* Welcome Header */}
        <section className="rounded-3xl bg-gradient-to-br from-[#F8E9EE]/70 via-white to-[#EFEBF8]/60 border border-[#2A1E26]/8 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#A6425D]">
              {couple ? couple.name : 'Личное пространство LOVIO'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              {user ? `Привет, ${user.name}` : 'Добро пожаловать в LOVIO'}
            </h1>
            <p className="text-sm text-[#6C5863] max-w-xl">
              {user
                ? 'Управляйте открытками, храните приватные фотографии пары и радуйте друг друга каждый день.'
                : 'Вы можете создавать открытки и играть в игры сразу в гостевом режиме, или войти для приватного альбома пары.'}
            </p>
          </div>

          {daysTogether !== null ? (
            <div className="bg-white/90 rounded-2xl border border-[#2A1E26]/10 px-6 py-4 text-center shrink-0">
              <p className="text-3xl font-semibold tabular-nums text-[#A6425D]">{daysTogether}</p>
              <p className="text-xs text-[#6C5863] mt-1">дней вместе</p>
            </div>
          ) : (
            <Link
              to="/create/card"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] transition-colors shrink-0 min-h-[44px]"
            >
              <Mail className="w-4 h-4" />
              <span>Создать открытку</span>
            </Link>
          )}
        </section>

        {/* Quick Stats Strip */}
        {user && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Мои творения', value: surprises.length, to: '/app/creations' },
              { label: 'Воспоминания', value: memories.length, to: '/app/memories' },
              { label: 'Важные даты', value: dates.length, to: '/app/dates' },
              { label: 'Новые уведомления', value: unreadCount, to: '/app/notifications' },
            ].map((stat) => (
              <Link
                key={stat.to}
                to={stat.to}
                className="bg-white rounded-2xl border border-[#2A1E26]/8 p-5 hover:border-[#C85C78]/35 transition-colors"
              >
                <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-[#2A1E26]">
                  {stat.value}
                </p>
                <p className="text-xs text-[#6C5863] mt-1">{stat.label}</p>
              </Link>
            ))}
          </div>
        )}

        {/* Quick Studio Actions */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#2A1E26]">
            Что создадим сегодня?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                to: '/create/card',
                icon: Mail,
                title: 'Волшебная открытка',
                desc: 'Письмо в запечатанном конверте с фото и музыкой.',
              },
              {
                to: '/create/future-letter',
                icon: Clock,
                title: 'Письмо в будущее',
                desc: 'Откроется точно в выбранный день и час.',
              },
              {
                to: '/create/reasons',
                icon: BookHeart,
                title: '100 причин любви',
                desc: 'Тёплая книга признаний с перелистыванием.',
              },
              {
                to: '/create/secret-box',
                icon: PackageOpen,
                title: 'Коробочка секретов',
                desc: 'Маленькие записки для разных моментов.',
              },
              {
                to: '/app/games',
                icon: Gamepad2,
                title: 'Игры для двоих',
                desc: 'Викторины и задания с общим кодом.',
              },
              {
                to: '/app/dates',
                icon: CalendarHeart,
                title: 'Наши даты',
                desc: 'Счётчик отношений и будущие события.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.to}
                  to={card.to}
                  className="bg-white rounded-2xl border border-[#2A1E26]/8 p-5 flex items-start gap-4 hover:border-[#C85C78]/35 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-[#2A1E26]">{card.title}</h3>
                    <p className="text-xs text-[#6C5863] mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8C7782] shrink-0 mt-1" />
                </Link>
              );
            })}
          </div>
        </section>

        {/* Demo Links Showcase */}
        <section className="rounded-3xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#2A1E26]">
              Быстрые примеры открыток
            </h2>
            <Heart className="w-4 h-4 text-[#C85C78]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { to: '/card/demo-love-letter', label: 'Открытка с фото' },
              { to: '/card/demo-100-reasons', label: '100 причин любви' },
              { to: '/card/demo-secret-box', label: 'Коробочка секретов' },
              { to: '/card/demo-future-letter', label: 'Письмо в будущее' },
            ].map((demo) => (
              <Link
                key={demo.to}
                to={demo.to}
                className="px-4 py-3 rounded-xl bg-white border border-[#2A1E26]/8 text-sm font-medium text-[#2A1E26] hover:text-[#A6425D] flex items-center justify-between"
              >
                <span>{demo.label}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ))}
          </div>
        </section>

        {user && memories.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#2A1E26]">
                Последние воспоминания
              </h2>
              <Link to="/app/memories" className="text-xs font-medium text-[#A6425D] hover:underline">
                Весь альбом →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {memories.slice(0, 3).map((mem) => (
                <Link
                  key={mem.id}
                  to="/app/memories"
                  className="bg-white rounded-2xl border border-[#2A1E26]/8 overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-[#F9F5F2]">
                    {mem.photoUrl ? (
                      <img
                        src={mem.photoUrl}
                        alt={mem.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#8C7782]">
                        <Images className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-sm font-semibold text-[#2A1E26] truncate">{mem.title}</p>
                    <p className="text-xs text-[#6C5863] mt-0.5">{mem.date}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
