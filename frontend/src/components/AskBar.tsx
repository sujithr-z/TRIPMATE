import { useEffect, useRef, useState, type FormEvent } from "react";
import { Mic, SendHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSpeechInput } from "@/hooks/use-speech-input";

/** What the person is doing in the box, so the bear can react to it. */
export type AskActivity = "idle" | "typing" | "listening";

type Props = {
  onSend: (text: string) => void;
  onActivity?: (activity: AskActivity) => void;
  disabled?: boolean;
  placeholder?: string;
  size?: "md" | "lg";
  className?: string;
};

/** The message box: type or speak, then send. */
export function AskBar({ onSend, onActivity, disabled = false, placeholder = "Ask anything…", size = "md", className }: Props) {
  const [text, setText] = useState("");
  const speech = useSpeechInput(setText);
  const lg = size === "lg";
  const report = useRef(onActivity);
  report.current = onActivity;

  useEffect(() => {
    report.current?.(speech.listening ? "listening" : text.trim() ? "typing" : "idle");
  }, [speech.listening, text]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText("");
  };

  return (
    <form onSubmit={submit} className={cn("flex items-center gap-2", className)}>
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center rounded-full border border-border bg-card shadow-soft focus-within:ring-3 focus-within:ring-ring/40",
          lg ? "h-14 pl-6 pr-1.5" : "h-12 pl-4 pr-1",
        )}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={speech.listening ? "Listening…" : placeholder}
          aria-label="Message TripMate"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-foreground outline-hidden placeholder:text-muted-foreground",
            lg ? "text-base" : "text-sm",
          )}
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          aria-label="Send"
          className={cn(
            "grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100",
            lg ? "size-11" : "size-10",
          )}
        >
          <SendHorizontal className="size-4.5" aria-hidden="true" />
        </button>
      </div>
      {speech.supported && (
        <button
          type="button"
          onClick={speech.toggle}
          aria-label={speech.listening ? "Stop listening" : "Speak your request"}
          aria-pressed={speech.listening}
          className={cn(
            "grid shrink-0 place-items-center rounded-full text-primary-foreground shadow-soft transition-colors",
            lg ? "size-14" : "size-12",
            speech.listening ? "animate-pulse bg-accent" : "bg-primary hover:bg-primary/90",
          )}
        >
          <Mic className="size-5" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
