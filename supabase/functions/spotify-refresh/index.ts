import { withSupabase } from "npm:@supabase/server@^1";

const SPOTIFY_CLIENT_ID =
  Deno.env.get("SPOTIFY_CLIENT_ID");

const SPOTIFY_TOKEN_URL =
  "https://accounts.spotify.com/api/token";


export default {
  fetch: withSupabase(
    { auth: "user" },

    async (req, ctx) => {
      try {

        // =====================================================
        // LINHAS ~15–27
        // MÉTODO
        // =====================================================

        if (req.method !== "POST") {
          return Response.json(
            {
              error:
                "Método não permitido.",
            },
            { status: 405 },
          );
        }


        // =====================================================
        // LINHAS ~28–47
        // CONFIGURAÇÃO + USUÁRIA
        // =====================================================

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


        // =====================================================
        // LINHAS ~48–73
        // CARREGAR CONEXÃO PRIVADA
        // =====================================================

        const {
          data: connection,
          error: connectionError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_connections",
            )
            .select(
              `
                id,
                refresh_token,
                access_token,
                expires_at,
                scope,
                token_type,
                is_connected
              `,
            )
            .eq(
              "user_id",
              userId,
            )
            .maybeSingle();


        if (
          connectionError ||
          !connection
        ) {
          return Response.json(
            {
              error:
                "Spotify não está conectado.",
              details:
                connectionError?.message,
            },
            { status: 404 },
          );
        }


        if (
          !connection.is_connected
        ) {
          return Response.json(
            {
              error:
                "A conexão com Spotify está desativada.",
            },
            { status: 409 },
          );
        }


        if (
          !connection.refresh_token
        ) {
          return Response.json(
            {
              error:
                "Refresh token do Spotify não encontrado.",
              reconnect_required: true,
            },
            { status: 409 },
          );
        }


        // =====================================================
        // LINHAS ~74–104
        // NÃO RENOVAR À TOA
        // =====================================================

        const body =
          await req.json().catch(
            () => ({}),
          );

        const force =
          body?.force === true;


        if (
          !force &&
          connection.expires_at
        ) {
          const expiresAtMs =
            new Date(
              connection.expires_at,
            ).getTime();

          const fiveMinutes =
            5 * 60 * 1000;


          if (
            expiresAtMs >
            Date.now() +
              fiveMinutes
          ) {
            return Response.json({
              refreshed: false,
              reason:
                "token_still_valid",
              expires_at:
                connection.expires_at,
            });
          }
        }


        // =====================================================
        // LINHAS ~105–132
        // PEDIR NOVO ACCESS TOKEN AO SPOTIFY
        // =====================================================

        const tokenBody =
          new URLSearchParams();

        tokenBody.set(
          "grant_type",
          "refresh_token",
        );

        tokenBody.set(
          "refresh_token",
          connection.refresh_token,
        );

        tokenBody.set(
          "client_id",
          SPOTIFY_CLIENT_ID,
        );


        const tokenResponse =
          await fetch(
            SPOTIFY_TOKEN_URL,
            {
              method: "POST",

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
          console.error(
            "Spotify refresh failed:",
            tokenData,
          );

          return Response.json(
            {
              error:
                "Spotify token refresh failed.",

              reconnect_required:
                tokenResponse.status ===
                400,
            },
            {
              status:
                tokenResponse.status,
            },
          );
        }


        // =====================================================
        // LINHAS ~133–153
        // NOVA EXPIRAÇÃO
        // =====================================================

        const expiresAt =
          new Date(
            Date.now() +
              Number(
                tokenData.expires_in ??
                  3600,
              ) *
                1000,
          ).toISOString();


        // Spotify pode ou não mandar um novo refresh token.
        // Se não mandar, preservamos o atual.

        const newRefreshToken =
          tokenData.refresh_token ??
          connection.refresh_token;


        // =====================================================
        // LINHAS ~154–190
        // SALVAR NOVOS TOKENS
        // =====================================================

        const {
          error: updateError,
        } =
          await ctx.supabaseAdmin
            .from(
              "spotify_connections",
            )
            .update({
              access_token:
                tokenData.access_token,

              refresh_token:
                newRefreshToken,

              token_type:
                tokenData.token_type ??
                connection.token_type ??
                "Bearer",

              scope:
                tokenData.scope ??
                connection.scope,

              expires_at:
                expiresAt,

              is_connected:
                true,

              updated_at:
                new Date().toISOString(),
            })
            .eq(
              "user_id",
              userId,
            );


        if (updateError) {
          return Response.json(
            {
              error:
                "Não consegui salvar o token renovado.",

              details:
                updateError.message,
            },
            { status: 500 },
          );
        }


        // =====================================================
        // LINHAS ~191–201
        // RESULTADO
        // =====================================================

        return Response.json({
          refreshed: true,
          expires_at:
            expiresAt,
        });


      } catch (error) {

        console.error(
          "spotify-refresh:",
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