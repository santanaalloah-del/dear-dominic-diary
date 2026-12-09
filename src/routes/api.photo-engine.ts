import { parseBudgetRpcResponse } from "@/lib/budget-rpc-response";
import { photoWorkerDispatchError } from "@/lib/photo-worker-response";
import { createFileRoute } from "@tanstack/react-router";
import { buildPhotoContextPrompt } from "@/lib/photo-prompt-context";
import {
  buildPhotoVariationPlan,
  photoVariationInstruction,
  type PhotoVariationPlan,
} from "@/lib/photo-variation-plan";
import { analyzePhotoScene } from "@/lib/photo-scene-intent";

const IMAGE_MODEL = "bytedance-seed/seedream-4.5";
const MAX_REFERENCES = 14;
const MAX_REFERENCE_BYTES = 8 * 1024 * 1024;
const MAX_SOURCE_DATA_URL = 12 * 1024 * 1024;

type ProviderReference = {
  id?: string;
  url: string;
  subject: string;
  title: string | null;
  description: string | null;
  purposes: string[];
  strength: string;
  referenceKind: string;
  lookType: string | null;
  isCurrent: boolean;
};

type VisualCanonPayload = {
  subject: "alloah" | "dominic" | "couple";
  profile: Record<string, unknown>;
  anchorReferenceIds: string[];
  analysisVersion: number;
  lastAnalyzedAt: string | null;
};

type RequestShape = {
  id: string;
  mode: string;
  subject_type: "me" | "dominic" | "both";
  source_context: string;
  scene: string | null;
  mood: string | null;
  shot_type: string | null;
  photo_style: string;
  closeness_level: string | null;
  spontaneity_level: string | null;
  use_current_look: boolean;
  context_snapshot: Record<string, unknown>;
  anti_repeat_snapshot: Record<string, unknown>;
  adjustment_instruction: string | null;
};

type BodyShape = {
  userId?: string;
  request?: RequestShape;
  references?: ProviderReference[];
  canons?: VisualCanonPayload[];
  sourceImageDataUrl?: string | null;
  background?: boolean;
  checkConnection?: boolean;
  auditOnly?: boolean;
};

function envValue(name: string) {
  return process.env[name]?.trim() || "";
}

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function validateDataUrl(dataUrl: string): string | null {
  if (!dataUrl || dataUrl.length > MAX_SOURCE_DATA_URL) return null;

  const match = dataUrl.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i
  );

  return match ? dataUrl : null;
}

async function verifyUser(request: Request, userId: string) {
  const authHeader = request.headers.get("authorization");
  const supabaseUrl =
    import.meta.env.VITE_SUPABASE_URL || envValue("SUPABASE_URL");
  const publishableKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    envValue("SUPABASE_PUBLISHABLE_KEY");

  if (!authHeader?.startsWith("Bearer ") || !supabaseUrl || !publishableKey) {
    return null;
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      Authorization: authHeader,
      apikey: publishableKey,
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) return null;

  const user = (await response.json()) as { id?: string };

  return user.id && user.id === userId
    ? { id: user.id, supabaseUrl }
    : null;
}

async function referenceToDataUrl(
  reference: ProviderReference,
  allowedHosts: Set<string>
): Promise<string | null> {
  try {
    const url = new URL(reference.url);

    if (
      url.protocol !== "https:" ||
      !allowedHosts.has(url.host)
    ) {
      return null;
    }

    const response = await fetch(url, {
      headers: { Accept: "image/*" },
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) return null;

    const mimeType = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim();

    if (!mimeType?.startsWith("image/")) return null;

    const bytes = new Uint8Array(await response.arrayBuffer());

    if (!bytes.length || bytes.length > MAX_REFERENCE_BYTES) {
      return null;
    }

    return `data:${mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

function subjectDescription(subject: RequestShape["subject_type"]) {
  if (subject === "me") {
    return "Alloah only. Every attached Alloah identity reference depicts the same person. Preserve her exact recognizable identity.";
  }

  if (subject === "dominic") {
    return "Dominic only. Every attached Dominic identity reference depicts the same person. Preserve his exact recognizable identity.";
  }

  return "Alloah and Dominic together. Preserve them as two distinct, recognizable people. Do not blend their facial traits.";
}

function styleDescription(style: string) {
  const styles: Record<string, string> = {
    natural_iphone:
      "ordinary modern iPhone-like personal photo, natural processing, believable imperfections, not professionally staged",
    selfie:
      "casual handheld phone selfie with believable arm, phone and perspective geometry",
    mirror:
      "casual mirror photo with natural perspective, reflections and phone placement",
    candid:
      "back-camera candid where the subject is not performing for the camera",
    flash:
      "direct phone-flash snapshot with realistic falloff and ordinary exposure",
    disposable:
      "casual disposable-camera feeling with mild grain and imperfect exposure",
    memory_like:
      "personal memory-like snapshot, realistic and intimate rather than cinematic",
  };

  return styles[style] ?? styles.natural_iphone;
}

function safeStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function canonBlock(canons: VisualCanonPayload[]) {
  if (!canons.length) return null;

  const blocks = canons.map((canon) => {
    const profile = canon.profile ?? {};

    const identitySummary =
      typeof profile.identity_summary === "string"
        ? profile.identity_summary
        : null;

    const stableTraits = safeStringArray(profile.stable_traits);
    const distinctiveDetails = safeStringArray(profile.distinctive_details);
    const tattoosOrMarks = safeStringArray(profile.tattoos_or_marks);
    const generationRules = safeStringArray(profile.generation_rules);
    const avoidMistakes = safeStringArray(profile.avoid_mistakes);
    const uncertainties = safeStringArray(profile.uncertainties);

    return [
      `SUBJECT: ${canon.subject}`,
      identitySummary ? `Identity summary: ${identitySummary}` : null,
      stableTraits.length
        ? `Stable traits: ${stableTraits.join(" | ")}`
        : null,
      distinctiveDetails.length
        ? `Distinctive details: ${distinctiveDetails.join(" | ")}`
        : null,
      tattoosOrMarks.length
        ? `Permanent SKIN marks only (never decorative prints on clothing; covered marks are invisible): ${tattoosOrMarks.join(" | ")}`
        : null,
      generationRules.length
        ? `Generation rules: ${generationRules.join(" | ")}`
        : null,
      avoidMistakes.length
        ? `Avoid mistakes: ${avoidMistakes.join(" | ")}`
        : null,
      uncertainties.length
        ? `Uncertainties: ${uncertainties.join(" | ")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    "LEARNED VISUAL CANON",
    "The canon summarizes the attached references; the actual images remain the primary evidence for identity.",
    "Use the canon to separate stable identity from historical or temporary styling.",
    "Do not average conflicting historical looks into a new generic person.",
    blocks.join("\n\n"),
  ].join("\n\n");
}

function buildPrompt(
  request: RequestShape,
  references: ProviderReference[],
  canons: VisualCanonPayload[],
  hasSourceImage: boolean,
  variationPlan: PhotoVariationPlan
) {
  const interaction = analyzePhotoScene(request.scene, request.photo_style, request.subject_type);
  // Identity photos define the default hair until the user saves a change.
  const peopleInPhoto = request.subject_type === "both"
    ? ["alloah", "dominic"]
    : [request.subject_type === "me" ? "alloah" : "dominic"];
  const hairRules = peopleInPhoto.map((subject) => {
    const updatedHair = references.some((reference) =>
      reference.subject === subject &&
      reference.referenceKind === "current_look" &&
      reference.lookType === "hair" && reference.isCurrent
    );
    const name = subject === "alloah" ? "Alloah" : "Dominic";
    return updatedHair
      ? name + ": An explicitly saved Current Look Hair photograph documents a new hairstyle or color. Copy HAIR ONLY from it; the identity photographs still define the face and permanent features."
      : name + ": Use the hairstyle and hair color already visible in the saved Identity photographs. Do not require a separate hair photo or invent a new haircut or color.";
  });
  const referenceGuide = references.map((reference, index) => {
    const purposes = reference.purposes?.length
      ? reference.purposes.join(", ")
      : "identity";

    const isInspiration = reference.subject === "couple" || ["pose", "style"].includes(reference.referenceKind);
    const role = reference.referenceKind === "current_look"
      ? reference.lookType === "hair"
        ? "CURRENT HAIR CHANGE — HAIR ONLY, NOT FACIAL IDENTITY"
        : "TEMPORARY CURRENT-LOOK DETAIL — NOT FACIAL IDENTITY"
      : reference.subject === "wardrobe"
      ? "EXACT CURRENT CLOTHING IMAGE — CLOTHES ONLY, NEVER FACE IDENTITY"
      : isInspiration
        ? "OPTIONAL POSE/COMPOSITION INSPIRATION — NOT THESE PEOPLE'S IDENTITY"
        : reference.subject === "shared_home"
          ? reference.purposes?.includes("floor_plan")
            ? "REQUIRED ARCHITECTURAL FLOOR PLAN — GEOMETRY ONLY, NOT DECOR OR LIGHT"
            : "REQUIRED ACTUAL ROOM PHOTO — FURNITURE, POSITION AND LIGHT"
          : reference.purposes?.includes("tattoos")
            ? "PERSON IDENTITY + ANATOMICAL SKIN TATTOO EVIDENCE — SKIN ONLY, NEVER CLOTHING PRINT"
            : "PERSON IDENTITY";
    // Give the model a short image-role index. Long repeated descriptions
    // overwhelmed the actual short scene (20K+ characters in one real job).
    const fullNote = reference.description ?? "";
    const objectsAt = fullNote.indexOf("Persisted room objects:");
    const shortNote = reference.subject === "shared_home"
      ? reference.purposes?.includes("floor_plan")
        ? "Exact architectural boundaries, furniture arrangement and circulation."
        : fullNote.slice(0, 750) + (objectsAt >= 0 ? " " + fullNote.slice(objectsAt, objectsAt + 480) : "")
      : reference.subject === "wardrobe"
        ? fullNote.slice(0, 320)
        : reference.referenceKind === "current_look"
          ? "Only the explicitly saved current styling detail; never replace face identity."
          : reference.subject === "couple"
            ? "Other people's pose/composition only; never copy their identity."
            : reference.purposes?.includes("tattoos")
              ? "This photo may show INK on the person's SKIN; map it to the SAME exposed body region. Tattoos are NEVER shirt prints or fabric art. Do not copy historical clothes."
              : "Identity evidence. Preserve the correct subject's face and real features; do not copy historical clothing.";
    return `Image ${index + (hasSourceImage ? 2 : 1)}: ROLE=${role}; subject=${
      reference.subject
    }; purposes=${purposes}; strength=${reference.strength}; current=${
      reference.isCurrent ? "yes" : "no"
    }${reference.lookType ? `; current-look type=${reference.lookType}` : ""}${
      shortNote ? `; note=${shortNote}` : ""
    }`;
  });

  const cameraOperator = interaction.selfie || request.photo_style === "selfie"
    ? "SELFIE CAMERA: only the person actually taking the selfie controls the phone; use plausible arm length and close perspective, no invisible second photographer."
    : request.photo_style === "mirror"
      ? "MIRROR CAMERA: camera and reflection must agree; no invisible extra photographer."
      : "UNPOSED CANDID CAMERA: this is an ordinary handheld photo taken from a believable nearby viewpoint; the photographer is out of frame. The subjects are busy with their real activity, not presenting themselves or objects to a camera. No second visible photographer or artificial studio camera.";
  const roomRule = interaction.room === "living"
    ? "In this particular living room the real sofa stands AWAY from the wall; preserve that spacing exactly."
    : null;
  return [
    "Generate ONE authentic private iPhone photo, not a catalog portrait. The final picture is ONE imperfect instant from an actual day.",
    "BINDING PHOTO BRIEF — action, exact camera crop, saved people, garments and real room outweigh aesthetics:",
    request.scene || "Create one believable everyday moment.",
    interaction.actionNotes.length ? "Required physical action: " + interaction.actionNotes.join(" ") : null,
    photoVariationInstruction(variationPlan),
    cameraOperator,
    "THE CHOSEN CROP IS A HARD BOUNDARY: a waist-up image must NOT become a head-to-toe portrait to show shoes or the whole kitchen. If the chosen crop omits shoes or tattoos, that is correct. Subjects do NOT both stand symmetrically smiling with props at the camera unless the user expressly requested a posed picture.",
    "STRICT SKIN / FABRIC SEPARATION: Tattoos, face marks and piercings belong to the PERSON'S BODY only, and only on skin actually exposed in the finished image. The Current Wearing T-shirt is OPAQUE fabric: chest and back tattoos covered by it are INVISIBLE, not transferred to its front as a decorative motif. A snake, symbol, cross, tattoo lettering or other ink from a skin reference must NEVER appear as a new print on a plain saved shirt. Exposed arm, face, neck or hand tattoos retain their actual anchored positions. Clothing prints come EXCLUSIVELY from saved Wardrobe garment cutouts, not skin reference images.",
    "EXACT WARDROBE: ACTUAL saved garment photographs control cut, print, logos, visible lettering and color, not titles or historical portraits. Keep Alloah's actual large shirt lettering exactly where it is on her saved top whenever it is visible, and keep Dominic's correct shirt graphic. NEVER silently erase the real printed sentence. If tiny letters cannot be read, never invent other words.",
    "ONE MATCHING PAIR OF SHOES PER PERSON: Each person wears exactly their own two matched shoes, same saved style and color on both feet. Do not swap Alloah's shoes with Dominic's, put differently colored shoes on one person, duplicate sneakers, create extra feet, or center shoes as the main photo subject. A tight crop can exclude footwear completely.",
    "DO NOT INVENT TATTOOS OR ACCESSORIES: Alloah has no registered tattoos in her current visual canon; never place Dominic's tattoo patterns on her or invent skin markings. Historical identity references may show jewelry that is not Currently Wearing. Do not copy old necklaces, rings, bracelets or other accessories unless they are explicitly saved as current.",
    "NO TEXT OVERLAY: Never add a title, signature, fake source, artist credit, website, date, timestamp, watermark, decorative lettering or caption onto the photo. A REAL saved garment's printed graphic or text is the ONLY allowed exception; keep that fabric print accurate.",
    "EXACT HOME LIGHT: reproduce the actual attached room's light and ordinary handheld phone exposure. No lifted shadowless HDR, perfect beauty fill, professional softboxes, artificial window glow or cinematic grading.",
    "",
    request.subject_type === "me" ? "IDENTITY FIDELITY — Alloah's recognizable face is the only identity to preserve." : "IDENTITY FIDELITY FOR EACH PERSON — Alloah's face is as important as Dominic's",
    subjectDescription(request.subject_type),
    request.subject_type === "me" ? "DOMINIC EXCLUSION: Dominic must not appear anywhere in this image, including in the background, reflection, screen, or as a second person. Alloah is the only depicted person." : null,
    request.subject_type === "me"
      ? "Protect Alloah's distinct recognizable face from her real saved identity photo anchors. Never substitute a different woman's eyes, nose, lips, cheekbones or face shape to improve fashion, setting or pose."
      : "Protect each subject's distinct recognizable face from their real saved identity photo anchors.",
    request.subject_type === "me" ? "Only Alloah identity references are relevant to this image. Do not depict Dominic or use Dominic as a visual subject." : "Only Alloah identity references depict Alloah; only Dominic identity references depict Dominic. Those images show each subject at different times, angles, expressions and styling.",
    request.subject_type === "me" ? "Use Alloah identity images only to preserve her recognizable facial geometry and proportions: face shape, eyes, nose, lips, jaw, cheekbones, hair, skin, body proportions and persistent marks." : "Use identity images of Alloah and Dominic to preserve each person's recognizable facial geometry and proportions: face shape, eyes, nose, lips, jaw, cheekbones, hair, skin, body proportions, tattoos, piercings and persistent marks.",
    "Do NOT invent a merely similar attractive person. Do NOT beautify the face into a generic AI model. Do NOT average the references into a new face.",
    "If identity references vary in styling, infer the stable identity. Hair from Identity references is the default; only an explicitly saved current Hair photo represents a change. Makeup, clothing, jewelry and accessories can be temporary.",
    "HAIR DEFAULT AND CHANGES: " + hairRules.join(" "),
    "PINTEREST / US / COUPLE INSPIRATION: These are photos of OTHER people, never photographs of Alloah and Dominic together. They only suggest possible poses, candid energy, distance, framing or general mood. You may combine, vary or completely ignore their compositions. NEVER transfer Pinterest faces, bodies, skin, clothes, or exact staging to Alloah or Dominic.",
    "A scene description and the characters' authentic identity override Pinterest inspirations. The inspiration is not a mandatory template or a demand to reconstruct any reference.",
    "EXPLICIT SCENE OVERRIDES VARIATION: First fulfill WHO is doing WHAT, WHERE, and the described relative body positions. Never substitute a different pose for the requested action. Do not invent coats, sleeves, gloves or layers to hide anatomy. Clothing worn on an arm must connect to the same person's selected garment at the shoulder.",
    "HANDS AND OBJECTS: Show a small named prop only once and in a physically coherent grip; do not duplicate, cross, or deform it. Prioritize accurate people, arms and hands over decorative prop details.",
    "NATURAL CONNECTION: For an affectionate interaction, show believable attention between partners instead of vacant eyes or forced symmetrical poses.",
    "ACTUAL HOME PHOTO IS THE ONLY ROOM REFERENCE: The selected photograph of the real room, not a floor plan, controls the exact sofa design and location, wall and window arrangement, spacing, materials and furnishings. Never invent or move the sofa to make a pose easier. A physically impossible camera angle must change, not the room.",
    roomRule,
    "CAMERA VARIETY WITHOUT REDECORATION: A side view, diagonal view, doorway angle or close crop is allowed and desirable when consistent with the selected camera plan. Do not fall back to the same centered, face-on couple portrait. Different angles reveal different parts of the SAME room; do not generate a new room behind the couple.",
    "WARDROBE VISUAL CANON: Wardrobe references contain the real Currently Wearing garment cutouts. A wardrobe board may show separate labeled panels for each person: top, bottom, outerwear and shoes. Interpret each panel as its own exact garment; NEVER as a person. Apply pieces to the correct owner, preserving silhouette, fit, construction, fabric and color. Do not replace wide/baggy jeans with slim jeans, or sneakers with sandals. Even if shoes or trousers are partly out of frame, NEVER invent a contradictory outfit. The real face references govern identity.",
    "FRAMING FOR TWO PEOPLE: Faces may be in natural profile or turned toward an activity, with asymmetrical bodies and hands. Never widen a selected close crop merely to display complete reference outfits or an establishing view of the kitchen.",
    hasSourceImage
      ? "Image 1 is an existing generated preview being adjusted. Preserve scene continuity while correcting the person toward the identity references."
      : null,
    canonBlock(canons),
buildPhotoContextPrompt(request),
    request.mood ? `Requested mood: ${request.mood}.` : null,
    request.adjustment_instruction
      ? `Requested adjustment: ${request.adjustment_instruction}`
      : null,
    
    "",
    "CAMERA / REALISM",
    `Photo style: ${styleDescription(request.photo_style)}.`,
    request.shot_type ? `Requested shot: ${request.shot_type}.` : null,
    "The result should look like a real personal phone photo someone actually took or sent in chat, without subjects performing for the camera.",
    "ORDINARY IPHONE PHYSICS: The phone is handheld by a plausible person from the selected camera position. Use natural near-camera perspective, realistic exposure and white balance, minor optical softness away from the focus plane, and ordinary low-light sensor noise only when the room is genuinely dim. Keep the visible faces recognizable; do not blur them to imitate realism.",
    "A BELIEVABLE IN-BETWEEN MOMENT: Capture an interrupted conversation, a relaxed glance or an imperfectly timed gesture when compatible with the requested action. No simultaneous camera-ready smiles, mirrored arm poses, theatrical flirting, artificial skin gloss, oversharpened edges, forced portrait lighting or fake HDR halos.",
    "THE 2K OUTPUT IS ENOUGH: Favor believable optics and faithful source evidence over synthetic microdetail. Do not paint invented freckles, extra tattoo lines, fake fabric logos, decorative clutter, phone timestamps, watermarks or simulated camera UI.",
    "SKIN TONE IS IDENTITY, NOT A LIGHTING EFFECT: Each person's real identity reference photos determine their own believable complexion, undertone and persistent skin details. Do not borrow skin color from Pinterest people, wardrobe panels, or the room reference. Do not lighten, darken or homogenize the two people's complexions to beautify them.",
    "BELIEVABLE PHONE WHITE BALANCE: Candlelight, amber lamps, sunset and streetlights may warm nearby surfaces and highlights, but keep the faces naturally balanced rather than uniformly red, orange, magenta or yellow. No invented sunburn, fake tan, flushed cheeks, heavy blush, oversaturated skin or waxy smoothing. Preserve subtle uneven human skin texture, believable pores and natural shadow detail; no invented new marks.",
    "LIGHTING MUST MATCH THE ACTUAL ROOM AND REQUESTED TIME: Keep correct window brightness, local light direction, realistic exposure and ordinary phone dynamic range. An evening room may be warmly lit without bathing every face in an orange filter. No daylight through night windows, theatrical spotlight, harsh flash unless explicitly requested, or flat beauty lighting.",
    "CANDID HUMAN BEHAVIOR: Unless the user explicitly requests a posed portrait, capture an unforced in-between moment: asymmetric natural posture, coherent eye lines, relaxed facial muscles and plausible interactions. Never stage two people in identical mannequin poses or add unnatural hand gestures to force romance. Keep both bodies, touch and phone-camera perspective anatomically credible.",
    "Use natural skin texture, ordinary exposure, plausible phone optics, believable anatomy and perspective.",
    "Avoid cinematic grading, studio lighting, fashion-editorial posing, fake depth-of-field, plastic skin, excessive symmetry and generic AI glamour.",
    "",
    "REFERENCE MAP",
    referenceGuide.length ? referenceGuide.join("\n") : "No visual references.",
    "",
    "FINAL CHECK",
    "Identity fidelity matters more than prettiness. The person in the result must remain recognizably the SAME person shown in the identity references.",
  ]
    .filter((part) => part !== null && part !== undefined)
    .join("\n");
}

export const Route = createFileRoute("/api/photo-engine")({
  server: {
    handlers: {
      POST: async () => {
        return jsonError(
          "Photo Engine has been retired. Use the ChatGPT photo-context action in Chat instead.",
          410,
        );
      },
    },
  },
});
