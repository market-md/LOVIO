import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, Gamepad2, Plus, Send, Trophy } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createGameSession,
  fetchGameByCode,
  fetchMyGames,
  submitGameAnswers,
} from '../lib/lovioService';
import type { CoupleGameSession } from '../types/lovio';

export default function GamesPage() {
  const { code } = useParams();
  const { user, isDemoMode } = useAuth();
  const { notify } = useToast();

  const [games, setGames] = useState<CoupleGameSession[]>([]);
  const [activeGame, setActiveGame] = useState<CoupleGameSession | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [partnerName, setPartnerName] = useState(user?.name || '');
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Create new game form
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<CoupleGameSession['mode']>('know_me');
  const [title, setTitle] = useState('Насколько хорошо ты меня знаешь?');
  const [creatorName, setCreatorName] = useState(user?.name || '');
  const [qPrompt, setQPrompt] = useState('Какой напиток я выбираю первым делом утром?');
  const [qOptions, setQOptions] = useState('Флэт уайт, Матча латте, Какао');
  const [qAuthorAns, setQAuthorAns] = useState('Флэт уайт');
  const [questions, setQuestions] = useState<
    Array<{ prompt: string; options?: string[]; authorAnswer?: string }>
  >([
    {
      prompt: 'Какой напиток я выбираю первым делом утром?',
      options: ['Флэт уайт', 'Матча латте', 'Какао'],
      authorAnswer: 'Флэт уайт',
    },
    {
      prompt: 'Идеальный вечер пятницы для нас двоих?',
      options: ['Кино под пледом', 'Прогулка по городу', 'Ужин при свечах'],
      authorAnswer: 'Кино под пледом',
    },
  ]);

  useEffect(() => {
    fetchMyGames(isDemoMode).then(setGames).catch(() => {});
  }, [isDemoMode]);

  useEffect(() => {
    if (!code) {
      setActiveGame(null);
      return;
    }
    fetchGameByCode(code, isDemoMode)
      .then((g) => {
        setActiveGame(g);
        setAnswers({});
      })
      .catch((err) =>
        notify(err instanceof Error ? err.message : 'Игра не найдена.', 'error')
      );
  }, [code, isDemoMode]);

  const handleAddQuestion = () => {
    if (!qPrompt.trim()) return;
    const opts = qOptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setQuestions((prev) => [
      ...prev,
      {
        prompt: qPrompt.trim(),
        options: opts.length > 0 ? opts : undefined,
        authorAnswer: qAuthorAns.trim() || undefined,
      },
    ]);
    setQPrompt('');
    setQOptions('');
    setQAuthorAns('');
  };

  const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createGameSession(
        {
          mode,
          title,
          creatorName: creatorName || 'Партнёр',
          questions,
        },
        isDemoMode
      );
      setGames((prev) => [res.game, ...prev]);
      setActiveGame(res.game);
      setCreating(false);
      notify(`Игра создана! Код для партнёра: ${res.game.code}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось создать игру.', 'error');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      const g = await fetchGameByCode(joinCode.trim(), isDemoMode);
      setActiveGame(g);
      setAnswers({});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Игра не найдена.', 'error');
    }
  };

  const handleSubmitAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame) return;
    try {
      const updated = await submitGameAnswers(
        activeGame.code,
        partnerName || 'Партнёр',
        answers,
        isDemoMode
      );
      setActiveGame(updated);
      notify(`Игра завершена! Совпадение: ${updated.score}%`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось отправить ответы.', 'error');
    }
  };

  const copyGameLink = (gameCode: string) => {
    const url = `${window.location.origin}${window.location.pathname}#/game/${gameCode}`;
    navigator.clipboard.writeText(url);
    notify('Ссылка на игру скопирована.');
  };

  return (
    <AppShell title="Игры для двоих">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Романтические игры для двоих
            </h1>
            <p className="text-sm text-[#6C5863] mt-1">
              Создайте игру, отправьте код партнёру и узнайте, насколько вы совпадаете в мелочах.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreating((v) => !v);
              setActiveGame(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[44px] self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Закрыть конструктор' : 'Создать игру'}</span>
          </button>
        </div>

        {/* Join by code bar */}
        <form
          onSubmit={handleJoinByCode}
          className="bg-white rounded-2xl border border-[#2A1E26]/10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Введите код игры (например, LOVIO-24)"
            className="flex-1 rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm uppercase"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium min-h-[44px]"
          >
            Открыть игру
          </button>
        </form>

        {creating && (
          <form
            onSubmit={handleCreateGame}
            className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold">Новая игра для партнёра</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as CoupleGameSession['mode'])}
                className="rounded-xl border border-[#2A1E26]/15 px-3 py-2.5 text-sm bg-white"
              >
                <option value="know_me">Насколько хорошо знаешь меня</option>
                <option value="truth_or_dare">Правда или действие</option>
                <option value="romantic_qa">Романтические вопросы</option>
                <option value="guess_partner">Угадай выбор партнёра</option>
                <option value="random_task">Романтический квест</option>
              </select>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Название игры"
                className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
              />
              <input
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                required
                placeholder="Ваше имя"
                className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#2A1E26]">
                Вопросы в игре ({questions.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Текст вопроса"
                  className="rounded-xl border border-[#2A1E26]/15 bg-white px-3 py-2 text-xs"
                />
                <input
                  value={qOptions}
                  onChange={(e) => setQOptions(e.target.value)}
                  placeholder="Варианты через запятую"
                  className="rounded-xl border border-[#2A1E26]/15 bg-white px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    value={qAuthorAns}
                    onChange={(e) => setQAuthorAns(e.target.value)}
                    placeholder="Ваш ответ"
                    className="flex-1 rounded-xl border border-[#2A1E26]/15 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="px-3 py-2 rounded-xl bg-[#2A1E26] text-white text-xs"
                  >
                    +
                  </button>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-[#5A4852]">
                {questions.map((q, i) => (
                  <li key={i} className="bg-white rounded-xl px-3 py-2 border border-[#2A1E26]/8">
                    {i + 1}. {q.prompt} {q.authorAnswer ? `(ответ: ${q.authorAnswer})` : ''}
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[44px]"
            >
              <Send className="w-4 h-4" />
              <span>Создать игру и получить код</span>
            </button>
          </form>
        )}

        {activeGame && (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2A1E26]/8 pb-4">
              <div>
                <p className="text-xs text-[#6C5863]">
                  Создатель: {activeGame.creatorName} · Код:{' '}
                  <span className="font-mono font-semibold text-[#A6425D]">{activeGame.code}</span>
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#2A1E26]">
                  {activeGame.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => copyGameLink(activeGame.code)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8E9EE] text-[#A6425D] text-xs font-medium self-start"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Скопировать ссылку</span>
              </button>
            </div>

            {activeGame.status === 'completed' ? (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#FDF7F9] border border-[#C85C78]/25 p-6 text-center space-y-2">
                  <Trophy className="w-8 h-8 text-[#A6425D] mx-auto" />
                  <p className="text-3xl font-semibold tabular-nums text-[#A6425D]">
                    {activeGame.score ?? 100}% совпадение
                  </p>
                  <p className="text-sm text-[#6C5863]">
                    {activeGame.partnerName} ответил(а) на вопросы от {activeGame.creatorName}
                  </p>
                </div>
                <div className="space-y-3">
                  {activeGame.questions.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-[#FAF6F4] p-4 border border-[#2A1E26]/8 space-y-1 text-sm"
                    >
                      <p className="font-medium text-[#2A1E26]">{q.prompt}</p>
                      <p className="text-xs text-[#6C5863]">
                        Ответ автора: <strong>{q.authorAnswer || '—'}</strong> · Ответ партнёра:{' '}
                        <strong>{q.partnerAnswer || '—'}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitAnswers} className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">Ваше имя</label>
                  <input
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    required
                    placeholder="Как вас подписать?"
                    className="max-w-xs w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2 text-sm"
                  />
                </div>

                {activeGame.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-5 space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#2A1E26]">
                      {idx + 1}. {q.prompt}
                    </p>
                    {q.options && q.options.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {q.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                              answers[q.id] === opt
                                ? 'bg-[#A6425D] border-[#A6425D] text-white'
                                : 'bg-white border-[#2A1E26]/15 text-[#2A1E26]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        required
                        placeholder="Ваш ответ…"
                        className="w-full rounded-xl border border-[#2A1E26]/15 bg-white px-3.5 py-2 text-sm"
                      />
                    )}
                  </div>
                ))}

                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[44px]"
                >
                  Завершить и узнать результат
                </button>
              </form>
            )}
          </div>
        )}

        {/* Saved Games List */}
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#2A1E26]">Доступные игры</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {games.map((g) => (
              <div
                key={g.id}
                className="bg-white rounded-2xl border border-[#2A1E26]/10 p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#6C5863] font-mono">{g.code}</p>
                  <h3 className="text-base font-semibold text-[#2A1E26] truncate">{g.title}</h3>
                  <p className="text-xs text-[#6C5863] mt-0.5">
                    От {g.creatorName} · {g.status === 'completed' ? `Итог ${g.score}%` : 'Ждёт ответов'}
                  </p>
                </div>
                <Link
                  to={`/game/${g.code}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8E9EE] text-[#A6425D] text-xs font-medium shrink-0"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>Играть</span>
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
