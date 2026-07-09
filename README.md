/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface WaveformProps {
  url: string;
  duration?: number;
}

export const Waveform: React.FC<WaveformProps> = ({ url, duration = 0 }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const barCount = 35;
  const barsRef = useRef<number[]>([]);

  // Generate random heights for the waveform bar rendering (seeded/stable)
  if (barsRef.current.length === 0) {
    const heights: number[] = [];
    for (let i = 0; i < barCount; i++) {
      heights.push(Math.max(15, Math.floor(Math.sin((i / barCount) * Math.PI) * 85) + Math.floor(Math.random() * 20)));
    }
    barsRef.current = heights;
  }

  useEffect(() => {
    const audio = new Audio(url);
    audioRef.current = audio;

    const updateProgress = () => {
      if (audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100);
        setCurrentTime(audio.currentTime);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('ended', handleEnded);
      audioRef.current = null;
    };
  }, [url]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(e => console.error('Audio playback failed', e));
      setIsPlaying(true);
    }
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !audioRef.current.duration) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickRatio = clickX / rect.width;
    const targetTime = clickRatio * audioRef.current.duration;

    audioRef.current.currentTime = targetTime;
    setProgress(clickRatio * 100);
    setCurrentTime(targetTime);
  };

  const formatTime = (time: number) => {
    if (isNaN(time) || time === Infinity) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const toggleSpeed = () => {
    if (playbackRate === 1) setPlaybackRate(1.5);
    else if (playbackRate === 1.5) setPlaybackRate(2);
    else setPlaybackRate(1);
  };

  return (
    <div id="audio-waveform-player" className="flex items-center gap-3 bg-white/10 dark:bg-black/25 backdrop-blur-sm px-4 py-3 rounded-2xl w-64 md:w-72 border border-white/5 shadow-inner">
      <button
        id="waveform-play-button"
        onClick={togglePlay}
        className="w-10 h-10 rounded-full flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white transition-all transform hover:scale-105 shadow-md active:scale-95 cursor-pointer"
      >
        {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 translate-x-0.5 fill-current" />}
      </button>

      <div className="flex-1 flex flex-col gap-1 select-none">
        {/* Waveform Bars */}
        <div
          id="waveform-bar-scrubber"
          onClick={handleWaveformClick}
          className="flex items-end gap-[2px] h-10 cursor-pointer group"
        >
          {barsRef.current.map((height, idx) => {
            const barProgress = (idx / barCount) * 100;
            const isFilled = progress >= barProgress;
            return (
              <div
                key={idx}
                className="w-[3px] rounded-full transition-all"
                style={{
                  height: `${height}%`,
                  backgroundColor: isFilled
                    ? 'var(--color-indigo-500, #6366f1)'
                    : 'var(--color-neutral-300, #cbd5e1)',
                  opacity: isFilled ? 1 : 0.4
                }}
              />
            );
          })}
        </div>

        {/* Time display */}
        <div className="flex justify-between items-center text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration || (audioRef.current ? audioRef.current.duration : 0))}</span>
        </div>
      </div>

      <button
        id="waveform-speed-multiplier"
        onClick={toggleSpeed}
        className="px-2 py-1 rounded bg-white/20 dark:bg-white/10 hover:bg-white/30 text-[10px] font-bold font-mono text-neutral-700 dark:text-neutral-200 transition-colors select-none cursor-pointer"
      >
        {playbackRate}x
      </button>
    </div>
  );
};
