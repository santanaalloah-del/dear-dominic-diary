import { createFileRoute } from "@tanstack/react-router";

// Photo generation was retired at the user's request. Keep this route as a
// hard stop for stale clients or old links; it must never contact an AI
// provider, reserve credits, or dispatch a Supabase worker.
export const Route = createFileRoute("/api/photo-engine")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Photo generation is disabled. Existing Gallery photos and visual references are unchanged.",
          },
          { status: 410 },
        ),
    },
  },
});
