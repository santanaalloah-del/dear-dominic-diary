import { createFileRoute } from "@tanstack/react-router";

// Retired together with photo generation and spontaneous photo suggestions.
// Keep a hard stop for stale Vercel Cron invocations and old clients.
export const Route = createFileRoute("/api/dominic-photo-ideas")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Dominic photo ideas are disabled. Existing photos and visual references are unchanged.",
          },
          { status: 410 },
        ),
    },
  },
});
