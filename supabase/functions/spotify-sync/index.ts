import { withSupabase } from "npm:@supabase/server@^1";

const SPOTIFY_CLIENT_ID =
  Deno.env.get("SPOTIFY_CLIENT_ID");

const SPOTIFY_API =
  "https://api.spotify.com/v1";

const SPOTIFY_TOKEN_URL =
  "https://accounts.spotify.com/api/token";


// ============================================================
// TIPOS
// ============================================================

type SpotifyArtist = {
  id: string;
  name: string;
  genres?: string[];
  popularity?: number;
  external_urls?: {
    spotify?: string;
  };
  images?: Array<{
    url: string;
    height?: number;
    width?: number;
  }>;
};

type SpotifyTrack = {
  id: string;
  name: string;
  popularity?: number;

  artists?: Array<{
    id: string;
    name: string;
  }>;

  album?: {
    id?: string;
    name?: string;
    images?: Array<{
      url: string;
      height?: number;
      width?: number;
    }>;
  };

  external_urls?: {
    spotify?: string;
  };
};

type RecentItem = {
  played_at: string;
  track: SpotifyTrack;
};


// ============================================================
// FETCH SPOTIFY
// ============================================================

async function spotifyFetch(
  path: string,
  accessToken: string,
) {
  const response =
    await fetch(
      `${SPOTIFY_API}${path}`,
      {
        headers: {
          Authorization:
            `Bearer ${accessToken}`,
        },
      },
    );

  const text =
    await response.text();

  let data: any = null;

  try {
    data =
      text
        ? JSON.parse(text)
        : null;
  } catch {
    data = text;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}


// ============================================================
// REFRESH TOKEN
// ============================================================

async function refreshSpotifyToken(
  connection: any,
) {
  if (!SPOTIFY_CLIENT_ID) {
    throw new Error(
      "SPOTIFY_CLIENT_ID não configurado.",
    );
  }

  if (!connection?.refresh_token) {
    throw new Error(
      "Spotify refresh token não encontrado.",
    );
  }


  const body =
    new URLSearchParams();

  body.set(
    "grant_type",
    "refresh_token",
  );

  body.set(
    "refresh_token",
    connection.refresh_token,
  );

  body.set(
    "client_id",
    SPOTIFY_CLIENT_ID,
  );


  const response =
    await fetch(
      SPOTIFY_TOKEN_URL,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },

        body:
          body.toString(),
      },
    );


  const data =
    await response.json();


  if (!response.ok) {
    throw new Error(
      `Spotify refresh failed (${response.status}): ${
        JSON.stringify(data)
      }`,
    );
  }


  const expiresAt =
    new Date(
      Date.now() +
      Number(
        data.expires_in ?? 3600,
      ) *
        1000,
    ).toISOString();


  return {
    access_token:
      data.access_token,

    refresh_token:
      data.refresh_token ??
      connection.refresh_token,

    token_type:
      data.token_type ??
      connection.token_type ??
      "Bearer",

    scope:
      data.scope ??
      connection.scope,

    expires_at:
      expiresAt,
  };
}


// ============================================================
// NORMALIZAÇÃO
// ============================================================

function normalizeArtist(
  artist: SpotifyArtist,
  rank: number,
) {
  return {
    rank,
    spotify_id:
      artist.id,

    name:
      artist.name,

    genres:
      artist.genres ?? [],

    popularity:
      artist.popularity ?? null,

    spotify_url:
      artist.external_urls
        ?.spotify ?? null,

    image_url:
      artist.images?.[0]?.url ??
      null,
  };
}


function normalizeTrack(
  track: SpotifyTrack,
  rank: number,
) {
  return {
    rank,

    spotify_id:
      track.id,

    name:
      track.name,

    artists:
      track.artists?.map(
        (artist) => ({
          id: artist.id,
          name: artist.name,
        }),
      ) ?? [],

    artist_names:
      track.artists?.map(
        (artist) =>
          artist.name,
      ) ?? [],

    album:
      track.album?.name ??
      null,

    popularity:
      track.popularity ??
      null,

    spotify_url:
      track.external_urls
        ?.spotify ?? null,

    image_url:
      track.album
        ?.images?.[0]?.url ??
      null,
  };
}


// ============================================================
// TOP ITEMS
// ============================================================

async function getTopArtists(
  token: string,
  range:
    | "short_term"
    | "medium_term"
    | "long_term",
) {
  const result =
    await spotifyFetch(
      `/me/top/artists?time_range=${range}&limit=50`,
      token,
    );


  if (!result.ok) {
    throw new Error(
      `Top artists ${range} failed (${result.status})`,
    );
  }


  return (
    result.data?.items ?? []
  ).map(
    (
      artist: SpotifyArtist,
      index: number,
    ) =>
      normalizeArtist(
        artist,
        index + 1,
      ),
  );
}


async function getTopTracks(
  token: string,
  range:
    | "short_term"
    | "medium_term"
    | "long_term",
) {
  const result =
    await spotifyFetch(
      `/me/top/tracks?time_range=${range}&limit=50`,
      token,
    );


  if (!result.ok) {
    throw new Error(
      `Top tracks ${range} failed (${result.status})`,
    );
  }


  return (
    result.data?.items ?? []
  ).map(
    (
      track: SpotifyTrack,
      index: number,
    ) =>
      normalizeTrack(
        track,
        index + 1,
      ),
  );
}


// ============================================================
// RECENTLY PLAYED
//
// Busca várias páginas para alimentar nosso histórico próprio.
// Limitamos as chamadas para não martelar a API.
// ============================================================

async function getRecentHistory(
  token: string,
) {
  const collected:
    RecentItem[] = [];

  let before:
    string | null = null;

  const sevenDaysAgo =
    Date.now() -
    7 *
      24 *
      60 *
      60 *
      1000;


  for (
    let page = 0;
    page < 10;
    page++
  ) {

    const params =
      new URLSearchParams();

    params.set(
      "limit",
      "50",
    );

    if (before) {
      params.set(
        "before",
        before,
      );
    }


    const result =
      await spotifyFetch(
        `/me/player/recently-played?${params.toString()}`,
        token,
      );


    if (!result.ok) {
      throw new Error(
        `Recently played failed (${result.status})`,
      );
    }


    const items:
      RecentItem[] =
      result.data?.items ?? [];


    if (!items.length) {
      break;
    }


    collected.push(
      ...items,
    );


    const oldest =
      items[
        items.length - 1
      ];


    const oldestTime =
      new Date(
        oldest.played_at,
      ).getTime();


    if (
      oldestTime <=
      sevenDaysAgo
    ) {
      break;
    }


    const cursorBefore =
      result.data
        ?.cursors?.before;


    if (!cursorBefore) {
      break;
    }


    before =
      String(cursorBefore);
  }


  return collected;
}


// ============================================================
// WEEKLY RANKING FROM OUR DATABASE
// ============================================================

function buildWeeklyTrackRanking(
  rows: any[],
) {
  const map =
    new Map<
      string,
      any
    >();


  for (
    const row of rows
  ) {
    const id =
      row.spotify_track_id;

    if (!id) continue;


    const current =
      map.get(id);


    if (current) {
      current.plays += 1;

      if (
        row.played_at >
        current.last_played_at
      ) {
        current.last_played_at =
          row.played_at;
      }

      continue;
    }


    map.set(
      id,
      {
        spotify_id:
          id,

        name:
          row.track_name,

        artist_names:
          row.artist_names ??
          [],

        album:
          row.album_name ??
          null,

        spotify_url:
          row.spotify_url ??
          null,

        image_url:
          row.image_url ??
          null,

        plays: 1,

        last_played_at:
          row.played_at,
      },
    );
  }


  return [
    ...map.values(),
  ]
    .sort(
      (a, b) =>
        b.plays -
        a.plays ||
        String(
          b.last_played_at,
        ).localeCompare(
          String(
            a.last_played_at,
          ),
        ),
    )
    .slice(0, 50)
    .map(
      (item, index) => ({
        rank:
          index + 1,
        ...item,
      }),
    );
}


// ============================================================
// WEEKLY ARTISTS
// ============================================================

function buildWeeklyArtistRanking(
  rows: any[],
) {
  const counts =
    new Map<
      string,
      number
    >();


  for (
    const row of rows
  ) {
    for (
      const artist of
      row.artist_names ?? []
    ) {
      counts.set(
        artist,
        (
          counts.get(
            artist,
          ) ?? 0
        ) + 1,
      );
    }
  }


  return [
    ...counts.entries(),
  ]
    .sort(
      (a, b) =>
        b[1] - a[1],
    )
    .slice(0, 50)
    .map(
      (
        [name, plays],
        index,
      ) => ({
        rank:
          index + 1,
        name,
        plays,
      }),
    );
}


// ============================================================
// GENRES
// ============================================================

function buildGenreRanking(
  artists: any[],
) {
  const scores =
    new Map<
      string,
      number
    >();


  for (
    const artist of artists
  ) {
    const weight =
      Math.max(
        1,
        51 -
          Number(
            artist.rank ?? 50,
          ),
      );


    for (
      const genre of
      artist.genres ?? []
    ) {
      scores.set(
        genre,
        (
          scores.get(
            genre,
          ) ?? 0
        ) + weight,
      );
    }
  }


  return [
    ...scores.entries(),
  ]
    .sort(
      (a, b) =>
        b[1] - a[1],
    )
    .slice(0, 30)
    .map(
      (
        [genre, score],
        index,
      ) => ({
        rank:
          index + 1,
        genre,
        score,
      }),
    );
}


// ============================================================
// MAIN
// ============================================================

export default {
  fetch: withSupabase(
    { auth: "user" },

    async (req, ctx) => {
      const userId =
        ctx.userClaims?.id;


      try {

        // =====================================================
        // METHOD
        // =====================================================

        if (
          req.method !== "POST"
        ) {
          return Response.json(
            {
              error:
                "Método não permitido.",
            },
            { status: 405 },
          );
        }


        if (!userId) {
          return Response.json(
            {
              error:
                "Usuária autenticada não encontrada.",
            },
            { status: 401 },
          );
        }


        // =====================================================
        // SYNC START
        // =====================================================

        await ctx.supabaseAdmin
          .from(
            "spotify_sync_state",
          )
          .upsert(
            {
              user_id:
                userId,

              sync_type:
                "music_profile",

              status:
                "running",

              last_started_at:
                new Date()
                  .toISOString(),

              last_error:
                null,

              updated_at:
                new Date()
                  .toISOString(),
            },
            {
              onConflict:
                "user_id,sync_type",
            },
          );


        // =====================================================
        // PRIVATE CONNECTION
        // =====================================================

        const {
          data:
            connection,

          error:
            connectionError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_connections",
            )
            .select("*")
            .eq(
              "user_id",
              userId,
            )
            .maybeSingle();


        if (
          connectionError ||
          !connection ||
          !connection.is_connected
        ) {
          throw new Error(
            "Spotify não está conectado.",
          );
        }


        let accessToken =
          connection.access_token;

        let currentConnection =
          connection;


        // =====================================================
        // REFRESH IF NEEDED
        // =====================================================

        const expiresAt =
          connection.expires_at
            ? new Date(
                connection.expires_at,
              ).getTime()
            : 0;


        const fiveMinutes =
          5 * 60 * 1000;


        if (
          !accessToken ||
          expiresAt <
            Date.now() +
              fiveMinutes
        ) {

          const refreshed =
            await refreshSpotifyToken(
              connection,
            );


          accessToken =
            refreshed.access_token;


          const {
            error:
              refreshSaveError,
          } =
            await ctx.supabaseAdmin
              .from(
                "spotify_connections",
              )
              .update({
                ...refreshed,

                is_connected:
                  true,

                updated_at:
                  new Date()
                    .toISOString(),
              })
              .eq(
                "user_id",
                userId,
              );


          if (
            refreshSaveError
          ) {
            throw new Error(
              `Could not save refreshed Spotify token: ${refreshSaveError.message}`,
            );
          }


          currentConnection = {
            ...connection,
            ...refreshed,
          };
        }


        // =====================================================
        // SPOTIFY PROFILE
        // =====================================================

        const profileResult =
          await spotifyFetch(
            "/me",
            accessToken,
          );


        if (
          !profileResult.ok
        ) {
          throw new Error(
            `Spotify profile failed (${profileResult.status})`,
          );
        }


        const spotifyProfile =
          profileResult.data;


        // =====================================================
        // THREE OFFICIAL TIME RANGES
        // =====================================================

        const [
          shortArtists,
          mediumArtists,
          longArtists,

          shortTracks,
          mediumTracks,
          longTracks,
        ] =
          await Promise.all([
            getTopArtists(
              accessToken,
              "short_term",
            ),

            getTopArtists(
              accessToken,
              "medium_term",
            ),

            getTopArtists(
              accessToken,
              "long_term",
            ),

            getTopTracks(
              accessToken,
              "short_term",
            ),

            getTopTracks(
              accessToken,
              "medium_term",
            ),

            getTopTracks(
              accessToken,
              "long_term",
            ),
          ]);


        // =====================================================
        // RECENT LISTENING
        // =====================================================

        const recentHistory =
          await getRecentHistory(
            accessToken,
          );


        // =====================================================
        // STORE RECENT PLAYS
        // =====================================================

        const recentRows =
          recentHistory
            .filter(
              (item) =>
                item?.track?.id &&
                item?.played_at,
            )
            .map(
              (item) => ({
                user_id:
                  userId,

                spotify_track_id:
                  item.track.id,

                track_name:
                  item.track.name,

                artist_names:
                  item.track.artists
                    ?.map(
                      (artist) =>
                        artist.name,
                    ) ?? [],

                album_name:
                  item.track.album
                    ?.name ?? null,

                played_at:
                  item.played_at,

                spotify_url:
                  item.track
                    .external_urls
                    ?.spotify ?? null,

                image_url:
                  item.track
                    .album
                    ?.images?.[0]
                    ?.url ?? null,

                metadata: {},
              }),
            );


        if (
          recentRows.length
        ) {
          const {
            error:
              recentInsertError,
          } =
            await ctx.supabaseAdmin
              .from(
                "spotify_recent_tracks",
              )
              .upsert(
                recentRows,
                {
                  onConflict:
                    "user_id,spotify_track_id,played_at",

                  ignoreDuplicates:
                    true,
                },
              );


          if (
            recentInsertError
          ) {
            throw new Error(
              `Could not store recent tracks: ${recentInsertError.message}`,
            );
          }
        }


        // =====================================================
        // READ OUR TRUE 7-DAY WINDOW
        // =====================================================

        const sevenDaysAgo =
          new Date(
            Date.now() -
              7 *
                24 *
                60 *
                60 *
                1000,
          ).toISOString();


        const {
          data:
            weeklyRows,

          error:
            weeklyRowsError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_recent_tracks",
            )
            .select(
              `
                spotify_track_id,
                track_name,
                artist_names,
                album_name,
                played_at,
                spotify_url,
                image_url
              `,
            )
            .eq(
              "user_id",
              userId,
            )
            .gte(
              "played_at",
              sevenDaysAgo,
            )
            .order(
              "played_at",
              {
                ascending:
                  false,
              },
            );


        if (
          weeklyRowsError
        ) {
          throw new Error(
            `Could not build weekly profile: ${weeklyRowsError.message}`,
          );
        }


        const weeklyTracks =
          buildWeeklyTrackRanking(
            weeklyRows ?? [],
          );


        const weeklyArtists =
          buildWeeklyArtistRanking(
            weeklyRows ?? [],
          );


        // =====================================================
        // GENRES
        // =====================================================

        const genres =
          buildGenreRanking([
            ...shortArtists,
            ...mediumArtists,
            ...longArtists,
          ]);


        // =====================================================
        // MUSIC PROFILE
        // =====================================================

        const topArtists = {
          week:
            weeklyArtists,

          four_weeks:
            shortArtists,

          six_months:
            mediumArtists,

          long_term:
            longArtists,
        };


        const topTracks = {
          week:
            weeklyTracks,

          four_weeks:
            shortTracks,

          six_months:
            mediumTracks,

          long_term:
            longTracks,
        };


        const listeningSummary =
          JSON.stringify({
            week: {
              top_artist:
                weeklyArtists?.[0]
                  ?.name ??
                null,

              top_track:
                weeklyTracks?.[0]
                  ?.name ??
                null,
            },

            four_weeks: {
              top_artist:
                shortArtists?.[0]
                  ?.name ??
                null,

              top_track:
                shortTracks?.[0]
                  ?.name ??
                null,
            },

            six_months: {
              top_artist:
                mediumArtists?.[0]
                  ?.name ??
                null,

              top_track:
                mediumTracks?.[0]
                  ?.name ??
                null,
            },

            long_term: {
              top_artist:
                longArtists?.[0]
                  ?.name ??
                null,

              top_track:
                longTracks?.[0]
                  ?.name ??
                null,
            },
          });


        const {
          error:
            profileSaveError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_music_profile",
            )
            .upsert(
              {
                user_id:
                  userId,

                top_artists:
                  topArtists,

                top_tracks:
                  topTracks,

                top_genres:
                  genres,

                recent_artists:
                  weeklyArtists,

                recent_tracks:
                  weeklyTracks,

                listening_summary:
                  listeningSummary,

                last_synced_at:
                  new Date()
                    .toISOString(),

                updated_at:
                  new Date()
                    .toISOString(),
              },

              {
                onConflict:
                  "user_id",
              },
            );


        if (
          profileSaveError
        ) {
          throw new Error(
            `Could not save music profile: ${profileSaveError.message}`,
          );
        }


        // =====================================================
        // UPDATE CONNECTION PROFILE
        // =====================================================

        const {
          error:
            connectionUpdateError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_connections",
            )
            .update({
              spotify_user_id:
                spotifyProfile?.id ??
                null,

              display_name:
                spotifyProfile
                  ?.display_name ??
                null,

              email:
                spotifyProfile
                  ?.email ??
                null,

              country:
                spotifyProfile
                  ?.country ??
                null,

              product:
                spotifyProfile
                  ?.product ??
                null,

              updated_at:
                new Date()
                  .toISOString(),
            })
            .eq(
              "user_id",
              userId,
            );


        if (
          connectionUpdateError
        ) {
          console.error(
            "Spotify profile metadata:",
            connectionUpdateError,
          );
        }


        // =====================================================
        // SYNC COMPLETE
        // =====================================================

        const completedAt =
          new Date()
            .toISOString();


        await ctx.supabaseAdmin
          .from(
            "spotify_sync_state",
          )
          .upsert(
            {
              user_id:
                userId,

              sync_type:
                "music_profile",

              status:
                "success",

              last_completed_at:
                completedAt,

              last_error:
                null,

              next_sync_after:
                new Date(
                  Date.now() +
                    60 *
                      60 *
                      1000,
                ).toISOString(),

              metadata: {
                recent_items_received:
                  recentHistory.length,

                week_tracks:
                  weeklyTracks.length,

                week_artists:
                  weeklyArtists.length,

                four_week_tracks:
                  shortTracks.length,

                six_month_tracks:
                  mediumTracks.length,

                long_term_tracks:
                  longTracks.length,
              },

              updated_at:
                completedAt,
            },

            {
              onConflict:
                "user_id,sync_type",
            },
          );


        // =====================================================
        // RESULT
        // =====================================================

        return Response.json({
          synced: true,

          spotify_user:
            spotifyProfile
              ?.display_name ??
            spotifyProfile?.id ??
            null,

          ranges: {
            week: {
              artists:
                weeklyArtists
                  .length,

              tracks:
                weeklyTracks
                  .length,
            },

            four_weeks: {
              artists:
                shortArtists
                  .length,

              tracks:
                shortTracks
                  .length,
            },

            six_months: {
              artists:
                mediumArtists
                  .length,

              tracks:
                mediumTracks
                  .length,
            },

            long_term: {
              artists:
                longArtists
                  .length,

              tracks:
                longTracks
                  .length,
            },
          },

          last_synced_at:
            completedAt,
        });


      } catch (error) {

        console.error(
          "spotify-sync:",
          error,
        );


        if (userId) {
          await ctx.supabaseAdmin
            .from(
              "spotify_sync_state",
            )
            .upsert(
              {
                user_id:
                  userId,

                sync_type:
                  "music_profile",

                status:
                  "failed",

                last_error:
                  error instanceof Error
                    ? error.message
                    : "Erro desconhecido",

                updated_at:
                  new Date()
                    .toISOString(),
              },

              {
                onConflict:
                  "user_id,sync_type",
              },
            );
        }


        return Response.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "Erro desconhecido",
          },
          { status: 500 },
        );
      }
    },
  ),
};