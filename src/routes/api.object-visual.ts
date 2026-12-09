import { createFileRoute } from "@tanstack/react-router";

// Automatic object images are retired too. Existing saved visuals remain
// accessible through signed storage URLs; this endpoint never generates.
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
