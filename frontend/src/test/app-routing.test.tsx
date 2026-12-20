import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

const TRIP_ID = "00000000-0000-4000-8000-000000000001";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  const match = (path: string) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    return router.matchRoutes(path).at(-1)?.routeId;
  };

  it("matches a page for / instead of falling back to not found", () => {
    expect(match("/")).not.toBe(rootRouteId);
  });

  it.each(["/plan", "/trips", `/trip/${TRIP_ID}`])("matches a page for %s", (path) => {
    expect(match(path)).not.toBe(rootRouteId);
  });
});
