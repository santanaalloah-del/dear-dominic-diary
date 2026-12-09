import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/photo-engine")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          {
            error: "Photo Engine has been retired. Use the ChatGPT photo-context action in Chat instead.",
          },
          { status: 410 },
        ),
    },
  },
});
