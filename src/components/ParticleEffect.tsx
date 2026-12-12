import { motion } from 'motion/react';
import type { AnimationEffect } from '../types/lovio';

const ITEMS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${5 + ((i * 7.1) % 90)}%`,
  delay: (i * 0.45) % 4,
  duration: 6 + (i % 4) * 1.4,
  size: 10 + (i % 3) * 4,
}));

export function ParticleEffect({ effect }: { effect: AnimationEffect }) {
  if (effect === 'none') return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-10"
    >
      {ITEMS.map((item) => (
        <motion.div
          key={item.id}
          initial={{ y: -30, opacity: 0, rotate: 0 }}
          animate={{
            y: ['0vh', '105vh'],
            opacity: [0, 0.72, 0.72, 0],
            rotate: effect === 'petals' ? [0, 120, 260] : [0, 18, -18, 0],
            x: [0, item.id % 2 === 0 ? 22 : -22, 0],
          }}
          transition={{
            duration: item.duration,
            delay: item.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ left: item.left }}
          className="absolute top-0"
        >
          {effect === 'petals' && (
            <div
              style={{ width: item.size, height: item.size * 1.35 }}
              className="rounded-tl-full rounded-br-full bg-gradient-to-br from-[#F4C4D2] to-[#DDA2B5] opacity-80"
            />
          )}
          {effect === 'hearts' && (
            <svg
              width={item.size + 4}
              height={item.size + 4}
              viewBox="0 0 24 24"
              fill="#D4748F"
              className="opacity-65"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          )}
          {effect === 'stars' && (
            <div
              style={{ width: item.size * 0.65, height: item.size * 0.65 }}
              className="rounded-full bg-[#C9BEEA] shadow-[0_0_10px_rgba(176,160,224,0.85)]"
            />
          )}
        </motion.div>
      ))}
    </div>
  );
}
