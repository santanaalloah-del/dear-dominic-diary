const json = (body: unknown, status = 410) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  // Hard-disabled: do not claim jobs, reserve budget, call an image provider,
  // write generated media, or retry queued requests.
  return json({
    ok: false,
    processed: false,
    disabled: true,
    reason: "photo_generation_disabled_by_user",
  });
});
