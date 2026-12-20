import { Send } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-2xl font-bold tracking-tight", className)}>
      TripMate
      <Send className="size-[0.8em] -translate-y-[0.2em] -rotate-12" strokeWidth={2.4} aria-hidden="true" />
    </span>
  );
}
