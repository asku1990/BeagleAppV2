import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BeagleTrialDetailsPageContainer } from "../beagle-trial-details-page-container";

const { useBeagleTrialDetailsQueryMock } = vi.hoisted(() => ({
  useBeagleTrialDetailsQueryMock: vi.fn(),
}));

vi.mock("@/queries/public/beagle/trials", () => ({
  useBeagleTrialDetailsQuery: useBeagleTrialDetailsQueryMock,
}));

vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "fi",
  }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", { href, ...props }, children),
}));

describe("BeagleTrialDetailsPageContainer", () => {
  beforeEach(() => {
    useBeagleTrialDetailsQueryMock.mockReset();
    useBeagleTrialDetailsQueryMock.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
      error: null,
    });
  });

  it("renders invalid state when trial id is empty", () => {
    const html = renderToStaticMarkup(
      React.createElement(BeagleTrialDetailsPageContainer, { trialId: "   " }),
    );

    expect(html).toContain("trials.details.state.invalid.title");
    expect(useBeagleTrialDetailsQueryMock).toHaveBeenCalledWith("");
  });

  it("renders loading skeleton while query is loading", () => {
    useBeagleTrialDetailsQueryMock.mockReturnValue({
      data: null,
      isLoading: true,
      isError: false,
      error: null,
    });

    const html = renderToStaticMarkup(
      React.createElement(BeagleTrialDetailsPageContainer, {
        trialId: "trial_1",
      }),
    );

    expect(html).toContain('data-slot="skeleton"');
  });

  it("renders not-found state for 404 errors", () => {
    useBeagleTrialDetailsQueryMock.mockReturnValue({
      data: null,
      isLoading: false,
      isError: true,
      error: { status: 404, message: "Trial not found." },
    });

    const html = renderToStaticMarkup(
      React.createElement(BeagleTrialDetailsPageContainer, {
        trialId: "trial_missing",
      }),
    );

    expect(html).toContain("trials.details.state.notFound.title");
  });

  it("renders details table when query succeeds", () => {
    useBeagleTrialDetailsQueryMock.mockReturnValue({
      data: {
        trial: {
          trialId: "trial_1",
          eventDate: "2025-06-01",
          eventPlace: "Helsinki",
          judge: "Judge Main",
          dogCount: 1,
        },
        items: [
          {
            id: "r_1",
            trialRuleWindowId: "trw_post_20230801",
            dogId: "dog_1",
            registrationNo: "FI-1/20",
            name: "Aatu",
            sex: "U",
            weather: "L",
            award: "Voi 1",
            classCode: "V",
            koetyyppi: "KOKOKAUDENKOE",
            rank: "1",
            points: 88.5,
            judge: "Judge Main",
          },
          {
            id: "r_2",
            trialRuleWindowId: "trw_pre_20020801",
            dogId: null,
            registrationNo: "FI-2/20",
            name: "FI-2/20",
            sex: "-",
            weather: null,
            award: null,
            classCode: null,
            rank: null,
            points: null,
            judge: null,
          },
          {
            id: "r_3",
            trialRuleWindowId: "trw_post_20110801",
            dogId: null,
            registrationNo: "FI-3/20",
            name: "FI-3/20",
            sex: "-",
            weather: null,
            award: null,
            classCode: null,
            rank: null,
            points: null,
            judge: null,
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
    });

    const html = renderToStaticMarkup(
      React.createElement(BeagleTrialDetailsPageContainer, {
        trialId: "trial_1",
      }),
    );

    expect(html).toContain("trials.details.title");
    expect(html).toContain("Helsinki");
    expect(html).toContain("FI-1/20");
    expect(html).toContain("Aatu");
    expect(html).toContain(">KK<");
    expect(html).toContain("88,5");
    expect(html).toContain("trials.details.col.actions");
    expect(html).toContain('aria-label="trials.details.actions.copy"');
    expect(html).toContain('aria-label="trials.details.actions.pdf"');
    expect(html).toContain('href="/beagle/trials/pdf?trialEntryId=r_1"');
    expect(html).not.toContain('href="/beagle/trials/pdf?trialEntryId=r_2"');
    expect(html).toContain(
      'href="/beagle/trials/pdf?trialEntryId=r_1&amp;trialEntryId=r_3" target="_blank" rel="noreferrer" aria-label="trials.details.actions.pdf.all" title="trials.details.actions.pdf.all"',
    );
    expect(html).toContain("trials.details.copy.all");
    expect(html).toContain('href="/beagle/dogs/dog_1"');
  });

  it("does not render aggregate PDF action when no rows are eligible", () => {
    useBeagleTrialDetailsQueryMock.mockReturnValue({
      data: {
        trial: {
          trialId: "trial_1",
          eventDate: "2025-06-01",
          eventPlace: "Helsinki",
          judge: null,
          dogCount: 1,
        },
        items: [
          {
            id: "r_2",
            trialRuleWindowId: "trw_pre_20020801",
            dogId: null,
            registrationNo: "FI-2/20",
            name: "FI-2/20",
            sex: "-",
            weather: null,
            award: null,
            classCode: null,
            rank: null,
            points: null,
            judge: null,
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
    });

    const html = renderToStaticMarkup(
      React.createElement(BeagleTrialDetailsPageContainer, {
        trialId: "trial_1",
      }),
    );

    expect(html).not.toContain("trials.details.actions.pdf.all");
    expect(html).not.toContain('href="/beagle/trials/pdf?trialEntryId=r_2"');
  });
});
