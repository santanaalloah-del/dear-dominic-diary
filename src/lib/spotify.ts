const SPOTIFY_CLIENT_ID =
  "39401033dc1a4636a9e49e37674c8967";

export const SPOTIFY_REDIRECT_URI = "https://dear-dominic-diary.vercel.app/";

export function getSpotifyRedirectUri() {
  if (typeof window !== "undefined") return `${window.location.origin}/`;
  return SPOTIFY_REDIRECT_URI;
}

const SPOTIFY_TOKEN_KEY =
  "diario_spotify_token";

const SPOTIFY_VERIFIER_KEY =
  "diario_spotify_verifier";

const SPOTIFY_STATE_KEY =
  "diario_spotify_state";

const SPOTIFY_CREATED_AT_KEY =
  "diario_spotify_created_at";

const SPOTIFY_CONNECTION_ERROR_KEY =
  "diario_spotify_connection_error";

export function storeSpotifyConnectionError(error: unknown) {
  if (typeof window === "undefined") return;
  const message = error instanceof Error
    ? error.message
    : "Spotify could not complete sign-in. Check the redirect URI and try again.";
  try {
    localStorage.setItem(SPOTIFY_CONNECTION_ERROR_KEY, message);
    window.dispatchEvent(new CustomEvent("diario:spotify-connection-error"));
  } catch {
    // The sign-in error is still logged by the caller if storage is unavailable.
  }
}

export function consumeSpotifyConnectionError() {
  if (typeof window === "undefined") return null;
  try {
    const message = localStorage.getItem(SPOTIFY_CONNECTION_ERROR_KEY);
    if (message) localStorage.removeItem(SPOTIFY_CONNECTION_ERROR_KEY);
    return message;
  } catch {
    return null;
  }
}

function clearSpotifyAuthAttempt() {
  localStorage.removeItem(SPOTIFY_VERIFIER_KEY);
  localStorage.removeItem(SPOTIFY_STATE_KEY);
  localStorage.removeItem(SPOTIFY_CREATED_AT_KEY);
}

function cleanSpotifyCallbackUrl(url: URL) {
  url.searchParams.delete("code");
  url.searchParams.delete("state");
  url.searchParams.delete("error");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-private",
  "user-read-email",
  "user-read-playback-state",
  "user-read-currently-playing",
  "user-modify-playback-state",
  "user-top-read",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-library-read",
  "user-read-recently-played",
].join(" ");

type SpotifyToken = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  expires_at: number;
};

function randomString(
  length: number
) {
  const characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

  const values =
    crypto.getRandomValues(
      new Uint8Array(length)
    );

  return Array.from(
    values,
    (value) =>
      characters[
        value %
          characters.length
      ]
  ).join("");
}

async function createCodeChallenge(
  verifier: string
) {
  const data =
    new TextEncoder().encode(
      verifier
    );

  const digest =
    await crypto.subtle.digest(
      "SHA-256",
      data
    );

  return btoa(
    String.fromCharCode(
      ...new Uint8Array(digest)
    )
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function saveSpotifyToken(
  token: Omit<
    SpotifyToken,
    "expires_at"
  >
) {
  const savedToken: SpotifyToken = {
    ...token,

    expires_at:
      Date.now() +
      Math.max(
        token.expires_in - 60,
        0
      ) *
        1000,
  };

  localStorage.setItem(
    SPOTIFY_TOKEN_KEY,
    JSON.stringify(savedToken)
  );

  return savedToken;
}

function readSpotifyToken():
  | SpotifyToken
  | null {
  if (
    typeof window === "undefined"
  ) {
    return null;
  }

  const raw =
    localStorage.getItem(
      SPOTIFY_TOKEN_KEY
    );

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(
      raw
    ) as SpotifyToken;
  } catch {
    localStorage.removeItem(
      SPOTIFY_TOKEN_KEY
    );

    return null;
  }
}

export function isSpotifyConnected() {
  return Boolean(
    readSpotifyToken()
  );
}

export function disconnectSpotify() {
  if (
    typeof window === "undefined"
  ) {
    return;
  }

  localStorage.removeItem(
    SPOTIFY_TOKEN_KEY
  );
}

export async function connectSpotify() {
  if (
    typeof window === "undefined"
  ) {
    return;
  }

  const verifier =
    randomString(96);

  const challenge =
    await createCodeChallenge(
      verifier
    );

  const state =
    randomString(32);

  localStorage.setItem(
    SPOTIFY_VERIFIER_KEY,
    verifier
  );

  localStorage.setItem(
    SPOTIFY_STATE_KEY,
    state
  );

  localStorage.setItem(
    SPOTIFY_CREATED_AT_KEY,
    String(Date.now())
  );

  const authUrl =
    new URL(
      "https://accounts.spotify.com/authorize"
    );

  authUrl.search =
    new URLSearchParams({
      client_id:
        SPOTIFY_CLIENT_ID,

      response_type: "code",

      redirect_uri:
        getSpotifyRedirectUri(),

      scope:
        SPOTIFY_SCOPES,

      state,

      code_challenge_method:
        "S256",

      code_challenge:
        challenge,
    }).toString();

  window.location.assign(
    authUrl.toString()
  );
}

let spotifyFinishPromise: Promise<boolean> | null = null;

export function finishSpotifyConnection() {
  if (!spotifyFinishPromise) {
    spotifyFinishPromise = finishSpotifyConnectionOnce().finally(() => {
      spotifyFinishPromise = null;
    });
  }
  return spotifyFinishPromise;
}

async function finishSpotifyConnectionOnce() {
  if (
    typeof window === "undefined"
  ) {
    return false;
  }

  const url =
    new URL(
      window.location.href
    );

  const spotifyError =
    url.searchParams.get(
      "error"
    );

  if (spotifyError) {
    clearSpotifyAuthAttempt();
    cleanSpotifyCallbackUrl(url);
    throw new Error(`Spotify authorization failed: ${spotifyError}`);
  }

  const code =
    url.searchParams.get(
      "code"
    );

  if (!code) {
    return false;
  }

  const returnedState =
    url.searchParams.get(
      "state"
    );

  const expectedState =
    localStorage.getItem(
      SPOTIFY_STATE_KEY
    );

  const verifier =
    localStorage.getItem(
      SPOTIFY_VERIFIER_KEY
    );

  const createdAt = Number(
    localStorage.getItem(
      SPOTIFY_CREATED_AT_KEY
    )
  );

  if (
    !returnedState ||
    !expectedState ||
    !verifier ||
    !createdAt ||
    Date.now() - createdAt > 15 * 60 * 1000 ||
    returnedState !== expectedState
  ) {
    clearSpotifyAuthAttempt();
    cleanSpotifyCallbackUrl(url);
    throw new Error(
      "Spotify sign-in expired or could not be verified. Please tap Connect Spotify and try again."
    );
  }

  const response =
    await fetch(
      "https://accounts.spotify.com/api/token",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },

        body:
          new URLSearchParams({
            client_id:
              SPOTIFY_CLIENT_ID,

            grant_type:
              "authorization_code",

            code,

            redirect_uri:
              getSpotifyRedirectUri(),

            code_verifier:
              verifier,
          }),
      }
    );

  if (!response.ok) {
    const responseBody = await response.text();
    clearSpotifyAuthAttempt();
    cleanSpotifyCallbackUrl(url);
    throw new Error(
      `Spotify token exchange failed (${response.status}): ${responseBody.slice(0, 320)}`
    );
  }

  const token =
    (await response.json()) as Omit<
      SpotifyToken,
      "expires_at"
    >;

  saveSpotifyToken(token);

  clearSpotifyAuthAttempt();

  url.searchParams.delete(
    "code"
  );

  url.searchParams.delete(
    "state"
  );

  url.searchParams.delete(
    "error"
  );

  const cleanUrl =
    `${url.pathname}${
      url.search
    }${url.hash}`;

  window.history.replaceState(
    {},
    "",
    cleanUrl
  );

  return true;
}

async function refreshSpotifyToken(
  token: SpotifyToken
) {
  if (!token.refresh_token) {
    disconnectSpotify();

    return null;
  }

  const response =
    await fetch(
      "https://accounts.spotify.com/api/token",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },

        body:
          new URLSearchParams({
            client_id:
              SPOTIFY_CLIENT_ID,

            grant_type:
              "refresh_token",

            refresh_token:
              token.refresh_token,
          }),
      }
    );

  if (!response.ok) {
    disconnectSpotify();

    return null;
  }

  const refreshed =
    (await response.json()) as Omit<
      SpotifyToken,
      "expires_at"
    >;

  const saved =
    saveSpotifyToken({
      ...refreshed,

      refresh_token:
        refreshed.refresh_token ??
        token.refresh_token,
    });

  return saved;
}

export async function getSpotifyAccessToken() {
  const token =
    readSpotifyToken();

  if (!token) {
    return null;
  }

  if (
    Date.now() <
    token.expires_at
  ) {
    return token.access_token;
  }

  const refreshed =
    await refreshSpotifyToken(
      token
    );

  return (
    refreshed?.access_token ??
    null
  );
}
export type SpotifyTrack = {
  id: string;
  name: string;
  uri: string;
  externalUrl: string;
  artists: string[];
  album: string;
  coverUrl: string | null;
  durationMs: number;
};

export type SpotifyTopRange =
  | "short_term"
  | "medium_term"
  | "long_term";

export async function searchSpotifyTracks(
  query: string
): Promise<SpotifyTrack[]> {
  const cleanQuery = query.trim();

  if (!cleanQuery) {
    return [];
  }

  const accessToken =
    await getSpotifyAccessToken();

  if (!accessToken) {
    throw new Error(
      "Spotify is not connected."
    );
  }

  const url =
    new URL(
      "https://api.spotify.com/v1/search"
    );

  url.searchParams.set(
    "q",
    cleanQuery
  );

  url.searchParams.set(
    "type",
    "track"
  );

  url.searchParams.set(
    "limit",
    "10"
  );

  const response =
    await fetch(
      url.toString(),
      {
        headers: {
          Authorization:
            `Bearer ${accessToken}`,
        },
      }
    );

 if (!response.ok) {
  const body =
    await response.text();

  throw new Error(
    `Spotify search failed (${response.status}): ${body}`
  );
}

  const data =
    await response.json();

  return (
    data.tracks?.items ?? []
  ).map((track: any) => ({
    id: track.id,
    name: track.name,
    uri: track.uri,
    externalUrl:
      track.external_urls?.spotify ??
      "",
    artists:
      track.artists?.map(
        (artist: any) =>
          artist.name
      ) ?? [],
    album:
      track.album?.name ?? "",
    coverUrl:
      track.album?.images?.[0]
        ?.url ?? null,
    durationMs:
      track.duration_ms ?? 0,
  }));
}

export async function getSpotifyTopTracks(
  timeRange: SpotifyTopRange = "short_term"
): Promise<SpotifyTrack[]> {
  const accessToken =
    await getSpotifyAccessToken();

  if (!accessToken) {
    throw new Error(
      "Spotify is not connected."
    );
  }

  const url = new URL(
    "https://api.spotify.com/v1/me/top/tracks"
  );

  url.searchParams.set(
    "time_range",
    timeRange
  );

  url.searchParams.set(
    "limit",
    "10"
  );

  const response = await fetch(
    url.toString(),
    {
      headers: {
        Authorization:
          `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    const body =
      await response.text();

    throw new Error(
      `Spotify top tracks failed (${response.status}): ${body}`
    );
  }

  const data =
    await response.json();

  return (data.items ?? []).map(
    (track: any) => ({
      id: track.id,
      name: track.name,
      uri: track.uri,
      externalUrl:
        track.external_urls?.spotify ?? "",
      artists:
        track.artists?.map(
          (artist: any) =>
            artist.name
        ) ?? [],
      album:
        track.album?.name ?? "",
      coverUrl:
        track.album?.images?.[0]
          ?.url ?? null,
      durationMs:
        track.duration_ms ?? 0,
    })
  );
}


export type SpotifyPlaylist = {
  id: string;
  name: string;
  uri: string;
  externalUrl: string;
  coverUrl: string | null;
  owner: string;
  trackCount: number;
};

const mapSpotifyTrack = (track: any): SpotifyTrack => ({
  id: track.id,
  name: track.name,
  uri: track.uri,
  externalUrl: track.external_urls?.spotify ?? "",
  artists: track.artists?.map((artist: any) => artist.name) ?? [],
  album: track.album?.name ?? "",
  coverUrl: track.album?.images?.[0]?.url ?? null,
  durationMs: track.duration_ms ?? 0,
});

async function spotifyGet(path: string) {
  const accessToken = await getSpotifyAccessToken();
  if (!accessToken) throw new Error("Spotify is not connected.");
  const response = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Spotify library failed (${response.status}): ${body}`);
  }
  return response.json();
}

export async function getSpotifyPlaylists(): Promise<SpotifyPlaylist[]> {
  const data = await spotifyGet("/me/playlists?limit=50");
  return (data.items ?? []).filter(Boolean).map((playlist: any) => ({
    id: playlist.id,
    name: playlist.name,
    uri: playlist.uri,
    externalUrl: playlist.external_urls?.spotify ?? "",
    coverUrl: playlist.images?.[0]?.url ?? null,
    owner: playlist.owner?.display_name ?? playlist.owner?.id ?? "Spotify",
    trackCount: playlist.items?.total ?? playlist.tracks?.total ?? 0,
  }));
}

export async function getSpotifyLikedTracks(): Promise<SpotifyTrack[]> {
  const data = await spotifyGet("/me/tracks?limit=50");
  return (data.items ?? []).map((item: any) => item.track).filter(Boolean).map(mapSpotifyTrack);
}

export async function getSpotifyRecentlyPlayed(): Promise<SpotifyTrack[]> {
  const data = await spotifyGet("/me/player/recently-played?limit=20");
  const seen = new Set<string>();
  return (data.items ?? [])
    .map((item: any) => item.track)
    .filter((track: any) => track && !seen.has(track.id) && seen.add(track.id))
    .map(mapSpotifyTrack);
}

export async function getSpotifyPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
  const data = await spotifyGet(`/playlists/${encodeURIComponent(playlistId)}/items?limit=50`);
  return (data.items ?? [])
    .map((item: any) => item.item ?? item.track)
    .filter((track: any) => track?.type === "track")
    .map(mapSpotifyTrack);
}
