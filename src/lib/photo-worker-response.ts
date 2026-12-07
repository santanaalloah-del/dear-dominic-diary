/**
 * Validates the explicit acknowledgement returned by the background photo worker.
 * HTTP 200 alone is not proof that a paid photo job was accepted.
 */
export function photoWorkerDispatchError(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return "The photo worker returned an invalid acknowledgement.";
  }

  const response = payload as Record<string, unknown>;

  if (response.reason === "photo_generation_disabled_by_user") {
    return "Photo generation is currently disabled in the backend. No image was generated or charged.";
  }

  if (typeof response.error === "string" && response.error.trim()) {
    return response.error.trim();
  }

  if (response.ok !== true) {
    return "The photo worker did not confirm acceptance.";
  }

  return null;
}
