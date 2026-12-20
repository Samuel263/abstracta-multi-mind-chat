import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches /c/<uuid> as a chat route inside the authenticated workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const id = "6f1c2a9e-3b4d-4e5f-8a7b-1c2d3e4f5a6b";

    const matches = router.matchRoutes(`/c/${id}`);

    expect(matches.at(-1)?.routeId).toBe("/_authenticated/_workspace/c/$chatId");
    expect(matches.at(-1)?.params).toEqual({ chatId: id });
  });

  it("serves the new-conversation home at / inside the authenticated workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/").at(-1)?.routeId).toBe("/_authenticated/_workspace/");
  });

  it("no longer has a /chat route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/chat").at(-1)?.routeId).toBe(rootRouteId);
  });
});
