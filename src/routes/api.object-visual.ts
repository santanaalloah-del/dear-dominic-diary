import { createFileRoute } from "@tanstack/react-router";

// Date objects and keepsakes may still display visuals already saved in the
// user's Gallery/storage. Creating new generated object images is disabled.
export const Route = createFileRoute("/api/object-visual")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            ok: false,
            disabled: true,
            error: "Object image generation is disabled. Existing saved visuals remain available.",
          },
          { status: 410 },
        ),
    },
  },
});
