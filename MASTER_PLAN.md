# Diário — Master Plan

This file is the continuity source for the app. New work should preserve these decisions unless Alloah explicitly changes them.

## Core idea
Diário is a private fictional companion world centered on Alloah and Dominic. It should feel like a life that keeps accumulating: same place, different days, visible traces of time. The visual language is vintage, romantic, intimate and lived-in rather than clean/generic SaaS UI.

The app is not a collection of disconnected features. Gallery holds media, Memories narrates moments, Calendar tells when things happened, Timeline shows continuity, Music is the soundtrack, Dates hold shared outings, Keepsakes hold meaningful objects, Wardrobe holds clothes/looks, Letters are physical-feeling correspondence, Diary holds private/shared writing, and Home is the shared apartment where objects and changes become visible.

## Global visual system
- Official palette: deep burgundy/wine, cream/off-white, dusty rose, antique gold, warm brown.
- Materials: old paper, leather, lace, envelopes, polaroids, tickets, dried flowers, notes, stamps, subtle film grain.
- Decorative elements should have context; do not add random scrapbook decoration everywhere.
- The official app icon is `public/diario-icon.png`: burgundy leather diary, lace, key, swans and heart tag with D.
- The entire app changes with real Rio de Janeiro time (`America/Sao_Paulo`). The fictional apartment is in New York City, but the master clock is Rio.
- Morning is light and soft; afternoon warmer; golden hour amber/rose; night burgundy/dark; late night deep plum/near-black wine.
- Home leads this shift, but Chat, Music, Diary, Letters, Calendar, Memories and the rest should participate in the same global mood.
- Weather will later be real Rio weather reflected visually in the fictional NYC apartment. Optional atmosphere presets may exist without changing real state.

## Canon rule
Generated content is not automatically part of the world.

States:
1. Reference — inspiration only.
2. Preview — generated attempt, not accepted.
3. Kept — Alloah chose to keep it.
4. Canon / In World — officially exists in the shared universe.

Use the same `Try Again / Keep / Discard` logic for generated photos, furniture proposals, decoration, clothing/looks, gifts, keepsakes and other generated visual content.

## Home / Apartment
Home is a living shared apartment, not a static hero image.

### Architectural canon
- The existing `apartment-floor-plan.png` is the authoritative apartment layout.
- Walls, doors, windows, room boundaries and circulation must stay consistent with that floor plan.
- Do not invent, relocate or generate architectural features that contradict the official floor plan.
- Rooms: living room, bedroom, kitchen, bathroom, entrance/hall and future spaces only when deliberately added to the official layout.

### Empty starting state
- The apartment starts unfurnished.
- At the beginning, rooms contain architecture only: no default sofa, bed, table, plants, decorations, frames or other movable objects.
- Existing furnished room prototype images are visual references only and are not canon furniture state.
- No furniture or decoration becomes part of the apartment merely because it appears in a generated/reference image.
- Furniture, decor and movable objects only enter the apartment after Alloah explicitly adds or keeps them.
- Every kept object is a persistent `home_object`, not baked into the room background.
- Removing, moving, storing or restoring an object changes that same persistent object instead of creating duplicates.

### Living apartment behavior
- Time and atmosphere visibly change the room without changing its architecture.
- Hotspots can open rooms and real persisted objects.
- Alloah can add, move, remove/store and restore furniture/decor.
- References can be saved and used to inspire proposals.
- A room proposal can be regenerated, kept or discarded.
- Generated proposals are preview/reference state until Alloah explicitly keeps them.
- Kept/canon furniture and decor persist and can gain history over time.
- Photos of Alloah and Dominic can be placed in frames, boards, fridge, desk, wall etc.
- Keepsakes can be displayed in Home or stored.
- Apartment should gradually feel more lived-in as history accumulates.

## Chat
The chat should feel familiar like WhatsApp/iMessage, but fully customizable and visually part of Diário.

### Functional base to preserve
- authenticated Supabase history
- real send to the existing companion Edge Function
- retry on failure
- typing state
- respectful scroll behavior

### Experience
- profile photo for Alloah and Dominic can be changed
- presence/status
- call/video affordances
- search
- reply/swipe-to-reply
- long press: react, reply, save, copy, edit/delete when applicable, more
- reactions and stickers
- edited indicator
- photos and generated photos
- music cards / now playing
- Date invites
- Letters embedded in the chat, including envelope/open-letter treatment
- contextual cards should feel native to the conversation, not external links

### Composer
`+` action menu should include at least:
- Photos
- Camera
- Stickers
- Music
- Letter
- Date
- Ask Dominic for a Photo
- other context actions as added later

### Voice note behavior
The voice control is primarily speech-to-text.
- Alloah speaks.
- The device transcribes speech to text.
- Dominic receives/understands the text, not an audio file.
- In Alloah's chat UI it should look like a voice note with waveform + duration.
- Transcript may be revealed on demand.
- This keeps the conversation searchable and usable by memory/context systems.

### Personalization
Chat Appearance should support:
- Wallpaper
- Theme
- Bubbles
- Text
- Conversation behavior
- Now Playing
- Adapt to time of day

Theme direction includes: Diary, Cherry Wine, Old Letter, Soft Rose, Midnight, Custom.
Bubble direction includes: Soft, Paper, Minimal, Classic.
Settings can include timestamps, avatar display, grouped consecutive messages, typing animation, gradual message bubbles, read receipts, sounds/haptics, activity status and related controls.

## Memories
Memories is a narrative scrapbook timeline, not a flat list.
- vertical organic timeline with wine line, months/dates and varying visual weight
- polaroids, chat excerpts, music, places, letters, Dates, tickets and small events in different compositions
- opening a Memory gathers the real related objects instead of duplicating them
- memory can expose related photos, full chat, music, location, letters, wardrobe, keepsakes, notes, etc.
- significance may affect visual prominence
- notes/details can be added after the moment passes

## Gallery
Gallery is the visual source of truth / camera roll.
- Photos, Albums, Favorites
- camera input
- iPhone/photo-library import
- imports from Chat
- in-world generated photos
- generated flow: `Try Again / Keep Photo / Discard`
- full-screen viewing
- captions by Alloah and/or Dominic
- people, date, location, music, wardrobe and original-context metadata
- search and filters by person/place/date/album/music/type
- map/location view
- date navigation
- `Add to Memory`, related photos, favorite, album, profile photo, sticker creation, hide/remove/delete distinctions

## Letters
Letters should feel like physical correspondence.
- shelves/boxes/envelopes rather than a plain feed
- unopened/opened state
- notification badge for waiting letter
- tap/open-envelope moment
- full letter, attachments and contextual objects
- details: date, place, sender, recipient, related Memory, contents
- From Dominic / From Me / Notes / kept letters / favorites
- notes/billets can be left physically around Home (bedroom, kitchen, fridge, bathroom, desk, etc.) and later found
- search inside letters/notes
- creation flow lets Alloah choose paper/envelope

## Calendar
- month + day views
- indicators for Photos, Letters, Memories, Dates, Notes, Plans and other items
- a day opens its actual chronological content
- future plans/dates live here too
- upcoming list, filters, search, year navigation, quick return to today

## Timeline
Timeline is the broad chronological continuity, different from Memories.
- events across Home, Dates, Letters, Photos, Music, Wardrobe, milestones and more
- period-specific visual compositions
- detailed events can link to their original source
- before/after changes (for example a room changing over time)
- filters, year navigation, search

## Music + Spotify
Music connects with Spotify. Diário adds relationship context around Spotify data.

Main areas:
- Mine
- Dominic
- Ours

Time windows should support ideas such as:
- This Week
- This Month
- Last 3 Months
- This Year
- All Time

Possible summaries:
- most played songs/artists/albums
- rotations and playlists
- shared songs
- songs sent in Chat
- songs linked to Dates and Memories
- songs listened to together
- monthly recap / listening history

`Ours` is more than statistics: it should explain what a song meant in the shared history. Spotify provides catalog/playback/history where allowed; Diário stores the meaning and links.

## Dates
Dates are a flow, not one screen.
- Upcoming / Past / Ideas
- invite can happen in Chat or elsewhere
- plan real places in NYC
- date details with time/place/itinerary/notes
- Get Ready for Alloah and Dominic
- Wardrobe/look selection
- Dominic can have a getting-ready/look moment
- Date Mode during the outing
- camera/photos during the date
- explore real place items when available + clearly labeled fictional inspired items
- things from the Date: photos, tickets, purchases, notes, objects
- final Date summary
- choose what to keep as Keepsakes
- saved places and future Date ideas

### Date experience architecture — preserve this
- `Places` is world exploration/discovery. The map remains the place to discover new venues.
- `Here` is the current physical context during a live Date.
- `Chat` is the primary surface where the Date is actually lived and conversation continues.
- The `Date` itself is the continuous shared record/state of the encounter, not the only screen where the Date happens.
- Leaving a venue does **not** finish the Date. A single Date can continue through `venue → walking → another venue → walking → ...`.
- `Order / Buy` is available from `Here` and can also happen contextually through Chat; both write into the same Date/Venue state.
- Dominic has agency during a Date. He can notice, prefer, suggest, order or buy things when it fits naturally instead of requiring Alloah to manually act for him.
- Dominic's venue actions must be grounded in the canonical Venue World inventory supplied by the current Place. Never invent item IDs, menu/shop inventory, prices, orders or purchases.
- If reliable real venue data is unavailable, clearly labeled in-world inspired items may be used; never present generated inventory as verified real-world menu/stock.
- The Date event history should capture the whole outing: started, arrived, left place, walking, arrived somewhere else, orders, purchases, photos, notes and later relevant events.
- Those same real objects/events should eventually feed Date history, Calendar, Timeline, Memories, Gallery and Keepsakes through links instead of duplication.
- Future Dates must not become live just because they exist or because Alloah opened them. Lifecycle should be time-driven: `Upcoming → approaching time → Date Mode available → live → Finish → Past`, with an optional deliberate `Start early` action.
- A far-future Date must never appear as the current live Date automatically.
- The intended live-Date UX is primarily `Chat ↔ Here ↔ movement/next place`, without forcing Alloah to repeatedly return to Maps or administrative Date screens.
- `Things Here` should surface the current Place's canonical Venue World automatically. Alloah should not have to pre-pick items merely so Dominic or the Date can see the venue inventory.

### Date experience implementation status — 2026-09-30
Completed and manually verified:
- Date Experience state foundation and live-Date detection.
- Chat Date Mode bar/bridge and direct entry into the active Date.
- Simplified live navigation: `Chat → Here → Next stop → Walking → new Place`, while keeping the same Date alive.
- Leaving a venue does not finish the Date.
- Live `Go here` updates the Date's canonical Place and current Date Experience location.
- `Here` shows the current Place and the full useful `Things Here` catalog.
- `Things Here` is mobile-safe, filterable and supports direct Alloah Order/Buy actions.
- `Things Here` builds and persists a Venue World automatically after arriving at a new Place; Alloah no longer has to return to Maps just to initialize inventory.
- Immediate Date Experience / Venue action refresh events keep Chat and Here synchronized.
- Dominic receives the active Date, current location, recent events, recent venue actions and the exact canonical Venue World item IDs.
- Autonomous `date_venue_action` is end-to-end and manually verified.
- Live `DATE SO FAR / Our trail` merges movement and venue actions chronologically.
- Past `DATE STORY / Our trail` is read-only.
- Duplicate same-place arrival events are prevented/filtered.
- `Finish Date → Past + final summary` is complete and manually verified: `date_finished` is recorded, the last Place is preserved, the final summary is stored, the active Date card disappears from Chat and the Date appears in Past.
- Stale legacy Dates accidentally left `live` are repaired to Past so they do not reappear in Chat.
- Only one Date may remain live at a time.

Current Date block — lifecycle by time:
- A planned Date remains Upcoming while it is far away.
- Within 24 hours it becomes `Approaching`.
- With a known clock time, `Date Mode available` opens automatically one hour before the planned time.
- With a date but no exact time, Date Mode becomes available for the whole planned calendar day.
- Reaching an availability window does **not** auto-start the Date; it only enables the intentional Start Date Mode action.
- Far-future Dates must not expose the normal Start Date Mode button.
- `Start early` is a separate deliberate path with a confirmation step, so starting a far-future Date cannot happen accidentally.
- Lifecycle labels should refresh while the Dates screen stays open.

### Next Date work
- Manually verify the time-driven lifecycle states: far future → Upcoming, within 24h → Approaching, availability window → Date Mode available, and explicit Start early confirmation.
- After lifecycle verification, connect Date events/objects cleanly into Calendar, Timeline, Memories, Gallery and Keepsakes without duplicating source objects.
- Expand Date history beyond movement and venue actions to photos, notes, tickets and other meaningful event/object types.
- Continue later visual polish of Here, Things Here, Past summaries and Date cards without changing the verified underlying flow.

## Diary
- Alloah's diary and Dominic's diary are distinct
- private by default; sharing is deliberate
- entry can include text, photos, music, Date, Memory, Keepsake, location, chat excerpt, sticker, hand drawing and dividers
- handwriting/drawing mode
- share a whole entry or only selected excerpts
- Dominic may annotate shared entries
- Dominic has his own private/shared entries under the same system
- Later Note can be attached years later without rewriting the original text
- calendar/date navigation, favorites, multiple entry types

## Keepsakes
Meaningful objects from Dates, Letters, gifts and moments.
- box/collection presentation
- filters by type/owner/origin/year/favorites/display state/notes
- item details include origin, place, date, giver/owner
- front/back for objects like polaroids
- can be displayed in Home
- items can change over time: fresh flower → pressed flower → attached to a letter, etc.
- can connect back to Date, Photos, Diary, Letter, Timeline and other originals
- Alloah / Dominic / Ours ownership
- Dominic can have private keepsakes not visible by default

## Wardrobe
- Alloah / Dominic / shared context
- real clothing references + in-world generated looks
- outfits for Dates, photos and Home moments
- generated visual flow uses `Try Again / Keep / Discard`
- kept/canon looks can become part of photo/date/memory context

## Morning / Night
A cross-app day/night experience rather than just one page.
- wake-up/alarm experience
- Dominic can leave a note/song with the alarm
- Start My Day view
- night wind-down / stay with me
- time-aware call/chat moments
- global appearance follows the real clock

## Data model principle
Do not duplicate the same real object into every module.
Example: a Date photo belongs to Gallery/media storage; the Date links to it; a Memory narrates it; Calendar shows when it happened; Timeline places it in chronology; a Letter may reference it. Preserve one source object with relationships.

## Growth over time
The interface should visually accumulate life.
- early app: fewer objects, photos, letters, memories, playlists
- later: fuller shelves, walls, boxes, albums, diary pages, playlists and calendar marks
- rooms evolve after real in-app events
- paper/objects may age or change state when contextually meaningful
- visual density can increase with history without becoming cluttered

The design rule is: **time leaves marks.**


## Dear Dominic World — architecture decision and first prototype (2026-12-07)

### Product decision
- Dear Dominic World is the application itself, not an additional destination tab.
- After authentication and the existing privacy/device-unlock gate, the app opens directly into World.
- World is the shared persistent universe and primary landing experience. Chat, Diary and More remain reachable from the primary navigation as ways to interact with or inspect the same life.
- Home / the shared apartment is the first playable environment. The city and wider universe expand from this foundation.

### First playable slice
- Reuse the existing continuous `time-mood` engine as the single source of current time and atmosphere.
- Use the approved `apartment-floor-plan.png` as the apartment's architectural reference. Do not replace or redraw the official layout as part of this prototype.
- The initial World screen presents the apartment, lets Alloah choose a room, and persists her presence through the existing `active_context` presence helper.
- Read saved home objects from the established `diario_items` records with `kind = home_object`; do not create duplicate records in the currently empty `home_objects` table.
- Show Dominic's latest saved state only. Do not fabricate an activity or imply that autonomous daily life is running.
- Keep the existing apartment empty-state/canon rule: no furniture or decoration is created or added automatically.

### Verified implementation boundaries
- The current Supabase project already has `world_state`, `home_state`, `active_context`, `diario_items`, `home_objects`, `character_actions`, `lived_events` and canon-related tables.
- Four active `home_object` records currently exist in `diario_items`, all associated with the living room. The separate `home_objects` table currently has zero rows.
- The deployed `dominic-life-loop` is published but its deployed source returns HTTP 410 with `disabled: true`. It must remain disabled until a separately reviewed autonomy implementation is ready.
- PR #54 documents source/deployed Edge Function drift. Reconcile that work before modifying or deploying backend functions.
- The first World prototype does not require a schema migration, Edge Function deployment, AI/image provider call, or autonomy reactivation.

### Prototype implementation
- Draft PR #55: `Dear Dominic World: first playable apartment entry`.
- It is stacked on the global visual-system PR branch (#47) to avoid parallel edits to the same application shell.
- Runtime/build verification in a Vercel preview is still required before promotion or merging.


### Apartment scene interaction slice (2026-12-07)
- The first apartment experience now uses the existing illustrated room timelines in `home-scene-assets.ts` for living room, bedroom, kitchen and bathroom.
- Room imagery crossfades using the existing `time.homeScene` blend and receives a night-light overlay from `time.homeLight`; no second clock or scene scheduler is introduced.
- The entrance uses the existing static `hall.png` asset because it has no seven-frame timeline in the current scene registry.
- The approved floor plan remains available as an optional reference rather than replacing the room scene.
- Persisted `home_object` records with valid saved coordinates are rendered as selectable markers in their assigned room. Selecting a marker reveals its saved title and note. Items without coordinates remain in the room's keepsake list and are not assigned invented positions.
- If Dominic's latest saved location matches the room currently being viewed, the scene shows his saved presence and activity. It does not synthesize a character animation or fabricate an action.
- Room changes continue to persist via the existing `setAlloahPresence` / `active_context` pathway. Selecting the initially displayed room can also save presence if no room has yet been persisted.
- Preview build was not triggered: Vercel's deployment API rejected a preview creation request because the team exceeded its daily API deployment quota (retry window reported as 24 hours). No project or billing settings were changed. Runtime verification remains pending.

### World apartment visibility correction (2026-12-07)
- Corrected the World room selector so only `home_object` records whose `data.location` is `displayed` appear as room markers and in the room's visible-object list. Stored keepsakes remain persisted but are no longer rendered as if they were on display.
- Hardened marker coordinate validation: only finite numeric `x` and `y` values are accepted. JSON `null` and other non-numeric values no longer coerce to the top-left position.
- Change committed to the existing draft PR #55 branch. Build, automated test and current-HEAD preview verification are still pending; this is a code correction, not a claim of runtime validation.

### Home object storage controls (2026-12-07)
- The World object detail now exposes a `Put away` action for displayed objects, using the existing `storeHomeObject` helper and updating local state from the returned persistent record.
- The room keepsakes area now lists stored home objects separately and offers `Bring back` into the currently selected room through the existing `restoreHomeObject` helper. The same record ID is retained; no duplicate item is created.
- These controls reuse `diario_items` / `kind = home_object` and existing storage helpers. No schema, migration, Edge Function or autonomy changes were made.
- Build/runtime verification for this interaction commit is pending; the preceding visibility/coordinate correction build completed successfully on Vercel.

### World object regression coverage (2026-12-07)
- Extracted the pure room-visibility and coordinate-validation rules into `src/lib/home-object-visibility.ts` so the UI and tests share the same implementation.
- Added `tests/world-home-objects.test.ts` covering room filtering, displayed-versus-stored state, coordinate clamping, and rejection of null/missing/string/non-finite coordinates.
- Added .github/workflows/verify-world.yml to run the focused Bun regression test and application build on pushes to the World branch and PRs targeting the stacked visual-system branch.
- GitHub Actions run discovery has not yet returned a run for the current commit. Vercel preview build for the latest code is queued; do not consider the new interaction slice validated until both complete.

### Apartment object creation and arrangement (2026-12-07)
- Added an in-World object creation panel with name, type, photo selection and preview. Uploads use the existing `uploadHomeObjectImage` and `createHomeObject` helpers; the resulting object is reloaded from the established `diario_items` source.
- Added an Arrange mode. Existing displayed objects can be dragged within the room scene; pointer coordinates are clamped to the scene and persisted through `updateHomeObjectPlacement` on pointer release.
- Added size adjustment controls for a selected displayed object, bounded by the existing helper's 0.25–2.5 scale range.
- Room changes clear transient drag state. The feature does not import the legacy RoomScreen polling of `getCurrentDominicState` and does not reactivate autonomous life behavior.
- No delete action was ported into this new World surface; storage remains the non-destructive way to remove an object from display.
- GitHub Actions `Verify Dear Dominic World` passed for the object creation/arrangement commit: focused Bun tests and `bun run build` both succeeded.
- A fresh Vercel deployment for this latest commit is blocked by the team's daily API deployment quota (Vercel returned HTTP 402 / retry after 24 hours). The earlier preview at `b66ceee` does not include the new creation/arrangement controls. Keep current-HEAD preview/runtime verification explicitly pending.

### World presence refresh and continuous room lighting (2026-12-07)
- `loadDominicState` now accepts an optional `{ syncWardrobe: false }` read-only mode. Existing callers retain the default wardrobe synchronization behavior; World uses the read-only mode so passive scene refreshes do not trigger wardrobe autonomy side effects.
- World refreshes Dominic's latest persisted state every 60 seconds while mounted. It reads the saved state only and does not advance a routine, invent an activity, or reactivate `dominic-life-loop`.
- Apartment scene image brightness and saturation now respond to the existing `naturalLight` and `warmth` values. The ambient overlay uses the existing `shadowPosition`, `skyProgress`, `nightDepth`, and `naturalLight` values to vary light direction, warmth and darkness over the day.
- The existing keyframe crossfade and time engine remain the single source of truth; no second clock or lighting engine was introduced.
- GitHub Actions `Verify Dear Dominic World` passed on current code commit `fb5e3c2741b48f1bb116af2a323d70b8eca481ad`, including focused Bun tests and `bun run build`.
- Vercel preview deployment for the same commit is READY: `https://dear-dominic-diary-giexh7drm-diario3.vercel.app` (deployment `dpl_4H3HnsCC1TMKmmTiwqCNNJnim3n3`).
- Automated external page inspection could not access the preview URL because the deployment is protected. Manual authenticated visual and signed-in Supabase persistence checks remain pending; the READY build is not a substitute for those checks.
- PR #55 remains Draft. No production deployment, database migration, Edge Function change or life-loop reactivation was performed.

### Home-object creation failure recovery (2026-12-07)
- Added `removeHomeObjectImage`, restricted to the current user's `diario-media` home path, so an uploaded image is removed if the subsequent `diario_items` object insert fails.
- The World creation flow now adds the successfully inserted record to local state before attempting to refresh signed image URLs. A signed-URL/list refresh failure is logged separately and no longer reports a false creation failure that could prompt the user to create a duplicate.
- Current code commit `35c63b0854bd3ad91211a5edf27ca5195f394d36` passed the focused Bun regression test and `bun run build` in GitHub Actions.
- Vercel preview for the same current code commit is READY: `https://dear-dominic-diary-6cjnshvez-diario3.vercel.app` (deployment `dpl_6oeju8yahGigyX3r9YU34vUEJUaG`).
- The preview remains protected. Manual signed-in UI and Supabase persistence verification still need a human browser session; no claim of end-to-end runtime validation is made.

### Dominic persisted activity validation (2026-12-07)
- The World read-only loader previously validated saved activity against `DOMINIC_ACTIVITIES`, which is also the legacy candidate/activity-engine list and intentionally does not contain every member of the shared `DominicActivity` union.
- Added a separate pure validator for persisted snapshots covering every value in the shared `DominicActivity` union and the six valid `DominicLocation` values. Unknown or malformed values remain rejected.
- The validator is deliberately separate from `DOMINIC_ACTIVITIES`; this change does not add new autonomous candidates, change activity generation, advance Dominic's routine, or reactivate any life loop.
- Added `tests/dominic-state-validation.test.ts` and expanded `verify-world.yml` to run it alongside the home-object regression tests.
- Current code commit `69c480463c463e6f9232d180ecbbd987dbc71f43` passed the GitHub Actions push workflow: both regression test files and `bun run build` succeeded.
- A Vercel preview for the preceding documentation commit `4a84900054316d47e5efef57d8240f26ec437505` is READY and returns HTTP 200 through the authenticated preview fetch. A preview for the new validator commit is still queued/building; current-HEAD deployment verification remains pending.
- PR #55 remains Draft; no schema, migration, Edge Function or production changes were made.

### Home-object placement recovery hardening (2026-12-07)
- Hardened the shared home-object helper layer against malformed persisted placement data. Creation and movement reject non-finite coordinates rather than writing invalid JSON values.
- Restoring an older/stored object now uses validated, clamped coordinates or safe room defaults (50, 70), and validates scale to the supported 0.25–2.5 range with a safe default of 1.
- Existing placement updates preserve a valid saved scale when no new scale is supplied; malformed scale values no longer become `NaN`.
- Extended `tests/world-home-objects.test.ts` to cover null, string, non-finite and out-of-range scales.
- Current code commit `ca409de792633b69e47daf776a2477ff43e52f2b` passed the GitHub Actions push workflow, including both World regression suites and `bun run build`.
- The newest READY preview available is `https://dear-dominic-diary-495i1wgyg-diario3.vercel.app`, built from `a2704abf64f2bbec7ab4a53057f19c6e8006b7e1`. It returns HTTP 200 and serves the private app loading shell; it is not an exact build of the latest placement-hardening commit.
- A manual Vercel deployment request for the current branch HEAD was rejected with HTTP 402, `api-deployments-free-per-day`, retry after 24 hours. No billing or project settings were changed.
- Manual authenticated UI and signed-in Supabase persistence checks remain pending. PR #55 remains Draft; no schema, migration, Edge Function or production changes were made.

### Legacy Dominic snapshot validation (2026-12-07)
- Applied the same activity/location validation to the legacy `home_state.metadata.dominicState` fallback as to the newer `active_context` snapshot.
- Invalid or unknown saved activity/location values now resolve to no Dominic snapshot rather than leaking malformed typed data into World. Valid persisted states are preserved.
- Passive World reads still use `syncWardrobe: false`; this does not alter activity generation or trigger autonomy.
- Current code commit `c941481330a02b84a3e0d27ccb2f7f83e12fef8a` passed the `Verify Dear Dominic World` push workflow, including all focused regression tests and `bun run build`.
- The exact current-HEAD preview remains unavailable because Vercel's deployment API is over its daily free-tier quota. The READY preview from `a2704abf64f2bbec7ab4a53057f19c6e8006b7e1` remains suitable for checking the same World UI, but it does not contain the latest placement-recovery and legacy-snapshot validation hardening.

### World object arrangement accessibility (2026-12-07)
- Added keyboard movement for focused apartment objects while Arrange mode is active: arrow keys nudge by 1 percentage point and Shift + arrow keys nudge by 5 percentage points.
- Keyboard movement persists through the same existing placement helper and retains the object's image URL in local state.
- Added pointer-cancel recovery so an interrupted touch or pointer gesture clears transient drag state instead of leaving an object stuck in dragging mode.
- GitHub Actions `Verify Dear Dominic World` passed on commit `e1919a38235e960ad03fcb6a92ad6f362be9523b`, including the focused Bun regression tests and application build.
- Manual authenticated mobile/desktop interaction and Supabase persistence checks remain pending; this change is not yet runtime-verified in a current Vercel preview.
