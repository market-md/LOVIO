import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flag, Heart, MailPlus } from 'lucide-react';
import { EnvelopeViewer } from '../components/EnvelopeViewer';
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchPublicSurprise,
  openSecretNote,
  submitModerationReport,
} from '../lib/lovioService';
import type { PublicSurpriseResponse } from '../types/lovio';

export default function PublicCardPage() {
  const { token = '' } = useParams();
  const { user, isDemoMode, isSupabaseMode, enterDemoMode } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PublicSurpriseResponse | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchPublicSurprise(token, user?.id, isDemoMode);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Открытка не найдена.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, user?.id, isDemoMode]);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setReporting(true);
    try {
      await submitModerationReport(token, reportReason.trim(), isDemoMode);
      notify('Жалоба отправлена модераторам.');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось отправить жалобу.', 'error');
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2A1E26]">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="font-display text-2xl font-semibold text-[#2A1E26]">
          LOVIO
        </Link>
        <div className="flex items-center gap-3">
          {data && (
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-[#6C5863] hover:text-[#A6425D] px-3 py-2 rounded-xl"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Пожаловаться</span>
            </button>
          )}
          <Link
            to="/create/card"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A6425D] text-white text-xs sm:text-sm font-medium hover:bg-[#8E354D] transition-colors"
          >
            <MailPlus className="w-4 h-4" />
            <span>Создать ответную</span>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-14 space-y-6">
        {!isSupabaseMode && <SupabaseSetupNotice />}

        {reportOpen && (
          <form
            onSubmit={handleReport}
            className="bg-white rounded-2xl border border-[#2A1E26]/10 p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-[#2A1E26]">Сообщить о нарушении</h2>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={2}
              required
              placeholder="Опишите причину жалобы…"
              className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm focus:outline-none focus:border-[#A6425D]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-3 py-2 rounded-xl text-xs text-[#6C5863]"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={reporting}
                className="px-4 py-2 rounded-xl bg-[#A6425D] text-white text-xs font-medium"
              >
                {reporting ? 'Отправка…' : 'Отправить жалобу'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm text-[#6C5863]">
            <Heart className="w-8 h-8 text-[#C85C78] animate-pulse" />
            <span>Загружаем ваш конверт…</span>
          </div>
        ) : error || !data ? (
          <div className="max-w-lg mx-auto bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#2A1E26]">
              Открытка недоступна
            </h1>
            <p className="text-sm text-[#6C5863] leading-relaxed">
              {error || 'Сюрприз не найден или был удалён.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {!isSupabaseMode && !isDemoMode && token.startsWith('demo-') && (
                <button
                  type="button"
                  onClick={() => enterDemoMode()}
                  className="px-5 py-2.5 rounded-xl bg-[#EFEBF8] text-[#645294] text-sm font-medium"
                >
                  Включить Demo Mode для просмотра
                </button>
              )}
              <Link
                to="/create/card"
                className="px-5 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
              >
                Создать свою открытку
              </Link>
            </div>
          </div>
        ) : (
          <EnvelopeViewer
            data={data}
            onOpenSecretNote={(noteId) => openSecretNote(token, noteId, isDemoMode)}
          />
        )}
      </main>
    </div>
  );
}
