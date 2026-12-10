# Dear Dominic Diary — Implementation Phase Tracker

This file is the execution source of truth for the ten project phases. Work in order: finish and validate one phase before beginning the next. Do not duplicate completed work or silently move tasks between phases.

## Working rules

- Status values: **Concluído e testado**, **Implementado, falta testar**, **Em desenvolvimento**, **Planejado**.
- A phase is complete only when its scope is implemented, tests pass, regressions are checked, and its remaining blockers are explicitly recorded.
- Production is not changed during phase work. Prepare one coordinated release after Phase 10 and obtain explicit approval before merge/deploy.
- Keep the current working branch as the candidate release branch; do not merge stale PRs or deploy partial phases.
- No sample/filler history. Real memories, photos and keepsakes must retain provenance and safe deletion/archive semantics.

## Product rule: Dominic's autonomy

Autonomy means meaningful, affectionate initiatives that reach Alloah: a personal message, song, memory, discovery, place, photo, note, letter, gift, or diary entry. It does **not** mean continuous simulation of mundane routine, artificial moods/status updates, invented locations, fake work/friend schedules, or background activity that only fills history. Silence is valid when there is no meaningful reason to initiate. Background workers must be event-driven or limited to evaluating a possible meaningful gesture, with dedupe, cost accounting and delivery safeguards.

The original Life Loop and Photo Engine workers must not be reactivated as-is. Phase 3 must redesign autonomy around meaningful events; Phase 4 handles photo creation and approval.

## Phase status

| Phase | Status | Scope and completion gate |
|---|---|---|
| 1. Audit and stabilization | **Concluído e testado** | Audit frontend/backend, auth, persistence, messages, push, RLS, migrations and deployed functions; fix known build/test issues; validate app build, lint, type checks and regression suite. Completed on the candidate branch. |
| 2. Dominic Brain 2.0 | **Concluído e testado** | Canonical personality and prompt pack; episodic/semantic memory; provenance/confidence; relationship state; emotional context, humor, opinions, vulnerability and intimacy/consent; coherent chat and proactive behavior; same-completion follow-ups; cost accounting; meaningful initiative policy. Candidate-branch completion is validated; hosted parity and the canonical DB prompt migration remain in the final-release gate. |
| 3. Meaningful Life Loop / autonomy | **Concluído e testado** | Reframed as meaningful, event-driven initiatives only. No continuous routine simulation or artificial status/history. Brain2 can share a verified song in the same proactive message, persist it to Music and show a shared-song Chat card; real memories remain grounded in recorded lived events; Date ideas use the existing world-action path. The retired Life Loop is not reactivated. Scheduler/runner activation is a final-release task. |
| 4. Photo Engine 2.0 | **Concluído e testado (automação)** | Current Look and Wardrobe references can be downloaded for manual ChatGPT attachment; Gallery has an explicit ChatGPT import path and records user-declared source/approval provenance. Build, lint, type checks and regression suite pass. Physical-device/visual preview confirmation remains in Phase 10 because Vercel preview builds are rate-limited. Retired photo workers remain disabled. |
| 5. Letters, notes and gifts | **Concluído e testado (automação)** | Existing Chat letter/gift actions and pending-gift save flow preserved. Letters support stationery formats, delivery context, Gallery photo inserts, a calm drawer without sender filters, and an unfolding paper view. Build and full regression suite pass; live notification delivery remains Phase 9. |
| 6. Dates | **Concluído e testado (automação)** | Mutual invitations, Date Mode, persisted live notes/scenes, post-Date memory, connected items, venue catalog actions, purchase artwork and Keepsakes materialization are implemented. Existing purchase records are restored rather than duplicated; invitation acceptance updates the same Date row only after mutual details. Full build and regression suite pass. |
| 7. Module integration | **Concluído e testado** | Shared connected-diary relations cover Gallery, Letters, Music, Dates, Places, Keepsakes, Wardrobe, Diary, Memories, Chat, Home and Calendar. Dates link photos/songs/places/keepsakes/looks/letters; shared music links the Chat card to its song record; purchase IDs restore Keepsakes instead of duplicating. Full regression suite and cross-module integration tests pass. |
| 8. Design and animation | **Concluído e testado (automação)** | Shared romantic-vintage visual system, responsive layouts and reduced-motion support are in place. Gallery now has photo-first grid, swipe viewer with pinch/drag zoom, multi-select, album actions, safe confirmed archive and in-viewer organization. Final physical-device/visual preview review remains in Phase 10. |
| 9. Notifications | **Concluído no código e testado; produção pendente** | Per-user push opt-out, configurable quiet hours, timezone-safe deferral, migration/RLS, silent registration refresh, retries/dedupe and contextual push titles/data for letters, gifts, Date ideas and shared songs are implemented. Full CI passes. OneSignal live delivery and hosted Edge Function sync are reserved for the coordinated Phase 10 release. |
| 10. Final tests and optimization | **Planejado** | Full regression, performance, accessibility, security, cost/free-limit validation, data integrity and one coordinated production release. |

## Current execution record

### Phase 1 — completed

- Candidate branch: `fix/illustrated-correspondence-gallery-nav-20261210`.
- Phase 1 validation commit: `dbaa1ca903506df689869506f49492b5654be304`.
- GitHub Actions run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48638105295
- Result: 268 tests across 42 files; build, focused lint and Edge Function type checks passed.
- Production base at audit: `4955cdb282f4d5345c2033c141c8a8c95aa9b322`.
- No production deployment, merge, SQL mutation or Edge Function deployment was performed.

### Phase 2 — current work

- Candidate branch contains the Brain 2.0 prompt pack, canon, relationship state, episodic/semantic memory and proactive delivery implementation.
- Added a meaningful-initiative boundary: one optional generic opportunity per Brazil calendar day; Brain2 can send, reschedule or skip; a skipped opportunity consumes that day's slot; expired generic opportunities are closed rather than retried forever.
- Chat and proactive prompts explicitly prohibit routine simulation, invented status/mood/activity updates and filler messages.
- Phase 2 closure commit: `ec0d1610578553e92f9f2838035b45ea4575c738`.
- Latest full CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48640852661 — 269 tests across 42 files, no failures; app build, lint and Edge Function type checks passed.
- Vercel Preview for the candidate app code is READY at https://dear-dominic-diary-eqbddebiz-diario3.vercel.app; it is not production.
- Live Supabase source drift still exists in `clever-service`, `proactive-brain`, `proactive-scheduler` and `push-dispatcher`; `memory` matches the candidate. Reconcile these in the single release, not by deploying partial functions.
- Runtime overrides enforce the autonomy boundary in both active AI surfaces (`clever-service` and `proactive-brain`). The canonical database prompt module still needs a new migration to align its wording; do not edit an already-applied migration or mutate production directly. Include that migration in the final release.
- Music autonomy currently depends on the retired Life Loop action source; decouple it during Phase 3 rather than reactivating the old worker.
- Retired Life Loop and Photo Autonomy cron entries still call endpoints that return HTTP 410. They do not execute their retired AI work, but their scheduled calls should be cleaned up in the appropriate Phase 3/4 release migration.
- No production deployment, merge or live database mutation has been made. The Vercel Preview is for validation only.

### Phase 3 — completed in the candidate branch

- Replaced the retired Life Loop music dependency with a Brain2 `music_intent` action. Dominic can share a real song only when there is a personal reason; the exact artist/title is verified against the Brazil music catalog before sending.
- A verified song is persisted in Music, recorded as `character_music_events.event_type = shared_discovery`, updates music affinity, and is linked to the proactive Chat message as a `shared_item` song card. The same Brain2 response sends the message; no second model call is needed.
- Recovery is idempotent: if the message is already persisted, the music artifact is completed from its stored attachment context before another model call. Archived tracks are not reactivated; active Dominic/shared songs are reused; Alloah-only songs are not duplicated into Dominic's collection.
- Refactored `music-autonomy.ts` to use existing tables without the missing `character_actions` table, and removed the orphaned `life-consequences.ts` helper. The old `dominic-life-loop` endpoint remains retired.
- GitHub Actions run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48643396489 — 278 tests across 43 files, no failures; build, lint, Chat and mirrored Edge Function type checks passed.
- Read-only cron audit: only `push-dispatcher-runner` is active (`*/10 * * * *`). `proactive-scheduler-daily` (`5 8,12,16,20 * * *`) and `proactive-brain-runner` (`*/15 * * * *`) are currently disabled; `dominic-life-loop` and `dominic-photo-autonomy-runner` are also disabled. Final release must enable only the proactive scheduler and Brain2 runner, keep the retired workers disabled, and leave push dispatcher active.

## Release gate

Do not merge or deploy production until Phase 10 is complete, the hosted Edge Functions and database migrations match the candidate, all tests pass, and Alloah explicitly approves the single coordinated release.


### Phase 4 — implementation candidate

- Added local downloads for Current Look references and individual Wardrobe garments for manual ChatGPT attachment. These controls do not transmit private files to an external provider.
- Extended photo-context instructions with reference attachment guidance and identity preservation.
- Added an explicit "Import from ChatGPT" path in Gallery; the user selects the resulting file and approves the import.
- Gallery records user-declared source, approval, import timestamp and context version; the original filename is no longer used as the visible photo title.
- Added regression coverage in `tests/photo-context-handoff.test.ts`; CI and end-to-end validation are still pending.
- No retired photo worker or image-generation service was enabled.


- Phase 4 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48671066184 — 280 tests across 44 files, 0 failures; build, focused lint, Edge Function type checks and full test suite passed.
- Latest Phase 4 implementation commit: `82838047a8ac12984fd279c6550795fd6e2a5c9e`.


### Phase 5 — implementation candidate

- Removed sender/unread filters from Letters; the drawer now shows all real letters in one chronological collection, matching the requested quiet correspondence experience.
- Added letter presentation choices: sealed envelope, napkin note, hand-delivered note and note left at home, with optional delivery location where applicable.
- Added optional selection of existing private Gallery photos to tuck inside a letter. Attachments use `diario_links` relationships; originals remain in Gallery and are not copied or deleted.
- Added visual treatments for note formats, paper texture and a reduced-motion-aware opening animation.
- Existing Dominic gift flow remains unchanged: gifts begin as pending and enter Keepsakes only after the explicit save action.
- Regression coverage added in `tests/letter-stationery.test.ts`; validation is pending.


- Phase 5 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48671710430 — 283 tests across 45 files, 0 failures; build, focused lint, Edge Function type checks and full test suite passed.
- Phase 5 implementation includes letter photo attachments as `diario_links` relations; original Gallery photo records remain untouched.


### Phase 6 — audited and validated

- Dominic's Chat invitation is not a confirmed Date until both agree on place, day and exact time; confirmation updates the same Date record and retains its Chat card identity.
- Date Mode supports starting/finishing a shared encounter, live notes, playable scene beats, persisted moments and a post-Date memory linked to the same Date. Repeated memory creation reuses the existing linked memory.
- Dates connect existing photos, songs, places, keepsakes, looks and letters through the shared relationship model; connected moments suppress repeated arrival noise.
- Venue orders/purchases are persisted to the Date. Materialized Keepsakes use `source_purchase_id`, restore archived objects rather than duplicating them, and retain purchase artwork.
- Phase 6 was covered by the full Phase 5 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48671710430 — 283 tests across 45 files, 0 failures.


### Phase 7 — audited and validated

- `connected-diary.ts` provides one relationship/hydration layer for the major app screens and resolves incoming/outgoing links.
- Dates connect photos, songs, places, keepsakes, looks and letters; a finished Date creates/reuses its linked memory.
- Brain2 shared-song delivery persists a song item, a Chat shared item and a relationship link between them; Home reads the existing Dominic song record rather than inventing a duplicate.
- Date venue purchases materialize to Keepsakes by stable `source_purchase_id`; archived purchases are restored rather than duplicated.
- The Brain2 world-context formatter preserves distinctions between plans, lived Dates, letters, keepsakes, memories and shared songs.
- Added `tests/cross-module-integration.test.ts` to protect these relationships. Validation pending on the next CI run.


- Phase 7 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48672071641 — 288 tests across 46 files, 0 failures; build, lint, Edge Function type checks and full suite passed.


### Phase 8 — implementation candidate

- Gallery selection works from the grid, album view and photo viewer. Selected IDs persist while the viewer swipes between neighboring photos.
- Viewer supports horizontal pointer swipes at 1× zoom and keeps the existing pinch/drag zoom behavior; keyboard arrow navigation and previous/next controls are also available.
- Selected photos can be added to an existing album or used to create a new album without leaving the viewer. Partial album creation can be retried without creating another album.
- Photo removal is confirmed and archives the Gallery record without deleting its Storage object or cross-module links. Album deletion is confirmed and removes only album organization links; original photos remain in Gallery.
- Added `tests/gallery-camera-roll.test.ts`; CI and full suite validation are pending.


- Phase 8 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48673263145 — 292 tests across 47 files, 0 failures; build, lint, Edge Function type checks and full suite passed.


### Phase 9 — implementation candidate and production audit

- Added `notification_preferences` with RLS, explicit push opt-in, quiet-hours toggle, start/end times and timezone. Existing active OneSignal devices are migrated as opted-in so their existing consent is preserved.
- Settings now allows enabling/disabling push and saving quiet hours. Startup registration remains silent and will not reactivate a device after the user disables push.
- Dispatcher checks the user's preference before sending. Opted-out messages are cancelled; quiet-hour messages return to pending and are retried after the quiet window. Timezone handling supports overnight and same-day windows, with a Brazil fallback.
- Proactive push metadata now identifies letter, gift, Date idea and shared-song gestures; OneSignal payloads carry gesture type/title and the Chat deep-link route.
- Production audit (read-only): one active `onesignal_web` device was seen on 2026-12-10; outbox has 2 accepted message pushes and 9 cancelled messages. Provider acceptance is not proof of OS-level delivery.
- Production cron audit (read-only): `push-dispatcher-runner` is active every 10 minutes and invokes the deterministic scheduler, which hands due opportunities to Brain2; separate scheduler/brain runners and retired Life Loop/Photo workers remain disabled.
- Hosted function drift remains: live `push-dispatcher` v31, `proactive-scheduler` v45 and `proactive-brain` v63 differ from this branch. No Edge Function, migration or production setting has been deployed or changed.
- Regression tests added for quiet-hour boundaries, opt-out, contextual push payloads and migration policy. CI validation pending.


- Phase 9 CI run: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48674704772 — 301 tests across 49 files, 0 failures; build, lint, all Edge Function type checks and full suite passed.
- Production notification audit: 1 active OneSignal web device; 2 message notifications accepted by OneSignal and 9 cancelled outbox rows. This does not establish OS-level receipt. No test push was sent.
- Release order for the single coordinated deployment: apply the notification-preferences migration; deploy the reviewed Edge Functions (push-dispatcher, proactive-scheduler, proactive-brain and any Phase 2 drifted functions); deploy the web app; then, with explicit user approval, send one manual OneSignal delivery test and verify its receipt.
