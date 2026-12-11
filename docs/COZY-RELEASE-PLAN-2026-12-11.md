# Cozy Diary release plan — 11 December 2026

This branch stages one coordinated release. Nothing in this plan has been deployed to production or applied to Supabase yet.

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

## Places

- Remove the fixed New York map bounds and center.
- Request the device's location when the map opens, with a visible “Use my location” control.
- Use the current map viewport as the search area; allow text search for a city when location permission is unavailable.
- Keep Places as the real-world discovery map; the Home “Explore the city” experience remains the in-app world.

## Spotify and Photo Engine

- Persist Spotify PKCE verifier/state in local storage so the OAuth return survives PWA/browser context changes.
- Expire stale sign-in attempts and surface callback errors instead of silently swallowing them.
- Show the exact production redirect URI that must be registered in the Spotify Developer Dashboard: https://dear-dominic-diary.vercel.app/
- Add a direct Photo Engine entry in chat. It opens ChatGPT and copies the chat/scene brief; after generating, the image can be imported through Gallery.

## Spontaneous messages and gestures

- Require a prepared spontaneous follow-up after each visible chat reply, with a fallback message if the model omits its marker.
- Default to a 90-minute delay, with a 60–180 minute window.
- Deliver the prepared message without a second model call or model-based skip decision.
- Cancel an older prepared message if the user has already sent a newer message; preserve explicit requests for space/no contact.
- Ask Dominic to create one small, grounded letter, digital keepsake gift or Date invitation when none has been created in the previous seven days.
- Keep the generic daily proactive-AI scheduler disabled. Only the prepared chat-follow-up runner is intended to be enabled.

## Supabase release switch

The file `supabase/ops/activate-prepared-chat-followups.sql` is an operations script for the approved release. It enables the existing `proactive-brain-runner` cron job and explicitly keeps `proactive-scheduler-daily` inactive. It has not been executed.

The Edge Functions `clever-service` and `proactive-brain` must be deployed before running that SQL switch.

## Validation and release boundary

- The current production deployment remains untouched.
- GitHub reports no repository Actions workflow runs for this branch.
- Vercel's automatic preview check is blocked by the account's `build-rate-limit`; this is not a compiler diagnostic, so the branch has not received a successful Vercel build validation.
- Do not activate the Supabase cron job or deploy the frontend/functions until the owner approves the complete package.
- The approved release should coordinate the Vercel frontend deployment, the two Supabase Edge Function deployments, and the cron activation script in one release window.
