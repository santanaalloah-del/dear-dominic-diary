# Cozy Diary release plan — 11 December 2026

The frontend integration branch is not yet merged or deployed. The Supabase backend pieces described here are already live and source-matched; see `IMPLEMENTATION_PHASES.md` for the current read-only production audit. This release must not replay already-applied migrations or redeploy unchanged Edge Functions.

## Frontend

- Keep the chat composer inside the available screen height so the floating bottom navigation cannot cover the message field.
- Use a hand-drawn, cozy-game apartment illustration on Home instead of a realistic room photo.
- Move Morning and Night out of More and make both experiences reachable directly from Home, preserving their existing ritual screens.
- Rename Memories to Moments and present it as a scrapbook of real photos, letters, songs and dates.
- Show photo memories as photographs with their date only; do not display generated file names or empty photo titles.
- Increase Gallery photo-control touch targets.
- Give Dates and Keepsakes illustrated, more welcoming empty states.
- Clarify Wardrobe's owner and view navigation.
- Apply a consistent rounded, romantic-vintage button treatment.

## The fictional city only

- The user explicitly rejected real-world places, nearby search, geolocation and real map discovery.
- Remove the real-world Places screen and its entry from More.
- Keep the existing fictional cozy-game city as the only city experience: Home “Explore the City” opens World Experience, with its illustrated map, fictional districts and fictional venues.
- Home counts only saved catalog places from that fictional world.
- The built-in hand-drawn scene is shown immediately without image credits. A richer place illustration is generated only after the user taps the explicit action, saved to that place in Supabase Storage and reused on future visits. Never generate on city entry or place selection.
- Date place selections and timeline place links must remain inside the fictional city.

## Spotify and Photo Engine

- Persist Spotify PKCE verifier/state in local storage so the OAuth return survives PWA/browser context changes.
- Expire stale sign-in attempts and surface callback errors instead of silently swallowing them.
- Show the exact production redirect URI that must be registered in the Spotify Developer Dashboard: https://dear-dominic-diary.vercel.app/
- The in-app Photo Engine and its internal photo-generation endpoint remain retired. Chat offers the manual ChatGPT handoff: it copies the current chat/scene brief and the user downloads and attaches identity/Current Look references herself. After generating in ChatGPT, the image is explicitly imported and approved through Gallery.
- City, Date and Keepsakes object visuals are a separate user-triggered feature; they do not reactivate the retired Photo Engine or spontaneous photo workers.

## Spontaneous messages and gestures

- Require a prepared spontaneous follow-up after each visible chat reply, with a fallback message if the model omits its marker.
- Default to a 90-minute delay, with a 60–180 minute window.
- Deliver the prepared message without a second model call or model-based skip decision.
- Cancel an older prepared message if the user has already sent a newer message; preserve explicit requests for space/no contact.
- Ask Dominic to create one small, grounded letter, digital keepsake gift or Date invitation when none has been created in the previous seven days.
- Keep the generic daily proactive-AI scheduler disabled. Only the prepared chat-follow-up runner is intended to be enabled.

## Supabase release switch

The live audit already shows `proactive-brain-runner` active and `proactive-scheduler-daily` inactive. The runner's `source=cron` path only delivers persisted `chat_followup` messages created during active Chat and returns before any model call. Do not rerun the cron switch or redeploy the source-matched `clever-service` / `proactive-brain` functions merely as a precaution.

## Validation and release boundary

- The current production frontend is READY at `dear-dominic-diary.vercel.app`, from commit `0eb3be8decc750219f629a109099285ce07a067f`. This audit made no production changes.
- The user's final clarification is reflected: there is no real-world Places feature in this release; only the fictional Diary city remains.
- No GitHub Actions run is associated with the current integration-branch head. The workflow supports manual dispatch, but a current-head run is still required.
- The last actual Vercel build failure was a missing `SPOTIFY_REDIRECT_URI` export in `src/lib/spotify.ts`, imported by `src/routes/index.tsx`; it was not a rate-limit diagnostic. The export fix is staged in the integration work.
- Do not reapply the already-live migrations, mutate cron, redeploy source-matched Edge Functions or send a test push during this preflight.
- The approved release should validate and deploy the frontend once; only apply the new RLS optimization migration if it passes review, and only perform a OneSignal device test after explicit approval.
