export type MusicIntent = {
  artist: string;
  track: string;
  reason: string;
  reaction: string | null;
  shareReason: string;
  affinity: number;
};

export type VerifiedMusicTrack = {
  trackName: string;
  artistName: string;
  albumName: string | null;
  catalogUrl: string;
  coverUrl: string | null;
  durationMs: number | null;
  catalogTrackId: string | null;
  spotifyUrl: string;
};

export type PreparedMusicShare = {
  intent: MusicIntent;
  verified_track: VerifiedMusicTrack;
  existing_song_item_id: string | null;
};

export type PersistedMusicShare = {
  songItemId: string;
  chatMediaId: string;
  title: string;
  artist: string;
  album: string | null;
  spotifyUrl: string;
  catalogUrl: string;
  coverUrl: string | null;
  reason: string;
  shareReason: string;
  affinity: number;
};

export function normalized(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function musicIntent(raw: unknown): MusicIntent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const artist = typeof value.artist === "string" ? value.artist.trim().slice(0, 160) : "";
  const track = typeof value.track === "string" ? value.track.trim().slice(0, 180) : "";
  const reason = typeof value.reason === "string" ? value.reason.trim().slice(0, 500) : "";
  const rawShareReason = value.share_reason ?? value.shareReason;
  const shareReason = typeof rawShareReason === "string"
    ? rawShareReason.trim().slice(0, 500)
    : "";
  if (!artist || !track || !reason || !shareReason) return null;
  const affinityValue = typeof value.affinity === "number" && Number.isFinite(value.affinity)
    ? value.affinity
    : 60;
  return {
    artist,
    track,
    reason,
    reaction: typeof value.reaction === "string" ? value.reaction.trim().slice(0, 500) || null : null,
    shareReason,
    affinity: Math.max(0, Math.min(100, Math.round(affinityValue))),
  };
}

export function findVerifiedTrack(intent: Pick<MusicIntent, "artist" | "track">, results: any[]): VerifiedMusicTrack | null {
  const expectedTrack = normalized(intent.track);
  const expectedArtist = normalized(intent.artist);
  const match = results.find((candidate: any) =>
    candidate?.kind === "song" &&
    typeof candidate.trackName === "string" &&
    typeof candidate.artistName === "string" &&
    typeof candidate.trackViewUrl === "string" &&
    normalized(candidate.trackName) === expectedTrack &&
    normalized(candidate.artistName) === expectedArtist
  );
  if (!match) return null;
  const trackName = String(match.trackName).trim();
  const artistName = String(match.artistName).trim();
  return {
    trackName,
    artistName,
    albumName: typeof match.collectionName === "string" ? match.collectionName : null,
    catalogUrl: String(match.trackViewUrl),
    coverUrl: typeof match.artworkUrl100 === "string" ? match.artworkUrl100 : null,
    durationMs: typeof match.trackTimeMillis === "number" ? match.trackTimeMillis : null,
    catalogTrackId: match.trackId != null ? String(match.trackId) : null,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(`${artistName} ${trackName}`)}`,
  };
}

export async function verifyMusic(intent: MusicIntent): Promise<VerifiedMusicTrack | null> {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", `${intent.artist} ${intent.track}`);
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "10");
  url.searchParams.set("country", "BR");
  try {
    const response = await fetch(url.toString(), { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) return null;
    const payload = await response.json();
    return findVerifiedTrack(intent, Array.isArray(payload?.results) ? payload.results : []);
  } catch (error) {
    console.warn("Music catalog verification failed:", error);
    return null;
  }
}

async function idFor(seed: string) {
  const bytes = new TextEncoder().encode(seed);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(digest)].slice(0, 16)
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function asPreparedMusicShare(raw: unknown): PreparedMusicShare | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, any>;
  const intent = musicIntent(value.intent);
  const rawTrack = value.verified_track;
  if (!intent || !rawTrack || typeof rawTrack !== "object") return null;
  const track = findVerifiedTrack(intent, [{
    kind: "song",
    trackName: rawTrack.trackName,
    artistName: rawTrack.artistName,
    collectionName: rawTrack.albumName,
    trackViewUrl: rawTrack.catalogUrl,
    artworkUrl100: rawTrack.coverUrl,
    trackTimeMillis: rawTrack.durationMs,
    trackId: rawTrack.catalogTrackId,
  }]);
  if (!track) return null;
  if (typeof rawTrack.spotifyUrl === "string" && /^https:\/\/open\.spotify\.com\/(track|search)\//.test(rawTrack.spotifyUrl)) {
    track.spotifyUrl = rawTrack.spotifyUrl;
  }
  return {
    intent,
    verified_track: track,
    existing_song_item_id: typeof value.existing_song_item_id === "string" ? value.existing_song_item_id : null,
  };
}

export async function prepareMusicShare(
  db: any,
  userId: string,
  rawIntent: unknown,
): Promise<PreparedMusicShare | null> {
  const intent = musicIntent(rawIntent);
  if (!intent) return null;
  const track = await verifyMusic(intent);
  if (!track) return null;

  const { data: songs, error } = await db.from("diario_items")
    .select("id,title,status,data,owner")
    .eq("user_id", userId)
    .eq("kind", "song")
    .limit(200);
  if (error) throw error;

  const matchingSongs = (songs ?? []).filter((item: any) =>
    (item.owner === "dominic" || item.owner === "shared") &&
    normalized(String(item.title ?? "")) === normalized(track.trackName) &&
    normalized(String(item.data?.artist ?? "")) === normalized(track.artistName)
  );
  const existing = matchingSongs.find((item: any) => item.status === "active") ??
    matchingSongs[0] ?? null;
  if (existing && existing.status !== "active") return null;

  if (typeof existing?.data?.spotifyUrl === "string" &&
      /^https:\/\/open\.spotify\.com\/(track|search)\//.test(existing.data.spotifyUrl)) {
    track.spotifyUrl = existing.data.spotifyUrl;
  }

  return {
    intent,
    verified_track: track,
    existing_song_item_id: typeof existing?.id === "string" ? existing.id : null,
  };
}

export async function persistMusicShare(
  db: any,
  userId: string,
  proactiveEventId: number | string,
  message: string,
  rawPreparedShare: unknown,
  occurredAt = new Date().toISOString(),
): Promise<PersistedMusicShare | null> {
  const prepared = asPreparedMusicShare(rawPreparedShare);
  if (!prepared) return null;
  const { intent, verified_track: track } = prepared;
  const sourceContextId = String(proactiveEventId);

  const { data: priorEvents, error: priorError } = await db.from("character_music_events")
    .select("id,track_name,artist_name,metadata")
    .eq("user_id", userId)
    .eq("character_name", "Dominic")
    .eq("source_type", "dominic_proactive_brain")
    .eq("source_context_type", "proactive_event")
    .eq("source_context_id", sourceContextId)
    .limit(1);
  if (priorError) throw priorError;
  const priorEvent = priorEvents?.[0] ?? null;

  let songItemId = typeof priorEvent?.metadata?.song_item_id === "string"
    ? priorEvent.metadata.song_item_id
    : prepared.existing_song_item_id;
  let spotifyUrl = typeof priorEvent?.metadata?.spotify_url === "string"
    ? priorEvent.metadata.spotify_url
    : track.spotifyUrl;

  let existingSong: any = null;
  if (songItemId) {
    const { data, error } = await db.from("diario_items")
      .select("id,title,status,data,owner")
      .eq("id", songItemId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    existingSong = data;
    if (!existingSong || (existingSong.owner !== "dominic" && existingSong.owner !== "shared")) {
      existingSong = null;
      songItemId = null;
    }
  } else {
    const { data: songs, error } = await db.from("diario_items")
      .select("id,title,status,data,owner")
      .eq("user_id", userId)
      .eq("kind", "song")
        .limit(200);
    if (error) throw error;
    const matchingSongs = (songs ?? []).filter((item: any) =>
      (item.owner === "dominic" || item.owner === "shared") &&
      normalized(String(item.title ?? "")) === normalized(track.trackName) &&
      normalized(String(item.data?.artist ?? "")) === normalized(track.artistName)
    );
    existingSong = matchingSongs.find((item: any) => item.status === "active") ??
      matchingSongs[0] ?? null;
    songItemId = typeof existingSong?.id === "string" ? existingSong.id : null;
  }

  if (existingSong && existingSong.status !== "active") return null;

  if (!songItemId) {
    songItemId = await idFor(`${userId}:dominic:music:${normalized(track.artistName)}:${normalized(track.trackName)}`);
    const { error: saveError } = await db.from("diario_items").upsert({
      id: songItemId,
      user_id: userId,
      kind: "song",
      owner: "dominic",
      status: "active",
      title: track.trackName,
      body: intent.reason,
      event_at: occurredAt,
      planned_for: null,
      data: {
        artist: track.artistName,
        album: track.albumName,
        spotifyUrl,
        catalogUrl: track.catalogUrl,
        coverUrl: track.coverUrl,
        durationMs: track.durationMs,
        catalogTrackId: track.catalogTrackId,
        favorite: false,
        source: "dominic_meaningful_initiative",
        proactive_event_id: sourceContextId,
        saved_reason: intent.reason,
        share_reason: intent.shareReason,
        reaction: intent.reaction,
        autonomous: true,
      },
    }, { onConflict: "id" });
    if (saveError) throw saveError;
  } else if (typeof existingSong?.data?.spotifyUrl === "string" &&
      /^https:\/\/open\.spotify\.com\/(track|search)\//.test(existingSong.data.spotifyUrl)) {
    spotifyUrl = existingSong.data.spotifyUrl;
  }

  const musicEventMetadata = {
    song_item_id: songItemId,
    spotify_url: spotifyUrl,
    catalog_url: track.catalogUrl,
    cover_url: track.coverUrl,
    reason: intent.reason,
    reaction: intent.reaction,
    share_reason: intent.shareReason,
    affinity: intent.affinity,
  };
  if (!priorEvent) {
    const { error: eventError } = await db.from("character_music_events").insert({
      user_id: userId,
      character_name: "Dominic",
      event_type: "shared_discovery",
      artist_name: track.artistName,
      track_name: track.trackName,
      album_name: track.albumName,
      spotify_track_id: null,
      spotify_artist_id: null,
      occurred_at: occurredAt,
      source_type: "dominic_proactive_brain",
      source_context_type: "proactive_event",
      source_context_id: sourceContextId,
      reason: intent.shareReason,
      significance: intent.affinity,
      metadata: musicEventMetadata,
    });
    if (eventError) throw eventError;
  } else {
    const { error: eventUpdateError } = await db.from("character_music_events")
      .update({ metadata: { ...(priorEvent.metadata ?? {}), ...musicEventMetadata } })
      .eq("id", priorEvent.id);
    if (eventUpdateError) throw eventUpdateError;
  }

  const entityKey = `${normalized(track.artistName)}:${normalized(track.trackName)}`;
  const { data: affinity, error: affinityLookupError } = await db.from("character_music_affinity")
    .select("id,interaction_count,metadata")
    .eq("user_id", userId)
    .eq("character_name", "Dominic")
    .eq("entity_type", "track")
    .eq("entity_key", entityKey)
    .maybeSingle();
  if (affinityLookupError) throw affinityLookupError;
  const affinityAlreadyCounted = affinity?.metadata?.last_proactive_event_id === sourceContextId;
  const affinityPayload = {
    affinity_score: intent.affinity,
    interaction_count: (affinity?.interaction_count ?? 0) + (affinityAlreadyCounted ? 0 : 1),
    last_seen_at: occurredAt,
    metadata: {
      source: "dominic_proactive_brain",
      last_proactive_event_id: sourceContextId,
      last_reason: intent.shareReason,
      reaction: intent.reaction,
    },
  };
  if (affinity) {
    const { error } = await db.from("character_music_affinity").update(affinityPayload).eq("id", affinity.id);
    if (error) throw error;
  } else {
    const { error } = await db.from("character_music_affinity").insert({
      user_id: userId,
      character_name: "Dominic",
      entity_type: "track",
      entity_key: entityKey,
      artist_name: track.artistName,
      track_name: track.trackName,
      first_seen_at: occurredAt,
      became_favorite_at: null,
      ...affinityPayload,
    });
    if (error) throw error;
  }

  const { data: existingChatMedia, error: chatLookupError } = await db.from("diario_items")
    .select("id")
    .eq("user_id", userId)
    .eq("kind", "chat_media")
    .contains("data", { source: "proactive-brain", proactive_event_id: sourceContextId })
    .maybeSingle();
  if (chatLookupError) throw chatLookupError;
  const chatMediaId = existingChatMedia?.id ??
    await idFor(`${userId}:dominic:music-chat-share:${sourceContextId}`);
  const { error: chatMediaError } = await db.from("diario_items").upsert({
    id: chatMediaId,
    user_id: userId,
    kind: "chat_media",
    owner: "dominic",
    status: "active",
    title: "Shared song",
    body: message,
    event_at: occurredAt,
    planned_for: null,
    data: {
      source: "proactive-brain",
      proactive_event_id: sourceContextId,
      media_type: "shared_item",
      chat_sender: "dominic",
      shared_kind: "song",
      shared_title: track.trackName,
      shared_subtitle: `Dominic's pick · ${track.artistName}`,
      shared_item_id: songItemId,
      spotify_url: spotifyUrl,
    },
  }, { onConflict: "id" });
  if (chatMediaError) throw chatMediaError;

  const { error: linkError } = await db.from("diario_links").upsert({
    user_id: userId,
    source_item_id: chatMediaId,
    target_item_id: songItemId,
    relation: "shared",
    data: { source: "proactive-brain", proactive_event_id: sourceContextId },
  }, { onConflict: "user_id,source_item_id,target_item_id,relation" });
  if (linkError) throw linkError;

  return {
    songItemId,
    chatMediaId,
    title: track.trackName,
    artist: track.artistName,
    album: track.albumName,
    spotifyUrl,
    catalogUrl: track.catalogUrl,
    coverUrl: track.coverUrl,
    reason: intent.reason,
    shareReason: intent.shareReason,
    affinity: intent.affinity,
  };
}
