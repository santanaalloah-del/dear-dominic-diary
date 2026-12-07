import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dear Dominic shared visual system", () => {
  const visualTokens = read("../src/visual-system.css");
  const screenStyles = read("../src/components/diary-visuals.css");
  const rootRoute = read("../src/routes/__root.tsx");
  const indexRoute = read("../src/routes/index.tsx");

  test("keeps the three established type families connected to legacy aliases", () => {
    expect(visualTokens).toContain('--type-display: "Cormorant Garamond"');
    expect(visualTokens).toContain('--type-body: "Libre Franklin"');
    expect(visualTokens).toContain('--type-handwritten: "Caveat"');
    expect(visualTokens).toContain("--font-display: var(--type-display)");
    expect(visualTokens).toContain("--font-body: var(--type-body)");
    expect(visualTokens).toContain("--font-hand: var(--type-handwritten)");
  });

  test("loads the visual foundation and screen-level styles", () => {
    expect(rootRoute).toContain('import visualSystemCss from "../visual-system.css?url"');
    expect(rootRoute).toContain("href: visualSystemCss");
    expect(indexRoute).toContain('import "@/components/diary-visuals.css"');
  });

  test("opts the redesigned screens into scoped styling", () => {
    for (const screen of [
      "more-screen visual-polished",
      "diary-screen diary-live visual-polished",
      "letters-screen letters-live visual-polished",
      "gallery-screen gallery-live visual-polished",
    ]) {
      expect(indexRoute).toContain(screen);
    }
    expect(screenStyles).toContain(".visual-polished.more-screen");
    expect(screenStyles).toContain(".visual-polished.diary-live");
  });

  test("extends the visual language to the remaining feature modules", () => {
    expect(read("../src/components/wardrobe-screen.tsx")).toContain("wardrobe-screen wardrobe-live visual-polished");
    expect(read("../src/components/photo-engine-screen.tsx")).toContain("photo-engine-screen visual-polished");
    expect(read("../src/components/places-experience-screen.tsx")).toContain("places-experience-shell visual-polished");
    expect(read("../src/components/dates-screen.tsx")).toContain("dates-experience visual-polished");
    expect(read("../src/components/connected-calendar-screen.tsx")).toContain("connected-calendar-screen visual-polished");
    expect(read("../src/components/connected-timeline-screen.tsx")).toContain("connected-timeline-screen visual-polished");
    expect(screenStyles).toContain(".visual-polished > .connected-screen-intro");
    expect(screenStyles).toContain(".visual-polished > .photo-engine-intro");
  });

  test("new shared visual foundation avoids emergency !important overrides", () => {
    const sharedFoundation = screenStyles.split("SCREEN MIGRATION · DIARY + MORE")[0];
    expect(sharedFoundation).not.toContain("!important");
  });

  test("moves initial Places, Keepsakes and Wardrobe surfaces in their original cascade order", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("PLACES + KEEPSAKES · POLISH");
    expect(activeStylesheet).not.toContain("WARDROBE · CLOSET + LOOKS POLISH");
    expect(screenStyles).toContain(".places-live .dates-tabs");
    expect(screenStyles).toContain(".keepsake-card::before");
    expect(screenStyles).toContain(".wardrobe-item-grid");
    expect(screenStyles.indexOf("PLACES + KEEPSAKES · POLISH")).toBeLessThan(screenStyles.indexOf("MUSIC · RECORD SHELF POLISH"));
    expect(screenStyles.indexOf("MUSIC · RECORD SHELF POLISH")).toBeLessThan(screenStyles.indexOf("WARDROBE · CLOSET + LOOKS POLISH"));
    expect(screenStyles.indexOf("WARDROBE · CLOSET + LOOKS POLISH")).toBeLessThan(screenStyles.indexOf("DATES · PLANS THAT BECOME MEMORIES"));
  });

  test("moves Places, Keepsakes and Wardrobe archive treatments out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("WORLD ROOMS · PLACES / KEEPSAKES / WARDROBE");
    expect(activeStylesheet).not.toContain("Wardrobe night-safe readable ink");
    expect(activeStylesheet).not.toContain(".places-live .places-index");
    expect(activeStylesheet).not.toContain(".keepsakes-live .keepsakes-summary");
    expect(activeStylesheet).not.toContain(".wardrobe-live .wardrobe-closet");
    expect(screenStyles).toContain("WORLD ROOMS · PLACES / KEEPSAKES / WARDROBE");
    expect(screenStyles).toContain("Wardrobe night-safe readable ink");
    expect(screenStyles).toContain(".places-live .places-index");
    expect(screenStyles).toContain(".keepsakes-live .keepsakes-summary");
    expect(screenStyles).toContain(".wardrobe-live .wardrobe-closet");
  });

  test("keeps the Dates migration heading inside a valid CSS comment", () => {
    expect(screenStyles).toContain("/* =========================================================\n   SCREEN MIGRATION · DATES");
  });

  test("moves the complete Dates planning screen styling out of the global stylesheet", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("DATES · PLANS THAT BECOME MEMORIES");
    expect(activeStylesheet).not.toContain(".dates-screen.dates-live");
    expect(activeStylesheet).not.toContain(".dates-screen .date-life-cycle");
    expect(screenStyles).toContain("DATES · PLANS THAT BECOME MEMORIES");
    expect(screenStyles).toContain(".dates-screen.dates-live");
    expect(screenStyles).toContain(".dates-screen .date-life-cycle");
  });

  test("moves Music record-shelf and full player styling out of the global stylesheet", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("MUSIC · RECORD SHELF POLISH");
    expect(activeStylesheet).not.toContain(".music-screen .spotify-live-player");
    expect(activeStylesheet).not.toContain(".music-screen .spotify-top-rotation");
    expect(screenStyles).toContain("MUSIC · RECORD SHELF POLISH");
    expect(screenStyles).toContain(".music-screen .spotify-live-player");
    expect(screenStyles).toContain(".music-screen .spotify-top-rotation");
    expect(screenStyles).toContain(".music-live .screen-intro");
  });

  test("moves Calendar and Timeline base, interaction and final polish styles", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("CALENDAR + TIMELINE · POLISH");
    expect(activeStylesheet).not.toContain(".calendar-screen.calendar-live");
    expect(activeStylesheet).not.toContain(".timeline-entry:active");
    expect(screenStyles).toContain("CALENDAR + TIMELINE · POLISH");
    expect(screenStyles).toContain(".calendar-screen.calendar-live");
    expect(screenStyles).toContain(".timeline-entry:active");
    expect(screenStyles).toContain(".calendar-day-detail");
  });

  test("moves the apartment room editor and its lighting passes out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("APARTMENT ROOM · iOS + DIÁRIO POLISH");
    expect(activeStylesheet).not.toContain("ROOMS · CONTINUOUS TIME LIGHT");
    expect(activeStylesheet).not.toContain("ROOM / APARTMENT ROOM · POLISH");
    expect(activeStylesheet).not.toContain("The floor plan now reads the same sky progression");
    expect(screenStyles).toContain("APARTMENT ROOM · iOS + DIÁRIO POLISH");
    expect(screenStyles).toContain("ROOMS · CONTINUOUS TIME LIGHT");
    expect(screenStyles).toContain("ROOM / APARTMENT ROOM · POLISH");
    expect(screenStyles).toContain("The floor plan now reads the same sky progression");
    expect(screenStyles).toContain(".apartment-screen .room-object-sheet");
    expect(screenStyles).toContain(".room-screen.apartment-screen");
  });

  test("moves the complete Morning/Night Day Cycle screen out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("MORNING / NIGHT · DAY CYCLE POLISH");
    expect(activeStylesheet).not.toContain(".day-cycle-moment-list");
    expect(screenStyles).toContain("MORNING / NIGHT · DAY CYCLE POLISH");
    expect(screenStyles).toContain(".day-cycle-screen");
    expect(screenStyles).toContain(".day-cycle-morning");
    expect(screenStyles).toContain(".day-cycle-night");
    expect(screenStyles).toContain(".day-cycle-moment-list");
  });

  test("moves References and Settings base and final polish out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("REFERENCES + SETTINGS · POLISH");
    expect(activeStylesheet).not.toContain("References: mais contraste");
    expect(activeStylesheet).not.toContain(".reference-subject-strip");
    expect(activeStylesheet).not.toContain(".settings-group > header");
    expect(screenStyles).toContain("REFERENCES + SETTINGS · POLISH");
    expect(screenStyles).toContain("References: mais contraste");
    expect(screenStyles).toContain(".reference-subject-strip");
    expect(screenStyles).toContain(".settings-group > header");
  });

  test("moves More directory overrides, Music track alignment and Chat core layout", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("More: voltar para lista bonita");
    expect(activeStylesheet).not.toContain("Music: botão Send to chat no lugar certo");
    expect(activeStylesheet).not.toContain("Chat volta a ser uma tela fechada");
    expect(activeStylesheet).not.toContain(".screen-chat .messenger-header");
    expect(screenStyles).toContain("More: voltar para lista bonita");
    expect(screenStyles).toContain("Music: botão Send to chat no lugar certo");
    expect(screenStyles).toContain("Chat volta a ser uma tela fechada");
    expect(screenStyles).toContain(".screen-chat .messenger-header");
    expect(screenStyles).toContain(".chat-scroll-anchor");
  });

  test("moves legacy Chat header, message and composer polish out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("CHAT · POLISH");
    expect(activeStylesheet).not.toContain(".diario-chat-header");
    expect(activeStylesheet).not.toContain(".diario-chat-composer");
    expect(screenStyles).toContain("CHAT · POLISH");
    expect(screenStyles).toContain(".diario-chat-header");
    expect(screenStyles).toContain(".diario-chat-composer");
    expect(screenStyles.indexOf("CHAT · POLISH")).toBeLessThan(screenStyles.indexOf("CHAT SCREEN · CORE LAYOUT + MESSAGE FLOW"));
  });

  test("moves Chat-only app-shell viewport rules out of global CSS", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("CHAT FULL CONTENT VIEWPORT");
    expect(activeStylesheet).not.toContain(".app-shell:has(.screen-chat) .app-shell-statusbar");
    expect(screenStyles).toContain("CHAT FULL CONTENT VIEWPORT");
    expect(screenStyles).toContain(".app-shell:has(.screen-chat) .app-shell-statusbar");
    expect(screenStyles).toContain(".app-shell-content.screen-chat");
  });

  test("moves the final Chat mobile polish block out of the global stylesheet", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("CHAT · avatarless message rows");
    expect(activeStylesheet).not.toContain("Chat header + voice notes · iPhone polish");
    expect(activeStylesheet).not.toContain("Chat composer · keep typed text readable");
    expect(screenStyles).toContain("CHAT · avatarless message rows");
    expect(screenStyles).toContain(".screen-chat .messenger-header");
    expect(screenStyles).toContain(".screen-chat .messenger-composer textarea");
  });

  test("moves Gallery, Letters and Memories archive styling out of the global stylesheet", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("Shared archive-paper ink: these are physical objects");
    expect(activeStylesheet).not.toContain("GALLERY · real camera roll");
    expect(activeStylesheet).not.toContain("LETTERS · actual envelope drawer");
    expect(activeStylesheet).not.toContain("MEMORIES · scrapbook timeline");
    expect(screenStyles).toContain("Shared archive-paper ink: these are physical objects");
    expect(screenStyles).toContain(".gallery-live .gallery-live-tabs");
    expect(screenStyles).toContain(".letters-live .letters-drawer");
    expect(screenStyles).toContain(".memories-live .memories-timeline");
  });

  test("moves the core More, Diary, Letters, Gallery and Memories layouts", () => {
    const activeStylesheet = read("../src/styles.css");
    for (const marker of ["MORE · iOS DIRECTORY", "DIARY · PRIVATE NOTEBOOK", "LETTERS · PHYSICAL MAIL + iOS STRUCTURE", "GALLERY · iOS CAMERA ROLL", "/* Memories */"]) {
      expect(activeStylesheet).not.toContain(marker);
      expect(screenStyles).toContain(marker);
    }
    expect(screenStyles.indexOf("MORE · iOS DIRECTORY")).toBeLessThan(screenStyles.indexOf("MORE · MAIN INDEX POLISH"));
    expect(screenStyles.indexOf("DIARY · PRIVATE NOTEBOOK")).toBeLessThan(screenStyles.indexOf("DIARY · POLISH"));
    expect(screenStyles.indexOf("LETTERS · PHYSICAL MAIL + iOS STRUCTURE")).toBeLessThan(screenStyles.indexOf("LETTERS · ENVELOPE DRAWER POLISH"));
    expect(screenStyles.indexOf("GALLERY · iOS CAMERA ROLL")).toBeLessThan(screenStyles.indexOf("GALLERY · POLISH"));
    expect(screenStyles.indexOf("/* Memories */")).toBeLessThan(screenStyles.indexOf("MEMORIES · SCRAPBOOK TIMELINE POLISH"));
  });

  test("moves More, Diary, Gallery, Memories and Letters base screen styles", () => {
    const activeStylesheet = read("../src/styles.css");
    for (const marker of ["MORE · MAIN INDEX POLISH", "DIARY · POLISH", "GALLERY · POLISH", "MEMORIES · SCRAPBOOK TIMELINE POLISH", "LETTERS · ENVELOPE DRAWER POLISH", "More is the first screen to consume the component system"]) {
      expect(activeStylesheet).not.toContain(marker);
      expect(screenStyles).toContain(marker);
    }
    expect(screenStyles.indexOf("MORE · MAIN INDEX POLISH")).toBeLessThan(screenStyles.indexOf("DIARY · POLISH"));
    expect(screenStyles.indexOf("DIARY · POLISH")).toBeLessThan(screenStyles.indexOf("GALLERY · POLISH"));
    expect(screenStyles.indexOf("GALLERY · POLISH")).toBeLessThan(screenStyles.indexOf("MEMORIES · SCRAPBOOK TIMELINE POLISH"));
    expect(screenStyles.indexOf("MEMORIES · SCRAPBOOK TIMELINE POLISH")).toBeLessThan(screenStyles.indexOf("LETTERS · ENVELOPE DRAWER POLISH"));
  });

  test("moves the complete Diary and More paper treatment out of the global stylesheet", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("DIÁRIO · VISUAL PASS 02 · PAPER & OBJECTS");
    expect(activeStylesheet).not.toContain("VISUAL PASS 02B — physical paper, not a card grid");
    expect(screenStyles).toContain("DIÁRIO · VISUAL PASS 02 · PAPER & OBJECTS");
    expect(screenStyles).toContain("VISUAL PASS 02B — physical paper, not a card grid");
    expect(screenStyles).toContain(".diary-screen.diary-live .diary-today-card");
    expect(screenStyles).toContain(".more-screen .richer-index>button.index-object");
  });

  test("moves Home apartment carousel and fixed floor plan styles before final room polish", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("HOME — APARTMENT CAROUSEL");
    expect(activeStylesheet).not.toContain("HOME — FIXED APARTMENT PLAN");
    expect(screenStyles).toContain("HOME — APARTMENT CAROUSEL");
    expect(screenStyles).toContain("HOME — FIXED APARTMENT PLAN");
    expect(screenStyles).toContain(".house-stage");
    expect(screenStyles).toContain(".official-floor-plan");
    expect(screenStyles.indexOf("HOME — FIXED APARTMENT PLAN")).toBeLessThan(screenStyles.indexOf("HOME SCREEN · FLOOR PLAN / ROOM STRIP / iOS SHEET"));
  });

  test("moves Home floor plan, room strip and iOS sheet styles before its day-cycle polish", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("HOME · FLOOR PLAN CONTROL");
    expect(activeStylesheet).not.toContain("HOME · FLOOR PLAN OVERLAY");
    expect(activeStylesheet).not.toContain("iOS ROUNDING · FINAL HOME OVERRIDE");
    expect(screenStyles).toContain("HOME · FLOOR PLAN CONTROL");
    expect(screenStyles).toContain("HOME · FLOOR PLAN OVERLAY");
    expect(screenStyles).toContain("HOME · LIVED-IN APARTMENT POLISH");
    expect(screenStyles).toContain("HOME · ROOM STRIP");
    expect(screenStyles).toContain("iOS ROUNDING · FINAL HOME OVERRIDE");
    expect(screenStyles).toContain(".floor-plan-modal-map.official-floor-plan");
    expect(screenStyles.indexOf("iOS ROUNDING · FINAL HOME OVERRIDE")).toBeLessThan(screenStyles.indexOf("HOME SCREEN · CONTINUOUS DAY + APARTMENT POLISH"));
  });

  test("moves legacy Home day-cycle and apartment presentation before Home V2", () => {
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("HOME · CONTINUOUS DAY + NIGHT");
    expect(activeStylesheet).not.toContain("HOME / APARTMENT · POLISH");
    expect(screenStyles).toContain("HOME · CONTINUOUS DAY + NIGHT");
    expect(screenStyles).toContain("HOME / APARTMENT · POLISH");
    expect(screenStyles).toContain(".home-dominic-now");
    expect(screenStyles.indexOf("HOME / APARTMENT · POLISH")).toBeLessThan(screenStyles.indexOf("HOME V2 · PASS 1 · APARTMENT SCENE FOUNDATION"));
  });

  test("keeps the apartment Home as a primary screen and restores its room editor", () => {
    expect(indexRoute).toContain('| "home"');
    expect(indexRoute).toContain('| "room"');
    expect(indexRoute).toContain('{ id: "home", label: "Home", icon: Home }');
    expect(indexRoute).toContain('useState<Screen>("home")');
    expect(indexRoute).toContain('<HomeScreen time={time} activeRoom={activeRoom} onSelectRoom={setActiveRoom} onOpenRoom={openRoom} />');
    expect(indexRoute).toContain('<RoomScreen time={time} roomId={activeRoom}');
    expect(indexRoute).toContain('onOpen("home")');
    expect(indexRoute).toContain("function HomeScreen");
    expect(indexRoute).toContain("function RoomScreen");
    expect(indexRoute).toContain("home-scene-v2 visual-polished");
    expect(screenStyles).toContain(".visual-polished.home-v2 .apartment-home-room-nav button.is-active");
    const activeStylesheet = read("../src/styles.css");
    expect(activeStylesheet).not.toContain("HOME V2 · PASS 1 · APARTMENT SCENE FOUNDATION");
    expect(activeStylesheet).not.toContain(".home-v2 .apartment-home-room-nav button.is-active");
    expect(screenStyles).toContain("HOME V2 · PASS 1 · APARTMENT SCENE FOUNDATION");
    expect(screenStyles).toContain(".home-v2 .apartment-home-room-nav button.is-active");
    expect(screenStyles).toContain(".screen-home > .home-v2-scene-system");
  });

  test("does not retain the unused duplicate root stylesheet", () => {
    expect(existsSync(new URL("../styles.css", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../src/styles.css", import.meta.url))).toBe(true);
  });
});
