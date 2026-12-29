import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface CinematicIntroProps {
  /** Hold the overlay until auth session check is ready so there is no double-loader flicker */
  ready: boolean;
}

const MATRIX_CELLS = [
  { x: 2, y: 2, row: 0, col: 0, targetOpacity: 0.26 },
  { x: 9.25, y: 2, row: 0, col: 1, targetOpacity: 0.6 },
  { x: 16.5, y: 2, row: 0, col: 2, targetOpacity: 1 },
  { x: 2, y: 9.25, row: 1, col: 0, targetOpacity: 0.6 },
  { x: 9.25, y: 9.25, row: 1, col: 1, targetOpacity: 1 },
  { x: 16.5, y: 9.25, row: 1, col: 2, targetOpacity: 0.8 },
  { x: 2, y: 16.5, row: 2, col: 0, targetOpacity: 1 },
  { x: 9.25, y: 16.5, row: 2, col: 1, targetOpacity: 0.42 },
  { x: 16.5, y: 16.5, row: 2, col: 2, targetOpacity: 1 },
];

const WORDMARK_LETTERS = ['R', 'I', 'T', 'U', 'A', 'L'];

export function CinematicIntro({ ready }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [minDurationDone, setMinDurationDone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const visible = !dismissed && (!minDurationDone || !ready);

  useEffect(() => {
    const duration = prefersReducedMotion ? 650 : 2150;
    const timer = window.setTimeout(() => setMinDurationDone(true), duration);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        setDismissed(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="ritual-cinematic-intro"
          initial={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.25 } }
              : {
                  opacity: 0,
                  scale: 1.025,
                  filter: 'blur(5px)',
                  transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
                }
          }
          onClick={() => {
            if (ready) setDismissed(true);
          }}
          className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[var(--bg-main)] px-6 text-[var(--text-primary)] select-none"
          role="status"
          aria-label="Loading RITUAL"
        >
          {/* Subtle monochromatic ambient architectural halo */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-[420px] w-[420px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, var(--bg-hover) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* 3x3 Matrix Mark with smooth diagonal wave reveal */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="mb-7"
            >
              <svg
                width="74"
                height="74"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="text-[var(--text-primary)]"
              >
                {MATRIX_CELLS.map((cell, idx) => {
                  const diagonalWave = (cell.row + cell.col) * 0.095;
                  return (
                    <motion.rect
                      key={idx}
                      x={cell.x}
                      y={cell.y}
                      width="5.5"
                      height="5.5"
                      rx="1.25"
                      fill="currentColor"
                      initial={
                        prefersReducedMotion
                          ? { opacity: cell.targetOpacity }
                          : { opacity: 0, scale: 0.4 }
                      }
                      animate={{
                        opacity: cell.targetOpacity,
                        scale: 1,
                      }}
                      transition={{
                        delay: prefersReducedMotion ? 0 : 0.12 + diagonalWave,
                        duration: 0.55,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{
                        transformOrigin: `${cell.x + 2.75}px ${cell.y + 2.75}px`,
                      }}
                    />
                  );
                })}
              </svg>
            </motion.div>

            {/* Cinematic RITUAL wordmark reveal directly below the matrix */}
            <div className="overflow-hidden px-2">
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { letterSpacing: '0.44em' }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { letterSpacing: '0.3em' }
                }
                transition={{
                  delay: 0.52,
                  duration: 0.95,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex items-center pl-[0.3em] font-display text-[30px] font-bold uppercase leading-none text-[var(--text-primary)] sm:text-[36px]"
              >
                {WORDMARK_LETTERS.map((char, idx) => (
                  <motion.span
                    key={idx}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 26, filter: 'blur(4px)' }
                    }
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{
                      delay: prefersReducedMotion ? 0.05 : 0.52 + idx * 0.065,
                      duration: 0.65,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="inline-block"
                  >
                    {char}
                  </motion.span>
                ))}
              </motion.div>
            </div>

            {/* Subtle expanding hairline */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{
                delay: prefersReducedMotion ? 0.1 : 1.02,
                duration: 0.65,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-5 h-[1px] w-24 origin-center bg-[var(--border-strong)]"
            />

            {/* Tagline fade below */}
            <motion.p
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: prefersReducedMotion ? 0.15 : 1.15,
                duration: 0.65,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-3.5 text-[12.5px] font-normal tracking-[0.14em] text-[var(--text-secondary)]"
            >
              Progress, by practice.
            </motion.p>
          </div>

          {/* Quiet skip hint */}
          {ready && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.55 }}
              transition={{ delay: 1.2, duration: 0.5 }}
              className="absolute bottom-7 text-[10.5px] tracking-[0.14em] uppercase text-[var(--text-muted)]"
            >
              Click anywhere to enter
            </motion.span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
