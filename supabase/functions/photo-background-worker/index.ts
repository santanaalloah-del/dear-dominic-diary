const json = (body: unknown, status = 410) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });

Deno.serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }

  // Permanently disabled at the user's request. Never claim queued jobs,
  // reserve credits, call image providers, upload media, mutate Gallery
  // records, or retry previous requests.
  return json({
    ok: false,
    processed: false,
    disabled: true,
    reason: "photo_generation_disabled_by_user",
  });
});
