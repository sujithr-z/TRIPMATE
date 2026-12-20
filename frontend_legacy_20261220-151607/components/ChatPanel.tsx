'use client';

import { FormEvent, useState } from 'react';
import { HeroMascot, type HeroEmotion } from '@/components/HeroMascot';

interface ChatPanelProps {
  bubbleText: string;
  emotion: HeroEmotion;
  isLoading: boolean;
  onSend: (message: string) => void;
  onRetry?: () => void;
  error?: string | null;
}

export function ChatPanel({
  bubbleText,
  emotion,
  isLoading,
  onSend,
  onRetry,
  error,
}: ChatPanelProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    onSend(trimmed);
  };

  return (
    <div className="relative flex w-full flex-col gap-3 px-4 pb-5">
      <div className="flex items-end justify-between gap-2">
        <div
          className={`max-w-[230px] rounded-2xl rounded-bl-sm border-2 border-[var(--leaf)] bg-[var(--card)] px-3.5 py-2.5 text-sm shadow-sm ${
            bubbleText ? 'opacity-100' : 'opacity-0'
          } transition-opacity`}
        >
          <p>{bubbleText}</p>
          {error && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isLoading}
              className="mt-2 rounded-full bg-[var(--leaf)] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              Retry
            </button>
          )}
        </div>
        <HeroMascot emotion={emotion} size={86} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-[22px] border-2 border-[var(--leaf)] bg-[var(--card)] py-1.5 pl-4 pr-1.5 shadow-lg focus-within:outline focus-within:outline-2 focus-within:outline-[var(--sun)]"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Plan a best trip for Kerala"
          aria-label="Message Hero"
          disabled={isLoading}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-[var(--mut)] disabled:opacity-60"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={isLoading || !input.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--leaf)] text-lg text-white transition-opacity disabled:opacity-40"
        >
          ➤
        </button>
      </form>
    </div>
  );
}
