import { describe, expect, test } from "bun:test";
import { photoWorkerDispatchError } from "../src/lib/photo-worker-response";

describe("background photo worker acknowledgement", () => {
  test("rejects the explicit disabled-by-user response even when HTTP is 200", () => {
    expect(photoWorkerDispatchError({
      ok: true,
      processed: false,
      reason: "photo_generation_disabled_by_user",
    })).toContain("currently disabled");
  });

  test("accepts a confirmed queued job", () => {
    expect(photoWorkerDispatchError({
      ok: true,
      queued: true,
      requestId: "request-1",
    })).toBeNull();
  });

  test("surfaces an explicit worker error", () => {
    expect(photoWorkerDispatchError({
      ok: false,
      error: "Storage unavailable",
    })).toBe("Storage unavailable");
  });

  test("rejects malformed acknowledgements", () => {
    expect(photoWorkerDispatchError(null)).toContain("invalid acknowledgement");
    expect(photoWorkerDispatchError({})).toContain("did not confirm acceptance");
  });
});
