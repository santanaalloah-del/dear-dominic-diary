import { getCachedSignedUrl } from "@/lib/storage-url-cache";

/**
 * Resolve an image that was already uploaded to private storage.
 * This intentionally does not create, transform, or request new images.
 */
export async function signedObjectVisualUrl({
  storageBucket,
  storagePath,
}: {
  storageBucket?: string | null;
  storagePath?: string | null;
}): Promise<string | null> {
  if (!storageBucket || !storagePath) return null;

  const { data, error } = await getCachedSignedUrl(storageBucket, storagePath, 60 * 60);

  if (error || !data?.signedUrl) {
    console.error("Could not sign object visual:", error);
    return null;
  }

  return data.signedUrl;
}
