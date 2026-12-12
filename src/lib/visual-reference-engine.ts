import { getCachedSignedUrl } from "@/lib/storage-url-cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type {
  CurrentLookType,
  VisualReference,
  VisualReferencePurpose,
  VisualReferenceStrength,
  VisualReferenceWithUrl,
} from "@/lib/diario-world";

const db = supabase as unknown as SupabaseClient<any>;
const MEDIA_BUCKET = "diario-media";

function safeFileName(fileName: string) {
  return fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .toLowerCase();
}

async function signedReference(reference: VisualReference): Promise<VisualReferenceWithUrl | null> {
  const { data, error } = await getCachedSignedUrl(reference.storage_bucket, reference.storage_path, 60 * 60);
  if (error || !data?.signedUrl) {
    console.error("Could not create visual-reference URL:", error);
    return null;
  }
  return { reference, url: data.signedUrl };
}

export async function updatePhotoReference({
  userId,
  referenceId,
  purposes,
  strength,
  referenceKind,
  metadata,
}: {
  userId: string;
  referenceId: string;

  purposes?: VisualReferencePurpose[];
  strength?: VisualReferenceStrength;

  referenceKind?:
    | "identity"
    | "scene"
    | "pose"
    | "style"
    | "detail";

  metadata?: Record<string, unknown>;
}): Promise<VisualReference> {
  const {
    data: current,
    error: currentError,
  } = await db
    .from("visual_references")
    .select("*")
    .eq("id", referenceId)
    .eq("user_id", userId)
    .single();

  if (currentError) {
    throw currentError;
  }

  const nextMetadata = {
    ...((current?.metadata ?? {}) as Record<
      string,
      unknown
    >),
    ...(metadata ?? {}),
  };

  const {
    data,
    error,
  } = await db
    .from("visual_references")
    .update({
      ...(purposes
        ? {
            reference_purposes:
              purposes,
          }
        : {}),

      ...(strength
        ? {
            reference_strength:
              strength,
          }
        : {}),

      ...(referenceKind
        ? {
            reference_kind:
              referenceKind,
          }
        : {}),

      metadata:
        nextMetadata,

      updated_at:
        new Date().toISOString(),
    })
    .eq("id", referenceId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as VisualReference;
}

export async function setCurrentLook({
  userId,
  subject,
  lookType,
  files,
  title,
  description,
}: {
  userId: string;

  subject:
    | "alloah"
    | "dominic";

  lookType: CurrentLookType;

  files: File[];

  title?: string;
  description?: string;
}): Promise<VisualReferenceWithUrl[]> {
  if (files.length === 0) {
    throw new Error(
      "Choose at least one reference image."
    );
  }

  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      throw new Error(
        "Current look references must be images."
      );
    }
  }

  const now =
    new Date().toISOString();

  const lookGroupId =
    crypto.randomUUID();

  // Close the previous active look.
  const {
    error: closeError,
  } = await db
    .from("visual_references")
    .update({
      is_current: false,
      active_until: now,
      updated_at: now,
    })
    .eq("user_id", userId)
    .eq("subject", subject)
    .eq(
      "reference_kind",
      "current_look"
    )
    .eq(
      "look_type",
      lookType
    )
    .eq("is_current", true);

  if (closeError) {
    throw closeError;
  }

  const created: VisualReferenceWithUrl[] =
    [];

  try {
    for (
      let index = 0;
      index < files.length;
      index++
    ) {
      const file =
        files[index];

      const cleanName =
        safeFileName(
          file.name ||
            `${lookType}-${index + 1}.jpg`
        );

      const storagePath =
        `${userId}/references/current-look/` +
        `${lookGroupId}/` +
        `${crypto.randomUUID()}-${cleanName}`;

      const {
        error: uploadError,
      } = await db.storage
        .from(MEDIA_BUCKET)
        .upload(
          storagePath,
          file,
          {
            upsert: false,
            contentType: file.type,
            cacheControl: "31536000",
          }
        );

      if (uploadError) {
        throw uploadError;
      }

      const purposes: VisualReferencePurpose[] =
        lookType === "nails"
          ? ["nails", "hands"]
          : lookType === "hair"
            ? ["hair"]
            : lookType === "makeup"
              ? ["makeup", "face"]
              : lookType === "jewelry"
                ? ["jewelry"]
                : lookType ===
                    "phone_case"
                  ? ["phone_case"]
                  : lookType ===
                      "clothing"
                    ? ["clothing"]
                    : ["detail"];

      const {
        data: inserted,
        error: insertError,
      } = await db
        .from("visual_references")
        .insert({
          user_id: userId,

          subject,

          title:
            title?.trim() ||
            `Current ${lookType.replace(
              /_/g,
              " "
            )}`,

          description:
            description?.trim() ||
            null,

          storage_bucket:
            MEDIA_BUCKET,

          storage_path:
            storagePath,

          source:
            "current_look",

          tags: [
            "current",
            lookType,
          ],

          is_favorite:
            false,

          is_active:
            true,

          reference_kind:
            "current_look",

          reference_purposes:
            purposes,

          reference_strength:
            "primary",

          look_type:
            lookType,

          look_group_id:
            lookGroupId,

          is_current:
            true,

          active_from:
            now,

          active_until:
            null,

          metadata: {
            group_index:
              index,
            group_size:
              files.length,
          },
        })
        .select("*")
        .single();

      if (insertError) {
        await db.storage
          .from(MEDIA_BUCKET)
          .remove([
            storagePath,
          ]);

        throw insertError;
      }

      const reference =
        inserted as VisualReference;

      const withUrl =
        await signedReference(
          reference
        );

      if (withUrl) {
        created.push(
          withUrl
        );
      }
    }
  } catch (error) {
    // Current Look replacement should fail loudly.
    // Previous images remain archived, never deleted.
    throw error;
  }

  return created;
}


export async function getCurrentLook({
  userId,
  subject,
  lookType,
}: {
  userId: string;

  subject?:
    | "alloah"
    | "dominic";

  lookType?: CurrentLookType;
}): Promise<VisualReferenceWithUrl[]> {
  let query = db
    .from("visual_references")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true)
    .eq(
      "reference_kind",
      "current_look"
    )
    .eq("is_current", true)
    .order("created_at", {
      ascending: false,
    });

  if (subject) {
    query =
      query.eq(
        "subject",
        subject
      );
  }

  if (lookType) {
    query =
      query.eq(
        "look_type",
        lookType
      );
  }

  const {
    data,
    error,
  } = await query;

  if (error) {
    throw error;
  }

  const references =
    (data ??
      []) as VisualReference[];

  const resolved =
    await Promise.all(
      references.map(
        signedReference
      )
    );

  return resolved.filter(
    (
      item
    ): item is VisualReferenceWithUrl =>
      item !== null
  );
}
