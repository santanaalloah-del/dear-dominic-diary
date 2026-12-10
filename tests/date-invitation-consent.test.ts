import { describe, test, expect } from "bun:test";
import { isPendingDominicInvitation, pendingInvitationHasAgreedDetails } from "../src/lib/date-invitation-guard";
describe("Dominic invitations cannot silently become planned Dates", () => {
  const chat = { owner:"shared", data:{ source:"dominic_chat_invitation",
    flow_state:"idea", invitation_pending:true, place:"Cafe",
    proposed_for:"2026-10-11T19:00:00Z", proposed_time_known:true } };
  const life = { owner:"dominic", data:{ proposed_by:"dominic", flow_state:"idea",
    requires_user_action:true } };
  test("recognizes pending invitations from chat and real solo life", () => {
    expect(isPendingDominicInvitation(chat)).toBe(true);
    expect(isPendingDominicInvitation(life)).toBe(true);
  });
  test("requires a precise agreed date and place before showing confirm", () => {
    expect(pendingInvitationHasAgreedDetails(chat)).toBe(true);
    expect(pendingInvitationHasAgreedDetails(life)).toBe(false);
    expect(pendingInvitationHasAgreedDetails({ ...chat,data:{...chat.data, proposed_time_known:false} })).toBe(false);
    expect(pendingInvitationHasAgreedDetails({ ...chat,data:{...chat.data, place:""} })).toBe(false);
    expect(pendingInvitationHasAgreedDetails({ ...chat,data:{...chat.data, proposed_for:"invalid"} })).toBe(false);
  });
  test("liking an idea does not confirm a plan; mutual details are still required", () => {
    const liked={owner:"dominic", data:{...chat.data,accepted_by:"alloah",idea_accepted_at:"2026-10-09T18:00:00Z"}};
    expect(isPendingDominicInvitation(liked)).toBe(true);
    expect(pendingInvitationHasAgreedDetails(liked)).toBe(true);
    const confirmed={owner:"shared", data:{...chat.data,accepted_at:"2026-10-09T18:30:00Z",invitation_pending:false}};
    expect(isPendingDominicInvitation(confirmed)).toBe(false);
    expect(pendingInvitationHasAgreedDetails(confirmed)).toBe(false);
  });
  test("a declined chat invitation is closed even when Dominic owns the original idea", () => {
    const declined={owner:"dominic",data:{...chat.data,invitation_pending:false,declined_by:"alloah"}};
    expect(isPendingDominicInvitation(declined)).toBe(false);
    expect(pendingInvitationHasAgreedDetails(declined)).toBe(false);
  });
  test("unrelated Dates do not require an invitation acceptance", () => {
    expect(isPendingDominicInvitation({owner:"shared",data:{flow_state:"idea"}})).toBe(false);
  });
});
