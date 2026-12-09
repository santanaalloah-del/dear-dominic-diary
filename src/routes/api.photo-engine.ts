import { createFileRoute } from "@tanstack/react-router";

// All photo generation is retired for every subject. This hard stop also
// protects against stale clients and old API callers; it must never verify a
// generation request, reserve credits, dispatch a worker, or contact a model.
export const Route = createFileRoute("/api/photo-engine")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Photo generation is disabled for everyone. Existing Gallery photos, uploads and visual references are unchanged.",
          },
          { status: 410 },
        ),
    },
  },
});
