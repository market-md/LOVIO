import { AnimatePresence, motion } from 'motion/react';
import { Database, ExternalLink, Play, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function SupabaseSetupNotice({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { isSupabaseMode, isDemoMode, setupModalOpen, setSetupModalOpen, enterDemoMode } = useAuth();

  if (isSupabaseMode) return null;

  return (
    <>
      {!compact && (
        <div className="bg-[#FFF8FA] border border-[#C85C78]/25 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F8E9EE] text-[#A6425D] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#2A1E26]">
                {isDemoMode
                  ? 'Вы в ознакомительном Demo Mode (только в памяти вкладки)'
                  : 'Supabase ещё не подключён к этому окружению'}
              </h3>
              <p className="text-xs sm:text-sm text-[#6C5863] mt-0.5 leading-relaxed">
                {isDemoMode
                  ? 'Данные предзаполнены для проверки интерфейса. Облачное сохранение, регистрация и постоянные ссылки заработают после указания VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.'
                  : 'Для реального сохранения открыток, приватных фото и аккаунтов добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env или откройте ознакомительный Demo Mode.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isDemoMode && (
              <button
                type="button"
                onClick={() => enterDemoMode()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A6425D] text-white text-xs sm:text-sm font-medium hover:bg-[#8E354D] transition-colors whitespace-nowrap min-h-[40px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Открыть Demo Mode</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#2A1E26]/15 bg-white text-[#2A1E26] text-xs sm:text-sm font-medium hover:bg-[#F9F5F2] transition-colors whitespace-nowrap min-h-[40px]"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Инструкция Supabase</span>
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {setupModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-[#2A1E26]/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#2A1E26]">
                    Подключение Supabase к LOVIO
                  </h2>
                  <p className="text-xs text-[#6C5863] mt-1">
                    Статический фронтенд на GitHub Pages · Backend-as-a-Service в Supabase
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(false)}
                  aria-label="Закрыть окно настройки"
                  className="p-2 rounded-xl text-[#6C5863] hover:bg-[#F9F5F2] min-w-[40px] min-h-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <ol className="space-y-3 text-sm text-[#3F2E39] leading-relaxed list-decimal pl-5">
                <li>
                  Создайте проект в{' '}
                  <a
                    href="https://supabase.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#A6425D] underline inline-flex items-center gap-1"
                  >
                    Supabase Dashboard <ExternalLink className="w-3 h-3" />
                  </a>
                  .
                </li>
                <li>
                  Выполните SQL-миграции из{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    supabase/migrations/0001_lovio_schema.sql
                  </code>{' '}
                  и{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    0002_lovio_rls_and_storage.sql
                  </code>{' '}
                  в SQL Editor.
                </li>
                <li>
                  Задеплойте Edge Functions:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    guest-surprises
                  </code>
                  ,{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    public-surprise
                  </code>
                  ,{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    couple-invites
                  </code>
                  ,{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">
                    admin-actions
                  </code>
                  .
                </li>
                <li>
                  Скопируйте <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">.env.example</code> в{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">.env</code> и укажите{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">VITE_SUPABASE_URL</code> и{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#F9F5F2] text-xs">VITE_SUPABASE_ANON_KEY</code> (только публичный anon-ключ!).
                </li>
              </ol>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#2A1E26]/10">
                {!isDemoMode && (
                  <button
                    type="button"
                    onClick={() => enterDemoMode()}
                    className="px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] transition-colors min-h-[44px]"
                  >
                    Включить Demo Mode (без сохранения в облако)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium hover:bg-[#3F2E39] transition-colors min-h-[44px]"
                >
                  Понятно
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
