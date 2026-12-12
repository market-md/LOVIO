import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Lock, MapPin, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createMemory,
  deleteMemory,
  fetchMemories,
  fileToBoundedDataUrl,
} from '../lib/lovioService';
import type { MemoryItem } from '../types/lovio';

const TAGS = ['Все', 'Свидание', 'Путешествие', 'Дом', 'Момент'];

export default function MemoriesPage() {
  const { user, isDemoMode } = useAuth();
  const { notify, confirmAction } = useToast();

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTag, setFilterTag] = useState('Все');
  const [formOpen, setFormOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [tag, setTag] = useState('Свидание');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchMemories(user, isDemoMode)
      .then(setMemories)
      .catch((err) =>
        notify(err instanceof Error ? err.message : 'Ошибка загрузки альбома.', 'error')
      )
      .finally(() => setLoading(false));
  }, [user, isDemoMode]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToBoundedDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось обработать фото.', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !photoDataUrl) {
      notify('Выберите фотографию для воспоминания.', 'error');
      return;
    }
    setSaving(true);
    try {
      const created = await createMemory(
        { title, caption, date, location, tag, photoDataUrl },
        user,
        isDemoMode
      );
      setMemories((prev) => [created, ...prev]);
      setFormOpen(false);
      setTitle('');
      setCaption('');
      setLocation('');
      setPhotoDataUrl('');
      notify('Воспоминание сохранено в приватном альбоме.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось сохранить.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mem: MemoryItem) => {
    const ok = await confirmAction({
      title: 'Удалить воспоминание?',
      message: 'Фотография будет удалена из приватного хранилища.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteMemory(mem.id, mem.storagePath, isDemoMode);
      setMemories((prev) => prev.filter((m) => m.id !== mem.id));
      notify('Воспоминание удалено.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления.', 'error');
    }
  };

  const visible = filterTag === 'Все' ? memories : memories.filter((m) => m.tag === filterTag);

  return (
    <AppShell title="Наши воспоминания">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              Приватный альбом воспоминаний
            </h1>
            <p className="text-sm text-[#6C5863] mt-1 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#A6425D]" />
              <span>Фотографии защищены приватным бакетом Storage и загружаются по временным Signed URLs.</span>
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium min-h-[44px] self-start"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Добавить момент</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold">Приватный альбом доступен после входа</h2>
            <p className="text-sm text-[#6C5863]">
              Войдите или зарегистрируйтесь, чтобы хранить личные и совместные фото пары.
            </p>
            <Link
              to="/auth"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#2A1E26] text-white text-sm font-medium"
            >
              Войти в аккаунт
            </Link>
          </div>
        ) : (
          <>
            {formOpen && (
              <form
                onSubmit={handleCreate}
                className="bg-white rounded-3xl border border-[#2A1E26]/10 p-6 space-y-4"
              >
                <h2 className="font-display text-2xl font-semibold">Новое воспоминание</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    placeholder="Название момента"
                    className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Место (необязательно)"
                    className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
                  />
                  <select
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    className="rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm bg-white"
                  >
                    {TAGS.filter((t) => t !== 'Все').map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={3}
                  placeholder="История этого дня…"
                  className="w-full rounded-xl border border-[#2A1E26]/15 px-3.5 py-2.5 text-sm"
                />

                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#C85C78]/40 bg-[#FDF7F9] text-xs font-medium text-[#A6425D] cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>{photoDataUrl ? 'Фото выбрано (заменить)' : 'Выбрать фото (JPG/PNG/WEBP ≤ 5 МБ)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFile}
                      className="hidden"
                    />
                  </label>
                  {photoDataUrl && (
                    <img
                      src={photoDataUrl}
                      alt="Предпросмотр"
                      className="w-14 h-14 rounded-xl object-cover border border-[#2A1E26]/10"
                    />
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm text-[#6C5863]"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-[#A6425D] text-white text-sm font-medium"
                  >
                    {saving ? 'Загружаем…' : 'Сохранить в альбом'}
                  </button>
                </div>
              </form>
            )}

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2">
              {TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterTag(t)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    filterTag === t
                      ? 'bg-[#F8E9EE] text-[#A6425D]'
                      : 'bg-white border border-[#2A1E26]/10 text-[#5A4852]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#6C5863]">Загружаем фото…</div>
            ) : visible.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#2A1E26]/10 p-8 text-center text-sm text-[#6C5863]">
                В этом разделе пока нет воспоминаний.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visible.map((mem) => (
                  <article
                    key={mem.id}
                    className="bg-white rounded-3xl border border-[#2A1E26]/10 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#F9F5F2]">
                      {mem.photoUrl && (
                        <img
                          src={mem.photoUrl}
                          alt={mem.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#6C5863]">
                          <span>
                            {mem.tag} · {mem.date}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDelete(mem)}
                            aria-label="Удалить воспоминание"
                            className="text-[#A6425D] p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                          {mem.title}
                        </h3>
                        {mem.caption && (
                          <p className="text-xs sm:text-sm text-[#5A4852] leading-relaxed">
                            {mem.caption}
                          </p>
                        )}
                      </div>
                      {mem.location && (
                        <p className="inline-flex items-center gap-1 text-xs text-[#7D6974]">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{mem.location}</span>
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
