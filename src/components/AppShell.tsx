import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Mail,
  Clock,
  BookHeart,
  PackageOpen,
  Gift,
  Sparkles,
  Gamepad2,
  Images,
  CalendarHeart,
  Wand2,
  Users,
  Bell,
  Crown,
  ShieldCheck,
  FolderHeart,
  LogIn,
  LogOut,
  Settings2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SupabaseSetupNotice } from './SupabaseSetupNotice';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function AppShell({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const {
    user,
    unreadCount,
    isSupabaseMode,
    isDemoMode,
    setSetupModalOpen,
    logout,
  } = useAuth();
  const { t } = useLanguage();

  const mainNav: NavEntry[] = [
    { to: '/app', label: t.sidebar.dashboard, icon: LayoutDashboard },
    { to: '/app/creations', label: t.sidebar.creations, icon: FolderHeart },
    { to: '/app/memories', label: t.sidebar.memories, icon: Images },
    { to: '/app/dates', label: t.sidebar.dates, icon: CalendarHeart },
    { to: '/app/games', label: t.sidebar.games, icon: Gamepad2 },
    { to: '/app/couple', label: t.sidebar.couple, icon: Users },
    {
      to: '/app/notifications',
      label: t.sidebar.notifications,
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
  ];

  const studioNav: NavEntry[] = [
    { to: '/create/card', label: t.sidebar.createCard, icon: Mail },
    { to: '/create/future-letter', label: t.sidebar.futureLetter, icon: Clock },
    { to: '/create/reasons', label: t.sidebar.reasonsBook, icon: BookHeart },
    { to: '/create/secret-box', label: t.sidebar.secretBox, icon: PackageOpen },
    { to: '/create/gift', label: t.sidebar.virtualGift, icon: Gift },
    { to: '/create/builder', label: t.sidebar.builder, icon: Sparkles },
    { to: '/app/generator', label: t.sidebar.generator, icon: Wand2 },
  ];

  const mobileTabs: NavEntry[] = [
    { to: '/app', label: 'Главная', icon: LayoutDashboard },
    { to: '/create/card', label: 'Создать', icon: Mail },
    { to: '/app/memories', label: 'Память', icon: Images },
    { to: '/app/games', label: 'Игры', icon: Gamepad2 },
    { to: '/app/couple', label: 'Пара', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2A1E26] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:shrink-0 border-r border-[#2A1E26]/8 bg-[#FAF6F4]/70 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-[#2A1E26]/8 flex items-center justify-between">
          <Link to="/" className="font-display text-2xl font-semibold tracking-tight text-[#2A1E26]">
            LOVIO
          </Link>
          <span className="text-xs text-[#6C5863]">
            {user?.plan === 'premium' ? 'Premium' : 'Free'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <nav aria-label="Основная навигация" className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
                    active
                      ? 'bg-[#F8E9EE] text-[#A6425D] font-medium'
                      : 'text-[#5A4852] hover:bg-white hover:text-[#2A1E26]'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="text-xs font-semibold tabular-nums text-[#A6425D]">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div>
            <p className="px-3 mb-2 text-xs font-medium text-[#8C7782]">
              Студия сюрпризов
            </p>
            <nav aria-label="Студия сюрпризов" className="space-y-1">
              {studioNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${
                      active
                        ? 'bg-[#EFEBF8] text-[#645294] font-medium'
                        : 'text-[#5A4852] hover:bg-white hover:text-[#2A1E26]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-2 border-t border-[#2A1E26]/8 space-y-1">
            <Link
              to="/pricing"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${
                pathname === '/pricing'
                  ? 'bg-[#F8E9EE] text-[#A6425D] font-medium'
                  : 'text-[#5A4852] hover:bg-white'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>{t.sidebar.pricing}</span>
            </Link>
            <Link
              to="/admin"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${
                pathname === '/admin'
                  ? 'bg-[#F8E9EE] text-[#A6425D] font-medium'
                  : 'text-[#5A4852] hover:bg-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{t.sidebar.admin}</span>
            </Link>
          </div>
        </div>

        <div className="p-4 border-t border-[#2A1E26]/8 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] leading-snug text-[#7D6974]">
              {isSupabaseMode
                ? t.common.cloudBadge
                : isDemoMode
                  ? t.common.demoBadge
                  : t.common.notConfiguredBadge}
            </p>
            {!isSupabaseMode && (
              <button
                type="button"
                onClick={() => setSetupModalOpen(true)}
                aria-label="Настройка Supabase"
                className="p-1.5 rounded-lg text-[#A6425D] hover:bg-white shrink-0"
              >
                <Settings2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#2A1E26] truncate">{user.name}</p>
                <p className="text-xs text-[#6C5863] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                title="Выйти"
                aria-label="Выйти из аккаунта"
                className="p-2 rounded-xl text-[#6C5863] hover:bg-white hover:text-[#A6425D] transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#2A1E26] text-white text-sm font-medium hover:bg-[#3F2E39] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Войти</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Mobile Compact Top Header (<=52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#FDFBF9]/90 backdrop-blur-md border-b border-[#2A1E26]/8 flex items-center justify-between gap-3">
          <Link to="/" className="font-display text-xl font-semibold text-[#2A1E26] whitespace-nowrap shrink-0">
            LOVIO
          </Link>
          <span className="text-sm font-medium text-[#2A1E26] truncate">
            {title || t.slogan}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <Link
              to="/app/notifications"
              aria-label="Уведомления"
              className="relative min-w-[40px] min-h-[40px] flex items-center justify-center text-[#5A4852]"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-[#A6425D]">
                  {unreadCount}
                </span>
              )}
            </Link>
            {user ? (
              <Link
                to="/app/couple"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-xs font-semibold text-[#A6425D]"
              >
                {user.name.slice(0, 2).toUpperCase()}
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-3 py-1.5 rounded-lg bg-[#2A1E26] text-white text-xs font-medium whitespace-nowrap"
              >
                Войти
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8 space-y-6">
          <SupabaseSetupNotice />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Мобильная навигация"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#2A1E26]/10 grid grid-cols-5 items-center"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#A6425D]' : 'text-[#6C5863]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
