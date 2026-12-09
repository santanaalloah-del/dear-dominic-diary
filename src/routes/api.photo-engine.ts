import { createFileRoute } from "@tanstack/react-router";

// All photo generation is retired for every subject. This hard stop protects
// stale clients and old callers without authenticating, billing or dispatching.
export const Route = createFileRoute("/api/photo-engine")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Photo generation is disabled. Existing Gallery photos, uploads and visual references are unchanged.",
          },
          { status: 410 },
        ),
    },
  },
});
