import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

type WikiResponse = { query?: { pages?: Record<string, { index?: number; thumbnail?: { source?: string } }> } };

async function findPhoto(search: string): Promise<string | null> {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&prop=pageimages&piprop=thumbnail&pithumbsize=720&gsrsearch=" +
    encodeURIComponent(search);
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as WikiResponse;
  const pages = Object.values(json.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  return pages.find((p) => p.thumbnail?.source)?.thumbnail?.source ?? null;
}

/** A real photo of a place from Wikipedia, or a soft placeholder when none is found. */
export function PlacePhoto({ search, alt, className }: { search: string; alt: string; className?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["place-photo", search],
    queryFn: () => findPhoto(search),
    staleTime: Infinity,
    retry: 1,
  });

  if (data) return <img src={data} alt={alt} loading="lazy" className={cn("object-cover", className)} />;
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("grid place-items-center bg-secondary text-muted-foreground", isLoading && "animate-pulse", className)}
    >
      {!isLoading && <MapPin className="size-5" aria-hidden="true" />}
    </div>
  );
}
