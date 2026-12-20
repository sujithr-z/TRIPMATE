const LEAF = "M0 -2C-6-12-27-18-27-34-27-47-10-51 0-38 10-51 27-47 27-34 27-18 6-12 0-2Z";

/** The TripMate four-leaf clover mark. */
export function Clover({ className }: { className?: string }) {
  return (
    <svg viewBox="-64 -64 128 128" className={className} aria-hidden="true">
      <g className="fill-clover-light stroke-clover" strokeWidth={4.5} strokeLinejoin="round">
        {[45, 135, 225, 315].map((r) => (
          <path key={r} d={LEAF} transform={`rotate(${r})`} />
        ))}
      </g>
      <g className="stroke-clover-vein" strokeWidth={3.2} strokeLinecap="round">
        <path d="M0 0L-21-21M0 0L21-21M0 0L-21 21M0 0L21 21" />
      </g>
    </svg>
  );
}
