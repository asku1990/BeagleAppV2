import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createAdminTrialEntryAction,
  createAdminTrialWithEntryAction,
  prepareAdminTrialAction,
} from "../create-admin-trial-entry";

const { guard, user, create } = vi.hoisted(() => ({
  guard: vi.fn(),
  user: vi.fn(),
  create: vi.fn(),
}));
vi.mock("@/lib/server/admin-guard", () => ({
  requireAdminLayoutAccess: guard,
}));
vi.mock("@/lib/server/current-user", () => ({ getSessionCurrentUser: user }));
vi.mock("@beagle/server", () => ({
  createAdminTrialEntry: create,
  createAdminTrialWithEntry: create,
  prepareAdminTrial: create,
}));

const input = {
  trialEventId: "event-1",
  registrationNo: "FI1/20",
  entry: {} as never,
  eras: [],
  lisatiedotRows: [],
};

describe("createAdminTrialEntryAction", () => {
  beforeEach(() => {
    guard.mockReset();
    user.mockReset();
    create.mockReset();
  });

  it("rejects missing admin access", async () => {
    guard.mockResolvedValue({ ok: false, status: 403 });
    for (const action of [
      prepareAdminTrialAction,
      createAdminTrialWithEntryAction,
    ]) {
      await expect(action({} as never)).resolves.toMatchObject({
        errorCode: "FORBIDDEN",
      });
    }
    expect(create).not.toHaveBeenCalled();
    await expect(createAdminTrialEntryAction(input)).resolves.toMatchObject({
      hasError: true,
      errorCode: "FORBIDDEN",
    });
  });

  it("only exposes the resolved window during preview, then returns both saved ids", async () => {
    guard.mockResolvedValue({ ok: true });
    user.mockResolvedValue({ id: "u1", email: "a@example.com", role: "ADMIN" });
    const request = {
      koetyyppi: "NORMAL" as const,
      event: {} as never,
      firstEntry: input,
      expectedTrialRuleWindowId: null,
    };
    create.mockResolvedValueOnce({
      body: {
        ok: true,
        data: {
          event: { trialRuleWindowId: null, eventDate: new Date() },
          existingTrialEventId: null,
        },
      },
    });
    await expect(prepareAdminTrialAction(request)).resolves.toEqual({
      hasError: false,
      data: { trialRuleWindowId: null, existingTrialEventId: null },
    });
    const data = { trialEventId: "event", trialEntryId: "entry" };
    create.mockResolvedValueOnce({ body: { ok: true, data } });
    await expect(createAdminTrialWithEntryAction(request)).resolves.toEqual({
      hasError: false,
      data,
    });
  });

  it("passes through stable service errors", async () => {
    guard.mockResolvedValue({ ok: true });
    user.mockResolvedValue({ id: "u1", email: "a@example.com", role: "ADMIN" });
    create.mockResolvedValue({
      status: 409,
      body: {
        ok: false,
        code: "TRIAL_ENTRY_REGISTRATION_CONFLICT",
        error: "Conflict",
      },
    });
    await expect(createAdminTrialEntryAction(input)).resolves.toEqual({
      data: null,
      hasError: true,
      errorCode: "TRIAL_ENTRY_REGISTRATION_CONFLICT",
      message: "Conflict",
    });
  });

  it("passes through safe validation details", async () => {
    guard.mockResolvedValue({ ok: true });
    user.mockResolvedValue({ id: "u1", email: "a@example.com", role: "ADMIN" });
    create.mockResolvedValue({
      status: 400,
      body: {
        ok: false,
        code: "INVALID_TRIAL_ADDITIONAL_INFO",
        error: "Invalid",
        details: {
          area: "additional_info",
          reason: "invalid_lisatieto_order",
          koodi: "25",
          osa: "b",
        },
      },
    });
    await expect(createAdminTrialEntryAction(input)).resolves.toMatchObject({
      validationIssue: {
        reason: "invalid_lisatieto_order",
        koodi: "25",
        osa: "b",
      },
    });
  });
});
