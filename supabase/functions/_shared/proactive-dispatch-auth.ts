type DispatchSecretVerifier = {
  rpc: (
    functionName: string,
    args: { p_secret: string },
  ) => PromiseLike<{ data: unknown; error: unknown | null }>;
};

/**
 * Authenticate server-to-server proactive jobs using the existing Vault-backed
 * push-dispatch secret verifier. The secret itself is never logged or returned.
 */
export async function verifyProactiveDispatchRequest(
  request: Request,
  admin: DispatchSecretVerifier,
): Promise<boolean> {
  const secret = request.headers.get("x-push-dispatch-secret")?.trim();
  if (!secret) return false;

  try {
    const { data, error } = await admin.rpc(
      "verify_push_dispatch_secret",
      { p_secret: secret },
    );
    return error == null && data === true;
  } catch {
    return false;
  }
}
