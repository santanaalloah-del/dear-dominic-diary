import { describe, expect, test } from "bun:test";
import { verifyProactiveDispatchRequest } from "../supabase/functions/_shared/proactive-dispatch-auth.ts";

function verifier(result: { data: unknown; error: unknown | null }) {
  const calls: Array<{ name: string; secret: string }> = [];
  return {
    calls,
    client: {
      rpc: async (name: string, args: { p_secret: string }) => {
        calls.push({ name, secret: args.p_secret });
        return result;
      },
    },
  };
}

describe("proactive dispatch authentication", () => {
  test("rejects a missing secret without querying Vault", async () => {
    const mock = verifier({ data: true, error: null });
    const request = new Request("https://example.test", { method: "POST" });

    expect(await verifyProactiveDispatchRequest(request, mock.client)).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  test("accepts only a secret confirmed by the database verifier", async () => {
    const mock = verifier({ data: true, error: null });
    const request = new Request("https://example.test", {
      method: "POST",
      headers: { "x-push-dispatch-secret": "  valid-secret  " },
    });

    expect(await verifyProactiveDispatchRequest(request, mock.client)).toBe(true);
    expect(mock.calls).toEqual([{
      name: "verify_push_dispatch_secret",
      secret: "valid-secret",
    }]);
  });

  test("rejects an invalid secret", async () => {
    const mock = verifier({ data: false, error: null });
    const request = new Request("https://example.test", {
      method: "POST",
      headers: { "x-push-dispatch-secret": "wrong-secret" },
    });

    expect(await verifyProactiveDispatchRequest(request, mock.client)).toBe(false);
  });

  test("fails closed when the database verifier errors or throws", async () => {
    const errorMock = verifier({ data: true, error: new Error("database unavailable") });
    const request = new Request("https://example.test", {
      method: "POST",
      headers: { "x-push-dispatch-secret": "valid-secret" },
    });
    expect(await verifyProactiveDispatchRequest(request, errorMock.client)).toBe(false);

    const throwingClient = {
      rpc: async () => { throw new Error("network unavailable"); },
    };
    expect(await verifyProactiveDispatchRequest(request, throwingClient)).toBe(false);
  });
});
