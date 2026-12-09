import { createFileRoute } from "@tanstack/react-router";

// Generated object imagery was retired together with Photo Engine. Preserve
// the legacy endpoint as a hard stop so stale clients cannot spend AI credits.
export const Route = createFileRoute("/api/object-visual")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Generated imagery is disabled. You can still upload and keep your own photos.",
          },
          { status: 410 },
        ),
    },
  },
});
