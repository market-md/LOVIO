import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { joinCoupleInvite, previewCoupleInvite } from '../lib/lovioService';

export default function InvitePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, refreshMe, isDemoMode } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    name: string;
    inviterName: string;
    spotsLeft: number;
  } | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    setLoading(true);
    previewCoupleInvite(code, isDemoMode)
      .then(setPreview)
      .catch((err) => setError(err instanceof Error ? err.message : 'Приглашение не найдено.'))
      .finally(() => setLoading(false));
  }, [code, isDemoMode]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      await joinCoupleInvite(code, isDemoMode);
      await refreshMe();
      notify('Вы присоединились к пространству пары!');
      navigate('/app/couple');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось присоединиться.', 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#2A1E26]/10 shadow-lg p-8 text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-[#F8E9EE] text-[#A6425D] mx-auto flex items-center justify-center">
          <HeartHandshake className="w-7 h-7" />
        </div>

        {loading ? (
          <p className="text-sm text-[#6C5863]">Проверяем приглашение…</p>
        ) : error || !preview ? (
          <>
            <h1 className="font-display text-3xl font-semibold text-[#2A1E26]">
              Приглашение недействительно
            </h1>
            <p className="text-sm text-[#6C5863]">{error}</p>
            <Link
              to="/"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              На главную
            </Link>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-xs text-[#6C5863]">Приглашение в LOVIO</p>
              <h1 className="font-display text-3xl font-semibold text-[#2A1E26]">
                {preview.inviterName} приглашает вас в пару
              </h1>
              <p className="text-sm text-[#6C5863]">
                Пространство «{preview.name}» · свободных мест: {preview.spotsLeft}
              </p>
            </div>

            {user ? (
              <button
                type="button"
                disabled={joining || preview.spotsLeft === 0}
                onClick={handleJoin}
                className="w-full py-3 rounded-xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] disabled:opacity-50 min-h-[44px]"
              >
                {joining ? 'Присоединяемся…' : 'Принять приглашение'}
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#6C5863]">
                  Войдите или зарегистрируйтесь, чтобы присоединиться к пространству партнёра.
                </p>
                <Link
                  to="/auth"
                  className="block w-full py-3 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
                >
                  Войти в LOVIO
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
