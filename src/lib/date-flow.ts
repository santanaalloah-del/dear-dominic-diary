import {
  supabase,
} from "@/integrations/supabase/client";

import {
  createMemory,
  markWorldPlaceVisited,
  type DiarioItem,
} from "@/lib/diario-world";

import { isPendingDominicInvitation, pendingInvitationHasAgreedDetails } from "@/lib/date-invitation-guard";
import { getDateSceneOptions, readDateSceneMoments } from "@/lib/date-scene";
import { getWorldDistrict, WORLD_PLACES } from "@/lib/fictional-world";

const db =
  supabase as any;

export type DateFlowState =
  | "idea"
  | "planned"
  | "live"
  | "past";

export type DateLookRole =
  | "alloah"
  | "dominic";

export type DateConnectedThing = {
  item:
    DiarioItem;

  relation:
    string;

  role?:
    DateLookRole;
};

function cleanString(
  value: unknown
) {
  return typeof value ===
    "string"
    ? value.trim()
    : "";
}

function firstUsefulLine(
  value: unknown
) {
  return cleanString(
    value
  )
    .split("\n")
    .map(
      (
        line
      ) =>
        line.trim()
    )
    .find(
      Boolean
    ) ?? "";
}

function deriveDateTitle({
  title,
  place,
  note,
  itinerary,
  plannedFor,
  timeHint,
}: {
  title?: string;
  place?: string;
  note?: string;
  itinerary?: string;
  plannedFor?: string | null;
  timeHint?: string | null;
}) {
  const cleanTitle =
    cleanString(
      title
    );

  if (
    cleanTitle
  ) {
    return cleanTitle;
  }

  const cleanPlace =
    cleanString(
      place
    );

  if (
    cleanPlace
  ) {
    return cleanPlace;
  }

  const noteLine =
    firstUsefulLine(
      note
    );

  if (
    noteLine
  ) {
    return noteLine.slice(
      0,
      80
    );
  }

  const itineraryLine =
    firstUsefulLine(
      itinerary
    );

  if (
    itineraryLine
  ) {
    return itineraryLine.slice(
      0,
      80
    );
  }

  if (
    plannedFor
  ) {
    const date =
      new Date(
        plannedFor
      );

    if (
      !Number.isNaN(
        date.getTime()
      )
    ) {
      return `Date · ${new Intl.DateTimeFormat(
        "en-US",
        {
          month:
            "short",

          day:
            "numeric",

          year:
            "numeric",
        }
      ).format(
        date
      )}`;
    }
  }

  if (
    cleanString(
      timeHint
    )
  ) {
    return `Date · ${cleanString(
      timeHint
    )}`;
  }

  return "Untitled Date";
}

function hasDateContent({
  title,
  place,
  plannedFor,
  timeHint,
  note,
  itinerary,
}: {
  title?: string;
  place?: string;
  plannedFor?: string | null;
  timeHint?: string | null;
  note?: string;
  itinerary?: string;
}) {
  return Boolean(
    cleanString(
      title
    ) ||
      cleanString(
        place
      ) ||
      plannedFor ||
      cleanString(
        timeHint
      ) ||
      cleanString(
        note
      ) ||
      cleanString(
        itinerary
      )
  );
}

async function getDateItem({
  userId,
  dateId,
}: {
  userId: string;
  dateId: string;
}): Promise<DiarioItem> {
  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .select("*")
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .eq(
        "kind",
        "date"
      )
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

export function getDateFlowState(
  date:
    DiarioItem
): DateFlowState {
  const explicit =
    date.data
      ?.flow_state;

  if (
    explicit ===
      "idea" ||
    explicit ===
      "planned" ||
    explicit ===
      "live" ||
    explicit ===
      "past"
  ) {
    return explicit;
  }

  if (
    date.event_at
  ) {
    return "past";
  }

  if (
    date.planned_for
  ) {
    return "planned";
  }

  return "idea";
}

export async function createContextualDate({
  userId,
  title,
  place,
  plannedFor,
  timeKnown,
  timeHint,
  note,
  itinerary,
  chatSourceMessageId,
  worldPlaceId,
  worldNeighborhood,
}: {
  userId: string;
  title?: string;
  place?: string;
  plannedFor?: string | null;
  timeKnown?: boolean;
  timeHint?: string | null;
  note?: string;
  itinerary?: string;
  chatSourceMessageId?: string;
  worldPlaceId?: string;
  worldNeighborhood?: string;
}): Promise<DiarioItem> {
  if (
    !hasDateContent({
      title,
      place,
      plannedFor,
      timeHint,
      note,
      itinerary,
    })
  ) {
    throw new Error(
      "Add at least one detail to the Date."
    );
  }

  if (
    plannedFor &&
    Number.isNaN(
      new Date(
        plannedFor
      ).getTime()
    )
  ) {
    throw new Error(
      "The Date has an invalid day."
    );
  }

  const flowState:
    DateFlowState =
      plannedFor
        ? "planned"
        : "idea";

  const finalTitle =
    deriveDateTitle({
      title,
      place,
      note,
      itinerary,
      plannedFor,
      timeHint,
    });

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .insert({
        user_id:
          userId,

        kind:
          "date",

        owner:
          "shared",

        status:
          "active",

        title:
          finalTitle,

        body:
          cleanString(
            note
          ) ||
          null,

        event_at:
          null,

        planned_for:
          plannedFor ??
          null,

        data: {
          place:
            cleanString(
              place
            ) ||
            null,

          itinerary:
            cleanString(
              itinerary
            ) ||
            null,

          flow_state:
            flowState,

          ...(chatSourceMessageId ? { chat_source_message_id: chatSourceMessageId } : {}),

          time_known:
            Boolean(
              plannedFor &&
              timeKnown
            ),

          time_hint:
            cleanString(
              timeHint
            ) ||
            null,

          ...(worldPlaceId ? {
            world_place_id: worldPlaceId,
            world_neighborhood: worldNeighborhood ?? null,
            world_catalog_version: 1,
          } : {}),
        },
      })
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

export async function updateDateDetails({
  userId,
  dateId,
  title,
  place,
  plannedFor,
  timeKnown,
  timeHint,
  note,
  itinerary,
}: {
  userId: string;
  dateId: string;
  title?: string;
  place?: string;
  plannedFor?: string | null;
  timeKnown?: boolean;
  timeHint?: string | null;
  note?: string;
  itinerary?: string;
}): Promise<DiarioItem> {
  if (
    !hasDateContent({
      title,
      place,
      plannedFor,
      timeHint,
      note,
      itinerary,
    })
  ) {
    throw new Error(
      "A Date cannot be completely empty."
    );
  }

  const current =
    await getDateItem({
      userId,
      dateId,
    });

  const currentState =
    getDateFlowState(
      current
    );

  const pendingDominicInvitation = isPendingDominicInvitation(current);
  let nextState = currentState;
  if (pendingDominicInvitation) {
    nextState = "idea"; // editing a proposal does not imply Alloah accepted
  } else if (currentState === "idea" || currentState === "planned") {
    nextState = plannedFor ? "planned" : "idea";
  }

  const finalTitle =
    deriveDateTitle({
      title,
      place,
      note,
      itinerary,
      plannedFor,
      timeHint,
    });

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .update({
        title:
          finalTitle,

        body:
          cleanString(
            note
          ) ||
          null,

        planned_for:
          pendingDominicInvitation ? null : (plannedFor ?? null),

        data: {
          ...(
            current.data ??
            {}
          ),

          place:
            cleanString(
              place
            ) ||
            null,

          itinerary:
            cleanString(
              itinerary
            ) ||
            null,

          flow_state:
            nextState,

          ...(pendingDominicInvitation ? {
            proposed_for: plannedFor ?? null,
            proposed_time_known: Boolean(plannedFor && timeKnown),
          } : {}),

          time_known:
            pendingDominicInvitation ? false : Boolean(plannedFor && timeKnown),

          time_hint:
            cleanString(
              timeHint
            ) ||
            null,
        },
      })
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .eq(
        "kind",
        "date"
      )
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

/**
 * A user-initiated confirmation updates the SAME Date record after an
 * actual mutual agreement on place, day and exact time. No new Date or
 * reservation is created. The connected chat card retains its original ID.
 */
export async function confirmAgreedDominicDate({
  userId, dateId,
}: { userId: string; dateId: string }): Promise<DiarioItem> {
  const current = await getDateItem({ userId, dateId });
  if (!pendingInvitationHasAgreedDetails(current)) {
    throw new Error("First agree on a place, day and exact time, then confirm.");
  }
  const now = new Date().toISOString();
  const { data: rows, error } = await db.from("diario_items")
    .update({
      owner: "shared",
      planned_for: String(current.data!.proposed_for),
      data: {
        ...current.data,
        flow_state: "planned",
        invitation_pending: false,
        requires_user_action: false,
        accepted_at: now,
        confirmed_by: "alloah",
        time_known: true,
      },
    })
    .eq("user_id", userId).eq("id", dateId).eq("kind", "date")
    .eq("status", "active").eq("updated_at", current.updated_at).select("*");
  if (error) throw error;
  if (!rows || rows.length !== 1)
    throw new Error("This invitation changed while confirming it. Reopen and retry.");
  return rows[0] as DiarioItem;
}

export async function startDate({
  userId,
  dateId,
}: {
  userId: string;
  dateId: string;
}): Promise<DiarioItem> {
  const current =
    await getDateItem({
      userId,
      dateId,
    });

  if (isPendingDominicInvitation(current)) {
    throw new Error("An unaccepted invitation cannot start Date Mode.");
  }

  const now =
    new Date()
      .toISOString();

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .update({
        event_at:
          current.event_at ??
          now,

        data: {
          ...(
            current.data ??
            {}
          ),

          flow_state:
            "live",

          started_at:
            current.data
              ?.started_at ??
            now,
        },
      })
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .eq(
        "kind",
        "date"
      )
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

export async function saveDateLiveNote({
  userId,
  dateId,
  note,
}: {
  userId: string;
  dateId: string;
  note: string;
}): Promise<DiarioItem> {
  const current =
    await getDateItem({
      userId,
      dateId,
    });

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .update({
        data: {
          ...(
            current.data ??
            {}
          ),

          live_note:
            cleanString(
              note
            ) ||
            null,
        },
      })
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}


export async function recordDateSceneMoment({
  userId,
  dateId,
  optionId,
  note,
}: {
  userId: string;
  dateId: string;
  optionId: string;
  note?: string;
}): Promise<DiarioItem> {
  const current = await getDateItem({ userId, dateId });
  if (getDateFlowState(current) !== "live" || current.status !== "active") {
    throw new Error("Only an active Date can receive a new scene moment.");
  }

  const worldPlaceId = typeof current.data?.world_place_id === "string" ? current.data.world_place_id : null;
  const option = getDateSceneOptions(worldPlaceId).find((entry) => entry.id === cleanString(optionId));
  if (!option) throw new Error("That activity is not part of this Date.");

  const existing = readDateSceneMoments(current.data?.scene_moments);
  if (existing.some((moment) => moment.optionId === option.id)) {
    throw new Error("That activity has already been saved.");
  }

  const moment = {
    id: crypto.randomUUID(),
    optionId: option.id,
    title: option.title,
    note: cleanString(note).slice(0, 500) || null,
    happenedAt: new Date().toISOString(),
  };

  const { data, error } = await db
    .from("diario_items")
    .update({
      data: {
        ...(current.data ?? {}),
        scene_moments: [...existing, moment],
      },
    })
    .eq("user_id", userId)
    .eq("id", dateId)
    .eq("kind", "date")
    .eq("status", "active")
    .eq("updated_at", current.updated_at)
    .select("*");

  if (error) throw error;
  if (!data || data.length !== 1) {
    throw new Error("This Date changed while saving. Refresh and try again.");
  }

  const savedDate = data[0] as DiarioItem;
  if (worldPlaceId) {
    const worldPlace = WORLD_PLACES.find((place) => place.id === worldPlaceId);
    try {
      await markWorldPlaceVisited({
        userId,
        worldPlaceId,
        title: worldPlace?.name ?? (cleanString(current.data?.place) || current.title || "A place in our city"),
        neighborhood:
          cleanString(current.data?.world_neighborhood) ||
          (worldPlace ? getWorldDistrict(worldPlace.districtId).name : undefined),
        placeType: worldPlace?.category ?? "place",
        note: worldPlace?.description ?? current.body ?? undefined,
      });
    } catch (placeError) {
      // The Date moment is already safely persisted; a failed archive update
      // must not make the user lose the moment or encourage a duplicate save.
      console.error("Date moment saved, but its World place status could not be updated:", placeError);
    }
  }

  return savedDate;
}

export async function finishDate({
  userId,
  dateId,
  summary,
}: {
  userId: string;
  dateId: string;
  summary?: string;
}): Promise<DiarioItem> {
  const current =
    await getDateItem({
      userId,
      dateId,
    });

  const now =
    new Date()
      .toISOString();

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .update({
        event_at:
          current.event_at ??
          now,

        data: {
          ...(
            current.data ??
            {}
          ),

          flow_state:
            "past",

          started_at:
            current.data
              ?.started_at ??
            current.event_at ??
            now,

          finished_at:
            now,

          summary:
            cleanString(
              summary
            ) ||
            null,
        },
      })
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .eq(
        "kind",
        "date"
      )
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

export async function setDateLook({
  userId,
  dateId,
  role,
  lookId,
}: {
  userId: string;
  dateId: string;
  role: DateLookRole;
  lookId: string | null;
}): Promise<DiarioItem> {
  const current =
    await getDateItem({
      userId,
      dateId,
    });

  const {
    error:
      deleteError,
  } =
    await db
      .from(
        "diario_links"
      )
      .delete()
      .eq(
        "user_id",
        userId
      )
      .eq(
        "source_item_id",
        dateId
      )
      .eq(
        "relation",
        "date_look"
      )
      .contains(
        "data",
        {
          role,
        }
      );

  if (
    deleteError
  ) {
    throw deleteError;
  }

  if (
    lookId
  ) {
    const {
      error:
        linkError,
    } =
      await db
        .from(
          "diario_links"
        )
        .insert({
          user_id:
            userId,

          source_item_id:
            dateId,

          target_item_id:
            lookId,

          relation:
            "date_look",

          data: {
            role,
          },
        });

    if (
      linkError
    ) {
      throw linkError;
    }
  }

  const dataKey =
    role ===
      "alloah"
      ? "alloah_look_id"
      : "dominic_look_id";

  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .update({
        data: {
          ...(
            current.data ??
            {}
          ),

          [dataKey]:
            lookId,
        },
      })
      .eq(
        "user_id",
        userId
      )
      .eq(
        "id",
        dateId
      )
      .select("*")
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data as DiarioItem;
}

export async function getDateCandidateItems(
  userId:
    string
): Promise<DiarioItem[]> {
  const {
    data,
    error,
  } =
    await db
      .from(
        "diario_items"
      )
      .select("*")
      .eq(
        "user_id",
        userId
      )
      .eq(
        "status",
        "active"
      )
      .in(
        "kind",
        [
          "photo",
          "song",
          "place",
          "keepsake",
          "look",
          "letter",
        ]
      )
      .order(
        "created_at",
        {
          ascending:
            false,
        }
      )
      .limit(
        80
      );

  if (
    error
  ) {
    throw error;
  }

  return (
    data ??
    []
  ) as DiarioItem[];
}

export async function getDateConnectedThings({
  userId,
  dateId,
}: {
  userId: string;
  dateId: string;
}): Promise<
  DateConnectedThing[]
> {
  const {
    data:
      links,
    error:
      linkError,
  } =
    await db
      .from(
        "diario_links"
      )
      .select(
        "target_item_id,relation,data"
      )
      .eq(
        "user_id",
        userId
      )
      .eq(
        "source_item_id",
        dateId
      )
      .in(
        "relation",
        [
          "contains",
          "date_look",
        ]
      );

  if (
    linkError
  ) {
    throw linkError;
  }

  const rows =
    links ??
    [];

  const ids =
    Array.from(
      new Set(
        rows
          .map(
            (
              link: any
            ) =>
              link
                .target_item_id
          )
          .filter(
            Boolean
          )
      )
    );

  if (
    ids.length ===
    0
  ) {
    return [];
  }

  const {
    data:
      items,
    error:
      itemError,
  } =
    await db
      .from(
        "diario_items"
      )
      .select("*")
      .eq(
        "user_id",
        userId
      )
      .eq(
        "status",
        "active"
      )
      .in(
        "id",
        ids
      );

  if (
    itemError
  ) {
    throw itemError;
  }

  const itemMap =
    new Map(
      (
        items ??
        []
      ).map(
        (
          item:
            DiarioItem
        ) => [
          item.id,
          item,
        ]
      )
    );

  return rows
    .map(
      (
        link: any
      ): DateConnectedThing | null => {
        const item =
          itemMap.get(
            link
              .target_item_id
          );

        if (
          !item
        ) {
          return null;
        }

        const role =
          link
            .data
            ?.role;

        return {
          item,

          relation:
            link
              .relation,

          role:
            role ===
              "alloah" ||
            role ===
              "dominic"
              ? role
              : undefined,
        };
      }
    )
    .filter(
      (
        item:
          DateConnectedThing | null
      ): item is DateConnectedThing =>
        item !==
        null
    );
}

export async function toggleDateContainedItem({
  userId,
  dateId,
  itemId,
}: {
  userId: string;
  dateId: string;
  itemId: string;
}): Promise<boolean> {
  const {
    data:
      existing,
    error:
      existingError,
  } =
    await db
      .from(
        "diario_links"
      )
      .select("id")
      .eq(
        "user_id",
        userId
      )
      .eq(
        "source_item_id",
        dateId
      )
      .eq(
        "target_item_id",
        itemId
      )
      .eq(
        "relation",
        "contains"
      )
      .limit(1);

  if (
    existingError
  ) {
    throw existingError;
  }

  if (
    (
      existing ??
      []
    ).length >
    0
  ) {
    const {
      error:
        deleteError,
    } =
      await db
        .from(
          "diario_links"
        )
        .delete()
        .eq(
          "user_id",
          userId
        )
        .eq(
          "source_item_id",
          dateId
        )
        .eq(
          "target_item_id",
          itemId
        )
        .eq(
          "relation",
          "contains"
        );

    if (
      deleteError
    ) {
      throw deleteError;
    }

    return false;
  }

  const {
    error:
      insertError,
  } =
    await db
      .from(
        "diario_links"
      )
      .insert({
        user_id:
          userId,

        source_item_id:
          dateId,

        target_item_id:
          itemId,

        relation:
          "contains",

        data: {},
      });

  if (
    insertError
  ) {
    throw insertError;
  }

  return true;
}

export async function createMemoryFromDate({
  userId,
  date,
}: {
  userId: string;
  date: DiarioItem;
}): Promise<DiarioItem> {
  const {
    data:
      existingLinks,
    error:
      linkError,
  } =
    await db
      .from(
        "diario_links"
      )
      .select(
        "source_item_id"
      )
      .eq(
        "user_id",
        userId
      )
      .eq(
        "target_item_id",
        date.id
      )
      .eq(
        "relation",
        "contains"
      );

  if (
    linkError
  ) {
    throw linkError;
  }

  const sourceIds =
    (
      existingLinks ??
      []
    )
      .map(
        (
          link: any
        ) =>
          link
            .source_item_id
      )
      .filter(
        Boolean
      );

  if (
    sourceIds.length >
    0
  ) {
    const {
      data:
        existingMemories,
      error:
        memoryError,
    } =
      await db
        .from(
          "diario_items"
        )
        .select("*")
        .eq(
          "user_id",
          userId
        )
        .eq(
          "kind",
          "story_memory"
        )
        .eq(
          "status",
          "active"
        )
        .in(
          "id",
          sourceIds
        )
        .limit(1);

    if (
      memoryError
    ) {
      throw memoryError;
    }

    if (
      existingMemories?.[0]
    ) {
      return existingMemories[0] as DiarioItem;
    }
  }

  const summary =
    cleanString(
      date.data
        ?.summary
    ) ||
    cleanString(
      date.data
        ?.live_note
    ) ||
    cleanString(
      date.body
    );

  const memory =
    await createMemory({
      userId,

      title:
        date.title ??
        "Our Date",

      body:
        summary ||
        `A Date at ${
          cleanString(
            date.data
              ?.place
          ) ||
          "somewhere together"
        }.`,

      eventAt:
        date.event_at ??
        date.planned_for ??
        new Date()
          .toISOString(),
    });

  const {
    error:
      connectionError,
  } =
    await db
      .from(
        "diario_links"
      )
      .upsert(
        {
          user_id:
            userId,

          source_item_id:
            memory.id,

          target_item_id:
            date.id,

          relation:
            "contains",

          data: {
            origin:
              "date_summary",
          },
        },
        {
          onConflict:
            "user_id,source_item_id,target_item_id,relation",
        }
      );

  if (
    connectionError
  ) {
    throw connectionError;
  }

  return memory;
}
