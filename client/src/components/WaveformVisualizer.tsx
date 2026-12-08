import React, { useEffect, useMemo, useRef, useState } from 'react';

interface WaveformVisualizerProps {
  surahNumber: number;
  isPlaying: boolean;
  isBuffering: boolean;
  progressRatio: number; // 0 to 1
  duration: number;
  onSeekRatio: (ratio: number) => void;
}

const BAR_COUNT = 42;

/**
 * Generates a realistic, melodic speech-envelope profile uniquely seeded per Surah.
 */
function buildSurahWaveProfile(surahNumber: number): number[] {
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const t = i / BAR_COUNT;
    const waveA = Math.sin(t * Math.PI * (2.6 + (surahNumber % 5) * 0.45) + surahNumber * 0.7);
    const waveB = Math.cos(t * Math.PI * 7.2 + surahNumber * 1.9) * 0.45;
    const micro = Math.sin((i + 1) * (surahNumber + 3) * 1.37) * 0.25;
    // Slight editorial fade at edges
    const edge = 0.72 + 0.28 * Math.sin(t * Math.PI);
    const raw = (0.52 + 0.28 * waveA + 0.16 * waveB + 0.12 * micro) * edge;
    bars.push(Math.max(0.18, Math.min(0.95, raw)));
  }
  return bars;
}

export const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({
  surahNumber,
  isPlaying,
  isBuffering,
  progressRatio,
  duration,
  onSeekRatio,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const baseProfile = useMemo(() => buildSurahWaveProfile(surahNumber), [surahNumber]);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!isPlaying || isBuffering) return;
    let rafId = 0;
    let start = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      setPhase(elapsed * 4.4);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isBuffering]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeekRatio(ratio);
  };

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      role="presentation"
      title={duration > 0 ? 'Click waveform to seek' : undefined}
      className={`h-11 sm:h-12 w-full flex items-center justify-between gap-[3px] select-none ${
        duration > 0 ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      {baseProfile.map((baseAmp, idx) => {
        const barRatio = (idx + 0.5) / BAR_COUNT;
        const isPlayed = barRatio <= progressRatio;

        let heightFactor = baseAmp;
        if (isPlaying && !isBuffering) {
          const proximity = Math.max(0, 1 - Math.abs(barRatio - progressRatio) * 5.5);
          const dynamicPulse =
            Math.sin(phase + idx * 0.58) * 0.17 +
            Math.cos(phase * 1.45 - idx * 0.34) * 0.11;
          heightFactor = Math.max(
            0.16,
            Math.min(1, baseAmp + dynamicPulse * (0.75 + proximity * 0.55))
          );
        }

        const heightPercent = Math.round(heightFactor * 100);

        return (
          <span
            key={idx}
            className="flex-1 h-full flex items-center justify-center"
          >
            <span
              className="w-[2.5px] sm:w-[3px] rounded-full transition-[height,background-color,opacity] duration-150 ease-out"
              style={{
                height: `${heightPercent}%`,
                backgroundColor: isPlayed
                  ? 'var(--accent-color)'
                  : 'rgba(20, 20, 20, 0.16)',
                opacity: isPlayed ? (isPlaying ? 0.96 : 0.88) : 0.78,
              }}
            />
          </span>
        );
      })}
    </div>
  );
};
