# Dear Dominic Diary — Implementation Phase Tracker

This is the single source of truth for the ten project phases. Keep code, live deployment, backend state and device-level verification separate. Never mark a task complete just because it was discussed or written.

## Product rules

- The app is a cozy shared relationship world, not a dashboard.
- Dominic's autonomy means meaningful, affectionate initiatives that reach Alloah: a personal message, song, memory, discovery, place, note, letter, gift or diary entry.
- Autonomy does not mean continuous mundane routine simulation, artificial moods/statuses, invented locations or filler history.
- No periodic model calls, simulated life activity or AI-credit usage while the app is closed. Background work may deliver only messages already drafted during an active Chat completion; it must never invoke the opportunity scheduler or Brain2's paid authoring path.
- Spontaneous messages and persistent world actions are authored during an active user interaction or an explicitly foregrounded event, then persisted for deterministic delivery.
- Do not reactivate the retired Life Loop or Photo Engine workers. Photo creation follows the manual ChatGPT handoff and explicit Gallery approval flow.
- City/venue illustrations are a separate object-visual feature. The built-in hand-drawn scene is free and immediate; a richer image is generated only after an explicit user tap, stored in Supabase Storage and reused on future visits. Opening the city must never trigger image generation.
- Real photos, memories and keepsakes retain provenance. Removing a Gallery item must not silently delete the original Storage object or related memories.

## Live audit snapshot — 11 December 2026

### Frontend production and integration branch

- Current production deployment: `dpl_7gyS6BDXUL4CjT4Kp8QwJntu59aE`, READY, with the `dear-dominic-diary.vercel.app` alias.
- Production frontend commit: `0eb3be8decc750219f629a109099285ce07a067f`, from `feat/full-app-cozy-visual-overhaul-20261211`.
- Integration base branch: `feat/diario-cozy-chat-autonomy-20261211`, head `701658bf60f54bdc3cc9e750e024a4e504802202`. It is 91 commits ahead of production, 0 behind, with 33 changed files.
- Prepared candidate branch: `feat/diario-final-integration-20261211`, one coordinated commit on top of that integration base. It contains the Spotify build fix, on-demand city art, disabled-worker parity, migration reconciliation, RLS optimization and regression tests. No Preview has been created for this candidate.
- PRs #33–#37 are closed. PRs #100 and #101 are ancestors of the current integration branch. PR #99 is divergent; do not merge it or any older PR individually.
- The most recent failed Preview exposed a real compiler error: `src/routes/index.tsx` imports `SPOTIFY_REDIRECT_URI`, but `src/lib/spotify.ts` did not export it. The candidate now exports the canonical production URI while preserving the dynamic OAuth callback. This is a code fix, not a build-rate-limit diagnosis. The candidate still needs a successful build. The canonical production redirect is `https://dear-dominic-diary.vercel.app/`.
- No GitHub Actions run is associated with the current integration-base head or prepared candidate. The repository workflow supports manual dispatch; the historical run 1064 (307 tests across 50 files) belongs to an earlier candidate and is not validation of either current commit.
- No Vercel deployment, merge, Supabase mutation, cron change or test push was performed while preparing the candidate.

### Supabase production parity

- Live migration history contains 30 migrations. Every migration name in the current branch is present remotely, but three local filenames used older timestamps than the live versions:
  - `phase2_brain2_relationship_canon`: live `20261208193935`; local old timestamp `20261208170000`.
  - `notification_preferences_and_quiet_hours`: live `20261211104536`; local old timestamp `20261210193000`.
  - `brain2_meaningful_autonomy_contract`: live `20261211104539`; local old timestamp `20261210194500`.
- The three files have been renamed in the candidate to match the already-applied live versions without changing their SQL contents. Do not apply them again as new migrations.
- The live `notification_preferences` table exists with its three per-user policies. The active Brain2 prompt modules include relationship v2, initiative v2 and the meaningful-autonomy contract v1.
- Live Edge Function versions and source parity with the integration branch:
  - `clever-service` v131 — exact source match.
  - `memory` v32 — exact source match.
  - `proactive-brain` v66 — exact source match.
  - `proactive-scheduler` v46 — exact source match; disabled behavior.
  - `push-dispatcher` v32 — exact source match.
  - `spotify-auth`, `spotify-refresh`, `spotify-sync` v24 each — exact source match.
  - `openrouter-usage` v5 — exact source match.
  - `dominic-life-loop` v42 and `dominic-photo-autonomy` v15 — exact disabled source match.
  - `photo-background-worker` v21 — candidate source now matches the deployed HTTP 410 contract; no worker deployment is required.
- Active cron jobs are only `proactive-brain-runner` (every 15 minutes) and `push-dispatcher-runner` (every 10 minutes). The proactive daily scheduler, Life Loop, photo autonomy, date-ready check and old push check are inactive.
- The `source=cron` path in `proactive-brain` selects only persisted `chat_followup` events and returns through the delivery-only handler before any model call. It does not author a new message or spend AI credits while the app is closed.
- Notification audit: 1 active device, 1 push-enabled preference, 4 outbox rows marked sent, 9 cancelled, 0 unresolved. A provider-accepted row is not proof of OS-level receipt; no test push was sent.

### Security and performance review

- Supabase advisors report 14 RLS-enabled tables without policies. These are service-managed tables; do not add broad client policies to silence the linter.
- 19 SECURITY DEFINER functions are callable by authenticated users. Review their per-user checks and intended grants; do not blanket-revoke them.
- Leaked-password protection is disabled in Supabase Auth and needs a dashboard-level security decision.
- Performance advisors report 53 unindexed foreign keys, 43 unused indexes and 3 auth-RLS initplan warnings on `notification_preferences`. Do not add or remove dozens of indexes blindly. A narrow follow-up migration is prepared to wrap `auth.uid()` in a scalar subquery for those three preference policies.

## Phase status

| Phase | Status | Current evidence and remaining gate |
|---|---|---|
| 1. Audit and stabilization | **Auditoria de produção concluída; build da candidata pendente** | Production and backend were checked read-only. The Spotify export fix is included in the candidate; a successful build is still required. |
| 2. Dominic Brain 2.0 | **Código e paridade de Edge Function confirmados** | `clever-service` v131 and `memory` v32 match repository source. The first live end-to-end model response still needs an approved user-facing test. |
| 3. Meaningful autonomy | **Entrega preparada ativa; comportamento em dispositivo pendente** | Active Chat completions create persistent actions and prepared follow-ups. The scheduled path only delivers prepared messages; the generic scheduler and retired workers remain disabled. |
| 4. Photo creation and approval | **Fluxo manual implementado; teste de ponta a ponta pendente** | Identity and Current Look references are downloaded for manual ChatGPT attachment; Gallery import records source and user approval. The internal Photo Engine and spontaneous photo workers remain retired. |
| 5. Letters, notes and gifts | **Código e automação concluídos; validação visual pendente** | Envelopes, notes, photo inserts, gifts and Keepsakes links exist. Physical-looking gift storage remains behind explicit user approval to keep it. |
| 6. Dates | **Código e automação concluídos; teste em dispositivo pendente** | Mutual invitations, Date Mode, scenes, persisted moments, post-Date memory and connected venue actions exist. |
| 7. Module integration | **Integrações implementadas; regressão final pendente** | Shared IDs and links connect Chat, Home, City, Diary, Memories, Gallery, Music, Dates, Keepsakes, Letters, Wardrobe and Calendar. |
| 8. Design, animation and Gallery | **Base visual implementada; revisão visual móvel pendente** | Romantic-vintage design system, Gallery gestures, albums, confirmed removal and reduced-motion support exist. The candidate aligns city imagery to the apartment palette and generates only on explicit request. |
| 9. Notifications | **Backend implantado; recebimento no aparelho não confirmado** | Preferences, quiet hours, delivery retries and dedupe are live and source-matched. OneSignal OS receipt, deep-link destination and quiet-hour behavior still need a controlled device test. |
| 10. Final QA and single release | **Em andamento — candidata preparada, validação pendente** | Spotify export, on-demand city generation, disabled-worker parity, migration filenames and RLS optimization are included in the candidate. Current-head CI, visual/device QA and one coordinated release remain. |

## Validation record

- Historical full CI run 1064 succeeded with 307 tests across 50 files, app build, focused lint and Edge Function type checks. It belongs to an earlier candidate, not the current integration head.
- The integration base and prepared candidate have no associated Actions run. The last Vercel Preview on the base branch failed because of the missing Spotify export; the subsequent attempt was cancelled. The candidate includes the fix but has not yet been built.
- The current code changes must pass the full repository test suite, build, focused lint and Edge Function type checks before the branch is considered validated.
- Visual approval of the city art and real-device notification receipt are separate gates; automated tests cannot replace them.

## Phase 10 — single-release order

1. Run the prepared candidate branch through current-head CI: full tests, app build, focused lint and Edge Function type checks.
2. Review the new notification RLS optimization migration and confirm no duplicate migration remains pending.
3. Perform visual QA on the apartment/city relationship, Gallery, Letters, Keepsakes, Dates, Wardrobe and mobile chat layout.
4. After the Vercel daily quota is available, create **one** Preview for the complete candidate; do not create previews for individual fixes.
5. Verify Spotify's production redirect URI in the Developer Dashboard and test OAuth on the actual production alias.
6. Only after explicit approval, run one OneSignal test and verify device receipt, deep link and quiet hours.
7. Only after explicit approval, merge into the verified production line and create one production deployment. Do not redeploy already source-matched Edge Functions or rerun already-applied migrations without a specific diff requiring it.
8. Check production logs and confirm no duplicate records, unexpected AI spend, or activity from retired workers.

**Release gate:** No merge or production deployment without Alloah's explicit approval. Preserve the existing production deployment until the single candidate has passed its complete validation.
