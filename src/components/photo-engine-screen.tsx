import { getCachedSignedUrl } from "@/lib/storage-url-cache";
import { linkGeneratedPhotoContext, generatedPhotoContextData } from "@/lib/photo-diary-connections";
import { clearPhotoEngineDraft, readPhotoEngineDraft } from "@/lib/photo-engine-draft";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { PhotoIdentityFeedback } from "@/components/photo-identity-feedback";
import { PhotoQualityFeedback } from "@/components/photo-quality-feedback";
import {
  auditPhotoProviderReferences,
  dataUrlToBlob,
  generatePhotoProviderPreview,
  preparePhotoPromptForChatGPT,
  type PhotoChatGPTPromptPackage,
  type PhotoProviderPreview,
  type PhotoReferenceAudit,
} from "@/lib/photo-provider";
import {
  Camera,
  Check,
  ChevronDown,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePrivateDiario } from "@/components/private-diario";
import { loadDominicState } from "@/lib/dominic-state";
import { makeCurrentlyWearingBoard } from "@/lib/photo-wardrobe-reference-board";
import { getWardrobePhotoContexts, type WardrobeOwner } from "@/lib/wardrobe-context";
import { supabase } from "@/integrations/supabase/client";
import { useTimeMood } from "@/lib/time-mood";
import {
  createPhotoGenerationRequest,
  getAntiRepetitionSnapshot,
  getPhotoReferenceBundle,
  saveGeneratedPhoto,
  updatePhotoRequest,
  type PhotoCloseness,
  type PhotoGenerationMode,
  type PhotoGenerationRequest,
  type PhotoFeatureInput,
  type PhotoSourceContext,
  type PhotoStyle,
  type PhotoSubject,
} from "@/lib/photo-engine";
import "./photo-engine.css";

type ModeOption = {
  id: PhotoGenerationMode;
  label: string;
  note: string;
  icon: typeof Camera;
};

type WardrobeBoardPreview = {
  owner: WardrobeOwner;
  part: number;
  imageUrl: string;
  garmentNames: string[];
};

type ChatGPTReferenceLink = {
  id: string;
  subject: string;
  title: string | null;
  purposes: string[];
  referenceKind: string;
  url: string | null;
};

type PreviewState = {
  key: string;
  request: PhotoGenerationRequest;
  status: "waiting" | "generating" | "ready" | "saving" | "saved" | "external_ready" | "error";
  preview: PhotoProviderPreview | null;
  error: string | null;
  adjustOpen: boolean;
  adjustText: string;
  savedPhotoId: string | null;
  savedImageUrl?: string | null;
  savedFeatureData?: Record<string, unknown> | null;
};

/** Milestone estimate, not provider-reported completion. Never pretend to know image render progress. */
function photoProgress(request: PhotoGenerationRequest, status: PreviewState["status"]) {
  if (status === "saved" || request.status === "completed") return 100;
  if (status === "external_ready") return 20;
  if (status === "error" || request.status === "failed") return 0;
  if (request.status === "generating") return 65;
  if (request.status === "preparing") return 35;
  return 10;
}

const subjectOptions: Array<{
  id: PhotoSubject;
  label: string;
  note: string;
  icon: typeof User;
}> = [
  { id: "me", label: "Me", note: "Alloah", icon: User },
  { id: "dominic", label: "Dominic", note: "him", icon: Camera },
  { id: "both", label: "Us", note: "together", icon: Users },
];

const modeOptions: ModeOption[] = [
  {
    id: "request",
    label: "Request",
    note: "you choose the moment",
    icon: Camera,
  },
  {
    id: "surprise",
    label: "Surprise",
    note: "let the engine decide",
    icon: Sparkles,
  },
  {
    id: "daily_life",
    label: "Daily Life",
    note: "ordinary, lived-in photos",
    icon: Heart,
  },
  {
    id: "memory",
    label: "Memory",
    note: "a photo that feels remembered",
    icon: ImageIcon,
  },
  {
    id: "chat_photo",
    label: "Chat Photo",
    note: "made to be sent in chat",
    icon: MessageCircle,
  },
  {
    id: "chat_context",
    label: "From conversation",
    note: "uses the current chat context",
    icon: MessageCircle,
  },
];

const styleOptions: Array<{ id: PhotoStyle; label: string }> = [
  { id: "natural_iphone", label: "Natural iPhone" },
  { id: "selfie", label: "Selfie" },
  { id: "mirror", label: "Mirror" },
  { id: "candid", label: "Candid" },
  { id: "flash", label: "Flash" },
  { id: "disposable", label: "Disposable" },
  { id: "memory_like", label: "Memory-like" },
];

type CameraFraming = "automatic" | "close_up" | "head_and_shoulders" |
  "chest_up" | "waist_up" | "three_quarter" | "full_body" | "environmental_wide";

const framingOptions: Array<{ id: CameraFraming; label: string }> = [
  { id: "automatic", label: "Natural variety (automatic)" },
  { id: "close_up", label: "Close-up · faces" },
  { id: "head_and_shoulders", label: "Head & shoulders" },
  { id: "chest_up", label: "Chest-up · no legs" },
  { id: "waist_up", label: "Waist-up · no shoes" },
  { id: "three_quarter", label: "Three-quarter · above knees" },
  { id: "full_body", label: "Full body · when requested" },
  { id: "environmental_wide", label: "Room-wide · show setting" },
];

const closenessOptions: Array<{ id: PhotoCloseness; label: string }> = [
  { id: "casual", label: "Casual" },
  { id: "sweet", label: "Sweet" },
  { id: "romantic", label: "Romantic" },
  { id: "flirty", label: "Flirty" },
  { id: "intimate", label: "Intimate-soft" },
];

function modeSource(mode: PhotoGenerationMode): PhotoSourceContext {
  if (mode === "chat_context" || mode === "chat_photo") return "chat";
  if (mode === "memory") return "memory";
  if (mode === "spontaneous") return "spontaneous";
  return "manual";
}

function previewKey(request: PhotoGenerationRequest) {
  return `${request.id}-${crypto.randomUUID()}`;
}

function messageFromError(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (error && typeof error === "object") {
    const candidate = error as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };

    const parts = [
      typeof candidate.message === "string" ? candidate.message : null,
      typeof candidate.details === "string" ? candidate.details : null,
      typeof candidate.hint === "string" ? candidate.hint : null,
      typeof candidate.code === "string" ? `Code: ${candidate.code}` : null,
    ].filter((part): part is string => Boolean(part?.trim()));

    if (parts.length > 0) {
      return parts.join(" · ");
    }
  }

  return fallback;
}

export function PhotoEngineScreen() {
  const { session } = usePrivateDiario();
  const time = useTimeMood();

  const [mode, setMode] = useState<PhotoGenerationMode>("request");
  const [subjectType, setSubjectType] = useState<PhotoSubject>("both");
  const [scene, setScene] = useState("");
  const [mood, setMood] = useState("everyday");
  const [photoStyle, setPhotoStyle] = useState<PhotoStyle>("natural_iphone");
  const [framing, setFraming] = useState<CameraFraming>("automatic");
  const [closeness, setCloseness] = useState<PhotoCloseness>("casual");
  const [useCurrentLook, setUseCurrentLook] = useState(true);
  const [dailyCount, setDailyCount] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [conversationSummary, setConversationSummary] = useState("");
  const [spontaneousIdeaId, setSpontaneousIdeaId] = useState<string | null>(null);
  const [sourceContextOverride, setSourceContextOverride] =
    useState<PhotoSourceContext | null>(null);
  const [memoryId, setMemoryId] = useState<string | null>(null);
  const [dateId, setDateId] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [worldPlaceId, setWorldPlaceId] = useState<string | null>(null);
  const [worldNeighborhood, setWorldNeighborhood] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [checkingReferences, setCheckingReferences] = useState(false);
  const [referenceAudit, setReferenceAudit] = useState<PhotoReferenceAudit | null>(null);
  const [wardrobeBoardPreviews, setWardrobeBoardPreviews] = useState<WardrobeBoardPreview[]>([]);
  const [wardrobePreviewNote, setWardrobePreviewNote] = useState<string | null>(null);
  const [auditSignature, setAuditSignature] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [connectionResult, setConnectionResult] = useState<string | null>(null);
  const [previews, setPreviews] = useState<PreviewState[]>([]);
  const [showRecentPreviews, setShowRecentPreviews] = useState(false);
  const [chatGPTPreparing, setChatGPTPreparing] = useState(false);
  const [chatGPTSaving, setChatGPTSaving] = useState(false);
  const [chatGPTUploadRequest, setChatGPTUploadRequest] = useState<PhotoGenerationRequest | null>(null);
  const [chatGPTReferencesByRequest, setChatGPTReferencesByRequest] = useState<Record<string, ChatGPTReferenceLink[]>>({});
  const chatGPTFileInputRef = useRef<HTMLInputElement | null>(null);
  const currentAuditSignature = JSON.stringify([
    mode, subjectType, scene, mood, photoStyle, framing, closeness, useCurrentLook,
    conversationSummary, sourceContextOverride, memoryId, dateId, placeId, worldPlaceId, worldNeighborhood, time.mood
  ]);
  const activeRequestIds = useRef(new Set<string>());
  const savedPhotoUrlCache = useRef(new Map<string, { url: string; validUntil: number }>());
  const componentActive = useRef(true);

  useEffect(() => {
    componentActive.current = true;
    return () => { componentActive.current = false; };
  }, []);

  useEffect(() => {
    const draft = readPhotoEngineDraft();
    if (!draft) return;

    if (draft.mode) setMode(draft.mode);
    if (draft.subjectType) setSubjectType(draft.subjectType);
    if (draft.photoStyle) setPhotoStyle(draft.photoStyle);
    if (draft.spontaneousIdeaId) setSpontaneousIdeaId(draft.spontaneousIdeaId);
    if (draft.scene) setScene(draft.scene);
    if (draft.mood) setMood(draft.mood);
    if (draft.conversationSummary) {
      setConversationSummary(draft.conversationSummary);
    }
    if (draft.sourceContext) {
      setSourceContextOverride(draft.sourceContext);
    }
    if (draft.memoryId) setMemoryId(draft.memoryId);
    if (draft.dateId) setDateId(draft.dateId);
    if (draft.placeId) setPlaceId(draft.placeId);
    if (draft.worldPlaceId) setWorldPlaceId(draft.worldPlaceId);
    if (draft.worldNeighborhood) setWorldNeighborhood(draft.worldNeighborhood);

    clearPhotoEngineDraft();
  }, []);

  const selectedMode = useMemo(
    () => modeOptions.find((option) => option.id === mode),
    [mode]
  );

  const isDailyLife = mode === "daily_life";
  const isConversation = mode === "chat_context";
  const hasPreviews = previews.length > 0 && showRecentPreviews;
  const savedCount = previews.filter((item) => item.status === "saved").length;
  const readyCount = previews.filter((item) => item.status === "ready").length;

  const patchPreview = (key: string, values: Partial<PreviewState>) => {
    setPreviews((current) =>
      current.map((item) => (item.key === key ? { ...item, ...values } : item))
    );
  };

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    let cancelled = false;
    async function refresh() {
      const { data } = await (supabase as any)
        .from("photo_generation_requests")
        .select("*")
        .eq("user_id", userId)
        .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
        .order("created_at", { ascending: false })
        .limit(12);
      if (cancelled || !data) return;
      const staleGenerating = (data as PhotoGenerationRequest[]).filter(request =>
        request.status === "generating" &&
        !request.photo_item_id &&
        !activeRequestIds.current.has(request.id) &&
        Date.now() - new Date(request.updated_at || request.created_at).getTime() > 10 * 60 * 1000
      );
      if (staleGenerating.length) {
        await (supabase as any)
          .from("photo_generation_requests")
          .update({
            status: "failed",
            error_message: "This preview expired before it was kept. Create a new photo to try again.",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("status", "generating")
          .in("id", staleGenerating.map(request => request.id));
        return;
      }
      const requestIds = (data as PhotoGenerationRequest[]).map(request => request.id);
      const { data: existingPhotos } = requestIds.length
        ? await (supabase as any)
            .from("diario_items")
            .select("id,data")
            .eq("user_id", userId)
            .eq("kind", "photo")
            .in("data->>generation_request_id", requestIds)
        : { data: [] };
      if (cancelled) return;
      // Surface a failure from the current session even after the background
      // worker accepted the dispatch. Older failed attempts stay hidden.
      for (const failed of (data as PhotoGenerationRequest[]).filter(
        request => request.status === "failed" && activeRequestIds.current.has(request.id)
      )) {
        activeRequestIds.current.delete(failed.id);
        setError(failed.error_message || "Photo processing failed. No automatic retry was made.");
      }
      type StoredPhoto = {
        id: string;
        data: { generation_request_id?: string; storage_path?: string; storage_bucket?: string };
      };
      const photoByRequest = new Map<string, StoredPhoto>();
      for (const photo of (existingPhotos ?? []) as StoredPhoto[]) {
        if (photo.data?.generation_request_id) photoByRequest.set(photo.data.generation_request_id, photo);
      }

      // Background-generated photos are already in private Gallery storage.
      // Recover their signed image URLs for the Photo Engine instead of
      // showing "Saved to Gallery" forever with an empty preview.
      const urls = new Map<string, string>();
      await Promise.all([...photoByRequest.entries()].map(async ([requestId, photo]) => {
        if (photo.data.storage_bucket !== "diario-media" ||
            !photo.data.storage_path?.startsWith(userId + "/generated/")) return;
        const cache = savedPhotoUrlCache.current.get(photo.id);
        if (cache && cache.validUntil > Date.now()) {
          urls.set(requestId, cache.url);
          return;
        }
        const { data: signed, error: signedError } = await getCachedSignedUrl("diario-media", photo.data.storage_path, 60 * 60);
        if (!signedError && signed?.signedUrl) {
          urls.set(requestId, signed.signedUrl);
          savedPhotoUrlCache.current.set(photo.id, {
            url: signed.signedUrl,
            validUntil: Date.now() + 55 * 60 * 1000,
          });
        }
      }));
      const { data: features } = requestIds.length
        ? await (supabase as any)
            .from("photo_generation_features")
            .select("request_id,feature_data")
            .eq("user_id", userId)
            .in("request_id", requestIds)
        : { data: [] };
      const featuresByRequest = new Map<string, Record<string, unknown>>(
        ((features ?? []) as Array<{ request_id: string; feature_data: Record<string, unknown> | null }>)
          .filter((item) => item.request_id && item.feature_data)
          .map((item) => [item.request_id, item.feature_data as Record<string, unknown>])
      );
      if (cancelled) return;
      setPreviews(previous => {
        const next = [...previous];
        for (const request of (data as PhotoGenerationRequest[]).filter(request => request.status !== "failed")) {
          const existing = next.findIndex(item => item.request.id === request.id);
          const recoveredPhotoId = request.photo_item_id ?? photoByRequest.get(request.id)?.id ?? null;
          const existingItem = existing >= 0 ? next[existing] : null;
          const localPreviewStatus = existingItem?.preview &&
            (existingItem.status === "ready" || existingItem.status === "saving")
            ? existingItem.status
            : null;
          const status: PreviewState["status"] = recoveredPhotoId
            ? "saved"
            : localPreviewStatus ?? (
                request.provider === "chatgpt_manual" && request.status === "preparing"
                  ? "external_ready"
                  : request.status === "completed"
                    ? "error"
                    : "generating"
              );
          const item = {
            key: request.id, request, status, preview: null,
            error: request.status === "failed" ? request.error_message : request.status === "completed" && !recoveredPhotoId ? "Photo marked completed but missing from Gallery. Check storage before regenerating." : null,
            savedPhotoId: recoveredPhotoId, adjustOpen: false, adjustText: "",
            savedImageUrl: urls.get(request.id) ?? null,
            savedFeatureData: featuresByRequest.get(request.id) ?? null,
          };
          if (existing < 0) next.push(item);
          else next[existing] = { ...next[existing], request, status, savedPhotoId: item.savedPhotoId, error: item.error,
            preview: localPreviewStatus ? next[existing].preview : null,
            savedImageUrl: item.savedImageUrl ?? next[existing].savedImageUrl,
            savedFeatureData: item.savedFeatureData ?? next[existing].savedFeatureData };
        }
        const failedIds = new Set(
          (data as PhotoGenerationRequest[]).filter(request => request.status === "failed").map(request => request.id)
        );
        return next.filter(item => item.status !== "error" && !failedIds.has(item.request.id)).slice(-8);
      });
      if ((data as PhotoGenerationRequest[]).some((request) =>
        request.provider === "chatgpt_manual" && request.status === "preparing"
      )) {
        setShowRecentPreviews(true);
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 2000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [session?.user?.id]);

  async function buildRequest({
    dominicState,
    batchId,
    batchIndex,
  }: {
    dominicState: Awaited<ReturnType<typeof loadDominicState>> | null;
    batchId?: string | null;
    batchIndex?: number | null;
  }) {
    const sourceContext = sourceContextOverride ?? modeSource(mode);

    return createPhotoGenerationRequest({
      userId: session.user.id,
      mode,
      subjectType,
      sourceContext,
      scene: scene.trim() || null,
      mood: mood.trim() || null,
      shotType: photoStyle === "natural_iphone" ? null : photoStyle,
      photoStyle,
      closenessLevel: subjectType === "both" ? closeness : null,
      spontaneityLevel:
        mode === "surprise" || mode === "spontaneous" || mode === "daily_life"
          ? "high"
          : "medium",
      useCurrentLook,
      avoidRecentPoses: true,
      avoidRecentLocations: true,
      avoidRecentCompositions: true,
      batchId: batchId ?? null,
      batchIndex: batchIndex ?? null,
      contextSnapshot: {
        source: sourceContext,
        memoryId,
        mood: mood.trim() || null,
        activity: dominicState?.activity ?? null,
        location: dominicState?.location ?? null,
        timeOfDay: time.mood,
        localTime: new Date().toISOString(),
        dominicState: dominicState
          ? (dominicState as unknown as Record<string, unknown>)
          : null,
        conversationSummary: conversationSummary.trim() || null,
        custom: {
          requestedFrom: spontaneousIdeaId ? "dominic-spontaneous-initiative" : "photo-engine-screen",
          ...(spontaneousIdeaId ? { spontaneousPhotoIdeaId: spontaneousIdeaId, initiatedBy: "dominic" } : {}),
          defaultCameraLanguage: "natural imperfect phone photo",
          ...(dateId ? { dateId } : {}),
          ...(placeId ? { placeId } : {}),
          ...(worldPlaceId ? { worldPlaceId } : {}),
          ...(worldNeighborhood ? { worldNeighborhood } : {}),
          ...(framing === "automatic" ? {} : { framingOverride: framing }),
          // Carry EXACTLY the camera plan shown in the free preflight.
          // That audit has a different temporary request ID and no persisted
          // anti-repeat history; copying the plan avoids bait-and-switch.
          ...(mode === "request" && referenceAudit &&
              auditSignature === currentAuditSignature ? {
            photoPreviewPlan: {
              poseType: referenceAudit.scene.pose,
              cameraAngle: referenceAudit.scene.cameraAngle,
              framing: referenceAudit.scene.framing,
              expression: referenceAudit.scene.expression,
              lightingType: referenceAudit.scene.lighting,
              compositionType: referenceAudit.scene.composition,
            },
          } : {}),
        },
      },
    });
  }

  async function generateIntoPreview(
    key: string,
    request: PhotoGenerationRequest,
    sourceImageDataUrl?: string | null
  ) {
    patchPreview(key, { request, status: "generating", preview: null, error: null, savedPhotoId: null });
    try {
      const generated = await generatePhotoProviderPreview({
        userId: session.user.id,
        request,
        sourceImageDataUrl,
        background: false,
      });
      if (!("dataUrl" in generated) || !generated.dataUrl || !generated.mimeType) {
        throw new Error("The Photo Engine returned no image preview.");
      }
      patchPreview(key, {
        request: { ...request, status: "generating" },
        status: "ready",
        preview: generated as PhotoProviderPreview,
      });
      return true;
    } catch (nextError) {
      const reason = messageFromError(nextError, "Could not generate photo.");
      // A provider failure may happen after the server has claimed the request.
      // Close only this user's queued/generating row; never touch a saved photo.
      await (supabase as any)
        .from("photo_generation_requests")
        .update({
          status: "failed",
          error_message: `Generation failed: ${reason.slice(0, 200)}. Check provider usage before a new attempt.`,
          updated_at: new Date().toISOString(),
        })
        .eq("id", request.id)
        .eq("user_id", session.user.id)
        .in("status", ["queued", "generating"])
        .then(() => null, () => null);
      patchPreview(key, { status: "error", error: reason });
      activeRequestIds.current.delete(request.id);
      setError(reason);
      return false;
    }
  }

  async function checkPhotoConnection() {
    if (checkingConnection || creating) return;
    setCheckingConnection(true);
    setConnectionResult(null);
    try {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!currentSession?.access_token) throw new Error("Sign in again to check the photo connection.");
      const response = await fetch("/api/photo-engine", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + currentSession.access_token,
        },
        body: JSON.stringify({ userId: currentSession.user.id, checkConnection: true }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error || "Photo connection failed (HTTP " + response.status + ").");
      setConnectionResult(payload?.message || "Photo connection verified. No credits used.");
    } catch (nextError) {
      setConnectionResult(messageFromError(nextError, "Could not verify the photo connection.") + " No image was requested.");
    } finally {
      setCheckingConnection(false);
    }
  }

  async function checkPhotoReferences() {
    if (!session?.user?.id || creating || checkingReferences) return;
    if (mode === "request" && !scene.trim()) {
      setAuditError("Add a Scene first so the free check can inspect your actual photo instead of a random moment.");
      setReferenceAudit(null);
      return;
    }
    setCheckingReferences(true);
    setAuditError(null);
    setReferenceAudit(null);
    setWardrobeBoardPreviews([]);
    setWardrobePreviewNote(null);
    const checkedSignature = currentAuditSignature;
    try {
      // Use a temporary in-memory request: no database request, budget
      // reservation, Edge worker dispatch or OpenRouter call can happen.
      // Read the same real saved camera history that paid requests use.
      // This is only a Supabase SELECT: no model call, generation or credits.
      const [current, antiRepeat] = await Promise.all([
        loadDominicState(session.user.id).catch(() => null),
        getAntiRepetitionSnapshot({ userId: session.user.id }),
      ]);
      const now = new Date().toISOString();
      const sourceContext = sourceContextOverride ?? modeSource(mode);
      const request: PhotoGenerationRequest = {
        id: crypto.randomUUID(),
        user_id: session.user.id,
        photo_item_id: null,
        parent_request_id: null,
        parent_photo_item_id: null,
        batch_id: null,
        batch_index: null,
        mode,
        subject_type: subjectType,
        source_context: sourceContext,
        scene: scene.trim() || null,
        mood: mood.trim() || null,
        shot_type: photoStyle === "natural_iphone" ? null : photoStyle,
        photo_style: photoStyle,
        closeness_level: subjectType === "both" ? closeness : null,
        spontaneity_level: "medium",
        use_current_look: useCurrentLook,
        avoid_recent_poses: true,
        avoid_recent_locations: true,
        avoid_recent_compositions: true,
        context_snapshot: {
          source: sourceContext,
          timeOfDay: time.mood,
          location: current?.location ?? null,
          activity: current?.activity ?? null,
          conversationSummary: conversationSummary.trim() || null,
          localTime: now,
          custom: framing === "automatic" ? {} : { framingOverride: framing },
        },
        anti_repeat_snapshot: { ...antiRepeat },
        reference_ids: [],
        adjustment_instruction: null,
        provider: null,
        provider_model: null,
        provider_job_id: null,
        final_prompt: null,
        status: "queued",
        error_message: null,
        created_at: now,
        updated_at: now,
      };
      const report = await auditPhotoProviderReferences({ userId: session.user.id, request });

      // The server audit deliberately returns only labels/counts, never the
      // user's private images. Recreate the exact garment composite locally
      // from the same saved Currently Wearing cutouts for a visual inspection.
      // This is browser canvas work: no model call, generated photo or credit.
      const boards: WardrobeBoardPreview[] = [];
      let boardNote: string | null = null;
      if (request.use_current_look) {
        try {
          const owners: WardrobeOwner[] = request.subject_type === "both"
            ? ["alloah", "dominic"]
            : [request.subject_type === "me" ? "alloah" : "dominic"];
          const wardrobe = await getWardrobePhotoContexts({
            userId: session.user.id,
            owners,
          });
          for (const ownerContext of wardrobe) {
            const expected = report.outfits[ownerContext.owner]?.garmentCount ?? 0;
            if (!expected || expected !== ownerContext.clothing.length) {
              boardNote = "The wardrobe selection changed or differs from this check. Run the free reference check again.";
              continue;
            }
            for (let index = 0; index < ownerContext.clothing.length; index += 6) {
              const pieces = ownerContext.clothing.slice(index, index + 6);
              if (pieces.some((piece) => !piece.imageUrl)) {
                boardNote = "Some exact clothing images could not be loaded for preview. Check the Wardrobe before generating.";
                continue;
              }
              try {
                const imageUrl = await makeCurrentlyWearingBoard(ownerContext.owner, pieces);
                if (imageUrl) {
                  boards.push({
                    owner: ownerContext.owner,
                    part: Math.floor(index / 6) + 1,
                    imageUrl,
                    garmentNames: pieces.map((piece) => piece.title),
                  });
                } else {
                  boardNote = "The clothing board preview could not be rendered on this device. The free audit cannot verify its appearance.";
                }
              } catch (previewError) {
                console.warn("Could not display private Currently Wearing preview:", previewError);
                boardNote = "Could not show the actual outfit boards on this device. No credits used.";
              }
            }
          }
        } catch (previewError) {
          console.warn("Wardrobe preview unavailable after free reference audit:", previewError);
          boardNote = "Could not display wardrobe images. The free reference audit completed, but inspect the clothing in Wardrobe.";
        }
      }
      if (!componentActive.current) return;
      setReferenceAudit(report);
      setWardrobeBoardPreviews(boards);
      setWardrobePreviewNote(boardNote);
      setAuditSignature(checkedSignature);
    } catch (error) {
      setAuditError(messageFromError(error, "Could not check photo references. No credits used."));
    } finally {
      if (componentActive.current) setCheckingReferences(false);
    }
  }

  async function loadChatGPTReferenceLinks(request: PhotoGenerationRequest) {
    const custom = request.context_snapshot?.custom &&
      typeof request.context_snapshot.custom === "object" &&
      !Array.isArray(request.context_snapshot.custom)
      ? request.context_snapshot.custom as Record<string, unknown>
      : {};
    const roles = Array.isArray(custom.chatgpt_reference_roles)
      ? custom.chatgpt_reference_roles as PhotoChatGPTPromptPackage["referenceRoles"]
      : [];
    const bundle = await getPhotoReferenceBundle({
      userId: session.user.id,
      subjectType: request.subject_type,
      useCurrentLook: request.use_current_look,
    });
    const storedUrls = new Map<string, string>(bundle.selected.map((item) => [item.reference.id, item.url] as const));
    const wardrobeUrls = new Map<string, string>(
      wardrobeBoardPreviews.map((board) => [
        "wardrobe-board-" + board.owner + "-" + board.part,
        board.imageUrl,
      ] as const)
    );
    const links: ChatGPTReferenceLink[] = roles.map((role) => ({
      id: role.id,
      subject: role.subject,
      title: role.title,
      purposes: role.purposes,
      referenceKind: role.referenceKind,
      url: storedUrls.get(role.id) ?? wardrobeUrls.get(role.id) ?? null,
    }));
    setChatGPTReferencesByRequest((current) => ({
      ...current,
      [request.id]: links,
    }));
    return links;
  }

  async function prepareWithChatGPT() {
    if (!session?.user?.id || chatGPTPreparing || creating) return;
    if (mode === "request") {
      if (!scene.trim()) {
        setError("Describe the moment in Scene first. No credits used.");
        return;
      }
      if (!referenceAudit || auditSignature !== currentAuditSignature) {
        setError("Run Check photo references (free) for this exact scene before preparing the ChatGPT prompt. No credits used.");
        return;
      }
      if (useCurrentLook) {
        const owners = subjectType === "both" ? ["alloah", "dominic"]
          : [subjectType === "me" ? "alloah" : "dominic"];
        const missingOutfit = owners.some((owner) => {
          const expected = referenceAudit.outfits[owner]?.imageCount ?? 0;
          const displayed = wardrobeBoardPreviews.filter((board) => board.owner === owner).length;
          return expected === 0 || displayed !== expected;
        });
        if (missingOutfit || wardrobePreviewNote) {
          setError("Some Currently Wearing images are missing from the free preview. Check the outfit boards before preparing the ChatGPT prompt. No credits used.");
          return;
        }
      }
    }

    setChatGPTPreparing(true);
    setError(null);
    let request: PhotoGenerationRequest | null = null;

    try {
      const dominicState = await loadDominicState(session.user.id).catch(() => null);
      request = await buildRequest({ dominicState });
      activeRequestIds.current.add(request.id);

      const prepared: PhotoChatGPTPromptPackage = await preparePhotoPromptForChatGPT({
        userId: session.user.id,
        request,
      });
      if (!prepared.noCreditsUsed || !prepared.prompt.trim()) {
        throw new Error("The prompt package was incomplete. No credits were used.");
      }

      const previousCustom = request.context_snapshot?.custom &&
        typeof request.context_snapshot.custom === "object" &&
        !Array.isArray(request.context_snapshot.custom)
        ? request.context_snapshot.custom as Record<string, unknown>
        : {};
      const savedRequest = await updatePhotoRequest({
        userId: session.user.id,
        requestId: request.id,
        values: {
          status: "preparing",
          provider: "chatgpt_manual",
          provider_model: "ChatGPT · manual handoff",
          final_prompt: prepared.prompt,
          error_message: null,
          context_snapshot: {
            ...request.context_snapshot,
            custom: {
              ...previousCustom,
              chatgpt_reference_roles: prepared.referenceRoles,
              chatgpt_scene: prepared.scene,
              chatgpt_feature: prepared.feature,
              chatgpt_no_credits_used: true,
            },
          },
        },
      });

      const item: PreviewState = {
        key: previewKey(savedRequest),
        request: savedRequest,
        status: "external_ready",
        preview: null,
        error: null,
        adjustOpen: false,
        adjustText: "",
        savedPhotoId: null,
      };
      setPreviews((current) => [
        item,
        ...current.filter((existing) => existing.request.id !== savedRequest.id),
      ]);
      setShowRecentPreviews(true);
      await loadChatGPTReferenceLinks(savedRequest).catch((referenceError) => {
        console.error("Could not load ChatGPT reference links:", referenceError);
      });
    } catch (nextError) {
      if (request) {
        activeRequestIds.current.delete(request.id);
        await updatePhotoRequest({
          userId: session.user.id,
          requestId: request.id,
          values: {
            status: "failed",
            error_message: messageFromError(nextError, "ChatGPT prompt preparation failed."),
          },
        }).catch((updateError) => {
          console.error("Could not mark failed ChatGPT handoff:", updateError);
        });
      }
      console.error("Could not prepare ChatGPT Photo Engine handoff:", nextError);
      setError(messageFromError(nextError, "Could not prepare the ChatGPT prompt. No credits used."));
    } finally {
      setChatGPTPreparing(false);
    }
  }

  async function copyPromptAndOpenChatGPT(request: PhotoGenerationRequest) {
    const prompt = request.final_prompt?.trim();
    if (!prompt) {
      setError("This request has no saved prompt. Prepare it again from the Photo Engine.");
      return;
    }
    window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer");
    try {
      await navigator.clipboard.writeText(prompt);
      setError(null);
    } catch (copyError) {
      console.error("Could not copy ChatGPT prompt:", copyError);
      setError("ChatGPT opened. Copy the prompt from the Prompt details section below.");
    }
  }

  function openChatGPTUpload(request: PhotoGenerationRequest) {
    setChatGPTUploadRequest(request);
    chatGPTFileInputRef.current?.click();
  }

  async function handleChatGPTUploadChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    const request = chatGPTUploadRequest;
    if (!file || !request || !session?.user?.id || chatGPTSaving) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG or WebP image from ChatGPT.");
      input.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("This image is larger than 20 MB. Export a smaller copy and try again.");
      input.value = "";
      return;
    }

    setChatGPTSaving(true);
    setError(null);
    try {
      const custom = request.context_snapshot?.custom &&
        typeof request.context_snapshot.custom === "object" &&
        !Array.isArray(request.context_snapshot.custom)
        ? request.context_snapshot.custom as Record<string, unknown>
        : {};
      const feature = custom.chatgpt_feature &&
        typeof custom.chatgpt_feature === "object"
        ? custom.chatgpt_feature as PhotoFeatureInput
        : undefined;
      const saved = await saveGeneratedPhoto({
        userId: session.user.id,
        request,
        blob: file,
        mimeType: file.type,
        title: request.mode === "memory" ? "Memory photo" : "Photo created with ChatGPT",
        feature,
        extraData: {
          ...generatedPhotoContextData(request),
          provider: "chatgpt_manual",
          external_provider: "chatgpt_manual",
          final_prompt: request.final_prompt,
          reference_roles: custom.chatgpt_reference_roles ?? [],
        },
      });
      await linkGeneratedPhotoContext({
        userId: session.user.id,
        photoId: saved.item.id,
        request,
      });
      if (request.source_context === "chat") {
        window.dispatchEvent(new Event("diario-generated-chat-photo"));
      }
      const completedRequest = {
        ...request,
        status: "completed" as const,
        photo_item_id: saved.item.id,
      };
      const key = previewKey(request);
      setPreviews((current) => {
        let found = false;
        const next = current.map((item) => {
          if (item.request.id !== request.id) return item;
          found = true;
          return {
            ...item,
            request: completedRequest,
            status: "saved" as const,
            savedPhotoId: saved.item.id,
            savedImageUrl: saved.url,
            savedFeatureData: feature?.featureData ?? null,
            error: null,
          };
        });
        if (!found) {
          next.unshift({
            key,
            request: completedRequest,
            status: "saved",
            preview: null,
            error: null,
            adjustOpen: false,
            adjustText: "",
            savedPhotoId: saved.item.id,
            savedImageUrl: saved.url,
            savedFeatureData: feature?.featureData ?? null,
          });
        }
        return next;
      });
      activeRequestIds.current.delete(request.id);
      setChatGPTUploadRequest(null);
      setShowRecentPreviews(true);
      setError(null);
    } catch (uploadError) {
      console.error("Could not save ChatGPT photo:", uploadError);
      setError(messageFromError(uploadError, "Could not save this ChatGPT image to Gallery."));
    } finally {
      setChatGPTSaving(false);
      input.value = "";
    }
  }

  async function createPhotos() {
    if (!session?.user?.id || creating) return;

    // Manual Request photos require a current ZERO-CREDIT preflight, with
    // the real garment boards visibly inspected before creating a job.
    if (mode === "request") {
      if (!scene.trim()) {
        setError("Describe the moment in Scene first. No credits used.");
        return;
      }
      if (!referenceAudit || auditSignature !== currentAuditSignature) {
        setError("Run Check photo references (free) for this exact scene before creating a paid photo. No credits used.");
        return;
      }
      if (useCurrentLook) {
        const owners = subjectType === "both" ? ["alloah", "dominic"]
          : [subjectType === "me" ? "alloah" : "dominic"];
        const missingOutfit = owners.some((owner) => {
          const expected = referenceAudit.outfits[owner]?.imageCount ?? 0;
          const displayed = wardrobeBoardPreviews.filter((board) => board.owner === owner).length;
          return expected === 0 || displayed !== expected;
        });
        if (missingOutfit || wardrobePreviewNote) {
          setError("Some Currently Wearing images are missing from the free preview. Check the outfit boards and retry before creating a paid photo. No credits used.");
          return;
        }
      }
    }

    setCreating(true);
    setError(null);
    activeRequestIds.current.clear();
    setPreviews([]);

    try {
      const dominicState = await loadDominicState(session.user.id).catch(
        () => null
      );

      const count = isDailyLife ? dailyCount : 1;
      const batchId = count > 1 ? crypto.randomUUID() : null;
      setShowRecentPreviews(true);

      // Create and generate one request at a time. Stop the batch on the first
      // provider failure so no later paid image is requested unnecessarily.
      for (let index = 0; index < count; index += 1) {
        const request = await buildRequest({
          dominicState,
          batchId,
          batchIndex: count > 1 ? index : null,
        });
        const item = {
          key: previewKey(request),
          request,
          status: "waiting" as const,
          preview: null,
          error: null,
          adjustOpen: false,
          adjustText: "",
          savedPhotoId: null,
        };
        activeRequestIds.current.add(request.id);
        setPreviews(current => [...current, item]);
        if (!componentActive.current) break;
        const generated = await generateIntoPreview(item.key, item.request);
        if (!generated) break;
        if (mode === "request") {
          // A second photo of the same scene requires a NEW free preflight,
          // allowing a fresh angle while showing it before using credits.
          setReferenceAudit(null);
          setAuditSignature(null);
        }
      }
    } catch (nextError) {
      console.error("Could not create Photo Engine request:", nextError);
      setError(
        messageFromError(nextError, "The photo request could not be created.")
      );
    } finally {
      setCreating(false);
    }
  }

  async function regeneratePreview(item: PreviewState) {
    if (creating) return;
    setCreating(true);
    setError(null);

    try {
      const previous = item.request;
      const nextRequest = await createPhotoGenerationRequest({
        userId: session.user.id,
        mode: previous.mode,
        subjectType: previous.subject_type,
        sourceContext: previous.source_context,
        scene: previous.scene,
        mood: previous.mood,
        shotType: previous.shot_type,
        photoStyle: previous.photo_style,
        closenessLevel: previous.closeness_level,
        spontaneityLevel: previous.spontaneity_level,
        useCurrentLook: previous.use_current_look,
        avoidRecentPoses: true,
        avoidRecentLocations: true,
        avoidRecentCompositions: true,
        contextSnapshot: {
          ...previous.context_snapshot,
          custom: {
            ...(previous.context_snapshot.custom &&
               typeof previous.context_snapshot.custom === "object" &&
               !Array.isArray(previous.context_snapshot.custom)
              ? previous.context_snapshot.custom : {}),
            // "Try again" is a NEW shot, not a rerun of the old frozen angle.
            photoPreviewPlan: null,
          },
        },
        parentRequestId: previous.id,
        batchId: previous.batch_id,
        batchIndex: previous.batch_index,
        adjustmentInstruction: previous.adjustment_instruction,
      });

      activeRequestIds.current.add(nextRequest.id);
      await generateIntoPreview(item.key, nextRequest);
    } catch (nextError) {
      patchPreview(item.key, {
        status: "error",
        error: messageFromError(nextError, "Could not regenerate this photo."),
      });
    } finally {
      setCreating(false);
    }
  }

  async function adjustPreview(item: PreviewState) {
    const instruction = item.adjustText.trim();
    if (!item.preview || !instruction || creating) return;

    setCreating(true);
    setError(null);

    try {
      const previous = item.request;
      const nextRequest = await createPhotoGenerationRequest({
        userId: session.user.id,
        mode: "adjust",
        subjectType: previous.subject_type,
        sourceContext: previous.source_context,
        scene: previous.scene,
        mood: previous.mood,
        shotType: previous.shot_type,
        photoStyle: previous.photo_style,
        closenessLevel: previous.closeness_level,
        spontaneityLevel: previous.spontaneity_level,
        useCurrentLook: previous.use_current_look,
        avoidRecentPoses: previous.avoid_recent_poses,
        avoidRecentLocations: previous.avoid_recent_locations,
        avoidRecentCompositions: previous.avoid_recent_compositions,
        contextSnapshot: previous.context_snapshot,
        parentRequestId: previous.id,
        batchId: previous.batch_id,
        batchIndex: previous.batch_index,
        adjustmentInstruction: instruction,
      });

      patchPreview(item.key, {
        adjustOpen: false,
        adjustText: "",
      });

      activeRequestIds.current.add(nextRequest.id);
      await generateIntoPreview(item.key, nextRequest, item.preview.dataUrl);
    } catch (nextError) {
      patchPreview(item.key, {
        status: "error",
        error: messageFromError(nextError, "Could not adjust this photo."),
      });
    } finally {
      setCreating(false);
    }
  }

  async function keepPreview(item: PreviewState) {
    if (!item.preview || item.status !== "ready") return;

    patchPreview(item.key, { status: "saving", error: null });

    try {
      const blob = dataUrlToBlob(item.preview.dataUrl);
      const request = item.request;
      const chatSender =
        request.source_context === "chat"
          ? request.subject_type === "me"
            ? "alloah"
            : "dominic"
          : null;

      const saved = await saveGeneratedPhoto({
        userId: session.user.id,
        request,
        blob,
        mimeType: item.preview.mimeType,
        title:
          request.mode === "memory"
            ? "Memory photo"
            : request.mode === "daily_life"
              ? "Daily life"
              : request.mode === "chat_photo" || request.mode === "chat_context"
                ? "Chat photo"
                : "Photo",
        feature: item.preview.feature,
        extraData: {
          ...generatedPhotoContextData(request),
          provider: item.preview.provider,
          provider_model: item.preview.model,
          kept_from_preview: true,
          ...(chatSender ? { chat_sender: chatSender } : {}),
        },
      });

      await linkGeneratedPhotoContext({
        userId: session.user.id,
        photoId: saved.item.id,
        request,
      });

      patchPreview(item.key, {
        status: "saved",
        savedPhotoId: saved.item.id,
      });

      if (request.source_context === "chat") {
        window.dispatchEvent(new Event("diario-generated-chat-photo"));
      }
    } catch (nextError) {
      patchPreview(item.key, {
        status: "ready",
        error: messageFromError(nextError, "Could not keep this photo."),
      });
    }
  }

  async function keepAll() {
    for (const item of previews) {
      if (item.status === "ready" && item.preview) {
        await keepPreview(item);
      }
    }
  }

  function resetComposer() {
    activeRequestIds.current.clear();
    setShowRecentPreviews(false);
    setPreviews([]);
    setError(null);
  }

  return (
    <section className="photo-engine-screen visual-polished">
      <header className="photo-engine-intro">
        <small>DOMINIC PHOTO ENGINE</small>
        <h1>Create a photo</h1>
        <p>
          Real-life first: imperfect phone framing, natural expressions, current
          look, visual canon and anti-repeat built into every request.
        </p>
      </header>

      {error && <p className="photo-engine-error" role="alert">{error}</p>}

      {!hasPreviews && previews.length > 0 && (
        <Button type="button" variant="outline" onClick={() => setShowRecentPreviews(true)}>
          View recent photo attempts ({previews.length})
        </Button>
      )}

      {hasPreviews ? (
        <section className="photo-engine-preview-stage">
          <div className="photo-engine-preview-heading">
            <div>
              <small>
                {previews.length > 1 ? "DAILY LIFE PREVIEWS" : "PREVIEW"}
              </small>
              <h2>
                {creating
                  ? "Making it feel real…"
                  : savedCount === previews.length
                    ? "Kept in your world."
                    : "Keep it, change it, or try again."}
              </h2>
            </div>

            {previews.length > 1 && readyCount > 0 && (
              <Button type="button" size="sm" onClick={() => void keepAll()}>
                <Save /> Keep all
              </Button>
            )}
          </div>

          <div
            className={`photo-engine-preview-grid ${
              previews.length === 1 ? "single" : ""
            }`}
          >
            {previews.map((item, index) => (
              <article className="photo-engine-preview-card" key={item.key}>
                <div className="photo-engine-preview-media">
                  {item.preview || item.savedImageUrl ? (
                    <img
                      src={item.preview?.dataUrl ?? item.savedImageUrl ?? ""}
                      alt={`Generated Photo Engine preview ${index + 1}`}
                    />
                  ) : (
                    <div className="photo-engine-preview-placeholder">
                      {item.status === "error" ? <X /> : item.status === "external_ready" ? <MessageCircle /> : <RefreshCw />}
                      <span>
                        {item.status === "waiting"
                          ? "waiting"
                          : item.status === "error"
                            ? "generation failed"
                            : item.status === "saved"
                              ? "Saved to Gallery"
                              : item.status === "external_ready"
                                ? "ChatGPT prompt ready"
                                : "generating"}
                      </span>
                      {item.status !== "error" && item.status !== "external_ready" && (
                        <div style={{ width: "85%", maxWidth: 270, marginTop: 12, textAlign: "center" }}>
                          <div role="progressbar" aria-label="Photo processing stage (live server status)" aria-valuenow={photoProgress(item.request, item.status)} aria-valuemin={0} aria-valuemax={100} style={{ height: 7, borderRadius: 99, background: "rgba(105,40,51,.18)", overflow: "hidden" }}>
                            <div style={{ width: `${photoProgress(item.request, item.status)}%`, height: "100%", borderRadius: 99, background: "#762b3c", transition: "width .4s ease" }} />
                          </div>
                          <small style={{ display: "block", marginTop: 6 }}>
                            {photoProgress(item.request, item.status)}% · {item.request.status === "queued" ? "Waiting for processing" : item.request.status === "preparing" ? "Preparing references" : item.request.status === "generating" ? "Generating image" : "Saved"}
                          </small>
                          {item.request.status === "queued" && Date.now() - new Date(item.request.created_at).getTime() > 120000 && (
                            <small style={{ display: "block", marginTop: 6 }}>Taking longer than expected. Please do not submit again; check Gallery.</small>
                          )}
                          <small style={{ display: "block", marginTop: 3, opacity: .7 }}>Live server stage, updated every 2 seconds. The image provider does not report a precise percentage.</small>
                        </div>
                      )}
                    </div>
                  )}

                  <span className={`photo-engine-preview-status ${item.status}`}>
                    {item.status === "saved"
                      ? "kept"
                      : item.status === "saving"
                        ? "saving"
                        : item.status === "ready"
                          ? "preview"
                          : item.status === "external_ready"
                            ? "ChatGPT ready"
                            : item.status}
                  </span>
                </div>

                <div className="photo-engine-preview-copy">
                  <small>
                    {item.status === "error"
                      ? "FAILED ATTEMPT · NOT A GENERATED PHOTO"
                      : item.status === "external_ready"
                        ? "CHATGPT HANDOFF · NO APP IMAGE CREDITS USED"
                        : previews.length > 1
                        ? `PHOTO ${index + 1} OF ${previews.length}`
                        : selectedMode?.label ?? "PHOTO"}
                  </small>
                  <strong>
                    {item.request.subject_type === "both"
                      ? "Alloah + Dominic"
                      : item.request.subject_type === "me"
                        ? "Alloah"
                        : "Dominic"}
                  </strong>
                  <span>
                    {item.request.photo_style.replaceAll("_", " ")} · {item.request.reference_ids.length} saved references (up to 14 chosen)
                  </span>
                </div>

                {item.error && (
                  <p className="photo-engine-preview-error">{item.error}</p>
                )}

                {item.status === "external_ready" && (
                  <section className="photo-engine-chatgpt-handoff">
                    <p>
                      Your prompt is saved. Open ChatGPT, attach the references you choose, create the image, then bring it back here.
                      Nothing is sent to ChatGPT automatically.
                    </p>
                    <div className="photo-engine-chatgpt-actions">
                      <Button type="button" size="sm" onClick={() => void copyPromptAndOpenChatGPT(item.request)}>
                        <MessageCircle /> Copy prompt &amp; open ChatGPT
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => openChatGPTUpload(item.request)} disabled={chatGPTSaving}>
                        <ImageIcon /> {chatGPTSaving && chatGPTUploadRequest?.id === item.request.id ? "Saving image…" : "Upload result to Gallery"}
                      </Button>
                    </div>
                    <details className="photo-engine-chatgpt-prompt">
                      <summary>View or copy the prepared prompt</summary>
                      <textarea readOnly rows={9} value={item.request.final_prompt ?? ""} />
                    </details>
                    <div className="photo-engine-chatgpt-reference-heading">
                      <strong>Reference images to attach</strong>
                      {!chatGPTReferencesByRequest[item.request.id] && (
                        <button type="button" onClick={() => void loadChatGPTReferenceLinks(item.request)}>
                          Load private reference links
                        </button>
                      )}
                    </div>
                    {chatGPTReferencesByRequest[item.request.id] && (
                      <ul className="photo-engine-chatgpt-reference-list">
                        {chatGPTReferencesByRequest[item.request.id].map((reference) => (
                          <li key={reference.id}>
                            <span>
                              <strong>{reference.title || reference.subject.replaceAll("_", " ")}</strong>
                              <small>{reference.purposes.join(" · ") || reference.referenceKind.replaceAll("_", " ")}</small>
                            </span>
                            {reference.url ? (
                              <a href={reference.url} target="_blank" rel="noreferrer">Open image</a>
                            ) : (
                              <small>{reference.referenceKind === "scene" ? "Scene context is included in the prompt; no separate attachment needed." : "No direct link here; attach this saved reference from your library if you want the image itself."}</small>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    <small>Private reference links are temporary. You decide which images to attach in ChatGPT.</small>
                  </section>
                )}

                {item.status === "error" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void regeneratePreview(item)}
                    disabled={creating}
                  >
                    <RefreshCw /> New attempt (may use credits)
                  </Button>
                )}

                {(item.preview || item.savedFeatureData) &&
                  (item.status === "ready" || item.status === "saved") && (
                    <PhotoIdentityFeedback
                      userId={session.user.id}
                      request={item.request}
                      preview={item.preview}
                      featureData={item.savedFeatureData}
                    />
                  )}
                {item.status === "saved" && (
                  <PhotoQualityFeedback
                    userId={session.user.id}
                    request={item.request}
                  />
                )}
                
                {(item.status === "ready" || item.status === "saved") && (
                  <div className="photo-engine-preview-actions">
                    <button
                      type="button"
                      onClick={() => void regeneratePreview(item)}
                      disabled={creating || item.status === "saved"}
                    >
                      <RefreshCw /> Regenerate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchPreview(item.key, {
                          adjustOpen: !item.adjustOpen,
                        })
                      }
                      disabled={creating || item.status === "saved"}
                    >
                      <SlidersHorizontal /> Adjust
                    </button>
                    <button
                      type="button"
                      className="keep"
                      onClick={() => void keepPreview(item)}
                      disabled={creating || item.status === "saved"}
                    >
                      {item.status === "saved" ? <Check /> : <Save />}
                      {item.status === "saved" ? "Kept" : "Keep"}
                    </button>
                  </div>
                )}

                {item.adjustOpen && item.preview && item.status === "ready" && (
                  <div className="photo-engine-adjust-box">
                    <textarea
                      value={item.adjustText}
                      onChange={(event) =>
                        patchPreview(item.key, { adjustText: event.target.value })
                      }
                      placeholder="Keep everything, but make his expression softer…"
                      rows={3}
                    />
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          patchPreview(item.key, {
                            adjustOpen: false,
                            adjustText: "",
                          })
                        }
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="apply"
                        disabled={!item.adjustText.trim() || creating}
                        onClick={() => void adjustPreview(item)}
                      >
                        Apply change
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="photo-engine-preview-footer">
            <p>
              {previews.some((item) => item.status === "external_ready")
                ? "ChatGPT images are saved to Gallery only after you upload them here. The app never sends private references automatically."
                : "A preview only becomes a real Gallery photo after Keep. Chat photos reuse that same saved object instead of creating a duplicate."}
            </p>
            <Button type="button" variant="outline" onClick={resetComposer} disabled={creating}>
              <Sparkles /> Create another
            </Button>
          </div>
        </section>
      ) : (
        <>
          <section className="photo-engine-block">
            <div className="photo-engine-block-heading">
              <small>1 · WHO</small>
              <strong>Who is in it?</strong>
            </div>

            <div className="photo-engine-subject-grid">
              {subjectOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={subjectType === option.id ? "active" : ""}
                    onClick={() => setSubjectType(option.id)}
                  >
                    <Icon />
                    <strong>{option.label}</strong>
                    <small>{option.note}</small>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="photo-engine-block">
            <div className="photo-engine-block-heading">
              <small>2 · WHY</small>
              <strong>What kind of photo?</strong>
            </div>

            <div className="photo-engine-mode-grid">
              {modeOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={mode === option.id ? "active" : ""}
                    onClick={() => {
                      setMode(option.id);
                      setSourceContextOverride(null);
                    }}
                  >
                    <span><Icon /></span>
                    <div>
                      <strong>{option.label}</strong>
                      <small>{option.note}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="photo-engine-block photo-engine-scene-block">
            <div className="photo-engine-block-heading">
              <small>3 · MOMENT</small>
              <strong>Give it a little context.</strong>
            </div>

            {isConversation && conversationSummary && (
              <div className="photo-engine-context-chip">
                <MessageCircle />
                <span>Recent conversation attached</span>
              </div>
            )}

            <label>
              <span>Scene</span>
              <textarea
                value={scene}
                onChange={(event) => setScene(event.target.value)}
                placeholder={
                  mode === "surprise"
                    ? "Optional — leave blank and let it surprise you"
                    : "e.g. sleepy Sunday morning in the kitchen, messy hair, coffee on the counter"
                }
                rows={4}
              />
            </label>

            <label>
              <span>Mood</span>
              <input
                value={mood}
                onChange={(event) => setMood(event.target.value)}
                placeholder="everyday, sleepy, playful, tender..."
              />
            </label>

            {isDailyLife && (
              <div className="photo-engine-count-row">
                <span>How many?</span>
                <div>
                  {[1, 2, 3, 4, 5].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={dailyCount === count ? "active" : ""}
                      onClick={() => setDailyCount(count as 1 | 2 | 3 | 4 | 5)}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="photo-engine-block">
            <button
              type="button"
              className="photo-engine-advanced-toggle"
              onClick={() => setAdvancedOpen((current) => !current)}
            >
              <span>
                <small>4 · CAMERA</small>
                <strong>Natural by default</strong>
              </span>
              <ChevronDown className={advancedOpen ? "open" : ""} />
            </button>

            {advancedOpen && (
              <div className="photo-engine-advanced">
                <label>
                  <span>Photo language</span>
                  <select
                    value={photoStyle}
                    onChange={(event) => setPhotoStyle(event.target.value as PhotoStyle)}
                  >
                    {styleOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Camera framing</span>
                  <select
                    value={framing}
                    onChange={(event) => setFraming(event.target.value as CameraFraming)}
                    aria-label="Camera framing"
                  >
                    {framingOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <small>Automatic favors natural close crops. Manual framing changes the free preflight and the generation request, though the model may still make mistakes.</small>
                </label>

                {subjectType === "both" && (
                  <label>
                    <span>Closeness</span>
                    <select
                      value={closeness}
                      onChange={(event) => setCloseness(event.target.value as PhotoCloseness)}
                    >
                      {closenessOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="photo-engine-switch-row">
                  <span>
                    <strong>Use Current Look</strong>
                    <small>saved hair changes, nails, clothes and temporary details</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={useCurrentLook}
                    onChange={(event) => setUseCurrentLook(event.target.checked)}
                  />
                </label>

                <div className="photo-engine-rule-list">
                  <span>✓ avoid recent poses</span>
                  <span>✓ avoid recent framing</span>
                  <span>✓ avoid recent locations</span>
                  <span>✓ imperfect phone-photo bias</span>
                </div>
              </div>
            )}
          </section>

          <Button type="button" variant="outline" onClick={() => void checkPhotoConnection()} disabled={checkingConnection || creating}>
            {checkingConnection ? "Checking connection…" : "Check photo connection (free)"}
          </Button>
          {connectionResult && <p className="photo-engine-error" role="status">{connectionResult}</p>}

          <Button type="button" variant="outline" onClick={() => void checkPhotoReferences()} disabled={checkingReferences || creating}>
            {checkingReferences ? "Checking real references…" : "Check photo references (free)"}
          </Button>
          {auditError && <p className="photo-engine-error" role="alert">{auditError}</p>}
          {referenceAudit && auditSignature !== currentAuditSignature && (
            <p className="photo-engine-footer-note" role="status">Photo settings changed since the last free reference check. Check again to see the updated selection.</p>
          )}
          {referenceAudit && auditSignature === currentAuditSignature && (
            <section className="photo-engine-block" role="status" aria-label="Zero credit photo audit results">
              <div className="photo-engine-block-heading">
                <small>FREE PHOTO PREFLIGHT · NO IMAGE GENERATED</small>
                <strong>{referenceAudit.referenceCount} / 14 prepared references</strong>
              </div>
              {Object.entries(referenceAudit.people).map(([person, detail]) => (
                <p key={person} style={{ margin: 0, fontSize: 12 }}>
                  <strong>{person === "alloah" ? "Alloah" : "Dominic"}:</strong>{" "}
                  {detail.faceReferences} face refs
                  {detail.faceCanonAnchors > 0 ? ` · ${detail.faceCanonAnchors} verified face anchors` : ""}
                  {" · "}{detail.identityHairReferences} identity hair refs
                  {detail.currentHairReferences > 0
                    ? " · " + detail.currentHairReferences + " saved hair-change refs"
                    : ""}
                  {person === "dominic" ? ` · ${detail.tattooReferences} mapped tattoo refs` : ""}
                </p>
              ))}
              {Object.entries(referenceAudit.outfits).map(([person, detail]) => (
                <p key={person} style={{ margin: 0, fontSize: 12 }}>
                  <strong>{person === "alloah" ? "Alloah" : "Dominic"} wardrobe:</strong>{" "}
                  {detail.garmentCount} exact garment(s) in {detail.imageCount} reference board(s)
                  {detail.items.length ? ` · ${detail.items.join(", ")}` : ""}
                </p>
              ))}
              {wardrobeBoardPreviews.length > 0 && (
                <div style={{ display: "grid", gap: 12 }}>
                  <strong style={{ fontSize: 13 }}>Actual Currently Wearing image boards (free preview)</strong>
                  <small>These images are built locally from your saved clothing photos, just like the visual references prepared for the generator. Check the real shoe shape, color and fit before creating a photo.</small>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 235px), 1fr))", gap: 12 }}>
                    {wardrobeBoardPreviews.map((board) => (
                      <figure key={board.owner + "-" + board.part} style={{ margin: 0 }}>
                        <img
                          src={board.imageUrl}
                          alt={`${board.owner === "alloah" ? "Alloah" : "Dominic"} Currently Wearing visual board: ${board.garmentNames.join(", ")}`}
                          loading="lazy"
                          style={{ display: "block", width: "100%", height: "auto", borderRadius: 8, border: "1px solid #bc9aa0", background: "#fffaf3" }}
                        />
                        <figcaption style={{ marginTop: 5, fontSize: 12 }}>
                          <strong>{board.owner === "alloah" ? "Alloah" : "Dominic"}</strong>{" "}
                          · {board.garmentNames.join(" / ")}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              )}
              {wardrobePreviewNote && (
                <p style={{ margin: 0, fontSize: 12 }} role="note">⚠ {wardrobePreviewNote}</p>
              )}
              <p style={{ margin: 0, fontSize: 12 }}>
                Saved Identity photos define the default hair. Current Look Hair is only needed when you record a change.
              </p>
              <p style={{ margin: 0, fontSize: 12 }}>
                Real room images: {referenceAudit.homeReferences} · Real floor plans: {referenceAudit.layoutReferences} · Visual Canon:{" "}
                {referenceAudit.canonSubjects.length ? referenceAudit.canonSubjects.join(", ") : "not yet analyzed"}
              </p>
              {referenceAudit.tattooRegions.length > 0 && (
                <p style={{ margin: 0, fontSize: 12 }}>
                  Tattoo regions backed by selected photos: {referenceAudit.tattooRegions.map((region) => region.replaceAll("_", " ")).join(", ")}
                </p>
              )}
              {referenceAudit.scene.room && (
                <p style={{ margin: 0, fontSize: 12 }}>
                  Actual home reference: {referenceAudit.scene.room}
                  {referenceAudit.scene.timeKey ? ` · light reference ${referenceAudit.scene.timeKey}` : ""}
                </p>
              )}
              {referenceAudit.scene.outdoors && (
                <p style={{ margin: 0, fontSize: 12 }}>
                  Location: outdoors / away from the shared apartment (no home-room reference expected)
                </p>
              )}
              <p style={{ margin: 0, fontSize: 12 }}>
                Camera plan for this photo: {referenceAudit.scene.pose.replaceAll("_", " ")} ·{" "}
                {referenceAudit.scene.cameraAngle.replaceAll("_", " ")} ·{" "}
                {referenceAudit.scene.framing.replaceAll("_", " ")} ·{" "}
                {referenceAudit.scene.lighting.replaceAll("_", " ")}
              </p>
              {Boolean(referenceAudit.scene.actionNotes?.length) && (
                <div style={{ display: "grid", gap: 4, fontSize: 12 }}>
                  <strong>Understood action (free)</strong>
                  {referenceAudit.scene.actionNotes?.map((note, index) => (
                    <p key={index} style={{ margin: 0 }}>{note}</p>
                  ))}
                </div>
              )}
              {referenceAudit.warnings.map((warning, index) => (
                <p key={index} style={{ margin: 0, fontSize: 12 }} role="note">⚠ {warning}</p>
              ))}
              <details style={{ fontSize: 12 }}>
                <summary style={{ cursor: "pointer" }}>Which exact references were selected?</summary>
                <ul style={{ margin: "8px 0", paddingLeft: 18 }}>
                  {referenceAudit.referenceRoles.map((reference, index) => (
                    <li key={index}>
                      <strong>{reference.subject.replaceAll("_", " ")}:</strong>{" "}
                      {reference.title || "Untitled reference"}
                    </li>
                  ))}
                </ul>
              </details>
              <small>These are references prepared for this scene. Signed private-storage links are passed to the generator, so the check cannot guarantee the provider will fetch every image or reproduce it faithfully. No image generation credits used.</small>
            </section>
          )}

          {mode === "request" && (
            <p className="photo-engine-footer-note" style={{ margin: "8px 0" }}>
              Before a paid Request photo, describe the scene and run Check photo references (free).
              Check the real outfit boards, faces and room first.
            </p>
          )}
          <Button
            type="button"
            className="photo-engine-create-button"
            onClick={() => void createPhotos()}
            disabled={creating || chatGPTPreparing}
          >
            {creating ? <RefreshCw className="photo-engine-spin" /> : <Sparkles />}
            {creating ? "Generating…" : "Create photo"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="photo-engine-chatgpt-create-button"
            onClick={() => void prepareWithChatGPT()}
            disabled={creating || chatGPTPreparing}
          >
            {chatGPTPreparing ? <RefreshCw className="photo-engine-spin" /> : <MessageCircle />}
            {chatGPTPreparing ? "Preparing prompt…" : "Create with ChatGPT"}
          </Button>
          <p className="photo-engine-footer-note photo-engine-chatgpt-note">
            The ChatGPT option prepares a prompt and reference list only. No Photo Engine image credits are used.
          </p>

          <p className="photo-engine-footer-note">
            Photos are saved automatically to Gallery after generation.
          </p>
        </>
      )}
      <input
        ref={chatGPTFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={handleChatGPTUploadChange}
      />
    </section>
  );
}
