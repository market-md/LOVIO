import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, ExternalLink, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteGuestManage,
  fetchGuestManage,
  updateGuestManage,
} from '../lib/lovioService';
import type { Surprise } from '../types/lovio';

export default function GuestManagePage() {
  const { manageToken = '' } = useParams();
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();
  const { notify, confirmAction } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<Surprise | null>(null);
  const [title, setTitle] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchGuestManage(manageToken, isDemoMode);
        if (!active) return;
        setCard(res);
        setTitle(res.title);
        setRecipientName(res.recipientName);
        setSenderName(res.senderName);
        setMessage(res.message);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Ссылка недействительна.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [manageToken, isDemoMode]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card) return;
    setSaving(true);
    try {
      const updated = await updateGuestManage(
        manageToken,
        {
          type: card.type,
          category: card.category,
          title,
          recipientName,
          senderName,
          message,
          theme: card.theme,
          animation: card.animation,
          music: card.music,
          unlockAt: card.unlockAt,
          reasons: card.reasons,
          giftKind: card.giftKind,
          giftMeta: card.giftMeta,
          blocks: card.blocks,
        },
        isDemoMode
      );
      setCard(updated);
      notify('Изменения открытки сохранены.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось сохранить.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirmAction({
      title: 'Удалить открытку навсегда?',
      message: 'Публичная ссылка перестанет открываться, а все загруженные фотографии будут удалены.',
      confirmLabel: 'Удалить открытку',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteGuestManage(manageToken, isDemoMode);
      notify('Открытка удалена.');
      navigate('/');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления.', 'error');
    }
  };

  const copyPublicUrl = () => {
    if (!card) return;
    const full = `${window.location.origin}${window.location.pathname}#/card/${card.publicToken}`;
    navigator.clipboard.writeText(full);
    notify('Публичная ссылка скопирована.');
  };

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2A1E26]">
      <header className="max-w-3xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-[#6C5863] hover:text-[#2A1E26]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>На главную LOVIO</span>
        </Link>
        <span className="text-xs text-[#6C5863]">Секретное управление гостя</span>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
        {loading ? (
          <div className="py-16 text-center text-sm text-[#6C5863]">Проверяем токен управления…</div>
        ) : error || !card ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <h1 className="font-display text-3xl font-semibold">Ссылка недействительна</h1>
            <p className="text-sm text-[#6C5863]">{error}</p>
            <Link
              to="/create/card"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
            >
              Создать новую открытку
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2A1E26]/8 pb-5">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[#2A1E26]">
                  Управление гостевым сюрпризом
                </h1>
                <p className="text-xs text-[#6C5863] mt-1">
                  Просмотров: <span className="tabular-nums font-medium">{card.viewsCount}</span>
                  {card.expiresAt && (
                    <>
                      {' · '}Хранится до {new Date(card.expiresAt).toLocaleDateString('ru-RU')}
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyPublicUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8E9EE] text-[#A6425D] text-xs font-medium"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Публичная ссылка</span>
                </button>
                <Link
                  to={`/card/${card.publicToken}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A1E26]/15 text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Открыть</span>
                </Link>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Заголовок</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={180}
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">
                    Имя получателя
                  </label>
                  <input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    required
                    maxLength={80}
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">
                    Ваше имя
                  </label>
                  <input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                    maxLength={80}
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">Текст письма</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={6}
                  maxLength={8000}
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#2A1E26]/8">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#A6425D]/30 text-[#A6425D] text-sm font-medium hover:bg-[#F8E9EE] transition-colors min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Удалить открытку</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] transition-colors min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Сохраняем…' : 'Сохранить изменения'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
