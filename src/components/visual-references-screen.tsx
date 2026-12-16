import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  Heart,
  ChevronLeft,
  ChevronRight,
  X,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Download,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePrivateDiario } from "@/components/private-diario";
import { supabase } from "@/integrations/supabase/client";
import {
  createVisualReference,
  getVisualReferences,
  setVisualReferenceFavorite,
  type CurrentLookType,
  type VisualReferencePurpose,
  type VisualReferenceStrength,
  type VisualReferenceSubject,
  type VisualReferenceWithUrl,
} from "@/lib/diario-world";
import {
  getCurrentLook,
  setCurrentLook,
  updatePhotoReference,
} from "@/lib/visual-reference-engine";
import { createPortal } from "react-dom";
import "../photo-references.css";

type ReferenceMode = "identity" | "current-look";
type IdentitySubject = "alloah" | "dominic" | "couple";
type CurrentLookSubject = "alloah" | "dominic";

type VisualCanonRow = {
  id: string;
  user_id: string;
  subject: IdentitySubject;
  status: "pending" | "analyzing" | "ready" | "error";
  profile: Record<string, unknown>;
  reference_ids: string[];
  provider: string | null;
  model: string | null;
  analysis_version: number;
  last_error: string | null;
  last_analyzed_at: string | null;
};

const referenceSubjects: {
  id: IdentitySubject;
  label: string;
  note: string;
}[] = [
  { id: "alloah", label: "Alloah", note: "your face and identity" },
  { id: "dominic", label: "Dominic", note: "his face, body and tattoos" },
  { id: "couple", label: "Us · Inspiration", note: "Pinterest poses and mood, not your faces" },
];

const currentLookTypes: {
  id: CurrentLookType;
  label: string;
  note: string;
}[] = [
  { id: "hair", label: "Hair", note: "optional: only record a haircut, color or styling change; saved Identity photos define the default" },
  { id: "nails", label: "Nails", note: "the nails you have right now" },
  { id: "makeup", label: "Makeup", note: "current makeup details" },
  { id: "jewelry", label: "Jewelry", note: "rings, necklace and earrings" },
  { id: "phone_case", label: "Phone", note: "your current phone case" },
  { id: "accessories", label: "Accessories", note: "temporary visual details" },
];

function humanize(value: string) {
  return value.replace(/_/g, " ");
}

function canonReferencePayload(item: VisualReferenceWithUrl) {
  return {
    id: item.reference.id,
    url: item.url,
    subject: item.reference.subject,
    title: item.reference.title,
    description: item.reference.description,
    purposes: item.reference.reference_purposes ?? [],
    strength: item.reference.reference_strength ?? "supporting",
    referenceKind: item.reference.reference_kind ?? "identity",
    lookType: item.reference.look_type ?? null,
    isCurrent: Boolean(item.reference.is_current),
    createdAt: item.reference.created_at ?? null,
  };
}

function canonSummary(canon: VisualCanonRow | null) {
  const value = canon?.profile?.identity_summary;
  return typeof value === "string" ? value : null;
}

function autoReferenceSettings(subject: IdentitySubject): {
  purposes: VisualReferencePurpose[];
  strength: VisualReferenceStrength;
  description: string;
} {
  if (subject === "alloah") {
    return {
      purposes: ["face", "body", "hair"],
      strength: "primary",
      description:
        "Use this as an identity reference for Alloah. Preserve her face, proportions and hair when visible.",
    };
  }

  if (subject === "dominic") {
    return {
      purposes: ["face", "body", "hair", "tattoos"],
      strength: "primary",
      description:
        "Use this as an identity reference for Dominic. Preserve his face, proportions, hair and tattoos when visible.",
    };
  }

  return {
    purposes: ["pose", "expression", "body"],
    strength: "supporting",
    description:
      "Optional Pinterest inspiration for pose, framing and mood only. The people pictured are not Alloah or Dominic. Never copy their faces.",
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;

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

    if (parts.length) return parts.join(" · ");
  }

  return fallback;
}

function currentOverridesFromProfile(
  profile: Record<string, unknown> | null | undefined
) {
  if (
    !profile ||
    typeof profile.current_overrides !== "object" ||
    !profile.current_overrides
  ) {
    return {} as Record<string, unknown>;
  }

  return profile.current_overrides as Record<string, unknown>;
}

export function VisualReferencesScreen() {
  const { session } = usePrivateDiario();

  const [mode, setMode] = useState<ReferenceMode>("identity");
  const [subject, setSubject] = useState<IdentitySubject>("alloah");
  const [currentLookSubject, setCurrentLookSubject] =
    useState<CurrentLookSubject>("alloah");
  const [currentLookType, setCurrentLookType] =
    useState<CurrentLookType>("nails");

  const [references, setReferences] = useState<VisualReferenceWithUrl[]>([]);
  const [viewingReferenceId, setViewingReferenceId] = useState<string | null>(null);
  const [currentLookReferences, setCurrentLookReferences] =
    useState<VisualReferenceWithUrl[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [downloadingIdentity, setDownloadingIdentity] = useState(false);
  const [analyzingCanon, setAnalyzingCanon] = useState(false);
  const [removingReferenceId, setRemovingReferenceId] =
    useState<string | null>(null);
  const [makeupMode, setMakeupMode] =
    useState<"reference" | "none" | null>(null);
  const [savingMakeupMode, setSavingMakeupMode] = useState(false);
  const [canon, setCanon] = useState<VisualCanonRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentLookInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "identity") return;

    let active = true;
    setLoading(true);
    setError(null);

    getVisualReferences({
      userId: session.user.id,
      subject: subject as VisualReferenceSubject,
    })
      .then((loaded) => {
        if (!active) return;
        setReferences(
          loaded.filter(
            (item) => item.reference.reference_kind !== "current_look"
          )
        );
      })
      .catch((loadError) => {
        if (!active) return;
        console.error("Could not load references:", loadError);
        setError(
          errorMessage(
            loadError,
            "The references could not be opened right now."
          )
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id, subject, mode]);

  useEffect(() => {
    if (mode !== "identity") return;

    let active = true;

    setCanon(null);

    (supabase as any)
      .from("visual_canons")
      .select("*")
      .eq("user_id", session.user.id)
      .eq("subject", subject)
      .maybeSingle()
      .then(
        ({
          data,
          error: canonLoadError,
        }: {
          data: VisualCanonRow | null;
          error: unknown;
        }) => {
          if (!active) return;

          if (canonLoadError) {
            console.error("Could not load visual canon:", canonLoadError);
            return;
          }

          setCanon(data ?? null);
        }
      );

    return () => {
      active = false;
    };
  }, [session.user.id, subject, mode]);

  useEffect(() => {
    if (mode !== "current-look") return;

    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      getCurrentLook({
        userId: session.user.id,
        subject: currentLookSubject,
        lookType: currentLookType,
      }),
      (supabase as any)
        .from("visual_canons")
        .select("profile")
        .eq("user_id", session.user.id)
        .eq("subject", currentLookSubject)
        .maybeSingle(),
    ])
      .then(([loaded, canonResult]) => {
        if (!active) return;

        setCurrentLookReferences(loaded);

        const overrides = currentOverridesFromProfile(
          canonResult?.data?.profile ?? null
        );

        const storedMakeup = overrides.makeup;
        setMakeupMode(
          storedMakeup === "none" || storedMakeup === "reference"
            ? storedMakeup
            : null
        );
      })
      .catch((loadError) => {
        if (!active) return;
        console.error("Could not load current look:", loadError);
        setError(
          errorMessage(loadError, "The current look could not be opened.")
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id, mode, currentLookSubject, currentLookType]);

  async function loadCurrentLookForCanon(
    analysisSubject: IdentitySubject
  ): Promise<VisualReferenceWithUrl[]> {
    if (analysisSubject === "couple") {
      const [alloahCurrent, dominicCurrent] = await Promise.all([
        getCurrentLook({
          userId: session.user.id,
          subject: "alloah",
        }),
        getCurrentLook({
          userId: session.user.id,
          subject: "dominic",
        }),
      ]);

      return [...alloahCurrent, ...dominicCurrent];
    }

    return getCurrentLook({
      userId: session.user.id,
      subject: analysisSubject,
    });
  }

  function mergeCanonReferences(
    identityItems: VisualReferenceWithUrl[],
    currentItems: VisualReferenceWithUrl[]
  ) {
    const byId = new Map<string, VisualReferenceWithUrl>();

    // Current Look goes first so explicit "current" evidence survives the
    // analyzer limit even when the permanent library is very large.
    for (const item of [...currentItems, ...identityItems]) {
      byId.set(item.reference.id, item);
    }

    return Array.from(byId.values());
  }

  async function clearCanon(analysisSubject: IdentitySubject) {
    const now = new Date().toISOString();

    const { error: clearError } = await (supabase as any)
      .from("visual_canons")
      .upsert(
        {
          user_id: session.user.id,
          subject: analysisSubject,
          status: "pending",
          profile: {},
          reference_ids: [],
          last_error: null,
          last_analyzed_at: null,
          updated_at: now,
        },
        {
          onConflict: "user_id,subject",
        }
      );

    if (clearError) {
      throw clearError;
    }

    if (analysisSubject === subject) {
      setCanon(null);
    }
  }

  async function runCanonAnalysis(
    items: VisualReferenceWithUrl[],
    force = false,
    analysisSubject: IdentitySubject = subject,
    currentLookOverride?: VisualReferenceWithUrl[]
  ) {
    // Pinterest couple photos are inspirations, not an identity to learn.
    if (analysisSubject === "couple" || items.length === 0 || analyzingCanon) return;
    // Canon analysis calls a paid OpenRouter vision model. Require an
    // explicit confirmation even when the button is clicked by mistake.
    if (!window.confirm("Canon Analyzer uses OpenRouter AI credits to analyze your private reference photos. Continue?")) return;

    setAnalyzingCanon(true);
    setError(null);

    try {
      const currentLookItems =
        currentLookOverride ??
        (await loadCurrentLookForCanon(analysisSubject));

      const canonItems = mergeCanonReferences(items, currentLookItems);

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;

      if (!accessToken) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const response = await fetch("/api/visual-canon", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: session.user.id,
          subject: analysisSubject,
          references: canonItems.map(canonReferencePayload),
          force,
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | {
            canon?: VisualCanonRow | null;
            error?: string;
          }
        | null;

      if (!response.ok) {
        throw new Error(
          body?.error || `Canon Analyzer failed with status ${response.status}.`
        );
      }

      if (body?.canon && analysisSubject === subject) {
        setCanon(body.canon);
      }
    } catch (analysisError) {
      console.error("Could not analyze visual canon:", analysisError);
      setError(
        errorMessage(
          analysisError,
          "The visual canon could not be analyzed right now."
        )
      );
    } finally {
      setAnalyzingCanon(false);
    }
  }

  async function handleReferenceUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    setError(null);

    try {
      const settings = autoReferenceSettings(subject);
      const subjectLabel =
        referenceSubjects.find((item) => item.id === subject)?.label ?? "Reference";

      const createdItems: VisualReferenceWithUrl[] = [];

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];

        const created = await createVisualReference({
          userId: session.user.id,
          file,
          subject: subject as VisualReferenceSubject,
          title: `${subjectLabel} reference ${references.length + index + 1}`,
          description: settings.description,
        });

        const updated = await updatePhotoReference({
          userId: session.user.id,
          referenceId: created.reference.id,
          purposes: settings.purposes,
          strength: settings.strength,
          referenceKind: subject === "couple" ? "pose" : "identity",
        });

        createdItems.push({
          ...created,
          reference: updated,
        });
      }

      const mergedReferences = [...createdItems, ...references];
      setReferences(mergedReferences);

      // Saving references is free. Never silently start paid AI canon
      // analysis after an upload; the user can choose Learn canon.
    } catch (uploadError) {
      console.error("Could not upload references:", uploadError);
      setError(
        errorMessage(uploadError, "The references could not be uploaded.")
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function saveCurrentOverride(
    analysisSubject: CurrentLookSubject,
    key: string,
    value: string | null
  ) {
    const { data: currentRow, error: loadError } = await (supabase as any)
      .from("visual_canons")
      .select("*")
      .eq("user_id", session.user.id)
      .eq("subject", analysisSubject)
      .maybeSingle();

    if (loadError) throw loadError;

    const currentProfile =
      currentRow?.profile && typeof currentRow.profile === "object"
        ? currentRow.profile
        : {};

    const currentOverrides = currentOverridesFromProfile(currentProfile);
    const nextOverrides = { ...currentOverrides };

    if (value === null) {
      delete nextOverrides[key];
    } else {
      nextOverrides[key] = value;
    }

    const { error: saveError } = await (supabase as any)
      .from("visual_canons")
      .upsert(
        {
          user_id: session.user.id,
          subject: analysisSubject,
          status: currentRow?.status ?? "pending",
          profile: {
            ...currentProfile,
            current_overrides: nextOverrides,
          },
          reference_ids: currentRow?.reference_ids ?? [],
          provider: currentRow?.provider ?? null,
          model: currentRow?.model ?? null,
          analysis_version: currentRow?.analysis_version ?? 0,
          last_error: currentRow?.last_error ?? null,
          last_analyzed_at: currentRow?.last_analyzed_at ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,subject" }
      );

    if (saveError) throw saveError;
  }

  async function setNoMakeup() {
    if (savingMakeupMode) return;

    setSavingMakeupMode(true);
    setError(null);

    try {
      const now = new Date().toISOString();

      const { error: closeError } = await (supabase as any)
        .from("visual_references")
        .update({
          is_current: false,
          active_until: now,
          updated_at: now,
        })
        .eq("user_id", session.user.id)
        .eq("subject", currentLookSubject)
        .eq("reference_kind", "current_look")
        .eq("look_type", "makeup")
        .eq("is_current", true);

      if (closeError) throw closeError;

      await saveCurrentOverride(currentLookSubject, "makeup", "none");
      setCurrentLookReferences([]);
      setMakeupMode("none");
    } catch (modeError) {
      console.error("Could not set no-makeup mode:", modeError);
      setError(
        errorMessage(modeError, "The no-makeup state could not be saved.")
      );
    } finally {
      setSavingMakeupMode(false);
    }
  }

  async function handleCurrentLookUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    setError(null);

    try {
      const created = await setCurrentLook({
        userId: session.user.id,
        subject: currentLookSubject,
        lookType: currentLookType,
        files,
        title: `Current ${humanize(currentLookType)}`,
      });

      setCurrentLookReferences(created);

      if (currentLookType === "makeup") {
        await saveCurrentOverride(currentLookSubject, "makeup", "reference");
        setMakeupMode("reference");
      }

      // Current Look is effective immediately from its saved real photos.
      // No paid canon refresh on upload.
    } catch (uploadError) {
      console.error("Could not update current look:", uploadError);
      setError(
        errorMessage(uploadError, "The current look could not be updated.")
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function downloadIdentityReference(item: VisualReferenceWithUrl, suffix = "identity-reference") {
    if (downloadingIdentity) return;

    setDownloadingIdentity(true);
    setError(null);

    try {
      const response = await fetch(item.url);
      if (!response.ok) {
        throw new Error("The identity photo could not be downloaded. Please try again.");
      }

      const blob = await response.blob();
      const extension = blob.type.includes("png")
        ? "png"
        : blob.type.includes("webp")
          ? "webp"
          : blob.type.includes("heic")
            ? "heic"
            : "jpg";
      const owner = item.reference.subject === "dominic" ? "dominic" : "alloah";
      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(blob);

      link.href = objectUrl;
      link.download = owner + "-" + suffix + "." + extension;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch (downloadError) {
      console.error("Could not download identity reference:", downloadError);
      setError(
        errorMessage(downloadError, "The identity photo could not be downloaded.")
      );
    } finally {
      setDownloadingIdentity(false);
    }
  }

  async function toggleReferenceFavorite(item: VisualReferenceWithUrl) {
    const nextFavorite = item.reference.is_favorite !== true;
    setError(null);

    try {
      const updated = await setVisualReferenceFavorite({
        userId: session.user.id,
        referenceId: item.reference.id,
        favorite: nextFavorite,
      });

      setReferences((current) =>
        current.map((currentItem) =>
          currentItem.reference.id === item.reference.id
            ? { ...currentItem, reference: updated }
            : currentItem
        )
      );
    } catch (favoriteError) {
      console.error("Could not favorite reference:", favoriteError);
      setError(
        errorMessage(favoriteError, "This reference could not be updated.")
      );
    }
  }

  async function deactivateReference(item: VisualReferenceWithUrl) {
    const now = new Date().toISOString();

    const { error: removeError } = await (supabase as any)
      .from("visual_references")
      .update({
        is_active: false,
        is_current: false,
        active_until: item.reference.is_current
          ? now
          : item.reference.active_until,
        updated_at: now,
      })
      .eq("id", item.reference.id)
      .eq("user_id", session.user.id);

    if (removeError) {
      throw removeError;
    }
  }

  async function removeIdentityReference(item: VisualReferenceWithUrl) {
    const confirmed = window.confirm(
      "Remove this reference from the visual canon?"
    );

    if (!confirmed || removingReferenceId) return;

    setRemovingReferenceId(item.reference.id);
    setError(null);

    try {
      await deactivateReference(item);

      const remaining = references.filter(
        (current) => current.reference.id !== item.reference.id
      );

      setReferences(remaining);
      setViewingReferenceId((current) =>
        current === item.reference.id ? null : current
      );

      if (subject !== "couple" && remaining.length === 0) {
        await clearCanon(subject);
      }
      // With remaining identity photos, keep the previously learned
      // canon until the user explicitly elects to refresh it.
    } catch (removeError) {
      console.error("Could not remove reference:", removeError);
      setError(
        errorMessage(
          removeError,
          "This reference could not be removed right now."
        )
      );
    } finally {
      setRemovingReferenceId(null);
    }
  }

  async function removeCurrentLookReference(item: VisualReferenceWithUrl) {
    const confirmed = window.confirm(
      "Remove this photo from the current look?"
    );

    if (!confirmed || removingReferenceId) return;

    setRemovingReferenceId(item.reference.id);
    setError(null);

    try {
      await deactivateReference(item);

      setCurrentLookReferences((current) =>
        current.filter(
          (currentItem) =>
            currentItem.reference.id !== item.reference.id
        )
      );

      // Removing a temporary hair/makeup image must never trigger
      // an expensive re-analysis or erase permanent facial identity.
    } catch (removeError) {
      console.error("Could not remove current look reference:", removeError);
      setError(
        errorMessage(
          removeError,
          "This current look photo could not be removed right now."
        )
      );
    } finally {
      setRemovingReferenceId(null);
    }
  }

  const selectedReferenceIndex = references.findIndex(
    (item) => item.reference.id === viewingReferenceId
  );
  const selectedReference = selectedReferenceIndex >= 0
    ? references[selectedReferenceIndex]
    : null;

  useEffect(() => {
    setViewingReferenceId(null);
  }, [subject, mode]);

  const activeSubject = referenceSubjects.find((item) => item.id === subject);
  const activeLookType = currentLookTypes.find(
    (item) => item.id === currentLookType
  );

  return (
    <section className="references-screen photo-reference-screen">
      <header className="photo-reference-intro">
        <small>visual canon</small>
        <h1>References</h1>
        <p>
          Keep the real face references for you and Dominic here. Download each
          person's identity photo when you want to attach it to a ChatGPT photo request.
        </p>
      </header>

      <div className="reference-mode-switch">
        <button
          type="button"
          className={mode === "identity" ? "active" : ""}
          onClick={() => setMode("identity")}
        >
          Identity
        </button>
        <button
          type="button"
          className={mode === "current-look" ? "active" : ""}
          onClick={() => setMode("current-look")}
        >
          Current Look
        </button>
      </div>

      {mode === "identity" ? (
        <>
          <div className="reference-subject-strip">
            {referenceSubjects.map((item) => (
              <button
                key={item.id}
                type="button"
                className={subject === item.id ? "active" : ""}
                onClick={() => setSubject(item.id)}
              >
                <strong>{item.label}</strong>
                <small>{item.note}</small>
              </button>
            ))}
          </div>

          <section className="reference-upload-card photo-canon-card">
            <div>
              <small>identity</small>
              <h2>{activeSubject?.label}</h2>
              <p>
                {subject === "couple"
                  ? "Add Pinterest photos for optional inspiration, not exact copies. Faces must come from individual identity photos."
                  : "Choose several photos at once. We'll use them automatically as identity references."}
              </p>
            </div>

            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <ImageIcon />
              {uploading ? "Adding photos..." : "Add photos"}
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={handleReferenceUpload}
            />
          </section>

          {error && <p className="form-error">{error}</p>}

          {loading ? (
            <p className="empty-copy">loading references...</p>
          ) : references.length === 0 ? (
            <section className="empty-state-card">
              <ImageIcon />
              <h2>No references yet.</h2>
              <p>Pick a few photos. You can select several in one go.</p>
            </section>
          ) : (
            <>
              <section className="current-look-summary reference-identity-summary">
                <small>
                  {subject === "couple"
                    ? "pose inspiration"
                    : analyzingCanon
                    ? "learning canon"
                    : canon?.status === "ready"
                      ? "canon learned"
                      : canon?.status === "error"
                        ? "canon needs attention"
                        : "references ready"}
                </small>

                <strong>
                  {analyzingCanon
                    ? "Analyzing photos..."
                    : `${references.length} ${
                        references.length === 1 ? "photo" : "photos"
                      }`}
                </strong>

                <span>
                  {subject === "couple"
                    ? "Optional Pinterest inspiration for poses, angles, framing and feelings. These are other people, not your real faces. No identity analysis is needed."
                    : analyzingCanon
                    ? "Comparing the whole set and learning which images are best for face, hair, body, tattoos and other details."
                    : canon?.status === "ready"
                      ? canonSummary(canon) ??
                        "The identity canon has been learned from these references."
                      : "Your saved photos are already used as identity references. The optional Canon Analyzer can learn extra details, but uses OpenRouter credits."}
                </span>

                {subject !== "couple" && <Button
                  type="button"
                  variant="outline"
                  disabled={downloadingIdentity || !references.some((item) => item.reference.reference_purposes?.includes("face"))}
                  onClick={() => {
                    const faceReferences = references.filter((item) =>
                      item.reference.reference_purposes?.includes("face")
                    );
                    const selected =
                      faceReferences.find((item) => item.reference.reference_strength === "primary") ??
                      faceReferences.find((item) => item.reference.is_favorite) ??
                      faceReferences[0];
                    if (selected) void downloadIdentityReference(selected);
                  }}
                >
                  <Download />
                  {downloadingIdentity
                    ? "Preparing..."
                    : `Download ${subject === "alloah" ? "Alloah's" : "Dominic's"} face reference`}
                </Button>}
                {subject !== "couple" && <Button
                  type="button"
                  disabled={analyzingCanon || references.length === 0}
                  onClick={() => void runCanonAnalysis(references, true)}
                >
                  <Sparkles />
                  {analyzingCanon
                    ? "Analyzing..."
                    : canon?.status === "ready"
                      ? "Refresh canon (uses AI credits)"
                      : "Learn canon (uses AI credits)"}
                </Button>}
              </section>

              <div className="reference-grid reference-gallery-grid" aria-label={`${activeSubject?.label ?? "Identity"} reference photos`}>
                {references.map((item, index) => (
                  <button
                    key={item.reference.id}
                    type="button"
                    className="reference-gallery-tile"
                    onClick={() => setViewingReferenceId(item.reference.id)}
                    aria-label={`View ${activeSubject?.label ?? "identity"} reference ${index + 1} of ${references.length}`}
                  >
                    <img
                      src={item.url}
                      alt={item.reference.title ?? "Visual reference"}
                      loading="lazy"
                    />
                    {item.reference.is_favorite && (
                      <span className="reference-gallery-favorite" aria-label="Favorite">
                        <Heart size={16} fill="currentColor" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="current-look-toolbar">
            <div className="reference-mode-switch compact">
              <button
                type="button"
                className={currentLookSubject === "alloah" ? "active" : ""}
                onClick={() => setCurrentLookSubject("alloah")}
              >
                Alloah
              </button>
              <button
                type="button"
                className={currentLookSubject === "dominic" ? "active" : ""}
                onClick={() => setCurrentLookSubject("dominic")}
              >
                Dominic
              </button>
            </div>

            <div className="current-look-type-strip">
              {currentLookTypes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={currentLookType === item.id ? "active" : ""}
                  onClick={() => setCurrentLookType(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <section className="current-look-upload-card">
            <div>
              <small>current look</small>
              <h2>
                {currentLookSubject === "alloah" ? "Alloah" : "Dominic"} ·{" "}
                {activeLookType?.label}
              </h2>
              <p>{activeLookType?.note}</p>
              {currentLookType === "hair" && (
                <p>
                  {currentLookReferences.length > 0
                    ? "Your registered hair change overrides hair only. Identity photos still define your face."
                    : "No hair change recorded. Your saved Identity photos already define your hair — nothing else is required."}
                </p>
              )}
            </div>

            {currentLookType === "makeup" && (
              <div
                className="makeup-mode-switch"
                role="group"
                aria-label="Current makeup state"
              >
                <button
                  type="button"
                  className={makeupMode === "none" ? "active" : ""}
                  onClick={() => void setNoMakeup()}
                  disabled={savingMakeupMode}
                >
                  No makeup
                </button>

                <button
                  type="button"
                  className={makeupMode === "reference" ? "active" : ""}
                  onClick={() => currentLookInputRef.current?.click()}
                  disabled={savingMakeupMode || uploading}
                >
                  Makeup photos
                </button>
              </div>
            )}

            {currentLookType === "makeup" && makeupMode === "none" && (
              <div className="current-look-status">
                <strong>No makeup</strong>
                <span>Bare face is the active state right now.</span>
              </div>
            )}

            {currentLookReferences.length > 0 && (
              <div className="current-look-preview-grid">
                {currentLookReferences.map((item) => (
                  <div
                    key={item.reference.id}
                    className="current-look-reference"
                  >
                    <img
                      src={item.url}
                      alt={item.reference.title ?? "Current look"}
                    />
                    <button
                      type="button"
                      className="current-look-remove current-look-download"
                      aria-label="Download current-look reference for ChatGPT"
                      title="Download for ChatGPT"
                      disabled={downloadingIdentity}
                      onClick={() => void downloadIdentityReference(item, currentLookType + "-current-look")}
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className="current-look-remove"
                      aria-label="Remove current look reference"
                      title="Remove"
                      disabled={removingReferenceId === item.reference.id}
                      onClick={() => void removeCurrentLookReference(item)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <Button
              type="button"
              onClick={() => currentLookInputRef.current?.click()}
              disabled={uploading}
            >
              <Sparkles />
              {uploading
                ? "Updating..."
                : currentLookType === "makeup" && makeupMode === "none"
                  ? "Add makeup photos"
                  : currentLookReferences.length > 0
                    ? "Update"
                    : "Add photos"}
            </Button>

            <input
              ref={currentLookInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={handleCurrentLookUpload}
            />
          </section>

          {error && <p className="form-error">{error}</p>}

          {loading ? (
            <p className="empty-copy">loading current look...</p>
          ) : currentLookReferences.length === 0 && !(
            currentLookType === "makeup" && makeupMode === "none"
          ) ? (
            <section className="empty-state-card">
              <ImageIcon />
              <h2>Nothing current yet.</h2>
              <p>Add temporary details only when you want them.</p>
            </section>
          ) : currentLookType === "makeup" && makeupMode === "none" ? (
            <section className="current-look-summary">
              <small>active now</small>
              <strong>No makeup</strong>
              <span>bare face</span>
            </section>
          ) : (
            <section className="current-look-summary">
              <small>active now</small>
              <strong>{activeLookType?.label}</strong>
              <span>
                {currentLookReferences.length}{" "}
                {currentLookReferences.length === 1
                  ? "reference"
                  : "references"}
              </span>
            </section>
          )}
        </>
      )}

      {mode === "identity" && selectedReference && typeof document !== "undefined" && createPortal(
        <div
          className="reference-photo-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="View identity reference photo"
          onClick={() => setViewingReferenceId(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setViewingReferenceId(null);
            if (event.key === "ArrowLeft" && selectedReferenceIndex > 0)
              setViewingReferenceId(references[selectedReferenceIndex - 1].reference.id);
            if (event.key === "ArrowRight" && selectedReferenceIndex < references.length - 1)
              setViewingReferenceId(references[selectedReferenceIndex + 1].reference.id);
          }}
        >
          <div className="reference-photo-viewer-panel" onClick={(event) => event.stopPropagation()}>
            <div className="reference-photo-viewer-header">
              <span>{activeSubject?.label} · {selectedReferenceIndex + 1} / {references.length}</span>
              <button
                type="button"
                onClick={() => setViewingReferenceId(null)}
                aria-label="Close photo"
              >
                <X size={22} />
              </button>
            </div>
            <div className="reference-photo-viewer-image">
              <img
                src={selectedReference.url}
                alt={selectedReference.reference.title ?? "Identity reference enlarged"}
              />
              {selectedReferenceIndex > 0 && (
                <button
                  type="button"
                  className="reference-photo-viewer-prev"
                  aria-label="Previous reference"
                  onClick={() => setViewingReferenceId(references[selectedReferenceIndex - 1].reference.id)}
                >
                  <ChevronLeft size={22} />
                </button>
              )}
              {selectedReferenceIndex < references.length - 1 && (
                <button
                  type="button"
                  className="reference-photo-viewer-next"
                  aria-label="Next reference"
                  onClick={() => setViewingReferenceId(references[selectedReferenceIndex + 1].reference.id)}
                >
                  <ChevronRight size={22} />
                </button>
              )}
            </div>
            <div className="reference-photo-viewer-actions">
              <button
                type="button"
                onClick={() => void downloadIdentityReference(selectedReference)}
                disabled={downloadingIdentity}
              >
                <Download size={17} />
                {downloadingIdentity ? "Preparing..." : "Download for ChatGPT"}
              </button>
              <button
                type="button"
                onClick={() => void toggleReferenceFavorite(selectedReference)}
              >
                <Heart
                  size={17}
                  fill={selectedReference.reference.is_favorite ? "currentColor" : "none"}
                />
                {selectedReference.reference.is_favorite ? "Favorited" : "Favorite"}
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => void removeIdentityReference(selectedReference)}
                disabled={removingReferenceId === selectedReference.reference.id}
              >
                <Trash2 size={17} />
                {removingReferenceId === selectedReference.reference.id ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
