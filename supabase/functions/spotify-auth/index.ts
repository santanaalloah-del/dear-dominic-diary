import { withSupabase } from "npm:@supabase/server@^1";

const SPOTIFY_CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");

const REDIRECT_URI = "diario-spotify-login://callback";

const SPOTIFY_AUTHORIZE_URL =
  "https://accounts.spotify.com/authorize";

const SPOTIFY_TOKEN_URL =
  "https://accounts.spotify.com/api/token";

const SPOTIFY_SCOPES = [
  "user-read-private",
  "user-read-email",
  "user-top-read",
  "user-read-recently-played",
  "user-library-read",
  "playlist-read-private",
].join(" ");


function base64Url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}


async function sha256(value: string): Promise<string> {
  const data =
    new TextEncoder().encode(value);

  const digest =
    await crypto.subtle.digest(
      "SHA-256",
      data,
    );

  return base64Url(
    new Uint8Array(digest),
  );
}


function createCodeVerifier(): string {
  const bytes =
    new Uint8Array(64);

  crypto.getRandomValues(bytes);

  return base64Url(bytes);
}


function createState(): string {
  const bytes =
    new Uint8Array(32);

  crypto.getRandomValues(bytes);

  return base64Url(bytes);
}


export default {
  fetch: withSupabase(
    { auth: "user" },

    async (req, ctx) => {
      try {

        if (!SPOTIFY_CLIENT_ID) {
          return Response.json(
            {
              error:
                "SPOTIFY_CLIENT_ID não configurado.",
            },
            { status: 500 },
          );
        }


        const userId =
          ctx.userClaims?.id;

        if (!userId) {
          return Response.json(
            {
              error:
                "Usuária autenticada não encontrada.",
            },
            { status: 401 },
          );
        }


        const url =
          new URL(req.url);

        const action =
          url.searchParams.get("action");


        // =====================================================
        // START SPOTIFY LOGIN
        // =====================================================

        if (action === "start") {

          const codeVerifier =
            createCodeVerifier();

          const codeChallenge =
            await sha256(
              codeVerifier,
            );

          const state =
            createState();


          const {
            error:
              saveOAuthStateError,
          } =
            await ctx.supabase.rpc(
              "save_spotify_oauth_state",
              {
                p_code_verifier:
                  codeVerifier,

                p_oauth_state:
                  state,
              },
            );


          if (
            saveOAuthStateError
          ) {
            return Response.json(
              {
                error:
                  "Could not save Spotify OAuth state.",

                details:
                  saveOAuthStateError.message,
              },
              { status: 500 },
            );
          }


          const authorizeUrl =
            new URL(
              SPOTIFY_AUTHORIZE_URL,
            );


          authorizeUrl.searchParams.set(
            "client_id",
            SPOTIFY_CLIENT_ID,
          );

          authorizeUrl.searchParams.set(
            "response_type",
            "code",
          );

          authorizeUrl.searchParams.set(
            "redirect_uri",
            REDIRECT_URI,
          );

          authorizeUrl.searchParams.set(
            "scope",
            SPOTIFY_SCOPES,
          );

          authorizeUrl.searchParams.set(
            "code_challenge_method",
            "S256",
          );

          authorizeUrl.searchParams.set(
            "code_challenge",
            codeChallenge,
          );

          authorizeUrl.searchParams.set(
            "state",
            state,
          );


          return Response.json({
            authorize_url:
              authorizeUrl.toString(),
          });
        }


        // =====================================================
        // SPOTIFY CALLBACK
        // =====================================================

        if (
          action === "callback"
        ) {

          const body =
            await req.json();

          const code =
            body?.code;

          const returnedState =
            body?.state;


          if (
            !code ||
            !returnedState
          ) {
            return Response.json(
              {
                error:
                  "Spotify callback incompleto.",
              },
              { status: 400 },
            );
          }


          const {
            data:
              oauthState,

            error:
              oauthStateError,
          } =
            await ctx.supabase.rpc(
              "get_spotify_oauth_state",
            );


          if (
            oauthStateError ||
            !oauthState
          ) {
            return Response.json(
              {
                error:
                  "Estado OAuth não encontrado.",
              },
              { status: 400 },
            );
          }


          const storedState =
            oauthState?.oauth_state;

          const codeVerifier =
            oauthState
              ?.code_verifier;


          if (
            !storedState ||
            !codeVerifier ||
            storedState !==
              returnedState
          ) {
            return Response.json(
              {
                error:
                  "Estado OAuth inválido.",
              },
              { status: 400 },
            );
          }


          const tokenBody =
            new URLSearchParams();


          tokenBody.set(
            "client_id",
            SPOTIFY_CLIENT_ID,
          );

          tokenBody.set(
            "grant_type",
            "authorization_code",
          );

          tokenBody.set(
            "code",
            code,
          );

          tokenBody.set(
            "redirect_uri",
            REDIRECT_URI,
          );

          tokenBody.set(
            "code_verifier",
            codeVerifier,
          );


          const tokenResponse =
            await fetch(
              SPOTIFY_TOKEN_URL,
              {
                method:
                  "POST",

                headers: {
                  "Content-Type":
                    "application/x-www-form-urlencoded",
                },

                body:
                  tokenBody.toString(),
              },
            );


          const tokenData =
            await tokenResponse.json();


          if (
            !tokenResponse.ok
          ) {
            return Response.json(
              {
                error:
                  "Spotify token exchange failed.",

                details:
                  tokenData,
              },
              {
                status:
                  tokenResponse.status,
              },
            );
          }


          const expiresAt =
            new Date(
              Date.now() +
              Number(
                tokenData.expires_in ??
                3600,
              ) *
                1000,
            ).toISOString();


          const {
            error:
              saveConnectionError,
          } =
            await ctx.supabase.rpc(
              "save_spotify_connection",
              {
                p_access_token:
                  tokenData.access_token,

                p_refresh_token:
                  tokenData.refresh_token ??
                  null,

                p_token_type:
                  tokenData.token_type ??
                  "Bearer",

                p_scope:
                  tokenData.scope ??
                  null,

                p_expires_at:
                  expiresAt,
              },
            );


          if (
            saveConnectionError
          ) {
            return Response.json(
              {
                error:
                  "Could not save Spotify connection.",

                details:
                  saveConnectionError.message,
              },
              { status: 500 },
            );
          }


          return Response.json({
            connected: true,
          });
        }


        return Response.json(
          {
            error:
              "Ação inválida.",
          },
          { status: 400 },
        );

      } catch (error) {

        console.error(
          "spotify-auth:",
          error,
        );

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