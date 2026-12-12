import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, Play } from 'lucide-react';
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AuthPage() {
  const navigate = useNavigate();
  const { login, register, resetPassword, enterDemoMode, isSupabaseMode, user } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        notify('С возвращением в LOVIO!');
        navigate('/app');
      } else if (mode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password, consent });
        notify('Аккаунт создан! Если включено подтверждение почты в Supabase, проверьте email.');
        navigate('/app');
      } else {
        const msg = await resetPassword(email.trim());
        notify(msg, 'info');
        setMode('login');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка авторизации.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2A1E26] px-4 py-8 flex flex-col items-center justify-center">
      <div className="max-w-md w-full space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-[#6C5863] hover:text-[#2A1E26]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>На главную LOVIO</span>
        </Link>

        {!isSupabaseMode && <SupabaseSetupNotice />}

        <div className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#2A1E26]">
              {mode === 'login'
                ? 'Вход в LOVIO'
                : mode === 'register'
                  ? 'Создать аккаунт пары'
                  : 'Сброс пароля'}
            </h1>
            <p className="text-xs text-[#6C5863] mt-1">
              Необязательная регистрация через Supabase Auth · открытки можно создавать и без входа.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 bg-[#FAF6F4] p-1 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 rounded-lg ${mode === 'login' ? 'bg-white text-[#A6425D] shadow-sm' : 'text-[#6C5863]'}`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 rounded-lg ${mode === 'register' ? 'bg-white text-[#A6425D] shadow-sm' : 'text-[#6C5863]'}`}
            >
              Регистрация
            </button>
            <button
              type="button"
              onClick={() => setMode('reset')}
              className={`py-2 rounded-lg ${mode === 'reset' ? 'bg-white text-[#A6425D] shadow-sm' : 'text-[#6C5863]'}`}
            >
              Пароль
            </button>
          </div>

          {user ? (
            <div className="space-y-3 text-sm">
              <p>Вы уже вошли как <strong>{user.name}</strong> ({user.email}).</p>
              <Link
                to="/app"
                className="block text-center w-full py-2.5 rounded-xl bg-[#A6425D] text-white font-medium"
              >
                Перейти в кабинет
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">Ваше имя</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    maxLength={80}
                    placeholder="Например, Алина"
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C7782] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-[#2A1E26]/15 pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">Пароль</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#8C7782] absolute left-3.5 top-3" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="Минимум 6 символов"
                      className="w-full rounded-xl border border-[#2A1E26]/15 pl-10 pr-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 text-xs text-[#6C5863] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    required
                    className="mt-0.5 accent-[#A6425D]"
                  />
                  <span>
                    Я соглашаюсь на хранение профиля, открыток и приватного альбома в базе данных Supabase.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseMode}
                className="w-full py-3 rounded-xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] disabled:opacity-50 min-h-[44px]"
              >
                {submitting
                  ? 'Выполняется…'
                  : mode === 'login'
                    ? 'Войти'
                    : mode === 'register'
                      ? 'Создать аккаунт'
                      : 'Отправить письмо'}
              </button>

              {!isSupabaseMode && (
                <button
                  type="button"
                  onClick={async () => {
                    await enterDemoMode();
                    navigate('/app');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#EFEBF8] text-[#645294] text-sm font-medium min-h-[44px]"
                >
                  <Play className="w-4 h-4" />
                  <span>Открыть ознакомительный Demo Mode</span>
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
