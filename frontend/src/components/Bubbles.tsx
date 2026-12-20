import type { ReactNode } from "react";
import bearMap from "@/assets/bear-map.webp";
import { MoodBadge, type Mood } from "@/components/Mascot";
import { cn } from "@/lib/utils";

/** The bear's face in a circle. It moves and shows a little badge to match how TripMate feels. */
export function BearAvatar({ className, mood = "idle" }: { className?: string; mood?: Mood }) {
  return (
    <span className={cn("relative size-9 shrink-0", className)}>
      <span className="grid size-full place-items-center overflow-hidden rounded-full bg-secondary">
        <img
          src={bearMap}
          alt=""
          className={cn("size-[125%] max-w-none translate-y-[18%] object-contain", mood !== "idle" && `mascot-${mood}`)}
        />
      </span>
      <MoodBadge mood={mood} className="absolute -right-1.5 -top-1.5 size-5" />
    </span>
  );
}

export function BearBubble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex animate-rise items-end gap-2", className)}>
      <BearAvatar />
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-sm leading-relaxed text-card-foreground shadow-soft">
        {children}
      </div>
    </div>
  );
}

export function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex animate-rise justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-soft">
        {children}
      </div>
    </div>
  );
}

export function TypingDots({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-dot rounded-full bg-current"
          style={{ animationDelay: `${i * 0.18}s` }}
        />
      ))}
    </span>
  );
}
