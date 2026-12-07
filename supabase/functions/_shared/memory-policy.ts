/**
 * Avoid an extra model call for messages that carry no durable information.
 * Keep short meaningful statements and all photo-based perception eligible.
 */
const ACKNOWLEDGEMENT_ONLY = /^(?:ok|okay|k|yeah|yep|yup|sure|got it|understood|thanks|thank you|thx|tá|ta|tá bom|ta bom|beleza|valeu|obrigado|obrigada|entendi|uhum|aham|kkk+|rsrs+|lol|lmao|haha+|hehe+|😂+|🤣+|❤️+|🥰+|😍+|👍+|🙏+)(?:\s*(?:😂+|🤣+|❤️+|🥰+|😍+|👍+|🙏+))*[.!?,\s]*$/iu;

export function shouldExtractMemory(message: string, hasPhoto = false): boolean {
  if (hasPhoto) return true;
  const normalized = message.trim();
  if (!normalized) return false;
  return !ACKNOWLEDGEMENT_ONLY.test(normalized);
}
