-- Remove the application's monthly AI spend gate during development.
-- Keep reservations as accounting records; OpenRouter remains the source of truth
-- for provider-side balance and key limits.
CREATE OR REPLACE FUNCTION public.reserve_ai_budget(p_source text, p_estimated_usd numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_month date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  v_id uuid;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'service role required';
  END IF;

  IF p_estimated_usd IS NULL OR p_estimated_usd <= 0 THEN
    RAISE EXCEPTION 'invalid estimate';
  END IF;

  INSERT INTO public.ai_budget_months(month_start)
  VALUES (v_month)
  ON CONFLICT DO NOTHING;

  -- Track estimated usage without rejecting calls when a monthly allowance
  -- is reached. This table is telemetry, not an OpenRouter spending ceiling.
  UPDATE public.ai_budget_months
  SET reserved_usd = reserved_usd + p_estimated_usd,
      updated_at = now()
  WHERE month_start = v_month;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'AI usage accounting row unavailable';
  END IF;

  INSERT INTO public.ai_budget_reservations(
    month_start,
    source,
    estimated_usd
  )
  VALUES (
    v_month,
    p_source,
    p_estimated_usd
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END
$function$;
