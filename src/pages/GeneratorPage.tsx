import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Send } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { SURPRISE_IDEA_BANK } from '../data/seed';

type IdeaCategory = keyof typeof SURPRISE_IDEA_BANK;

const LABELS: Record<IdeaCategory, string> = {
  dates: 'Идея для свидания',
  messages: 'Тёплое сообщение',
  quests: 'Романтическое задание',
  compliments: 'Искренний комплимент',
};

export default function GeneratorPage() {
  const [category, setCategory] = useState<IdeaCategory>('quests');
  const [index, setIndex] = useState(0);

  const items = SURPRISE_IDEA_BANK[category];
  const current = items[index % items.length];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % items.length);
  };

  return (
    <AppShell title="Генератор идей">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1E26]">
            Генератор романтических заданий и идей
          </h1>
          <p className="text-sm text-[#6C5863] mt-1">
            Выберите категорию, вдохновитесь идеей и сразу превратите её в открытку LOVIO.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(LABELS) as IdeaCategory[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCategory(key);
                setIndex(0);
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                category === key
                  ? 'bg-[#A6425D] text-white'
                  : 'bg-white border border-[#2A1E26]/10 text-[#5A4852]'
              }`}
            >
              {LABELS[key]}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-sm p-8 sm:p-10 text-center space-y-6">
          <p className="text-xs font-medium text-[#7A69A6]">{LABELS[category]}</p>
          <p className="font-display text-2xl sm:text-3xl font-medium text-[#2A1E26] leading-snug">
            «{current}»
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#2A1E26]/15 bg-[#FDFBF9] text-sm font-medium hover:bg-[#F8E9EE]/50 min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Другая идея</span>
            </button>
            <Link
              to={`/create/card?title=${encodeURIComponent(LABELS[category])}&message=${encodeURIComponent(current)}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#A6425D] text-white text-sm font-medium hover:bg-[#8E354D] min-h-[44px]"
            >
              <Send className="w-4 h-4" />
              <span>Оформить как открытку</span>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
