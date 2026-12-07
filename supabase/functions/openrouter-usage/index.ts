import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "no-store",
};
function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return respond({ error: "method_not_allowed" }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return respond({ error: "not_authenticated" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openRouterKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!supabaseUrl || !anonKey || !openRouterKey) return respond({ error: "configuration_missing" }, 503);
  const client = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return respond({ error: "not_authenticated" }, 401);
  try {
    const response = await fetch("https://openrouter.ai/api/v1/key", {
      method: "GET",
      headers: { Authorization: `Bearer ${openRouterKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return respond({ error: "provider_unavailable", provider_status: response.status }, 502);
    const payload = await response.json();
    const data = payload?.data ?? {};
    const allowed = [
      "limit", "limit_remaining", "usage", "usage_daily", "usage_weekly",
      "usage_monthly", "byok_usage", "byok_usage_daily", "byok_usage_weekly",
      "byok_usage_monthly", "is_free_tier", "expires_at",
    ];
    const metrics: Record<string, number | boolean | string | null> = {};
    for (const field of allowed) {
      const value = data[field];
      if (typeof value === "number" && Number.isFinite(value)) metrics[field] = value;
      else if (typeof value === "boolean") metrics[field] = value;
      else if (field === "expires_at" && typeof value === "string") metrics[field] = value;
      else if (value === null) metrics[field] = null;
    }
    return respond({ source: "openrouter_key", checked_at: new Date().toISOString(), metrics,
      note: "Usage is for the configured API key; this is not necessarily the account-wide balance." });
  } catch {
    return respond({ error: "provider_unavailable" }, 502);
  }
});