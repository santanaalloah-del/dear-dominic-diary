import { createFileRoute } from "@tanstack/react-router";

// Object-photo generation was retired at the user's request.
// Keep the old endpoint as a hard stop for stale clients.
export const Route = createFileRoute("/api/object-visual")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Automatic object images are disabled. Existing saved images remain available.",
          },
          { status: 410 },
        ),
    },
  },
});
