# Dear Dominic Diary — Implementation Phase Tracker

This is the single source of truth for the ten project phases. Work in order. Close and validate one phase before advancing. Never repeat completed work or silently move scope between phases.

## Product rules

- The app is a cozy shared relationship world, not a dashboard.
- Dominic's autonomy means meaningful affectionate initiatives that reach Alloah: a personal message, song, memory, discovery, place, photo, note, letter, gift or diary entry.
- Autonomy does **not** mean continuous mundane routine simulation, artificial moods/statuses, invented locations or filler history. Silence is valid when there is no meaningful reason to initiate.
- No periodic model calls, simulated life activity or AI-credit usage while the app is closed. Background work may deliver messages already drafted during an active Chat completion; it must never invoke the opportunity scheduler or Brain2's paid authoring path.
- Spontaneous messages are authored during an active user interaction or an explicitly foregrounded event, then persisted for deterministic delivery.
- Do not reactivate the retired Life Loop or Photo Engine workers. Photo creation follows the current manual ChatGPT handoff and explicit Gallery approval flow.
- Real photos, memories and keepsakes retain provenance. Removing a Gallery item must not silently delete the original Storage object or related memories.

## Phase status

| Phase | Status | Scope and completion gate |
|---|---|---|
| 1. Audit and stabilization | **Concluído e testado no candidato** | Candidate frontend/backend audit, auth, persistence, messaging, push, RLS, migrations and deployed functions. Latest full CI run 1061 passed: app build, lint, Edge Function type checks and 307 tests across 50 files, 0 failures. |
| 2. Dominic Brain 2.0 | **Código concluído e validado; paridade de produção pendente** | GPT-6.2 Astra is the primary chat model through OpenRouter Responses API; bounded on-demand web search includes source links and is mandatory when Alloah explicitly asks to search. Gemini is isolated for memory extraction/summarization. Semantic recall uses the recent conversational thread; the prompt rejects accusations and forbids claiming a search that did not run. Hosted Edge Function parity and first live model response remain release gates. |
| 3. Meaningful autonomy | **Concluído e testado no candidato; background-AI guard corrected** | Meaningful initiatives are authored during active Chat/foreground actions and use persisted world records. The push dispatcher delivers only prewritten follow-ups; it never invokes the scheduler or paid Brain2 authoring. Retired Life Loop and timer-driven generic opportunities remain dormant. |
| 4. Photo creation and approval | **Concluído e testado por automação** | Current Look and Wardrobe references can be downloaded for manual ChatGPT attachment. Gallery has an explicit ChatGPT import path and records user-declared source/approval provenance. No retired photo worker or internal generator was reactivated. |
| 5. Letters, notes and gifts | **Concluído e testado por automação** | One calm correspondence drawer; envelopes, napkin notes, hand-delivered/left-at-home notes; optional Gallery photo inserts; paper texture and opening motion. Existing varied gift flow remains pending until explicit “Guardar na minha caixinha”. |
| 6. Dates | **Concluído e testado por automação** | Mutual invitations, Date Mode, live notes/scenes, persisted moments, post-Date memory, connected items, venue actions, purchase artwork and idempotent Keepsakes materialization. |
| 7. Module integration | **Concluído e testado** | Shared connected-diary relationships across Chat, Home, City/Places, Diary, Memories, Gallery, Music, Dates, Keepsakes, Letters, Wardrobe and Calendar. Real links and source IDs prevent duplicate records. |
| 8. Design, animation and Gallery | **Concluído e testado por automação** | Romantic-vintage visual system, responsive layouts, reduced-motion support, swipe viewer, pinch/drag zoom, multi-select, add to existing/new albums, safe confirmed removal and album deletion without deleting originals. |
| 9. Notifications | **Código concluído e testado; produção pendente** | Per-user push opt-out, quiet hours, timezone-aware deferral, silent registration refresh, retry/dedupe and contextual push titles/data for letters, gifts, Date ideas and shared songs. Live OneSignal receipt and hosted function sync remain release gates. |
| 10. Final QA and single release | **Em andamento — preflight** | Security/RLS, data integrity, performance/accessibility, free/cost limits, final full regression, migration/function parity, visual/device verification and one coordinated production release. No production release without explicit approval. |

## Validation record

| Phase | CI run | Result |
|---|---|---|
| 1 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48638105295 | 268 tests / 42 files; build, focused lint and Edge Function type checks passed. |
| 2 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48640852661 | 269 tests / 42 files; build, lint and Edge Function type checks passed. |
| 3 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48643396489 | 278 tests / 43 files; build, lint, Chat and mirrored Edge Function type checks passed. |
| 4 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48671066184 | 280 tests / 44 files; build, lint, Edge Function type checks and full suite passed. |
| 5–6 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48671710430 | 283 tests / 45 files; build, lint, Edge Function type checks and full suite passed. |
| 7 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48672071641 | 288 tests / 46 files; build, lint, Edge Function type checks and full suite passed. |
| 8 | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48673263145 | 292 tests / 47 files; build, lint, Edge Function type checks and full suite passed. |
| 9–10 preflight | https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48675327767 | 304 tests / 50 files; build, lint, all Edge Function type checks and full suite passed, including Brain2 autonomy migration and push preference tests. |

## Phase 10 — release preflight

### Confirmed release base and candidate

- Current production deployment: `dpl_BjDsJNWUc39ZBsTZFt73UDqw8Eu4`.
- Production URL: https://dear-dominic-diary-8rsuswdmw-diario3.vercel.app
- Production commit/base: `4955cdb282f4d5345c2033c141c8a8c95aa9b322`, branch `fix/cozy-game-home-ui-20261210`.
- Candidate branch: `fix/illustrated-correspondence-gallery-nav-20261210`.
- Candidate is based directly on production base: 0 commits behind and 47 changed files in the current comparison. Latest code-validated candidate commit: `89f285629ec2a71b2f43203fb06ecdf0800e4425`; later commits only update this phase ledger.
- Do **not** target `main`: it has diverged from the current production base. Use the verified production branch as the release base.
- Latest successful Vercel Preview is `dpl_7yxjC22d5yL694z554A12pxkhZgf`, built from candidate commit `7a0a908ce61d41dc45e97951edfdd38c0d0a205b`; it is READY with no production target. The five changes since that preview are Supabase Edge Function, migration and test files; no frontend files changed after the preview.
- Draft PRs #99, #100 and #101 remain open on separate stacked branches and have not been merged. Do not merge them individually; use this verified production-based candidate as the single release line. No production deployment, Supabase migration, Edge Function deployment, cron mutation or test push has been performed for this candidate.

### Dominic model and search contract

- Primary chat default: `openai/gpt-6.2-astra` through OpenRouter's Responses API; optional override: `DOMINIC_CHAT_MODEL`.
- Memory summarization stays on `google/gemini-3.8-flash` by default (`DOMINIC_MEMORY_MODEL`); direct Google memory extraction uses `GEMINI_MEMORY_MODEL` and defaults to `gemini-3.8-flash`.
- Web search uses `openrouter:web_search` with automatic provider selection, one tool call and at most three total results. Search source metadata is included and appended as compact links.
- If Alloah explicitly asks Dominic to Google/search/look something up, he must invoke search. He must never claim to have searched unless the tool actually ran and returned usable results.
- The model's documented knowledge cutoff is 2026-05-18; current events after that date still require web search.

### Production Supabase drift — must reconcile in one release

- Live Edge Functions differ from candidate: `clever-service` v128, `memory` v31, `proactive-brain` v63, `proactive-scheduler` v45 and `push-dispatcher` v31. All five must be synchronized in the coordinated release.
- Live `clever-service` v128 does not contain the GPT-6.2 Responses API/web-search integration or the new recent-thread semantic recall. Live `memory` v31 still uses the old model variable; the candidate separates `GEMINI_MEMORY_MODEL` from Dominic's chat model.
- New migrations `20261210193000_notification_preferences_and_quiet_hours.sql` and `20261210194500_brain2_meaningful_autonomy_contract.sql` are included in the candidate but not applied. The notification-preferences table is absent in production (read-only `to_regclass` check returned null). Do not edit an already-applied migration or mutate production directly.
- Read-only database audit: `notification_preferences` is absent, the new autonomy contract module has 0 active rows, there is 1 active `onesignal_web` device and 1 active cron job. The active cron is the push-dispatcher runner every 10 minutes. Live `push-dispatcher` v31 only sends existing outbox rows and does not call the scheduler or OpenRouter. The candidate remains delivery-only: it may send prewritten follow-ups, never invoke the scheduler or paid Brain2 authoring. Candidate `proactive-scheduler` is disabled and `proactive-brain` rejects non-prepared requests before database reads or AI budget reservations. Separate scheduler/brain cron runners and retired Life Loop/Photo triggers are disabled. Retired Life Loop/Photo endpoints remain deployed ACTIVE but are not scheduled; do not invoke or reactivate them.
- Read-only OneSignal audit: one active `onesignal_web` device; 2 message notifications were accepted by OneSignal and 9 outbox rows are cancelled. Provider acceptance is not proof of OS-level receipt. No test push was sent.

### Single coordinated release order

1. Finish Phase 10 checks and review every candidate migration/function diff.
2. Apply the reviewed database migrations, including notification preferences and Brain2 prompt alignment.
3. Deploy the reviewed Edge Function set together: `clever-service`, `memory`, `proactive-brain`, `proactive-scheduler` and `push-dispatcher`. Keep retired Life Loop/Photo workers disabled.
4. Merge the candidate into the verified production branch and create one Vercel production deployment.
5. After explicit approval, send one manual OneSignal test and verify device receipt, deep-link opening and quiet-hour behavior.
6. Scan production logs and confirm no regressions, duplicate records, unexpected AI spend or disabled-worker activity.

**Release gate:** Do not merge or deploy until Phase 10 is complete and Alloah explicitly approves the single coordinated release.

- Brain2 prompt audit (read-only): `get_brain2_prompt_pack(uuid)` aggregates active `character_prompt_modules`; the new migration adds an idempotent behavior module at priority 220 to make the meaningful-autonomy contract explicit without overwriting the existing character modules.

- Latest full candidate validation: https://github.com/santanaalloah-del/dear-dominic-diary/actions/runs/48719130218 — run 1061 succeeded; 307 tests across 50 files, 0 failures. App build, focused lint and all Edge Function type checks passed.
