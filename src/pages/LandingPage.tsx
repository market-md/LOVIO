import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookHeart,
  CalendarHeart,
  Clock,
  Gamepad2,
  Gift,
  Heart,
  Images,
  Mail,
  PackageOpen,
  Sparkles,
} from 'lucide-react';
import { LOVIO_MEDIA } from '../assets/media';
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_TEMPLATES } from '../data/seed';
import type { Language } from '../types/lovio';

export default function LandingPage() {
  const { lang, setLang, t } = useLanguage();
  const { user, enterDemoMode, isSupabaseMode, isDemoMode } = useAuth();

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2A1E26]">
      {/* Strictly 3-Zone Top Bar Contract: [Brand] — [4 nav links] — [1 primary CTA] */}
      <header className="sticky top-0 z-40 bg-[#FDFBF9]/90 backdrop-blur-md border-b border-[#2A1E26]/8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#2A1E26] whitespace-nowrap shrink-0"
          >
            LOVIO
          </Link>

          <nav
            aria-label="Главная навигация"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A4852]"
          >
            <a
              href="#features"
              className="hover:text-[#A6425D] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.features}
            </a>
            <a
              href="#templates"
              className="hover:text-[#A6425D] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.templates}
            </a>
            <a
              href="#how"
              className="hover:text-[#A6425D] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.howItWorks}
            </a>
            <Link
              to="/pricing"
              className="hover:text-[#A6425D] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.pricing}
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to="/create/card"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-xs sm:text-sm font-medium hover:bg-[#8E354D] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {t.nav.createSurprise}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-20">
        {!isSupabaseMode && <SupabaseSetupNotice />}

        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-sm text-[#7A69A6] font-medium">
              {t.slogan} · Гостевой режим и пространство пары
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#2A1E26] leading-[1.08]">
              {t.hero.title}
            </h1>
            <p className="text-base sm:text-lg text-[#5A4852] leading-relaxed max-w-xl">
              {t.hero.subtitle}. Создавайте волшебные открытки без регистрации, запечатывайте письма в будущее, храните приватные фотовоспоминания и играйте вдвоём.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/create/card"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#A6425D] text-white text-sm sm:text-base font-medium hover:bg-[#8E354D] transition-colors min-h-[48px] whitespace-nowrap"
              >
                <Mail className="w-4 h-4" />
                <span>{t.hero.primaryCta}</span>
              </Link>
              <Link
                to="/app"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-[#2A1E26]/15 bg-white text-[#2A1E26] text-sm sm:text-base font-medium hover:bg-[#F8E9EE]/50 transition-colors min-h-[48px] whitespace-nowrap"
              >
                <span>{t.hero.secondaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && !isSupabaseMode && !isDemoMode && (
                <button
                  type="button"
                  onClick={() => enterDemoMode()}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#EFEBF8] text-[#645294] text-sm font-medium hover:bg-[#E4DCF5] transition-colors min-h-[48px] whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Попробовать Demo Mode</span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[#2A1E26]/8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#6C5863]">
              <span>Открытки без регистрации за 1 минуту</span>
              <span aria-hidden="true">·</span>
              <span>Приватные фото только по Signed URLs</span>
              <span aria-hidden="true">·</span>
              <span>Секретная ссылка управления для гостей</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[340px] rounded-3xl overflow-hidden border border-[#2A1E26]/10 bg-[#F8E9EE] shadow-xl relative">
              <img
                src={LOVIO_MEDIA.heroEditorial}
                alt="Романтическая открытка LOVIO с пионами на льняном столе"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#2A1E26]/85 via-[#2A1E26]/40 to-transparent text-white">
                <p className="text-xs text-white/80">Пример открытки с анимацией раскрытия</p>
                <p className="font-display text-2xl font-medium mt-0.5">
                  «Маленькое письмо для самого любимого человека»
                </p>
                <Link
                  to="/card/demo-love-letter"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-medium text-white underline underline-offset-4 hover:text-[#F8E9EE]"
                >
                  <span>Открыть демо-конверт</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Всё для тёплых жестов и вашей истории
            </h2>
            <p className="text-sm sm:text-base text-[#6C5863]">
              Каждый модуль работает как в быстром гостевом режиме, так и в приватном пространстве пары.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                to: '/create/card',
                icon: Mail,
                title: 'Волшебные открытки',
                desc: 'Анимация конверта, загрузка фото, палитры, музыка и публичная ссылка.',
              },
              {
                to: '/create/future-letter',
                icon: Clock,
                title: 'Письма в будущее',
                desc: 'Содержимое и медиа скрыты на сервере до точной даты и времени открытия.',
              },
              {
                to: '/create/reasons',
                icon: BookHeart,
                title: '100 причин любви',
                desc: 'Интерактивная книга признаний с перелистыванием страница за страницей.',
              },
              {
                to: '/create/secret-box',
                icon: PackageOpen,
                title: 'Коробочка секретов',
                desc: 'Записки «Открой, когда скучаешь», «Когда устал» и другие тёплые поводы.',
              },
              {
                to: '/create/gift',
                icon: Gift,
                title: 'Виртуальные подарки',
                desc: 'Букет пионов, именная звезда, полароид или медальон с посвящением.',
              },
              {
                to: '/app/games',
                icon: Gamepad2,
                title: 'Игры для двоих',
                desc: 'Викторины «Как хорошо ты меня знаешь», правда или действие и квесты.',
              },
              {
                to: '/app/memories',
                icon: Images,
                title: 'Приватный альбом',
                desc: 'Фотографии пары в закрытом хранилище, доступные только по Signed URLs.',
              },
              {
                to: '/app/dates',
                icon: CalendarHeart,
                title: 'Счётчики и даты',
                desc: 'Дни вместе, годовщины, дни рождения и напоминания о важных событиях.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="lovio-card rounded-3xl p-6 flex flex-col justify-between gap-4 hover:border-[#C85C78]/35 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#6C5863] leading-relaxed">{item.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A6425D]">
                    <span>Открыть</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Templates Showcase */}
        <section id="templates" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
                Коллекция поводов и шаблонов
              </h2>
              <p className="text-sm sm:text-base text-[#6C5863]">
                Выберите настроение — готовый текст можно дополнить своими словами и фотографиями.
              </p>
            </div>
            <Link
              to="/create/card"
              className="text-sm font-medium text-[#A6425D] hover:underline whitespace-nowrap"
            >
              Перейти в студию →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEFAULT_TEMPLATES.map((tpl) => (
              <Link
                key={tpl.id}
                to={`/create/card?category=${tpl.id}`}
                className="rounded-3xl bg-white border border-[#2A1E26]/8 p-5 hover:border-[#C85C78]/35 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#6C5863]">
                    <span>{tpl.tier === 'premium' ? 'Premium' : 'Free'}</span>
                    <Heart className="w-3.5 h-3.5" style={{ color: tpl.accentHex }} />
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                    {tpl.nameRu}
                  </h3>
                  <p className="text-xs text-[#6C5863] leading-relaxed">{tpl.subtitleRu}</p>
                </div>
                <span className="text-xs font-medium text-[#A6425D]">Использовать шаблон →</span>
              </Link>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how" className="rounded-3xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-6 sm:p-10 space-y-8">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Как работает LOVIO
            </h2>
            <p className="text-sm sm:text-base text-[#6C5863]">
              Три шага без лишних сложностей — открытку можно отправить прямо сейчас даже без регистрации.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01.',
                title: 'Создайте сюрприз',
                body: 'Выберите шаблон, добавьте тёплые слова, фото, фон, падающие лепестки и мелодию.',
              },
              {
                num: '02.',
                title: 'Отправьте публичную ссылку',
                body: 'Получатель увидит только запечатанный конверт с вашим именем. Секретный токен редактирования остаётся только у вас.',
              },
              {
                num: '03.',
                title: 'Сохраните воспоминания',
                body: 'При желании зарегистрируйтесь и пригласите партнёра в общее пространство с приватным альбомом и датами.',
              },
            ].map((step) => (
              <div key={step.num} className="space-y-2">
                <p className="font-display text-2xl font-semibold text-[#A6425D]">{step.num}</p>
                <h3 className="text-lg font-semibold text-[#2A1E26]">{step.title}</h3>
                <p className="text-sm text-[#6C5863] leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#2A1E26]/8 bg-white/60 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6C5863]">
          <div className="flex items-center gap-4">
            <span className="font-display text-lg font-semibold text-[#2A1E26]">LOVIO</span>
            <span aria-hidden="true">·</span>
            <span>{t.slogan}</span>
          </div>

          <div className="flex items-center gap-4">
            <Link to="/auth" className="hover:text-[#A6425D]">
              Вход и аккаунт
            </Link>
            <Link to="/pricing" className="hover:text-[#A6425D]">
              Тарифы
            </Link>
            <Link to="/admin" className="hover:text-[#A6425D]">
              Администрирование
            </Link>
            <div className="flex items-center gap-1 border-l border-[#2A1E26]/10 pl-4">
              {(['ru', 'ro', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 rounded-md text-xs uppercase ${
                    lang === code
                      ? 'bg-[#F8E9EE] text-[#A6425D] font-semibold'
                      : 'text-[#6C5863] hover:text-[#2A1E26]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
