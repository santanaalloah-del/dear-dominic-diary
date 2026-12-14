import { withSupabase } from "npm:@supabase/server@^1";
import { createClient } from "npm:@supabase/supabase-js@2";

const GEMINI_API_KEY =
  Deno.env.get("GEMINI_API_KEY");

const GEMINI_MEMORY_MODEL =
  Deno.env.get("GEMINI_MEMORY_MODEL") ||
  "gemini-3.8-flash";

const EMBEDDING_MODEL =
  "gemini-embedding-2";

const EMBEDDING_DIMENSIONS = 768;

// Reuse the same monthly limit for Google Gemini analysis and embeddings.
async function budgetedGoogleFetch(url: string, init: RequestInit, allowance: number): Promise<Response> {
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !secret) throw new Error("AI budget service is not configured.");
  const admin = createClient(projectUrl, secret);
  const { data: id, error: reserveError } = await admin.rpc("reserve_ai_budget", {
    p_source: allowance > 0.02 ? "gemini-memory-analysis" : "gemini-memory-embedding",
    p_estimated_usd: allowance,
  });
  if (reserveError) throw new Error("AI budget check failed.");
  if (!id) throw new Error("Monthly AI budget reached; memory processing deferred.");
  let providerReached = false;
  try {
    providerReached = true;
    const response = await fetch(url, init);
    const { error: finalError } = await admin.rpc(
      response.ok ? "settle_ai_budget" : "release_ai_budget", { p_id: id },
    );
    if (finalError) throw new Error("AI budget reconciliation failed.");
    return response;
  } catch (error) {
    // A network failure could still result in a provider charge.
    await admin.rpc(providerReached ? "settle_ai_budget" : "release_ai_budget", { p_id: id });
    throw error;
  }
}


type Brain2KnowledgeCandidate = {
  subject: string;
  knowledge_key: string;
  value: Record<string, unknown>;
  epistemic_status: "confirmed" | "partial";
  confidence: number;
  importance: number;
};

type Brain2EpisodeCandidate = {
  should_form: boolean;
  title: string | null;
  content: string | null;
  salience: number;
  confidence: number;
};

type Brain2Analysis = {
  knowledge: Brain2KnowledgeCandidate[];
  episodic_memory: Brain2EpisodeCandidate;
};

function cleanText(
  value: unknown,
  maxLength = 1000,
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function cleanKey(
  value: unknown,
  maxLength = 80,
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, maxLength);
}

function clamp01(
  value: unknown,
  fallback = 0,
): number {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.max(
    0,
    Math.min(1, number),
  );
}

function extractJson(text: string): any {
  let cleaned = text.trim();

  cleaned = cleaned
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const objectStart =
      cleaned.indexOf("{");

    const objectEnd =
      cleaned.lastIndexOf("}");

    if (
      objectStart !== -1 &&
      objectEnd > objectStart
    ) {
      return JSON.parse(
        cleaned.slice(
          objectStart,
          objectEnd + 1,
        ),
      );
    }

    throw new Error(
      "Gemini returned invalid JSON.",
    );
  }
}

function makeKnowledgeKey(
  subject: string,
  key: string,
): string {
  const cleanSubject =
    cleanKey(subject, 40) || "alloah";

  const cleanKnowledgeKey =
    cleanKey(key, 70);

  if (!cleanKnowledgeKey) {
    return "";
  }

  const prefix =
    `${cleanSubject}__`;

  if (
    cleanKnowledgeKey.startsWith(prefix)
  ) {
    return cleanKnowledgeKey;
  }

  return `${prefix}${cleanKnowledgeKey}`;
}

function normalizeValue(
  value: unknown,
): Record<string, unknown> {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<
      string,
      unknown
    >;
  }

  const statement =
    cleanText(value, 1500);

  if (!statement) {
    return {};
  }

  return {
    statement,
  };
}

function containsSensitiveSecret(
  key: string,
  value: unknown,
): boolean {
  const text =
    `${key} ${JSON.stringify(value)}`
      .toLowerCase();

  const blockedPatterns = [
    "password",
    "senha",
    "api_key",
    "api key",
    "access_token",
    "refresh_token",
    "auth token",
    "bearer token",
    "private key",
    "secret key",
    "credential",
    "credencial",
  ];

  return blockedPatterns.some(
    (pattern) =>
      text.includes(pattern),
  );
}

async function generateText(
  prompt: string,
): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not configured.",
    );
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MEMORY_MODEL}:generateContent`;

  let lastError = "";

  for (
    let attempt = 1;
    attempt <= 3;
    attempt++
  ) {
    const response =
      await budgetedGoogleFetch(url, {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          "x-goog-api-key":
            GEMINI_API_KEY,
        },

        body: JSON.stringify({
          contents: [
            {
              role: "user",

              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],

          generationConfig: {
            temperature: 0.1,

            responseMimeType:
              "application/json",
          },
        }),
      }, 0.04);

    if (response.ok) {
      const data =
        await response.json();

      const text =
        data?.candidates?.[0]
          ?.content?.parts
          ?.map(
            (part: any) =>
              part?.text ?? "",
          )
          .join("")
          .trim();

      if (!text) {
        throw new Error(
          "Gemini returned an empty response.",
        );
      }

      return text;
    }

    const body =
      await response.text();

    lastError =
      `Gemini generation failed (${response.status}): ${body}`;

    const retryable =
      response.status === 429 ||
      response.status === 500 ||
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504;

    if (
      !retryable ||
      attempt === 3
    ) {
      throw new Error(lastError);
    }

    await new Promise(
      (resolve) =>
        setTimeout(
          resolve,
          attempt * 1500,
        ),
    );
  }

  throw new Error(lastError);
}

async function createEmbedding(
  text: string,
): Promise<number[]> {
  if (!GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not configured.",
    );
  }

  const response =
    await budgetedGoogleFetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          "x-goog-api-key":
            GEMINI_API_KEY,
        },

        body: JSON.stringify({
          content: {
            parts: [
              {
                text,
              },
            ],
          },

          output_dimensionality:
            EMBEDDING_DIMENSIONS,
        }),
      },
      0.01,
    );

  if (!response.ok) {
    const body =
      await response.text();

    throw new Error(
      `Embedding failed (${response.status}): ${body}`,
    );
  }

  const data =
    await response.json();

  const values =
    data?.embedding?.values ??
    data?.embeddings?.[0]?.values;

  if (
    !Array.isArray(values) ||
    values.length !==
      EMBEDDING_DIMENSIONS
  ) {
    throw new Error(
      `Unexpected embedding dimensions: ${
        values?.length ?? "none"
      }`,
    );
  }

  return values;
}

function embeddingToVectorLiteral(
  embedding: number[],
): string {
  return `[${embedding.join(",")}]`;
}

function knowledgeToRetrievalText(
  subject: string,
  key: string,
  value: unknown,
): string {
  return cleanText(
    `${subject}: ${key}: ${JSON.stringify(
      value,
    )}`,
    2500,
  );
}

function episodeToRetrievalText(
  title: string,
  content: string,
): string {
  return cleanText(
    `${title}. ${content}`,
    3000,
  );
}

async function analyzeBrain2Turn(
  message: string,
  assistantReplies: string[],
): Promise<Brain2Analysis> {
  const assistantContext =
    assistantReplies.length
      ? assistantReplies
          .map(
            (reply, index) =>
              `DOMINIC MESSAGE ${index + 1}:\n${reply}`,
          )
          .join("\n\n")
      : "(no Dominic reply supplied)";

  const prompt = `
You are the cognitive ingestion analyzer for Brain 2.0.

You are analyzing one real chat turn between Alloah and Dominic.

The conversation already happened.

Your job is NOT to write dialogue.
Your job is NOT to roleplay.
Your job is NOT to summarize everything.

Your only jobs are:

1. identify durable factual knowledge Dominic could genuinely learn from Alloah's message;
2. decide whether Alloah's message itself is meaningful enough to become one episodic memory for Dominic.

ALLOAH'S REAL MESSAGE:
${message}

REAL DOMINIC REPLIES:
${assistantContext}

STRICT TRUTH RULES:

- Alloah's message is the factual source for knowledge about Alloah.
- Never convert something appearing only in Dominic's replies into knowledge about Alloah.
- Dominic's replies may help you understand conversational context, but they are not evidence for new facts about Alloah.
- Never invent history.
- Never invent motives.
- Never invent emotions.
- Never invent preferences.
- Never invent relationship milestones.
- Never invent shared experiences.
- Never turn uncertainty into fact.
- Never save passwords, credentials, API keys, authentication tokens, or secrets.

KNOWLEDGE RULES:

Save only information that could realistically matter in future interactions.

Good examples:
- durable preferences
- dislikes
- meaningful personal facts
- important relationships
- stable goals
- long-term plans
- relevant recurring routines
- communication preferences
- explicit biographical information

Usually do NOT save:
- greetings
- "lol"
- filler
- ordinary acknowledgements
- jokes with no lasting information
- a temporary mundane action
- a one-off trivial state
- information already implicit only from Dominic
- vague inference

epistemic_status may ONLY be:

"confirmed"
= Alloah explicitly stated it.

"partial"
= Alloah explicitly provided incomplete information.

Do NOT output assumed knowledge.
Uncertain interpretations belong to another Brain2 layer, not knowledge_registry.

knowledge_key must be stable snake_case.
Do not include the subject prefix yourself.
The application adds the subject namespace.

importance is from 0 to 1.
confidence is from 0 to 1.

EPISODIC MEMORY RULES:

Episodic memory is selective.

Form one only if THIS MESSAGE is itself meaningfully worth remembering as an event.

Examples:
- a meaningful disclosure
- an important relationship moment
- an emotionally significant conversation moment
- a real promise or decision made in this message
- a meaningful new development in Alloah's life

Do NOT form an episodic memory merely because a useful fact was learned.

The episodic memory must describe only what is supported by Alloah's supplied message.

Do not invent Dominic's internal feelings.

Do not claim a date, fight, trip, gift, sexual milestone, anniversary, tradition, promise, reconciliation, or relationship change unless it actually happened in the supplied message.

Return ONLY this JSON structure:

{
  "knowledge": [
    {
      "subject": "alloah",
      "knowledge_key": "favorite_movie",
      "value": {
        "statement": "Alloah's favorite movie is ..."
      },
      "epistemic_status": "confirmed",
      "confidence": 1,
      "importance": 0.7
    }
  ],
  "episodic_memory": {
    "should_form": false,
    "title": null,
    "content": null,
    "salience": 0,
    "confidence": 0
  }
}

If nothing deserves persistence:

{
  "knowledge": [],
  "episodic_memory": {
    "should_form": false,
    "title": null,
    "content": null,
    "salience": 0,
    "confidence": 0
  }
}
`;

  const raw =
    await generateText(prompt);

  const parsed =
    extractJson(raw);

  const knowledge:
    Brain2KnowledgeCandidate[] = [];

  if (Array.isArray(parsed?.knowledge)) {
    for (
      const rawItem of
        parsed.knowledge.slice(0, 8)
    ) {
      const subject =
        cleanKey(
          rawItem?.subject,
          40,
        ) || "alloah";

      const rawKey =
        cleanKey(
          rawItem?.knowledge_key,
          70,
        );

      const knowledgeKey =
        makeKnowledgeKey(
          subject,
          rawKey,
        );

      const value =
        normalizeValue(
          rawItem?.value,
        );

      const status =
        rawItem?.epistemic_status ===
        "confirmed"
          ? "confirmed"
          : "partial";

      const confidence =
        clamp01(
          rawItem?.confidence,
          0,
        );

      const importance =
        clamp01(
          rawItem?.importance,
          0.5,
        );

      if (
        !knowledgeKey ||
        Object.keys(value).length === 0
      ) {
        continue;
      }

      if (confidence < 0.65) {
        continue;
      }

      if (
        containsSensitiveSecret(
          knowledgeKey,
          value,
        )
      ) {
        continue;
      }

      knowledge.push({
        subject,
        knowledge_key:
          knowledgeKey,
        value,
        epistemic_status:
          status,
        confidence,
        importance,
      });
    }
  }

  const rawEpisode =
    parsed?.episodic_memory ?? {};

  const title =
    cleanText(
      rawEpisode?.title,
      200,
    ) || null;

  const content =
    cleanText(
      rawEpisode?.content,
      2000,
    ) || null;

  const salience =
    clamp01(
      rawEpisode?.salience,
      0,
    );

  const episodeConfidence =
    clamp01(
      rawEpisode?.confidence,
      0,
    );

  /*
   * Deterministic guard:
   * Gemini asking for a memory is not enough.
   */
  const shouldForm =
    rawEpisode?.should_form === true &&
    Boolean(title) &&
    Boolean(content) &&
    salience >= 0.65 &&
    episodeConfidence >= 0.7;

  return {
    knowledge,

    episodic_memory: {
      should_form:
        shouldForm,

      title:
        shouldForm
          ? title
          : null,

      content:
        shouldForm
          ? content
          : null,

      salience:
        shouldForm
          ? salience
          : 0,

      confidence:
        shouldForm
          ? episodeConfidence
          : 0,
    },
  };
}

export default {
  fetch: withSupabase(
    {
      auth: "user",
    },

    async (req, ctx) => {
      try {
        if (
          req.method !== "POST"
        ) {
          return Response.json(
            {
              error:
                "Method not allowed.",
            },
            {
              status: 405,
            },
          );
        }

        if (!GEMINI_API_KEY) {
          throw new Error(
            "GEMINI_API_KEY is not configured.",
          );
        }

        const userId =
          ctx.userClaims?.id;

        if (!userId) {
          return Response.json(
            {
              error:
                "Authenticated user not found.",
            },
            {
              status: 401,
            },
          );
        }

        const body =
          await req.json();

        // Semantic recall is a read-only path: it embeds the authenticated
        // user's current query and searches only that user's Dominic memories.
        if (body?.action === "retrieve") {
          const query = cleanText(body?.query, 1200);
          if (query.length < 8) {
            return Response.json({ ok: true, architecture: "brain2", retrieval: [] });
          }

          const embedding = await createEmbedding(query);
          const { data: matches, error: retrievalError } = await ctx.supabase.rpc(
            "brain2_match_retrieval",
            {
              p_user_id: userId,
              p_holder: "dominic",
              p_query_embedding: embeddingToVectorLiteral(embedding),
              p_match_count: 8,
              p_min_similarity: 0.48,
            },
          );

          if (retrievalError) {
            console.error("Brain2 semantic recall:", retrievalError);
            return Response.json(
              { ok: false, architecture: "brain2", error: "brain2_retrieval_failed" },
              { status: 500 },
            );
          }

          const retrieval = (Array.isArray(matches) ? matches : [])
            .filter((item: any) => typeof item?.content === "string" && item.content.trim())
            .map((item: any) => ({
              source_type: cleanText(item.source_type, 40),
              subject: cleanText(item.subject, 120),
              content: cleanText(item.content, 1800),
              similarity: Number(item.similarity) || 0,
              importance: Number(item.importance) || 0,
              is_core: item.is_core === true,
            }));

          return Response.json({
            ok: true,
            architecture: "brain2",
            retrieval,
          });
        }

        const rawMessageId =
          body?.message_id;

        const messageId =
          rawMessageId !== null &&
          rawMessageId !== undefined &&
          Number.isInteger(
            Number(rawMessageId),
          )
            ? Number(rawMessageId)
            : null;

        if (!messageId) {
          return Response.json(
            {
              ok: false,
              error:
                "message_id_required",
            },
            {
              status: 400,
            },
          );
        }

        /*
         * Load trusted content.
         * We do not trust message text
         * supplied in the request body.
         */
        const {
          data: context,
          error: contextError,
        } =
          await ctx.supabase.rpc(
            "get_brain2_chat_ingestion_context_current_user",
            {
              p_message_id:
                messageId,
            },
          );

        if (
          contextError ||
          !context
        ) {
          console.error(
            "Brain2 ingestion context:",
            contextError,
          );

          return Response.json(
            {
              ok: false,
              error:
                "brain2_ingestion_context_failed",
              details:
                contextError?.message,
            },
            {
              status: 409,
            },
          );
        }

        const message =
          cleanText(
            context?.message,
            12000,
          );

        if (!message) {
          return Response.json(
            {
              ok: false,
              error:
                "trusted_message_empty",
            },
            {
              status: 409,
            },
          );
        }

        const assistantReplies =
          Array.isArray(
            context?.assistant_replies,
          )
            ? context.assistant_replies
                .map(
                  (item: any) =>
                    cleanText(
                      item?.content,
                      12000,
                    ),
                )
                .filter(Boolean)
            : [];

        const analysis =
          await analyzeBrain2Turn(
            message,
            assistantReplies,
          );

        /*
         * Commit only through Brain2
         * current-user gateway.
         */
        const {
          data: committed,
          error: commitError,
        } =
          await ctx.supabase.rpc(
            "commit_brain2_chat_analysis_current_user",
            {
              p_message_id:
                messageId,

              p_knowledge:
                analysis.knowledge,

              p_episode:
                analysis
                  .episodic_memory,
            },
          );

        if (
          commitError ||
          !committed
        ) {
          console.error(
            "Brain2 commit:",
            commitError,
          );

          return Response.json(
            {
              ok: false,
              error:
                "brain2_commit_failed",
              details:
                commitError?.message,
            },
            {
              status: 500,
            },
          );
        }

        const eventId =
          committed?.event_id;

        const knowledgeWrites =
          Array.isArray(
            committed?.knowledge,
          )
            ? committed.knowledge
            : [];

        let knowledgeIndexed = 0;

        for (
          const write of
            knowledgeWrites
        ) {
          const knowledgeId =
            write?.knowledge_id;

          const item =
            write?.analysis;

          if (
            !knowledgeId ||
            !item
          ) {
            continue;
          }

          const retrievalText =
            knowledgeToRetrievalText(
              cleanText(
                item?.subject,
                100,
              ) || "alloah",

              cleanText(
                item?.knowledge_key,
                150,
              ),

              item?.value,
            );

          if (!retrievalText) {
            continue;
          }

          try {
            const embedding =
              await createEmbedding(
                retrievalText,
              );

            const {
              error:
                retrievalError,
            } =
              await ctx.supabase.rpc(
                "write_brain2_retrieval_item_current_user",
                {
                  p_source_type:
                    "knowledge",

                  p_source_id:
                    String(
                      knowledgeId,
                    ),

                  p_retrieval_holder:
                    "dominic",

                  p_subject:
                    cleanText(
                      item?.subject,
                      100,
                    ) ||
                    "alloah",

                  p_content:
                    retrievalText,

                  p_embedding:
                    embeddingToVectorLiteral(
                      embedding,
                    ),

                  p_provenance_type:
                    "message",

                  p_provenance_id:
                    String(
                      messageId,
                    ),

                  p_event_id:
                    eventId,

                  p_importance:
                    clamp01(
                      item?.importance,
                      0.5,
                    ),

                  p_is_core:
                    false,
                },
              );

            if (retrievalError) {
              console.error(
                "Brain2 knowledge retrieval:",
                retrievalError,
              );

              continue;
            }

            knowledgeIndexed++;
          } catch (error) {
            console.error(
              "Brain2 knowledge embedding:",
              error,
            );
          }
        }

        /*
         * Episodic memory retrieval.
         */
        const memoryId =
          committed
            ?.episodic_memory
            ?.memory_id ??
          null;

        let episodeIndexed =
          false;

        if (
          memoryId &&
          analysis
            .episodic_memory
            .should_form &&
          analysis
            .episodic_memory
            .title &&
          analysis
            .episodic_memory
            .content
        ) {
          const retrievalText =
            episodeToRetrievalText(
              analysis
                .episodic_memory
                .title,

              analysis
                .episodic_memory
                .content,
            );

          try {
            const embedding =
              await createEmbedding(
                retrievalText,
              );

            const {
              error:
                retrievalError,
            } =
              await ctx.supabase.rpc(
                "write_brain2_retrieval_item_current_user",
                {
                  p_source_type:
                    "episodic_memory",

                  p_source_id:
                    String(
                      memoryId,
                    ),

                  p_retrieval_holder:
                    "dominic",

                  p_subject:
                    "relationship",

                  p_content:
                    retrievalText,

                  p_embedding:
                    embeddingToVectorLiteral(
                      embedding,
                    ),

                  p_provenance_type:
                    "lived_event",

                  p_provenance_id:
                    String(
                      eventId,
                    ),

                  p_event_id:
                    eventId,

                  p_importance:
                    analysis
                      .episodic_memory
                      .salience,

                  p_is_core:
                    false,
                },
              );

            if (retrievalError) {
              console.error(
                "Brain2 episodic retrieval:",
                retrievalError,
              );
            } else {
              episodeIndexed =
                true;
            }
          } catch (error) {
            console.error(
              "Brain2 episodic embedding:",
              error,
            );
          }
        }

        return Response.json({
          ok: true,

          architecture:
            "brain2",

          message_id:
            messageId,

          event_id:
            eventId,

          analysis: {
            knowledge_candidates:
              analysis
                .knowledge
                .length,

            episodic_memory_requested:
              analysis
                .episodic_memory
                .should_form,
          },

          committed: {
            knowledge:
              knowledgeWrites.length,

            episodic_memory:
              Boolean(memoryId),
          },

          retrieval: {
            knowledge_indexed:
              knowledgeIndexed,

            episodic_memory_indexed:
              episodeIndexed,
          },
        });
      } catch (error) {
        console.error(
          "Brain2 memory error:",
          error,
        );

        return Response.json(
          {
            ok: false,

            architecture:
              "brain2",

            error:
              error instanceof Error
                ? error.message
                : "Unknown Brain2 memory error.",
          },
          {
            status: 500,
          },
        );
      }
    },
  ),
};