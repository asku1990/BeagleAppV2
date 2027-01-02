import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTrialEntryActions } from "../admin-trial-entry-actions";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const { useDeleteAdminTrialEntryMutationMock, rowActionsMock } = vi.hoisted(
  () => ({
    useDeleteAdminTrialEntryMutationMock: vi.fn(),
    rowActionsMock: { current: [] as Array<{ onSelect: () => void }> },
  }),
);

vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    asChild,
    ...props
  }: {
    children: React.ReactNode;
    asChild?: boolean;
    [key: string]: unknown;
  }) =>
    asChild
      ? React.createElement(React.Fragment, null, children)
      : React.createElement("button", props, children),
}));

vi.mock("@/components/admin", () => ({
  AdminRowActionsMenu: ({
    triggerAriaLabel,
    actions,
  }: {
    triggerAriaLabel: string;
    actions: Array<{ onSelect: () => void }>;
  }) => {
    rowActionsMock.current = actions;
    return React.createElement("div", null, `menu-${triggerAriaLabel}`);
  },
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...props }, children),
}));

vi.mock("@/queries/admin/trials", () => ({
  useDeleteAdminTrialEntryMutation: useDeleteAdminTrialEntryMutationMock,
}));

describe("AdminTrialEntryActions", () => {
  beforeEach(() => {
    useDeleteAdminTrialEntryMutationMock.mockReset();
    rowActionsMock.current = [];
  });

  it("renders icon pdf action and overflow menu", () => {
    useDeleteAdminTrialEntryMutationMock.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    });

    const html = renderToStaticMarkup(
      React.createElement(AdminTrialEntryActions, {
        trialEventId: "event-1",
        trialEntryId: "entry-1",
        dogName: "Rex",
        registrationNo: "FI123",
        eventDate: "2026-04-14",
        eventPlace: "Helsinki",
        eventName: "Kevatkoe",
        onDeletedTrialEvent: vi.fn(),
      }),
    );

    expect(html).toContain("admin.trials.manage.selected.actions.openPdf");
    expect(html).toContain("menu-admin.trials.manage.selected.actions.more");
    expect(html).toContain('href="/beagle/trials/pdf?trialEntryId=entry-1"');
    expect(rowActionsMock.current).toHaveLength(2);
    rowActionsMock.current[0].onSelect();
    expect(push).toHaveBeenCalledWith(
      "/admin/trials/event-1/results/entry-1/edit",
    );
  });

  it("calls delete mutation with correct ids", async () => {
    vi.stubGlobal("window", { confirm: () => true, alert: vi.fn() });
    const onDeletedTrialEvent = vi.fn();
    const mutateAsync = vi.fn().mockResolvedValue({
      deletedTrialEntryId: "entry-1",
      trialEventId: "event-1",
      deletedTrialEvent: false,
    });
    useDeleteAdminTrialEntryMutationMock.mockReturnValue({
      mutateAsync,
      isPending: false,
    });

    renderToStaticMarkup(
      React.createElement(AdminTrialEntryActions, {
        trialEventId: "event-1",
        trialEntryId: "entry-1",
        dogName: "Rex",
        registrationNo: "FI123",
        eventDate: "2026-04-14",
        eventPlace: "Helsinki",
        eventName: "Kevatkoe",
        onDeletedTrialEvent,
      }),
    );

    await rowActionsMock.current[1].onSelect();

    expect(mutateAsync).toHaveBeenCalledWith({
      trialEventId: "event-1",
      trialEntryId: "entry-1",
    });
    expect(onDeletedTrialEvent).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("keeps the current event selected when deletion fails", async () => {
    const alert = vi.fn();
    vi.stubGlobal("window", { confirm: () => true, alert });
    const onDeletedTrialEvent = vi.fn();
    useDeleteAdminTrialEntryMutationMock.mockReturnValue({
      mutateAsync: vi.fn().mockRejectedValue(new Error("Delete failed")),
      isPending: false,
    });

    renderToStaticMarkup(
      React.createElement(AdminTrialEntryActions, {
        trialEventId: "event-1",
        trialEntryId: "entry-1",
        dogName: "Rex",
        registrationNo: "FI123",
        eventDate: "2026-04-14",
        eventPlace: "Helsinki",
        eventName: "Kevatkoe",
        onDeletedTrialEvent,
      }),
    );

    await rowActionsMock.current[1].onSelect();

    expect(onDeletedTrialEvent).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("Delete failed");
    vi.unstubAllGlobals();
  });

  it("calls onDeletedTrialEvent when deletion removes whole event", async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("window", { confirm, alert: vi.fn() });
    const onDeletedTrialEvent = vi.fn();
    const mutateAsync = vi.fn().mockResolvedValue({
      deletedTrialEntryId: "entry-1",
      trialEventId: "event-1",
      deletedTrialEvent: true,
    });
    useDeleteAdminTrialEntryMutationMock.mockReturnValue({
      mutateAsync,
      isPending: false,
    });

    renderToStaticMarkup(
      React.createElement(AdminTrialEntryActions, {
        season: true,
        trialEventId: "event-1",
        trialEntryId: "entry-1",
        dogName: "Rex",
        registrationNo: "FI123",
        eventDate: "2026-04-14",
        eventPlace: "Helsinki",
        eventName: "Kevatkoe",
        onDeletedTrialEvent,
      }),
    );

    await rowActionsMock.current[1].onSelect();

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining("delete.season"),
    );
    expect(onDeletedTrialEvent).toHaveBeenCalledWith("event-1");
    vi.unstubAllGlobals();
  });
});
