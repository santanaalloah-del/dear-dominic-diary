import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/dominic-heartbeat")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          {
            ok: true,
            processed: false,
            reason: "This legacy heartbeat is retired. Dominic's proactive initiatives are handled by the Brain2 proactive-brain pipeline.",
          },
          { status: 410 },
        ),
    },
  },
});
