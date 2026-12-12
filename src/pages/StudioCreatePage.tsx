import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Eye,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { EnvelopeViewer } from '../components/EnvelopeViewer';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_100_REASONS, DEFAULT_TEMPLATES } from '../data/seed';
import {
  createSurprise,
  fetchTemplates,
  fileToBoundedDataUrl,
} from '../lib/lovioService';
import type {
  AnimationEffect,
  BuilderBlock,
  CardTemplateCategory,
  MusicMood,
  SurpriseCreateResult,
  SurpriseTheme,
  SurpriseType,
  TemplateConfig,
  VirtualGiftKind,
} from '../types/lovio';

export default function StudioCreatePage({ defaultType }: { defaultType: SurpriseType }) {
  const [searchParams] = useSearchParams();
  const { user, isDemoMode } = useAuth();
  const { notify } = useToast();

  const [type, setType] = useState<SurpriseType>(defaultType);
  const [templates, setTemplates] = useState<TemplateConfig[]>(DEFAULT_TEMPLATES);
  const initialCategory = (searchParams.get('category') as CardTemplateCategory) || 'love';
  const [category, setCategory] = useState<CardTemplateCategory>(initialCategory);

  const [title, setTitle] = useState(
    searchParams.get('title') || DEFAULT_TEMPLATES[0].defaultTitleRu
  );
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState(user?.name || '');
  const [message, setMessage] = useState(
    searchParams.get('message') || DEFAULT_TEMPLATES[0].defaultMessageRu
  );

  const [theme, setTheme] = useState<SurpriseTheme>('blush');
  const [animation, setAnimation] = useState<AnimationEffect>('petals');
  const [music, setMusic] = useState<MusicMood>('waltz');
  const [photos, setPhotos] = useState<string[]>([]);

  // Future letter
  const [unlockAtLocal, setUnlockAtLocal] = useState(() => {
    const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 16);
  });

  // 100 Reasons
  const [reasons, setReasons] = useState<string[]>(DEFAULT_100_REASONS.slice(0, 6));
  const [newReason, setNewReason] = useState('');

  // Secret Box
  const [secretNotes, setSecretNotes] = useState<Array<{ id: string; label: string; message: string }>>([
    { id: 'n1', label: 'Открой, когда скучаешь', message: 'Помни, что я всегда рядом мысленно и скоро обниму тебя.' },
    { id: 'n2', label: 'Открой, когда нужна улыбка', message: 'Ты делаешь каждый мой день светлее одним своим сообщением.' },
  ]);

  // Virtual Gift
  const [giftKind, setGiftKind] = useState<VirtualGiftKind>('bouquet');
  const [giftMeta, setGiftMeta] = useState('С любовью и нежностью — пусть этот жест согреет тебя сегодня.');

  // Custom Page Builder
  const [blocks, setBlocks] = useState<BuilderBlock[]>([
    { id: 'b1', type: 'hero', heading: 'Наша история', body: 'Несколько тёплых строк о том, с чего всё началось.' },
    { id: 'b2', type: 'quote', heading: 'Любимая фраза', body: 'С тобой даже обычный день звучит как праздник.' },
  ]);

  // Honeypot anti-spam field
  const [honeypot, setHoneypot] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<SurpriseCreateResult | null>(null);

  useEffect(() => {
    setType(defaultType);
    setCreatedResult(null);
  }, [defaultType]);

  useEffect(() => {
    if (user?.name && !senderName) setSenderName(user.name);
  }, [user?.name, senderName]);

  useEffect(() => {
    fetchTemplates(isDemoMode).then(setTemplates).catch(() => {});
  }, [isDemoMode]);

  const maxPhotos = user?.plan === 'premium' ? 10 : 2;

  const applyTemplate = (tpl: TemplateConfig) => {
    setCategory(tpl.id);
    setTitle(tpl.defaultTitleRu);
    setMessage(tpl.defaultMessageRu);
  };

  const handlePhotoAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (photos.length + files.length > maxPhotos) {
      notify(`Можно загрузить до ${maxPhotos} фотографий.`, 'error');
      return;
    }
    try {
      const encoded = await Promise.all(files.map(fileToBoundedDataUrl));
      setPhotos((prev) => [...prev, ...encoded].slice(0, maxPhotos));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка загрузки фото.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await createSurprise(
        {
          type,
          category,
          title: title.trim(),
          recipientName: recipientName.trim(),
          senderName: senderName.trim(),
          message: message.trim(),
          theme,
          animation,
          music,
          photos,
          unlockAt: type === 'future_letter' ? new Date(unlockAtLocal).toISOString() : undefined,
          reasons: type === 'reasons_book' ? reasons : undefined,
          secretNotes: type === 'secret_box' ? secretNotes : undefined,
          giftKind: type === 'virtual_gift' ? giftKind : undefined,
          giftMeta: type === 'virtual_gift' ? giftMeta : undefined,
          blocks: type === 'custom_page' ? blocks : undefined,
          honeypot,
        },
        user,
        isDemoMode
      );
      setCreatedResult(result);
      notify('Сюрприз создан! Ссылка готова к отправке.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось создать сюрприз.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fullPublicUrl = useMemo(() => {
    if (!createdResult) return '';
    return `${window.location.origin}${window.location.pathname}#${createdResult.publicUrl}`;
  }, [createdResult]);

  const fullManageUrl = useMemo(() => {
    if (!createdResult?.manageUrl) return '';
    return `${window.location.origin}${window.location.pathname}#${createdResult.manageUrl}`;
  }, [createdResult]);

  const copyText = (txt: string, label: string) => {
    navigator.clipboard.writeText(txt);
    notify(`${label} скопирована!`);
  };

  return (
    <AppShell title="Студия сюрпризов">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Студия сюрпризов LOVIO
            </h1>
            <p className="text-sm text-[#6C5863] mt-1">
              {user
                ? 'Создайте открытку или послание — оно сохранится в вашем аккаунте и по уникальной ссылке.'
                : 'Гостевой режим: создавайте открытку без регистрации и получите ссылку + секретный ключ управления.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#2A1E26]/15 bg-white text-sm font-medium hover:bg-[#F8E9EE]/40 transition-colors min-h-[44px] self-start"
          >
            <Eye className="w-4 h-4 text-[#A6425D]" />
            <span>{previewOpen ? 'Вернуться к редактору' : 'Предпросмотр конверта'}</span>
          </button>
        </div>

        {/* Type Switcher */}
        <div className="flex flex-wrap gap-2 bg-[#FAF6F4] p-1.5 rounded-2xl border border-[#2A1E26]/8">
          {(
            [
              { id: 'card', label: 'Открытка' },
              { id: 'future_letter', label: 'Письмо в будущее' },
              { id: 'reasons_book', label: '100 причин' },
              { id: 'secret_box', label: 'Коробочка секретов' },
              { id: 'virtual_gift', label: 'Подарок' },
              { id: 'custom_page', label: 'Конструктор' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setType(item.id);
                setCreatedResult(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                type === item.id
                  ? 'bg-white text-[#A6425D] shadow-sm'
                  : 'text-[#5A4852] hover:text-[#2A1E26]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {createdResult ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E8F5EE] text-[#2D6A4F] flex items-center justify-center">
                <Check className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1E26]">
                  Готово! Сюрприз запечатан
                </h2>
                <p className="text-xs sm:text-sm text-[#6C5863]">
                  Получатель увидит только конверт и кнопку открытия — содержимое скрыто до анимации.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-2">
                <p className="text-xs font-medium text-[#6C5863]">
                  Публичная ссылка для получателя (только просмотр):
                </p>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    readOnly
                    value={fullPublicUrl}
                    className="flex-1 rounded-xl bg-white border border-[#2A1E26]/10 px-3 py-2 text-xs font-mono text-[#2A1E26]"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(fullPublicUrl, 'Публичная ссылка')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#A6425D] text-white text-xs font-medium min-h-[40px]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Копировать</span>
                  </button>
                  <Link
                    to={createdResult.publicUrl}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#2A1E26]/15 bg-white text-xs font-medium min-h-[40px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Открыть</span>
                  </Link>
                </div>
              </div>

              {fullManageUrl && (
                <div className="rounded-2xl bg-[#FFF6F8] border border-[#C85C78]/30 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#A6425D]">
                    <KeyRound className="w-4 h-4" />
                    <span>Секретная ссылка управления (ТОЛЬКО ДЛЯ ВАС — не отправляйте получателю!):</span>
                  </div>
                  <p className="text-xs text-[#6C5863]">
                    Сохраните эту ссылку сейчас: она позволяет редактировать или удалить гостевую открытку (хранится на сервере только в виде SHA-256 хеша).
                  </p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      readOnly
                      value={fullManageUrl}
                      className="flex-1 rounded-xl bg-white border border-[#C85C78]/25 px-3 py-2 text-xs font-mono text-[#2A1E26]"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(fullManageUrl, 'Секретная ссылка управления')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A1E26] text-white text-xs font-medium min-h-[40px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Копировать ключ</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCreatedResult(null)}
              className="text-sm font-medium text-[#A6425D] hover:underline"
            >
              + Создать ещё один сюрприз
            </button>
          </div>
        ) : previewOpen ? (
          <EnvelopeViewer
            data={{
              locked: false,
              serverNow: new Date().toISOString(),
              surprise: {
                publicToken: 'preview',
                isGuest: !user,
                type,
                category,
                title: title || 'Предпросмотр открытки',
                recipientName: recipientName || 'Любимый человек',
                senderName: senderName || 'От всего сердца',
                message,
                theme,
                animation,
                music,
                photos,
                reasons: type === 'reasons_book' ? reasons : undefined,
                secretNotes: type === 'secret_box' ? secretNotes : undefined,
                giftKind: type === 'virtual_gift' ? giftKind : undefined,
                giftMeta: type === 'virtual_gift' ? giftMeta : undefined,
                blocks: type === 'custom_page' ? blocks : undefined,
                viewsCount: 0,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            }}
          />
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Hidden anti-spam honeypot */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            {/* Main Left Column */}
            <div className="lg:col-span-8 bg-white rounded-3xl border border-[#2A1E26]/10 p-6 sm:p-7 space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-2">
                  Шаблон настроения
                </label>
                <div className="flex flex-wrap gap-2">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        category === tpl.id
                          ? 'bg-[#F8E9EE] border-[#C85C78]/40 text-[#A6425D]'
                          : 'bg-[#FDFBF9] border-[#2A1E26]/10 text-[#5A4852] hover:bg-white'
                      }`}
                    >
                      {tpl.nameRu}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">
                    Кому (имя получателя)
                  </label>
                  <input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    required
                    maxLength={80}
                    placeholder="Например, Марк"
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-1">
                    От кого (ваше имя)
                  </label>
                  <input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                    maxLength={80}
                    placeholder="Например, Алина"
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                  />
                </div>
              </div>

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

              <div>
                <label className="block text-xs font-medium text-[#5A4852] mb-1">
                  Основное послание
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  maxLength={8000}
                  required={type === 'card' || type === 'future_letter'}
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A6425D]"
                />
              </div>

              {type === 'future_letter' && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-2">
                  <label className="block text-xs font-semibold text-[#2A1E26]">
                    Дата и время открытия (проверяется на сервере Supabase):
                  </label>
                  <input
                    type="datetime-local"
                    value={unlockAtLocal}
                    onChange={(e) => setUnlockAtLocal(e.target.value)}
                    required
                    className="rounded-xl border border-[#2A1E26]/15 bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              {type === 'reasons_book' && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2A1E26]">
                      Причины любви ({reasons.length} / 100)
                    </span>
                    <button
                      type="button"
                      onClick={() => setReasons(DEFAULT_100_REASONS)}
                      className="text-xs text-[#A6425D] hover:underline"
                    >
                      Заполнить 12 примерами
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newReason}
                      onChange={(e) => setNewReason(e.target.value)}
                      placeholder="Добавить причину…"
                      maxLength={240}
                      className="flex-1 rounded-xl border border-[#2A1E26]/15 bg-white px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newReason.trim()) return;
                        setReasons((prev) => [...prev, newReason.trim()].slice(0, 100));
                        setNewReason('');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#2A1E26] text-white text-xs font-medium"
                    >
                      Добавить
                    </button>
                  </div>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                    {reasons.map((r, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 text-xs border border-[#2A1E26]/8"
                      >
                        <span className="truncate">
                          {i + 1}. {r}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReasons((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-[#A6425D] p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {type === 'secret_box' && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2A1E26]">
                      Секретные записки в коробочке ({secretNotes.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSecretNotes((prev) => [
                          ...prev,
                          {
                            id: `n_${Date.now()}`,
                            label: 'Открой в особый момент',
                            message: 'Тёплое секретное послание специально для тебя.',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs text-[#A6425D] font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Добавить записку</span>
                    </button>
                  </div>
                  <div className="space-y-3">
                    {secretNotes.map((note, idx) => (
                      <div key={note.id} className="bg-white rounded-2xl p-3 border border-[#2A1E26]/8 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            value={note.label}
                            onChange={(e) => {
                              const copy = [...secretNotes];
                              copy[idx] = { ...note, label: e.target.value };
                              setSecretNotes(copy);
                            }}
                            placeholder="Заголовок конвертика"
                            className="flex-1 rounded-lg border border-[#2A1E26]/10 px-2.5 py-1.5 text-xs font-medium"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setSecretNotes((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#A6425D] p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <textarea
                          value={note.message}
                          onChange={(e) => {
                            const copy = [...secretNotes];
                            copy[idx] = { ...note, message: e.target.value };
                            setSecretNotes(copy);
                          }}
                          rows={2}
                          className="w-full rounded-lg border border-[#2A1E26]/10 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {type === 'virtual_gift' && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-3">
                  <label className="block text-xs font-semibold text-[#2A1E26]">
                    Выберите виртуальный подарок
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'bouquet', label: 'Букет пионов' },
                        { id: 'star', label: 'Именная звезда' },
                        { id: 'plush', label: 'Плюшевый талисман' },
                        { id: 'polaroid', label: 'Памятный полароид' },
                        { id: 'heart_locket', label: 'Медальон с секретом' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGiftKind(g.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs border ${
                          giftKind === g.id
                            ? 'bg-[#F8E9EE] border-[#C85C78]/40 text-[#A6425D] font-medium'
                            : 'bg-white border-[#2A1E26]/10'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <input
                    value={giftMeta}
                    onChange={(e) => setGiftMeta(e.target.value)}
                    placeholder="Посвящение или гравировка к подарку…"
                    maxLength={240}
                    className="w-full rounded-xl border border-[#2A1E26]/15 bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              {type === 'custom_page' && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2A1E26]">
                      Блоки персональной страницы ({blocks.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks((prev) => [
                          ...prev,
                          {
                            id: `blk_${Date.now()}`,
                            type: 'story',
                            heading: 'Новый момент',
                            body: 'Добавьте тёплую историю или цитату…',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs text-[#A6425D] font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Добавить блок</span>
                    </button>
                  </div>
                  {blocks.map((blk, i) => (
                    <div key={blk.id} className="bg-white rounded-2xl p-3 border border-[#2A1E26]/8 space-y-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={blk.type}
                          onChange={(e) => {
                            const next = [...blocks];
                            next[i] = { ...blk, type: e.target.value as BuilderBlock['type'] };
                            setBlocks(next);
                          }}
                          className="rounded-lg border border-[#2A1E26]/15 px-2 py-1 text-xs"
                        >
                          <option value="hero">Заголовок</option>
                          <option value="story">История</option>
                          <option value="quote">Цитата</option>
                          <option value="countdown">Дата</option>
                        </select>
                        <input
                          value={blk.heading || ''}
                          onChange={(e) => {
                            const next = [...blocks];
                            next[i] = { ...blk, heading: e.target.value };
                            setBlocks(next);
                          }}
                          placeholder="Название блока"
                          className="flex-1 rounded-lg border border-[#2A1E26]/10 px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setBlocks((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-[#A6425D] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        value={blk.body || ''}
                        onChange={(e) => {
                          const next = [...blocks];
                          next[i] = { ...blk, body: e.target.value };
                          setBlocks(next);
                        }}
                        rows={2}
                        className="w-full rounded-lg border border-[#2A1E26]/10 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Sidebar Options */}
            <div className="lg:col-span-4 space-y-5">
              <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-2">
                    Палитра конверта
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'blush', label: 'Нежный розовый' },
                        { id: 'lavender', label: 'Лаванда' },
                        { id: 'ivory', label: 'Молочный шёлк' },
                        { id: 'velvet', label: 'Вечерний бархат' },
                      ] as const
                    ).map((tItem) => (
                      <button
                        key={tItem.id}
                        type="button"
                        onClick={() => setTheme(tItem.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border text-left ${
                          theme === tItem.id
                            ? 'bg-[#F8E9EE] border-[#C85C78]/40 text-[#A6425D]'
                            : 'bg-[#FDFBF9] border-[#2A1E26]/10 text-[#5A4852]'
                        }`}
                      >
                        {tItem.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-2">
                    Анимация при открытии
                  </label>
                  <select
                    value={animation}
                    onChange={(e) => setAnimation(e.target.value as AnimationEffect)}
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm bg-white"
                  >
                    <option value="petals">Падающие лепестки</option>
                    <option value="hearts">Нежные сердечки</option>
                    <option value="stars">Звёздная пыль</option>
                    <option value="none">Без анимации</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5A4852] mb-2">
                    Фоновая мелодия
                  </label>
                  <select
                    value={music}
                    onChange={(e) => setMusic(e.target.value as MusicMood)}
                    className="w-full rounded-xl border border-[#2A1E26]/15 px-3 py-2 text-sm bg-white"
                  >
                    <option value="waltz">Нежный вальс</option>
                    <option value="lullaby">Колыбельная тишина</option>
                    <option value="twilight">Сумеречный аккорд</option>
                    <option value="none">Без звука</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#5A4852]">
                      Фотографии ({photos.length}/{maxPhotos})
                    </label>
                    <span className="text-[11px] text-[#7D6974]">JPG/PNG/WEBP ≤ 5 МБ</span>
                  </div>
                  <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#C85C78]/40 bg-[#FDF7F9] text-xs font-medium text-[#A6425D] cursor-pointer hover:bg-[#F8E9EE]/70 transition-colors">
                    <ImagePlus className="w-4 h-4" />
                    <span>Выбрать фото</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handlePhotoAdd}
                      className="hidden"
                    />
                  </label>
                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 mt-3">
                      {photos.map((src, idx) => (
                        <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-[#2A1E26]/10">
                          <img
                            src={src}
                            alt={`Загруженное фото ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Удалить фото"
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#2A1E26]/75 text-white flex items-center justify-center text-xs"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] transition-colors min-h-[48px] disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Запечатываем…' : 'Опубликовать и получить ссылку'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
