import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Heart,
  Lock,
  MailOpen,
  PackageOpen,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LOVIO_MEDIA } from '../assets/media';
import { ambientPlayer } from '../lib/sound';
import type { PublicSurpriseResponse, Surprise, SurpriseTheme } from '../types/lovio';
import { ParticleEffect } from './ParticleEffect';

const THEME_STYLES: Record<
  SurpriseTheme,
  {
    bg: string;
    card: string;
    envelope: string;
    flap: string;
    accent: string;
    text: string;
    muted: string;
    border: string;
  }
> = {
  blush: {
    bg: 'bg-gradient-to-b from-[#FDFBF9] via-[#FDF4F7] to-[#F8E9EE]',
    card: 'bg-[#FFFDFB]',
    envelope: 'bg-[#F6DCE4]',
    flap: 'bg-[#EBC5D1]',
    accent: 'bg-[#A6425D] text-white',
    text: 'text-[#2A1E26]',
    muted: 'text-[#6C5863]',
    border: 'border-[#C85C78]/20',
  },
  lavender: {
    bg: 'bg-gradient-to-b from-[#FDFBF9] via-[#F5F2FB] to-[#EFEBF8]',
    card: 'bg-[#FDFCFE]',
    envelope: 'bg-[#E6DFF5]',
    flap: 'bg-[#D7CCF0]',
    accent: 'bg-[#645294] text-white',
    text: 'text-[#241E30]',
    muted: 'text-[#655B7A]',
    border: 'border-[#7A69A6]/20',
  },
  ivory: {
    bg: 'bg-gradient-to-b from-[#FDFBF9] via-[#FAF6F0] to-[#F4ECE1]',
    card: 'bg-[#FFFDF9]',
    envelope: 'bg-[#EFE5D8]',
    flap: 'bg-[#E3D4C1]',
    accent: 'bg-[#7A5944] text-white',
    text: 'text-[#2D221B]',
    muted: 'text-[#6F5E53]',
    border: 'border-[#7A5944]/20',
  },
  velvet: {
    bg: 'bg-gradient-to-b from-[#2A1E26] via-[#352430] to-[#231820]',
    card: 'bg-[#FFFDFB]',
    envelope: 'bg-[#4D3042]',
    flap: 'bg-[#5E3B51]',
    accent: 'bg-[#C85C78] text-white',
    text: 'text-[#FDFBF9]',
    muted: 'text-[#DFCDD6]',
    border: 'border-[#C85C78]/30',
  },
};

function formatCountdown(targetIso: string, nowMs: number) {
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs, reached: diff === 0 };
}

export function EnvelopeViewer({
  data,
  onOpenSecretNote,
  previewUnlocked = false,
}: {
  data: PublicSurpriseResponse;
  onOpenSecretNote?: (noteId: string) => Promise<void>;
  previewUnlocked?: boolean;
}) {
  const { surprise, locked, unlockAt, serverNow } = data;
  const styles = THEME_STYLES[surprise.theme || 'blush'];

  const [stage, setStage] = useState<'sealed' | 'opening' | 'opened'>(
    previewUnlocked ? 'opened' : 'sealed'
  );
  const [musicOn, setMusicOn] = useState(false);
  const [reasonIdx, setReasonIdx] = useState(0);
  const [openedNoteIds, setOpenedNoteIds] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => new Date(serverNow).getTime());

  useEffect(() => {
    if (!locked) return;
    const timer = window.setInterval(() => {
      setNowMs((prev) => prev + 1000);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [locked]);

  useEffect(() => {
    return () => {
      ambientPlayer.stop();
    };
  }, []);

  const handleOpenEnvelope = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    if (surprise.music && surprise.music !== 'none') {
      ambientPlayer.start(surprise.music);
      setMusicOn(true);
    }
    window.setTimeout(() => {
      setStage('opened');
    }, 750);
  };

  const toggleMusic = () => {
    if (!surprise.music || surprise.music === 'none') return;
    if (musicOn) {
      ambientPlayer.stop();
      setMusicOn(false);
    } else {
      ambientPlayer.start(surprise.music);
      setMusicOn(true);
    }
  };

  const handleOpenBoxNote = async (noteId: string) => {
    setOpenedNoteIds((prev) => ({ ...prev, [noteId]: true }));
    if (onOpenSecretNote) {
      await onOpenSecretNote(noteId).catch(() => {});
    }
  };

  if (locked && unlockAt) {
    const cd = formatCountdown(unlockAt, nowMs);
    return (
      <div className={`min-h-[82vh] rounded-3xl ${styles.bg} px-4 py-12 flex items-center justify-center`}>
        <div className="max-w-lg w-full bg-white/95 backdrop-blur-md rounded-3xl border border-[#2A1E26]/10 shadow-xl p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#F8E9EE] text-[#A6425D] mx-auto flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6C5863]">
              Письмо в будущее · для {surprise.recipientName}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
              {surprise.title}
            </h1>
            <p className="text-sm text-[#6C5863]">
              Отправитель {surprise.senderName} запечатал(а) это послание до наступления точного времени на сервере.
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-2">
            {[
              { label: 'Дней', val: cd.days },
              { label: 'Часов', val: cd.hours },
              { label: 'Минут', val: cd.mins },
              { label: 'Секунд', val: cd.secs },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-[#FDFBF9] border border-[#2A1E26]/8 py-3 px-2"
              >
                <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-[#A6425D]">
                  {String(item.val).padStart(2, '0')}
                </p>
                <p className="text-[11px] text-[#6C5863] mt-1">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-[#6C5863]">
            <Clock className="w-4 h-4 text-[#A6425D]" />
            <span>
              Откроется:{' '}
              {new Date(unlockAt).toLocaleString('ru-RU', {
                dateStyle: 'long',
                timeStyle: 'short',
              })}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const reasons = surprise.reasons || [];
  const secretNotes = surprise.secretNotes || [];
  const photos = surprise.photos || [];
  const blocks = surprise.blocks || [];

  return (
    <div className={`relative min-h-[82vh] rounded-3xl ${styles.bg} px-4 sm:px-8 py-10 sm:py-14 overflow-hidden`}>
      {stage === 'opened' && <ParticleEffect effect={surprise.animation || 'none'} />}

      {/* Sound control when opened */}
      {stage === 'opened' && surprise.music && surprise.music !== 'none' && (
        <div className="relative z-20 max-w-2xl mx-auto flex justify-end mb-4">
          <button
            type="button"
            onClick={toggleMusic}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 border border-[#2A1E26]/10 text-xs font-medium text-[#2A1E26] shadow-sm hover:bg-white transition-colors"
          >
            {musicOn ? <Volume2 className="w-4 h-4 text-[#A6425D]" /> : <VolumeX className="w-4 h-4" />}
            <span>{musicOn ? 'Музыка играет' : 'Включить мелодию'}</span>
          </button>
        </div>
      )}

      <div className="relative z-20 max-w-2xl mx-auto">
        <AnimatePresence mode="wait">
          {stage !== 'opened' ? (
            /* SEALED / OPENING ENVELOPE: Content strictly hidden until opened! */
            <motion.div
              key="envelope"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -12 }}
              transition={{ duration: 0.45 }}
              className="py-10 flex flex-col items-center text-center"
            >
              <p className={`text-sm font-medium mb-6 ${styles.muted}`}>
                Личное послание · для {surprise.recipientName}
              </p>

              <div className="relative w-full max-w-md aspect-[4/3] perspective-1200">
                <motion.div
                  animate={stage === 'opening' ? { scale: 1.03 } : { scale: 1 }}
                  className={`relative w-full h-full rounded-3xl ${styles.envelope} border ${styles.border} shadow-2xl overflow-hidden flex flex-col items-center justify-center p-6`}
                >
                  {/* Animated Top Flap */}
                  <motion.div
                    initial={{ rotateX: 0 }}
                    animate={stage === 'opening' ? { rotateX: 165, opacity: 0.35 } : { rotateX: 0 }}
                    transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformOrigin: 'top center' }}
                    className={`absolute top-0 left-0 right-0 h-1/2 ${styles.flap} border-b ${styles.border} rounded-b-[48px] shadow-sm`}
                  />

                  {/* Wax Seal & Address */}
                  <div className="relative z-10 flex flex-col items-center gap-4 mt-8">
                    <motion.div
                      animate={stage === 'opening' ? { scale: 1.25, opacity: 0 } : { scale: 1, opacity: 1 }}
                      transition={{ duration: 0.35 }}
                      className="w-16 h-16 rounded-full bg-[#A6425D] text-white shadow-lg flex items-center justify-center ring-4 ring-white/50"
                    >
                      <Heart className="w-7 h-7 fill-current" />
                    </motion.div>

                    <div>
                      <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1E26]">
                        Для: {surprise.recipientName}
                      </p>
                      <p className="text-xs text-[#6C5863] mt-1">
                        От: {surprise.senderName}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>

              <button
                type="button"
                onClick={handleOpenEnvelope}
                disabled={stage === 'opening'}
                className={`mt-8 inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm sm:text-base font-medium shadow-lg hover:opacity-95 active:scale-[0.98] transition-all min-h-[48px] ${styles.accent}`}
              >
                <MailOpen className="w-5 h-5" />
                <span>{stage === 'opening' ? 'Открываем конверт…' : 'Открыть конверт'}</span>
              </button>
            </motion.div>
          ) : (
            /* OPENED LETTER / SURPRISE CONTENT */
            <motion.article
              key="letter-content"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className={`${styles.card} rounded-3xl border ${styles.border} shadow-2xl p-6 sm:p-10 text-[#2A1E26] space-y-8 lovio-paper-texture`}
            >
              <header className="text-center space-y-2 border-b border-[#2A1E26]/8 pb-6">
                <p className="text-xs text-[#6C5863]">
                  Для {surprise.recipientName} · от {surprise.senderName}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
                  {surprise.title}
                </h1>
              </header>

              {/* Photos */}
              {photos.length > 0 && (
                <div className={`grid gap-4 ${photos.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {photos.map((url, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl overflow-hidden border border-[#2A1E26]/8 bg-[#F9F5F2] aspect-[4/3]"
                    >
                      <img
                        src={url}
                        alt={`Фотография открытки ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Letter Message */}
              {surprise.message && (
                <div className="text-base sm:text-lg leading-relaxed text-[#35262F] whitespace-pre-line font-normal">
                  {surprise.message}
                </div>
              )}

              {/* Virtual Gift Showcase */}
              {surprise.type === 'virtual_gift' && (
                <div className="rounded-2xl bg-[#FDF7F9] border border-[#C85C78]/20 p-6 flex flex-col sm:flex-row items-center gap-6">
                  <img
                    src={LOVIO_MEDIA.giftBouquet}
                    alt="Виртуальный подарок LOVIO"
                    referrerPolicy="no-referrer"
                    className="w-32 h-32 rounded-2xl object-cover shrink-0 border border-[#2A1E26]/10"
                  />
                  <div className="space-y-2 text-center sm:text-left">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#A6425D]">
                      <Gift className="w-4 h-4" />
                      <span>
                        {surprise.giftKind === 'star'
                          ? 'Именная звезда на небе'
                          : surprise.giftKind === 'plush'
                            ? 'Тёплый плюшевый талисман'
                            : surprise.giftKind === 'polaroid'
                              ? 'Памятный полароид'
                              : surprise.giftKind === 'heart_locket'
                                ? 'Медальон с секретом'
                                : 'Авторский букет пионов'}
                      </span>
                    </div>
                    {surprise.giftMeta && (
                      <p className="text-sm text-[#5A4852] leading-relaxed">{surprise.giftMeta}</p>
                    )}
                  </div>
                </div>
              )}

              {/* 100 Reasons Flipbook */}
              {surprise.type === 'reasons_book' && reasons.length > 0 && (
                <div className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-6 space-y-5">
                  <div className="flex items-center justify-between text-xs text-[#6C5863]">
                    <span>Книга причин любви</span>
                    <span className="tabular-nums font-medium">
                      {reasonIdx + 1} / {reasons.length}
                    </span>
                  </div>
                  <p className="font-display text-2xl sm:text-3xl text-[#2A1E26] text-center py-4 leading-snug">
                    «{reasons[reasonIdx]}»
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setReasonIdx((i) => (i - 1 + reasons.length) % reasons.length)}
                      className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-white border border-[#2A1E26]/10 flex items-center justify-center hover:bg-[#F8E9EE] transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReasonIdx((i) => (i + 1) % reasons.length)}
                      className="min-w-[44px] min-h-[44px] px-5 rounded-xl bg-[#A6425D] text-white text-sm font-medium flex items-center gap-2 hover:bg-[#8E354D] transition-colors"
                    >
                      <span>Следующая</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Secret Box Notes */}
              {surprise.type === 'secret_box' && secretNotes.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#6C5863]">
                    Нажмите на конвертик, чтобы прочитать скрытое послание:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {secretNotes.map((note) => {
                      const isOpened = Boolean(note.opened || openedNoteIds[note.id]);
                      return (
                        <button
                          key={note.id}
                          type="button"
                          onClick={() => handleOpenBoxNote(note.id)}
                          className={`text-left rounded-2xl p-5 border transition-all ${
                            isOpened
                              ? 'bg-[#FDF6F8] border-[#C85C78]/30'
                              : 'bg-white border-[#2A1E26]/10 hover:border-[#A6425D]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-sm font-semibold text-[#2A1E26]">{note.label}</span>
                            <PackageOpen
                              className={`w-4 h-4 shrink-0 ${
                                isOpened ? 'text-[#A6425D]' : 'text-[#8C7782]'
                              }`}
                            />
                          </div>
                          {isOpened ? (
                            <p className="text-sm text-[#4A3842] leading-relaxed">{note.message}</p>
                          ) : (
                            <p className="text-xs text-[#7D6974]">Нажмите, чтобы открыть записку</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom Page Builder Blocks */}
              {surprise.type === 'custom_page' && blocks.length > 0 && (
                <div className="space-y-5">
                  {blocks.map((blk) => (
                    <div
                      key={blk.id}
                      className="rounded-2xl bg-[#FAF6F4] border border-[#2A1E26]/8 p-5 sm:p-6 space-y-2"
                    >
                      {blk.heading && (
                        <h3 className="font-display text-2xl font-semibold text-[#2A1E26]">
                          {blk.heading}
                        </h3>
                      )}
                      {blk.body && (
                        <p className="text-sm sm:text-base text-[#4A3842] leading-relaxed whitespace-pre-line">
                          {blk.body}
                        </p>
                      )}
                      {blk.type === 'countdown' && blk.targetDate && (
                        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A6425D] pt-1">
                          <Sparkles className="w-4 h-4" />
                          <span>Важная дата: {blk.targetDate}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <footer className="pt-6 border-t border-[#2A1E26]/8 flex items-center justify-between text-xs text-[#7D6974]">
                <span>С любовью от {surprise.senderName}</span>
                <span>LOVIO</span>
              </footer>
            </motion.article>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
