import { Link } from "@tanstack/react-router";
import { Briefcase, Compass } from "lucide-react";
import bearMap from "@/assets/bear-map.webp";
import { Brand } from "./Brand";

const item =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const active = { className: "bg-sidebar-accent text-sidebar-accent-foreground" };

/** The side navigation shown on large screens. */
export function Sidebar() {
  return (
    <aside className="hidden w-56 shrink-0 flex-col bg-sidebar p-4 text-sidebar-foreground lg:flex">
      <Link to="/" className="px-2 py-3">
        <Brand />
      </Link>
      <nav className="mt-6 flex flex-col gap-1" aria-label="Main">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>
          <Compass className="size-4.5" aria-hidden="true" />
          New Trip
        </Link>
        <Link to="/trips" className={item} activeProps={active}>
          <Briefcase className="size-4.5" aria-hidden="true" />
          My Trips
        </Link>
      </nav>
      <div className="mt-auto flex items-center gap-3 rounded-2xl bg-sidebar-accent/60 p-3">
        <img src={bearMap} alt="" className="size-11 object-contain" loading="lazy" />
        <p className="text-xs leading-snug text-sidebar-foreground/80">
          Your AI travel buddy. Tell me where, I'll map the way.
        </p>
      </div>
    </aside>
  );
}
