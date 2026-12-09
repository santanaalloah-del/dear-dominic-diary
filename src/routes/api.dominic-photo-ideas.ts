import { createFileRoute } from "@tanstack/react-router";

// Spontaneous photo suggestions are retired. This hard stop also protects
// against an old Vercel Cron invocation or stale client request.
export const Route = createFileRoute("/api/dominic-photo-ideas")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            reason: "photo_suggestions_disabled_by_user",
          },
          { status: 410 },
        ),
    },
  },
});
