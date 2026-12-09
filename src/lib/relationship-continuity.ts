import { supabase } from "@/integrations/supabase/client";

const OPEN_PENDING_STATUSES = ["forming", "active", "delayed", "blocked", "revived"] as const;
const CURRENT_RELATIONSHIP_STATUSES = [
  "emerging",
  "active",
  "paused",
  "partially_repaired",
  "accepted_disagreement",
  "lingering_effect",
] as const;

export async function getOpenPendingThreads(userId: string) {
  const { data, error } = await supabase
    .from("pending_threads")
    .select("id,owner,thread_type,title,details,status,priority,relevant_after,expires_at,updated_at")
    .eq("user_id", userId)
    .in("owner", ["dominic", "shared"])
    .in("status", [...OPEN_PENDING_STATUSES])
    .order("priority", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error) throw error;
  const now = Date.now();
  return (data ?? []).filter((thread) => {
    if (!thread.expires_at) return true;
    const expiresAt = new Date(thread.expires_at).getTime();
    return !Number.isFinite(expiresAt) || expiresAt > now;
  });
}

export async function getCurrentRelationshipThreads(userId: string) {
  const { data, error } = await supabase
    .from("relationship_threads")
    .select("id,thread_type,title,details,status,dominic_position,alloah_position,shared_understanding,unresolved_points,is_current,updated_at,resolved_at")
    .eq("user_id", userId)
    .eq("is_current", true)
    .in("status", [...CURRENT_RELATIONSHIP_STATUSES])
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error) throw error;
  return data ?? [];
}
