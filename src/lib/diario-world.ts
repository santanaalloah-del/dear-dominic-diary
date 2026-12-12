import { getCachedSignedUrl } from "@/lib/storage-url-cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type DiarioOwner =
  | "alloah"
  | "dominic"
  | "shared";

export type DiarioItemKind =
  | "diary"
  | "letter"
  | "photo"
  | "video"
  | "album"
  | "date"
  | "place"
  | "keepsake"
  | "clothing"
  | "look"
  | "song"
  | "story_memory"
  | "note"
  | "plan"
  | "chat_media"
  | "home_object"
  | "home_change";

export type DiarioItem = {
  id: string;
  user_id: string;
  kind: DiarioItemKind;
  owner: DiarioOwner;
  status: string;
  title: string | null;
  body: string | null;
  event_at: string | null;
  planned_for: string | null;
  data: any;
  created_at: string;
  updated_at: string;
};

type SaveDiaryPageInput = {
  id?: string | undefined;
  userId: string;
  owner: "alloah" | "dominic";
  body: string;
  localDate: string;
  eventAt: string;
  previousData?: Record<string, unknown>;
  composition?: Record<string, unknown>;
};

const diarioSupabase =
  supabase as unknown as SupabaseClient<any>;

export type VisualReferenceSubject =
  | "alloah"
  | "dominic"
  | "couple"
  | "pose"
  | "style"
  | "place"
  | "wardrobe"
  | "mood";

export type VisualReferenceKind =
  | "identity"
  | "current_look"
  | "scene"
  | "pose"
  | "style"
  | "detail";

export type VisualReferenceStrength =
  | "primary"
  | "supporting"
  | "detail_only";

export type VisualReferencePurpose =
  | "face"
  | "body"
  | "hair"
  | "tattoos"
  | "hands"
  | "nails"
  | "makeup"
  | "jewelry"
  | "phone_case"
  | "clothing"
  | "pose"
  | "expression"
  | "place"
  | "mood"
  | "detail";


export type CurrentLookType =
  | "hair"
  | "nails"
  | "makeup"
  | "jewelry"
  | "phone_case"
  | "clothing"
  | "style"
  | "accessories";

export type VisualReference = {
  id: string;
  user_id: string;
  subject: VisualReferenceSubject;
  title: string | null;
  description: string | null;

  storage_bucket: string;
  storage_path: string;

  source: string;
  tags: string[];

  is_favorite: boolean;
  is_active: boolean;

  reference_kind: VisualReferenceKind;

  reference_purposes: VisualReferencePurpose[];

  reference_strength: VisualReferenceStrength;

  look_type: CurrentLookType | null;

  look_group_id: string | null;

  is_current: boolean;

  active_from: string | null;
  active_until: string | null;

  metadata: Record<string, unknown>;

  created_at: string;
  updated_at: string;
};
export type VisualReferenceWithUrl = {
  reference: VisualReference;
  url: string;
};

export async function getVisualReferences({
  userId,
  subject,
}: {
  userId: string;
  subject?: VisualReferenceSubject;
}): Promise<VisualReferenceWithUrl[]> {
  let query = diarioSupabase
    .from("visual_references")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("is_favorite", {
      ascending: false,
    })
    .order("created_at", {
      ascending: false,
    });

  if (subject) {
    query = query.eq("subject", subject);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const references = (data ?? []) as VisualReference[];

  const withUrls = await Promise.all(
    references.map(
      async (
        reference
      ): Promise<VisualReferenceWithUrl | null> => {
        const { data: signedData, error: signedError } =
          await getCachedSignedUrl(reference.storage_bucket, reference.storage_path, 60 * 60);

        if (signedError) {
          console.error(
            "Could not create reference URL:",
            signedError
          );

          return null;
        }

        return {
          reference,
          url: signedData.signedUrl,
        };
      }
    )
  );

  return withUrls.filter(
    (
      item
    ): item is VisualReferenceWithUrl =>
      item !== null
  );
}

export async function createVisualReference({
  userId,
  file,
  subject,
  title,
  description,
}: {
  userId: string;
  file: File;
  subject: VisualReferenceSubject;
  title?: string;
  description?: string;
}): Promise<VisualReferenceWithUrl> {
  if (!file.type.startsWith("image/")) {
    throw new Error(
      "Only image references can be uploaded for now."
    );
  }

  const extension =
    file.name.split(".").pop() || "jpg";

  const storagePath = `${userId}/references/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } =
    await diarioSupabase.storage
      .from("diario-media")
      .upload(storagePath, file, {
        upsert: false,
        contentType: file.type,
      });

  if (uploadError) {
    throw uploadError;
  }

  const { data, error } = await diarioSupabase
    .from("visual_references")
    .insert({
      user_id: userId,
      subject,
      title:
        title?.trim() ||
        file.name.replace(/\.[^/.]+$/, ""),
      description:
        description?.trim() || null,
      storage_bucket: "diario-media",
      storage_path: storagePath,
      source: "upload",
      tags: [],
      is_favorite: false,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    await diarioSupabase.storage
      .from("diario-media")
      .remove([storagePath]);

    throw error;
  }

  const { data: signedData, error: signedError } =
    await getCachedSignedUrl("diario-media", storagePath, 60 * 60);

  if (signedError) {
    throw signedError;
  }

  return {
    reference: data as VisualReference,
    url: signedData.signedUrl,
  };
}

export async function setVisualReferenceFavorite({
  userId,
  referenceId,
  favorite,
}: {
  userId: string;
  referenceId: string;
  favorite: boolean;
}): Promise<VisualReference> {
  const { data, error } = await diarioSupabase
    .from("visual_references")
    .update({
      is_favorite: favorite,
      updated_at: new Date().toISOString(),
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


export async function getDiaryPages(
  userId: string,
  owner: "alloah" | "dominic"
): Promise<DiarioItem[]> {
  const { data, error } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "diary")
    .eq("owner", owner)
    .eq("status", "active")
    .order("event_at", {
      ascending: false,
      nullsFirst: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function saveDiaryPage({
  id,
  userId,
  owner,
  body,
  localDate,
  eventAt,
  previousData,
  composition,
}: SaveDiaryPageInput): Promise<DiarioItem> {
  const cleanBody = body.trim();

  if (!cleanBody) {
    throw new Error(
      "A diary page cannot be empty."
    );
  }

  const values = {
    user_id: userId,
    kind: "diary",
    owner,
    status: "active",
    title: null,
    body: cleanBody,
    event_at: eventAt,
    data: {
      ...(previousData ?? {}),
      local_date: localDate,
      ...(composition ? { page_composition: composition } : {}),
    },
  };

  if (id) {
    const { data, error } = await diarioSupabase
      .from("diario_items")
      .update(values)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return data as DiarioItem;
  }

  const { data, error } = await diarioSupabase
    .from("diario_items")
    .insert(values)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export function getLocalDateKey(
  date = new Date()
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
type CreateLetterInput = {
  userId: string;
  owner: "alloah" | "dominic";
  title: string;
  body: string;
  presentation?: "envelope" | "napkin_note" | "hand_delivered_note" | "left_at_home";
  deliveryLocation?: string;
};

export async function getLetters(
  userId: string
): Promise<DiarioItem[]> {
  const { data, error } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "letter")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function addPhotosToLetter({
  userId,
  letterId,
  photoIds,
}: {
  userId: string;
  letterId: string;
  photoIds: string[];
}): Promise<void> {
  const uniquePhotoIds = Array.from(new Set(photoIds.filter(Boolean)));
  if (uniquePhotoIds.length === 0) return;

  const { error } = await diarioSupabase
    .from("diario_links")
    .upsert(
      uniquePhotoIds.map((photoId) => ({
        user_id: userId,
        source_item_id: letterId,
        target_item_id: photoId,
        relation: "contains_photo",
        data: { source: "letter_attachment" },
      })),
      { onConflict: "user_id,source_item_id,target_item_id,relation" },
    );

  if (error) throw error;
}

export async function getLetterPhotoIds({
  userId,
  letterId,
}: {
  userId: string;
  letterId: string;
}): Promise<string[]> {
  const { data, error } = await diarioSupabase
    .from("diario_links")
    .select("target_item_id")
    .eq("user_id", userId)
    .eq("source_item_id", letterId)
    .eq("relation", "contains_photo");

  if (error) throw error;
  return (data ?? []).map((link: { target_item_id: string }) => link.target_item_id);
}

export async function createLetter({
  userId,
  owner,
  title,
  body,
  presentation = "envelope",
  deliveryLocation,
}: CreateLetterInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();
  const cleanBody = body.trim();

  if (!cleanBody) {
    throw new Error(
      "A letter cannot be empty."
    );
  }

  const { data, error } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "letter",
      owner,
      status: "active",
      title:
        cleanTitle || "Untitled letter",
      body: cleanBody,
      event_at:
        new Date().toISOString(),
     data: {
        state: "written",
        opened: owner === "alloah",
        presentation,
        delivery_location: deliveryLocation?.trim() || null,
        written_by: owner,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function openLetter({
  userId,
  letterId,
}: {
  userId: string;
  letterId: string;
}): Promise<DiarioItem> {
  const {
    data: current,
    error: currentError,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", letterId)
    .eq("kind", "letter")
    .single();

  if (currentError) {
    throw currentError;
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...(current.data ?? {}),
        opened: true,
      },
    })
    .eq("user_id", userId)
    .eq("id", letterId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
type UploadGalleryPhotoInput = {
  userId: string;
  file: File;
  source?: "device_upload" | "chatgpt";
};

export type GalleryPhoto = {
  item: DiarioItem;
  url: string;
};

function safeFileName(fileName: string) {
  return fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .toLowerCase();
}
export async function uploadDiarioItemImage({
  userId,
  file,
  folder,
}: {
  userId: string;
  file: File;
  folder: "wardrobe" | "keepsakes";
}): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("This item needs an image file.");
  }

  const fileName = safeFileName(
    file.name || "item.png"
  );

  const storagePath =
    `${userId}/${folder}/${crypto.randomUUID()}-${fileName}`;

  const { error } =
    await diarioSupabase.storage
      .from("diario-media")
      .upload(storagePath, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type,
      });

  if (error) {
    throw error;
  }

  return storagePath;
}

export async function uploadHomeObjectImage({
  userId,
  file,
}: {
  userId: string;
  file: File;
}): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error(
      "Furniture needs an image file."
    );
  }

  const fileName = safeFileName(
    file.name || "furniture.jpg"
  );

  const storagePath =
    `${userId}/home/${crypto.randomUUID()}-${fileName}`;

  const { error } =
    await diarioSupabase.storage
      .from("diario-media")
      .upload(storagePath, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type,
      });

  if (error) {
    throw error;
  }

  return storagePath;
}
export async function uploadGalleryPhoto({
  userId,
  file,
  source = "device_upload",
}: UploadGalleryPhotoInput): Promise<GalleryPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error(
      "Only image files can be added to the Gallery right now."
    );
  }
  const maxGalleryPhotoBytes = 25 * 1024 * 1024;
  if (file.size > maxGalleryPhotoBytes) {
    throw new Error(
      "This photo is larger than 25 MB. Please choose a smaller image."
    );
  }

  const fileName = safeFileName(
    file.name || "photo.jpg"
  );

  const storagePath =
    `${userId}/${crypto.randomUUID()}-${fileName}`;

  const {
    error: uploadError,
  } = await diarioSupabase.storage
    .from("diario-media")
    .upload(
      storagePath,
      file,
      {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type,
      }
    );

  if (uploadError) {
    throw uploadError;
  }

  const {
    data: item,
    error: itemError,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "photo",
      owner: "alloah",
      status: "active",
      title: null,
      body: null,
      event_at: new Date().toISOString(),
      data: {
        storage_bucket:
          "diario-media",
        storage_path:
          storagePath,
        file_name:
          file.name,
        mime_type:
          file.type,
        size:
          file.size,
        favorite: false,
        source,
        source_label: source === "chatgpt" ? "Imported from ChatGPT" : "Imported from device",
        provenance: {
          source,
          source_label: source === "chatgpt" ? "Imported from ChatGPT" : "Imported from device",
          declared_by_user: true,
          user_approved: true,
          imported_at: new Date().toISOString(),
          import_method: "gallery_file_picker",
          context_version: source === "chatgpt" ? "chatgpt-photo-context-v1" : null,
        },
      },
    })
    .select("*")
    .single();

  if (itemError) {
    await diarioSupabase.storage
      .from("diario-media")
      .remove([storagePath]);

    throw itemError;
  }

  const {
    data: signedData,
    error: signedError,
  } = await getCachedSignedUrl("diario-media", storagePath, 60 * 60);

  if (signedError) {
    throw signedError;
  }

  return {
    item: item as DiarioItem,
    url: signedData.signedUrl,
  };
}

export async function getGalleryPhotos(
  userId: string
): Promise<GalleryPhoto[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "photo")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  const items =
    (data ?? []) as DiarioItem[];

  const photos =
    await Promise.all(
      items.map(
        async (
          item
        ): Promise<GalleryPhoto | null> => {
          const storagePath =
            (item.data as any)?.storage_path;

          if (
            typeof storagePath !== "string"
          ) {
            return null;
          }

          const {
            data: signedData,
            error: signedError,
          } = await getCachedSignedUrl("diario-media", storagePath, 60 * 60);

          if (signedError) {
            console.error(
              "Could not create Gallery photo URL:",
              signedError
            );

            return null;
          }

          return {
            item,
            url:
              signedData.signedUrl,
          };
        }
      )
    );

  return photos.filter(
    (
      photo
    ): photo is GalleryPhoto =>
      photo !== null
  );
}
export async function setGalleryPhotoFavorite({
  userId,
  photo,
  favorite,
}: {
  userId: string;
  photo: DiarioItem;
  favorite: boolean;
}): Promise<DiarioItem> {
  const nextData = {
    ...(photo.data ?? {}),
    favorite,
  };

  const { data, error } = await diarioSupabase
    .from("diario_items")
    .update({ data: nextData })
    .eq("id", photo.id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;

  // Gallery uploads stay in Gallery. Only an explicit favorite creates a Moment.
  const { data: existingMoment, error: momentLookupError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "story_memory")
    .contains("data", { source_gallery_photo_id: photo.id })
    .maybeSingle();

  if (momentLookupError) throw momentLookupError;

  if (favorite) {
    let moment = existingMoment as DiarioItem | null;
    if (moment?.status === "archived") {
      const { data: restored, error: restoreError } = await diarioSupabase
        .from("diario_items")
        .update({ status: "active", data: { ...(moment.data ?? {}), favorite_removed_at: null } })
        .eq("id", moment.id)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (restoreError) throw restoreError;
      moment = restored as DiarioItem;
    }
    if (!moment) {
      const { data: created, error: createError } = await diarioSupabase
        .from("diario_items")
        .insert({
          user_id: userId,
          kind: "story_memory",
          owner: "shared",
          status: "active",
          title: photo.title || "A photo we wanted to keep",
          body: photo.body || "A photograph chosen from our Gallery.",
          event_at: photo.event_at ?? photo.created_at,
          data: { source_gallery_photo_id: photo.id },
        })
        .select("*")
        .single();
      if (createError) throw createError;
      moment = created as DiarioItem;
    }
    await addItemToMemory({ userId, memoryId: moment.id, itemId: photo.id });
  } else if (existingMoment?.status === "active") {
    const { error: archiveError } = await diarioSupabase
      .from("diario_items")
      .update({
        status: "archived",
        data: { ...(existingMoment.data ?? {}), favorite_removed_at: new Date().toISOString() },
      })
      .eq("id", existingMoment.id)
      .eq("user_id", userId);
    if (archiveError) throw archiveError;
  }

  return data as DiarioItem;
}
type CreateGalleryAlbumInput = {
  userId: string;
  title: string;
};

export async function getGalleryAlbums(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "album")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createGalleryAlbum({
  userId,
  title,
}: CreateGalleryAlbumInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();

  if (!cleanTitle) {
    throw new Error(
      "An album needs a name."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "album",
      owner: "alloah",
      status: initialStatus,
      title: cleanTitle,
      body: null,
      event_at: null,
      data: {
        layout,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function addPhotoToGalleryAlbum({
  userId,
  albumId,
  photoId,
}: {
  userId: string;
  albumId: string;
  photoId: string;
}): Promise<void> {
  const {
    error,
  } = await diarioSupabase
    .from("diario_links")
    .upsert(
      {
        user_id: userId,
        source_item_id: albumId,
        target_item_id: photoId,
        relation: "contains",
        data: {},
      },
      {
        onConflict:
          "user_id,source_item_id,target_item_id,relation",
      }
    );

  if (error) {
    throw error;
  }
}

export async function getGalleryAlbumPhotoIds({
  userId,
  albumId,
}: {
  userId: string;
  albumId: string;
}): Promise<string[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_links")
    .select("target_item_id")
    .eq("user_id", userId)
    .eq("source_item_id", albumId)
    .eq("relation", "contains");

  if (error) {
    throw error;
  }

  return (data ?? []).map(
    (link: {
      target_item_id: string;
    }) => link.target_item_id
  );
}
export async function removePhotoFromGalleryAlbum({
  userId,
  albumId,
  photoId,
}: {
  userId: string;
  albumId: string;
  photoId: string;
}): Promise<void> {
  const {
    error,
  } = await diarioSupabase
    .from("diario_links")
    .delete()
    .eq("user_id", userId)
    .eq("source_item_id", albumId)
    .eq("target_item_id", photoId)
    .eq("relation", "contains");

  if (error) {
    throw error;
  }
}

/**
 * Archive a Gallery photo without deleting its Storage object or any
 * cross-module links. Other records may still reference the original photo.
 */
export async function archiveGalleryPhoto({
  userId,
  photo,
}: {
  userId: string;
  photo: DiarioItem;
}): Promise<DiarioItem> {
  const { data: existing, error: readError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", photo.id)
    .eq("kind", "photo")
    .maybeSingle();

  if (readError) throw readError;
  if (!existing) throw new Error("This photo could not be found.");
  if (existing.status === "archived") return existing as DiarioItem;
  if (existing.status !== "active") throw new Error("This photo cannot be archived from its current state.");

  const { data, error } = await diarioSupabase
    .from("diario_items")
    .update({
      status: "archived",
      data: {
        ...(existing.data ?? photo.data ?? {}),
        gallery_archived: true,
        gallery_archived_at: new Date().toISOString(),
      },
    })
    .eq("user_id", userId)
    .eq("id", photo.id)
    .eq("kind", "photo")
    .eq("status", "active")
    .select("*")
    .single();

  if (error) throw error;
  return data as DiarioItem;
}

/**
 * Remove album organization only. The original photo records and Storage
 * objects remain untouched; only this album's contains links are removed.
 */
export async function archiveGalleryAlbum({
  userId,
  albumId,
}: {
  userId: string;
  albumId: string;
}): Promise<void> {
  const { data: album, error: readError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", albumId)
    .eq("kind", "album")
    .eq("status", "active")
    .maybeSingle();

  if (readError) throw readError;
  if (!album) throw new Error("This album could not be found.");

  const { error: linksError } = await diarioSupabase
    .from("diario_links")
    .delete()
    .eq("user_id", userId)
    .eq("source_item_id", albumId)
    .eq("relation", "contains");

  if (linksError) throw linksError;

  const { error } = await diarioSupabase
    .from("diario_items")
    .update({
      status: "archived",
      data: {
        ...(album.data ?? {}),
        gallery_album_archived: true,
        gallery_album_archived_at: new Date().toISOString(),
      },
    })
    .eq("user_id", userId)
    .eq("id", albumId)
    .eq("kind", "album")
    .eq("status", "active");

  if (error) throw error;
}
type CreateMemoryInput = {
  userId: string;
  title: string;
  body?: string;
  eventAt?: string;
  sourceChatMessageId?: string;
};

export async function getMemories(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "story_memory")
    .eq("status", "active")
    .order("event_at", {
      ascending: false,
      nullsFirst: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createMemory({
  userId,
  title,
  body,
  eventAt,
  sourceChatMessageId,
}: CreateMemoryInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();
  const cleanBody =
    body?.trim() || null;

  if (!cleanTitle) {
    throw new Error(
      "A memory needs a title."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "story_memory",
      owner: "shared",
      status: "active",
      title: cleanTitle,
      body: cleanBody,
      event_at:
        eventAt ??
        new Date().toISOString(),
      data: sourceChatMessageId
        ? { source_chat_message_id: sourceChatMessageId }
        : {},
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function setChatMessageMomentFavorite({
  userId,
  messageId,
  favorite,
  title,
  body,
  eventAt,
  diaryItemId,
}: {
  userId: string;
  messageId: string;
  favorite: boolean;
  title: string;
  body: string;
  eventAt: string;
  diaryItemId?: string;
}): Promise<DiarioItem | null> {
  const { data: existing, error: lookupError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "story_memory")
    .contains("data", { source_chat_message_id: messageId })
    .maybeSingle();

  if (lookupError) throw lookupError;

  if (!favorite) {
    if (!existing || existing.status !== "active") return null;
    const { error } = await diarioSupabase
      .from("diario_items")
      .update({
        status: "archived",
        data: {
          ...(existing.data ?? {}),
          favorite_removed_at: new Date().toISOString(),
        },
      })
      .eq("id", existing.id)
      .eq("user_id", userId);
    if (error) throw error;
    return null;
  }

  let memory: DiarioItem;
  if (existing) {
    if (existing.status === "active") {
      memory = existing as DiarioItem;
    } else {
      const { data, error } = await diarioSupabase
        .from("diario_items")
        .update({
          status: "active",
          title,
          body,
          event_at: eventAt,
          data: {
            ...(existing.data ?? {}),
            source_chat_message_id: messageId,
            favorite_removed_at: null,
          },
        })
        .eq("id", existing.id)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (error) throw error;
      memory = data as DiarioItem;
    }
  } else {
    memory = await createMemory({
      userId,
      title,
      body,
      eventAt,
      sourceChatMessageId: messageId,
    });
  }

  if (diaryItemId) {
    await addItemToMemory({ userId, memoryId: memory.id, itemId: diaryItemId });
  }
  return memory;
}

export async function addItemToMemory({
  userId,
  memoryId,
  itemId,
}: {
  userId: string;
  memoryId: string;
  itemId: string;
}): Promise<void> {
  const {
    error,
  } = await diarioSupabase
    .from("diario_links")
    .upsert(
      {
        user_id: userId,
        source_item_id: memoryId,
        target_item_id: itemId,
        relation: "contains",
        data: {},
      },
      {
        onConflict:
          "user_id,source_item_id,target_item_id,relation",
      }
    );

  if (error) {
    throw error;
  }
}

export async function removeItemFromMemory({
  userId,
  memoryId,
  itemId,
}: {
  userId: string;
  memoryId: string;
  itemId: string;
}): Promise<void> {
  const {
    error,
  } = await diarioSupabase
    .from("diario_links")
    .delete()
    .eq("user_id", userId)
    .eq("source_item_id", memoryId)
    .eq("target_item_id", itemId)
    .eq("relation", "contains");

  if (error) {
    throw error;
  }
}

export async function getMemoryItemIds({
  userId,
  memoryId,
}: {
  userId: string;
  memoryId: string;
}): Promise<string[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_links")
    .select("target_item_id")
    .eq("user_id", userId)
    .eq("source_item_id", memoryId)
    .eq("relation", "contains");

  if (error) {
    throw error;
  }

  return (data ?? []).map(
    (link: {
      target_item_id: string;
    }) => link.target_item_id
  );
}
export async function getCalendarItems({
  userId,
  start,
  end,
}: {
  userId: string;
  start: string;
  end: string;
}): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .or(
      `and(event_at.gte.${start},event_at.lt.${end}),and(planned_for.gte.${start},planned_for.lt.${end})`
    );

  if (error) {
    throw error;
  }

  return (
    (data ?? []) as DiarioItem[]
  ).sort((first, second) => {
    const firstDate =
      first.event_at ??
      first.planned_for ??
      first.created_at;

    const secondDate =
      second.event_at ??
      second.planned_for ??
      second.created_at;

    return (
      new Date(firstDate).getTime() -
      new Date(secondDate).getTime()
    );
  });
}
export async function getTimelineItems(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .or(
      "event_at.not.is.null,planned_for.not.is.null"
    );

  if (error) {
    throw error;
  }

  return (
    (data ?? []) as DiarioItem[]
  ).sort((first, second) => {
    const firstDate =
      first.event_at ??
      first.planned_for ??
      first.created_at;

    const secondDate =
      second.event_at ??
      second.planned_for ??
      second.created_at;

    return (
      new Date(firstDate).getTime() -
      new Date(secondDate).getTime()
    );
  });
}
type CreateDateInput = {
  userId: string;
  title: string;
  place: string;
  plannedFor: string;
  note?: string;
};

export async function getDates(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "date")
    .eq("status", "active")
    .order("planned_for", {
      ascending: true,
      nullsFirst: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createDate({
  userId,
  title,
  place,
  plannedFor,
  note,
}: CreateDateInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();
  const cleanPlace = place.trim();
  const cleanNote =
    note?.trim() || null;

  if (!cleanTitle) {
    throw new Error(
      "A date needs a title."
    );
  }

  if (!cleanPlace) {
    throw new Error(
      "A date needs a place."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "date",
      owner: "shared",
      status: "active",
      title: cleanTitle,
      body: cleanNote,
      event_at: null,
      planned_for: plannedFor,
      data: {
        place: cleanPlace,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function markDateAsLived({
  userId,
  dateId,
}: {
  userId: string;
  dateId: string;
}): Promise<DiarioItem> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      event_at:
        new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("id", dateId)
    .eq("kind", "date")
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

type CreateKeepsakeInput = {
  userId: string;
  title: string;
  keepsakeType: string;
  location: "home" | "stored" | "gone";
  room?: string | undefined;
  origin?: string | undefined;
  note?: string | undefined;
  storagePath?: string | null | undefined;
  sourceDateId?: string | null | undefined;
  sourcePurchaseId?: string | null | undefined;
  givenBy?: "alloah" | "dominic" | null | undefined;
  initialStatus?: "active" | "pending_gift";
};

export async function getKeepsakes(
  userId: string,
  includeArchived = false
): Promise<DiarioItem[]> {
  let query = diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "keepsake");

  query = includeArchived
    ? query.in("status", ["active", "archived"])
    : query.eq("status", "active");

  const { data, error } = await query.order("created_at", {
    ascending: false,
  });

  if (error) throw error;
  return (data ?? []) as DiarioItem[];
}

export async function setKeepsakeArchived({
  userId,
  keepsake,
  archived,
}: {
  userId: string;
  keepsake: DiarioItem;
  archived: boolean;
}): Promise<DiarioItem> {
  const { data, error } = await diarioSupabase
    .from("diario_items")
    .update({ status: archived ? "archived" : "active" })
    .eq("user_id", userId)
    .eq("id", keepsake.id)
    .eq("kind", "keepsake")
    .select("*")
    .single();

  if (error) throw error;
  return data as DiarioItem;
}

export async function createKeepsake({
  userId,
  title,
  keepsakeType,
  location,
  room,
  origin,
  note,
  storagePath,
  sourceDateId,
  sourcePurchaseId,
  givenBy,
  initialStatus = "active",
}: CreateKeepsakeInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();

  if (!cleanTitle) {
    throw new Error(
      "A keepsake needs a name."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "keepsake",
      owner: "shared",
      status: initialStatus,
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        new Date().toISOString(),
      data: {
        keepsakeType:
          keepsakeType.trim() ||
          "object",
        location,
        room:
          room?.trim() || null,
        origin:
          origin?.trim() || null,
        given_by:
          givenBy ?? null,
        saved_to_box: initialStatus === "active",
        storage_bucket:
          storagePath ? "diario-media" : null,
        storage_path:
          storagePath ?? null,
        source_date_id:
          sourceDateId ?? null,
        source_purchase_id:
          sourcePurchaseId ?? null,
        consumed:
          location === "gone",
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function saveGiftToKeepsakes({
  userId,
  keepsakeId,
}: {
  userId: string;
  keepsakeId: string;
}): Promise<DiarioItem> {
  const { data: current, error: readError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", keepsakeId)
    .eq("kind", "keepsake")
    .maybeSingle();

  if (readError) throw readError;
  if (!current) throw new Error("This gift could not be found.");

  // Make the action safe to retry after a slow response or a double tap.
  // A successful first save remains successful even if the client retries.
  if (current.status === "active" && current.data?.saved_to_box === true) {
    return current as DiarioItem;
  }

  if (current.status !== "pending_gift") {
    throw new Error("This gift is no longer waiting to be saved.");
  }

  const { data, error } = await diarioSupabase
    .from("diario_items")
    .update({
      status: "active",
      data: { ...(current.data ?? {}), saved_to_box: true },
    })
    .eq("user_id", userId)
    .eq("id", keepsakeId)
    .eq("kind", "keepsake")
    .eq("status", "pending_gift")
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (data) return data as DiarioItem;

  // Another in-flight save may have won the race. Confirm its persisted state.
  const { data: saved, error: confirmError } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", keepsakeId)
    .eq("kind", "keepsake")
    .maybeSingle();

  if (confirmError) throw confirmError;
  if (saved?.status === "active" && saved.data?.saved_to_box === true) {
    return saved as DiarioItem;
  }

  throw new Error("This gift could not be saved yet. Please try again.");
}

export async function updateKeepsakeGeneratedVisual({
  userId,
  keepsakeId,
  storageBucket,
  storagePath,
  provider,
  model,
}: {
  userId: string;
  keepsakeId: string;
  storageBucket: string;
  storagePath: string;
  provider?: string | null;
  model?: string | null;
}): Promise<void> {
  const { data: current, error: readError } = await diarioSupabase
    .from("diario_items")
    .select("data")
    .eq("user_id", userId)
    .eq("id", keepsakeId)
    .eq("kind", "keepsake")
    .maybeSingle();

  if (readError) throw readError;
  if (!current) throw new Error("Gift record was not found.");

  const { error } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...(current.data ?? {}),
        storage_bucket: storageBucket,
        storage_path: storagePath,
        generated_object_visual: true,
        object_visual_provider: provider ?? null,
        object_visual_model: model ?? null,
      },
    })
    .eq("user_id", userId)
    .eq("id", keepsakeId)
    .eq("kind", "keepsake");

  if (error) throw error;
}

export async function updateKeepsakeLocation({
  userId,
  keepsake,
  location,
}: {
  userId: string;
  keepsake: DiarioItem;
  location: "home" | "stored" | "gone";
}): Promise<DiarioItem> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...(keepsake.data ?? {}),
        location,
        room:
          location === "home"
            ? (keepsake.data as any)?.room ?? null
            : null,
        consumed:
          location === "gone",
      },
    })
    .eq("user_id", userId)
    .eq("id", keepsake.id)
    .eq("kind", "keepsake")
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

type CreateClothingInput = {
  userId: string;
  owner: "alloah" | "dominic";
  title: string;
  category: string;
  note?: string;
  storagePath?: string | null;
  cutoutMode?: "original" | "auto" | "manual";
};

export type LookLayoutItem = {
  clothingId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  z: number;
};

type CreateLookInput = {
  userId: string;
  owner: "alloah" | "dominic";
  title: string;
  note?: string;
  layout?: LookLayoutItem[];
};

export async function getWardrobeItems(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "clothing")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createClothing({
  userId,
  owner,
  title,
  category,
  note,
  storagePath,
  cutoutMode = "original",
}: CreateClothingInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();

  if (!cleanTitle) {
    throw new Error(
      "Clothing needs a name."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "clothing",
      owner,
      status: "active",
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        new Date().toISOString(),
      data: {
        category:
          category.trim() || "other",
        storage_bucket:
          storagePath ? "diario-media" : null,
        storage_path:
          storagePath ?? null,
        cutout_mode:
          cutoutMode,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

/**
 * Edit a saved garment without changing its ID, owner, look links or Wearing.
 * Existing image/storage metadata stays untouched unless a replacement image
 * was deliberately selected. Never delete the old source photo on rename.
 */
export async function updateClothing({
  userId,
  clothingId,
  owner,
  title,
  category,
  note,
  storagePath,
  cutoutMode,
}: CreateClothingInput & { clothingId: string }): Promise<DiarioItem> {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("Clothing needs a name.");

  const { data: original, error: loadError } = await diarioSupabase
    .from("diario_items")
    .select("id,data")
    .eq("id", clothingId)
    .eq("user_id", userId)
    .eq("owner", owner)
    .eq("kind", "clothing")
    .eq("status", "active")
    .maybeSingle();
  if (loadError) throw loadError;
  if (!original) throw new Error("This clothing item is no longer available.");

  const currentData = original.data &&
    typeof original.data === "object" &&
    !Array.isArray(original.data)
      ? original.data as Record<string, unknown>
      : {};
  const nextData: Record<string, unknown> = {
    ...currentData,
    category: category.trim() || "other",
  };
  if (storagePath) {
    nextData.storage_bucket = "diario-media";
    nextData.storage_path = storagePath;
    nextData.cutout_mode = cutoutMode ?? "original";
  }

  const { data: updated, error } = await diarioSupabase
    .from("diario_items")
    .update({
      title: cleanTitle,
      body: note?.trim() || null,
      data: nextData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", clothingId)
    .eq("user_id", userId)
    .eq("owner", owner)
    .eq("kind", "clothing")
    .eq("status", "active")
    .select("*")
    .single();
  if (error) throw error;
  return updated as DiarioItem;
}

export async function getLooks(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "look")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createLook({
  userId,
  owner,
  title,
  note,
  layout = [],
}: CreateLookInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();

  if (!cleanTitle) {
    throw new Error(
      "A look needs a name."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "look",
      owner,
      status: "active",
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        new Date().toISOString(),
      data: {
        layout,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function updateLookLayout({
  userId,
  look,
  layout,
}: {
  userId: string;
  look: DiarioItem;
  layout: LookLayoutItem[];
}): Promise<DiarioItem> {
  const { data, error } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...(look.data ?? {}),
        layout,
      },
    })
    .eq("user_id", userId)
    .eq("id", look.id)
    .eq("kind", "look")
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function addClothingToLook({
  userId,
  lookId,
  clothingId,
}: {
  userId: string;
  lookId: string;
  clothingId: string;
}): Promise<void> {
  const { error } =
    await diarioSupabase
      .from("diario_links")
      .upsert(
        {
          user_id: userId,
          source_item_id: lookId,
          target_item_id: clothingId,
          relation: "contains",
          data: {},
        },
        {
          onConflict:
            "user_id,source_item_id,target_item_id,relation",
        }
      );

  if (error) {
    throw error;
  }
}

export async function getLookClothingIds({
  userId,
  lookId,
}: {
  userId: string;
  lookId: string;
}): Promise<string[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_links")
    .select("target_item_id")
    .eq("user_id", userId)
    .eq("source_item_id", lookId)
    .eq("relation", "contains");

  if (error) {
    throw error;
  }

  return (data ?? []).map(
    (link: {
      target_item_id: string;
    }) => link.target_item_id
  );
}

type CreateSongInput = {
  userId: string;
  owner:
    | "alloah"
    | "dominic"
    | "shared";
  title: string;
  artist: string;
  album?: string | undefined;
  note?: string | undefined;
  spotifyId?: string | undefined;
  spotifyUri?: string | undefined;
  spotifyUrl?: string | undefined;
  coverUrl?: string | null | undefined;
  durationMs?: number | undefined;
};

export async function getSongs(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "song")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createSong({
  userId,
  owner,
  title,
  artist,
  album,
  note,
  spotifyId,
  spotifyUri,
  spotifyUrl,
  coverUrl,
  durationMs,
}: CreateSongInput) : Promise<DiarioItem> {
  const cleanTitle = title.trim();
  const cleanArtist = artist.trim();

  if (!cleanTitle) {
    throw new Error(
      "A song needs a title."
    );
  }

  if (!cleanArtist) {
    throw new Error(
      "A song needs an artist."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "song",
      owner,
      status: "active",
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        new Date().toISOString(),
data: {
  artist: cleanArtist,
  album: album?.trim() || null,
  spotifyId: spotifyId ?? null,
  spotifyUri: spotifyUri ?? null,
  spotifyUrl: spotifyUrl ?? null,
  coverUrl: coverUrl ?? null,
  durationMs: durationMs ?? null,
  favorite: false,
},
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function archiveSong({
  userId,
  songId,
}: {
  userId: string;
  songId: string;
}): Promise<void> {
  const { error } = await diarioSupabase
    .from("diario_items")
    .update({ status: "archived" })
    .eq("user_id", userId)
    .eq("id", songId)
    .eq("kind", "song");

  if (error) {
    throw error;
  }
}

export async function setSongFavorite({
  userId,
  song,
  favorite,
}: {
  userId: string;
  song: DiarioItem;
  favorite: boolean;
}): Promise<DiarioItem> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...(song.data ?? {}),
        favorite,
      },
    })
    .eq("user_id", userId)
    .eq("id", song.id)
    .eq("kind", "song")
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

type CreatePlaceInput = {
  userId: string;
  title: string;
  neighborhood?: string;
  placeType?: string;
  placeStatus: "saved" | "visited" | "preview";
  note?: string;
  worldPlaceId?: string;
  worldContentState?: "kept" | "preview";
};

export async function getPlaces(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "place")
    .eq("status", "active")
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data ?? []) as DiarioItem[];
}

export async function createPlace({
  userId,
  title,
  neighborhood,
  placeType,
  placeStatus,
  note,
  worldPlaceId,
  worldContentState,
}: CreatePlaceInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();

  if (!cleanTitle) {
    throw new Error(
      "A place needs a name."
    );
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "place",
      owner: "shared",
      status: "active",
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        placeStatus === "visited"
          ? new Date().toISOString()
          : null,
      planned_for: null,
      data: {
        neighborhood:
          neighborhood?.trim() || null,
        placeType:
          placeType?.trim() || "place",
        placeStatus,
        ...(worldPlaceId ? {
          world: {
            catalogId: worldPlaceId,
            contentState: worldContentState ?? "kept",
            catalogVersion: 1,
          },
        } : {}),
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}
export async function markPlaceAsVisited({
  userId,
  place,
}: {
  userId: string;
  place: DiarioItem;
}): Promise<DiarioItem> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      event_at:
        place.event_at ??
        new Date().toISOString(),
      data: {
        ...(place.data ?? {}),
        placeStatus: "visited",
      },
    })
    .eq("user_id", userId)
    .eq("id", place.id)
    .eq("kind", "place")
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export type DiarioSettings = {
  user_id: string;
  appearance:
    | "system"
    | "light"
    | "dark";
  time_aware: boolean;
  privacy_cover: boolean;
  music_enabled: boolean;
  voice_enabled: boolean;
  data: any;
  created_at: string;
  updated_at: string;
};


export async function deleteClothing({
  userId,
  clothingId,
}: {
  userId: string;
  clothingId: string;
}) {
  const { error: linksError } = await diarioSupabase
    .from("diario_links")
    .delete()
    .eq("user_id", userId)
    .or(`source_item_id.eq.${clothingId},target_item_id.eq.${clothingId}`);

  if (linksError) throw linksError;

  const { error } = await diarioSupabase
    .from("diario_items")
    .delete()
    .eq("user_id", userId)
    .eq("id", clothingId)
    .eq("kind", "clothing");

  if (error) throw error;
}

export async function getDiarioSettings(
  userId: string
): Promise<DiarioSettings> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return data as DiarioSettings;
  }

  const {
    data: created,
    error: createError,
  } = await diarioSupabase
    .from("diario_settings")
    .insert({
      user_id: userId,
    })
    .select("*")
    .single();

  if (createError) {
    throw createError;
  }

  return created as DiarioSettings;
}

export async function saveDiarioSettings({
  userId,
  appearance,
  timeAware,
  privacyCover,
  musicEnabled,
  voiceEnabled,
}: {
  userId: string;
  appearance:
    | "system"
    | "light"
    | "dark";
  timeAware: boolean;
  privacyCover: boolean;
  musicEnabled: boolean;
  voiceEnabled: boolean;
}): Promise<DiarioSettings> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_settings")
    .upsert(
      {
        user_id: userId,
        appearance,
        time_aware: timeAware,
        privacy_cover: privacyCover,
        music_enabled: musicEnabled,
        voice_enabled: voiceEnabled,
      },
      {
        onConflict: "user_id",
      }
    )
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioSettings;
}
type CreateHomeObjectInput = {
  userId: string;
  title: string;
  room: string;
  objectType: string;
  x: number;
  y: number;
  note?: string;
  imagePath?: string;
  scale?: number;
  orientation?: "front" | "left" | "right";
};

export async function getHomeObjects(
  userId: string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", "home_object")
    .eq("status", "active")
    .order("created_at", {
      ascending: true,
    });

  if (error) {
    throw error;
  }

  const items =
    (data ?? []) as DiarioItem[];

  return Promise.all(
    items.map(async (item) => {
      const imagePath =
        (item.data as any)?.imagePath;

      if (
        typeof imagePath !== "string" ||
        !imagePath
      ) {
        return item;
      }

      const {
        data: signedData,
        error: signedError,
      } = await getCachedSignedUrl("diario-media", imagePath, 60 * 60);

      if (signedError) {
        console.error(
          "Could not load furniture image:",
          signedError
        );

        return item;
      }

      return {
        ...item,
        data: {
          ...item.data,
          imageUrl:
            signedData.signedUrl,
        },
      };
    })
  );
}

export async function createHomeObject({
  userId,
  title,
  room,
  objectType,
  x,
  y,
  note,
  imagePath,
  scale = 1,
  orientation = "front",
}: CreateHomeObjectInput): Promise<DiarioItem> {
  const cleanTitle = title.trim();
  const cleanRoom = room.trim();
  const cleanType = objectType.trim();

  if (!cleanTitle) {
    throw new Error(
      "A home object needs a name."
    );
  }

  if (!cleanRoom) {
    throw new Error(
      "A home object needs a room."
    );
  }

  const safeX = Math.min(
    100,
    Math.max(0, x)
  );

  const safeY = Math.min(
    100,
    Math.max(0, y)
  );

  const safeScale = Math.min(
    2.5,
    Math.max(0.25, scale)
  );

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .insert({
      user_id: userId,
      kind: "home_object",
      owner: "shared",
      status: "active",
      title: cleanTitle,
      body:
        note?.trim() || null,
      event_at:
        new Date().toISOString(),
      planned_for: null,
      data: {
        room: cleanRoom,
        objectType:
          cleanType || "object",
        location: "displayed",
        x: safeX,
        y: safeY,
        imagePath:
  imagePath?.trim() || null,
        scale: safeScale,
        orientation,
      },
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function updateHomeObjectPlacement({
  userId,
  objectId,
  room,
  x,
  y,
  scale,
  orientation,
}: {
  userId: string;
  objectId: string;
  room: string;
  x: number;
  y: number;
  scale?: number;
  orientation?: "front" | "left" | "right";
}): Promise<DiarioItem> {
  const {
    data: current,
    error: currentError,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", objectId)
    .eq("kind", "home_object")
    .single();

  if (currentError) {
    throw currentError;
  }

  const safeX = Math.min(
    100,
    Math.max(0, x)
  );

  const safeY = Math.min(
    100,
    Math.max(0, y)
  );

  const currentScale = Number(
    current.data?.scale ?? 1
  );

  const safeScale = Math.min(
    2.5,
    Math.max(
      0.25,
      scale ?? currentScale
    )
  );

  const currentOrientation =
    current.data?.orientation === "left" ||
    current.data?.orientation === "right"
      ? current.data.orientation
      : "front";

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...current.data,
        room,
        x: safeX,
        y: safeY,
        scale: safeScale,
        orientation:
          orientation ??
          currentOrientation,
        location: "displayed",
      },
    })
    .eq("user_id", userId)
    .eq("id", objectId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function updateHomeObjectAsset({
  userId,
  objectId,
  imageUrl,
}: {
  userId: string;
  objectId: string;
  imageUrl: string;
}): Promise<DiarioItem> {
  const {
    data: current,
    error: currentError,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", objectId)
    .eq("kind", "home_object")
    .single();

  if (currentError) {
    throw currentError;
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...current.data,
        imageUrl:
          imageUrl.trim(),
      },
    })
    .eq("user_id", userId)
    .eq("id", objectId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function storeHomeObject({
  userId,
  objectId,
}: {
  userId: string;
  objectId: string;
}): Promise<DiarioItem> {
  const {
    data: current,
    error: currentError,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", objectId)
    .eq("kind", "home_object")
    .single();

  if (currentError) {
    throw currentError;
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...current.data,
        location: "stored",
      },
    })
    .eq("user_id", userId)
    .eq("id", objectId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function restoreHomeObject({
  userId,
  objectId,
  room,
}: {
  userId: string;
  objectId: string;
  room: string;
}): Promise<DiarioItem> {
  const {
    data: current,
    error: currentError,
  } = await diarioSupabase
    .from("diario_items")
    .select("*")
    .eq("user_id", userId)
    .eq("id", objectId)
    .eq("kind", "home_object")
    .single();

  if (currentError) {
    throw currentError;
  }

  const {
    data,
    error,
  } = await diarioSupabase
    .from("diario_items")
    .update({
      data: {
        ...current.data,
        room,
        location: "displayed",
        x: Number(
          current.data?.x ?? 50
        ),
        y: Number(
          current.data?.y ?? 70
        ),
        scale: Number(
          current.data?.scale ?? 1
        ),
        orientation:
          current.data?.orientation ??
          "front",
      },
    })
    .eq("user_id", userId)
    .eq("id", objectId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data as DiarioItem;
}

export async function deleteHomeObject({
  userId,
  objectId,
}: {
  userId: string;
  objectId: string;
}) {
  const { error } = await diarioSupabase
    .from("diario_items")
    .delete()
    .eq("user_id", userId)
    .eq("id", objectId)
    .eq("kind", "home_object");

  if (error) {
    throw error;
  }
}
