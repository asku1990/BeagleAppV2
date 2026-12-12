import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getTrialDogPdfDataServiceMock,
  infoMock,
  warnMock,
  errorMock,
  withLogContextMock,
} = vi.hoisted(() => ({
  getTrialDogPdfDataServiceMock: vi.fn(),
  infoMock: vi.fn(),
  warnMock: vi.fn(),
  errorMock: vi.fn(),
  withLogContextMock: vi.fn(),
}));

vi.mock("@server/trials/pdf/get-trial-dog-pdf-data", () => ({
  getTrialDogPdfDataService: getTrialDogPdfDataServiceMock,
}));

vi.mock("@server/core/logger", () => ({
  toErrorLog: (error: unknown) => ({
    errorMessage: error instanceof Error ? error.message : String(error),
  }),
  withLogContext: withLogContextMock,
}));

function request() {
  return new NextRequest("http://localhost/api/trials/entry-1/pdf", {
    headers: {
      origin: "http://localhost:3000",
      "x-request-id": "req-1",
    },
  });
}

describe("trial pdf api route", () => {
  beforeEach(() => {
    getTrialDogPdfDataServiceMock.mockReset();
    infoMock.mockReset();
    warnMock.mockReset();
    errorMock.mockReset();
    withLogContextMock.mockReset();
    withLogContextMock.mockReturnValue({
      info: infoMock,
      warn: warnMock,
      error: errorMock,
    });
  });

  it("returns a generated pdf from the trial row registration number", async () => {
    getTrialDogPdfDataServiceMock.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        data: {
          trialId: "entry-1",
          trialRuleWindowId: "trw_post_20110801",
          registrationNo: "FI12345/21",
          dogSex: "MALE",
          koemaasto: "Ristijärvi",
          sireName: "KIMNOBLE PONTE",
          sireRegistrationNo: "FI30688/14",
          damName: "ERÄSOINNUN TUKSU",
          damRegistrationNo: "FI21421/13",
          omistaja: "Marja ja Kari Virtanen",
          omistajanKotikunta: "Hyrynsalmi",
          hakuKeskiarvo: 6,
          haukkuKeskiarvo: 7,
          hakuloysyysTappioEra1: 1,
          hakuloysyysTappioEra2: 2,
          hakuloysyysTappioYhteensa: 3,
          ajoloysyysTappioEra1: 3,
          ajoloysyysTappioEra2: 4,
          ajoloysyysTappioYhteensa: 5,
          tappiopisteetYhteensa: 6,
          luopui: false,
          suljettu: false,
          keskeytetty: false,
          koetyyppi: "NORMAL",
          sijoitus: "1",
          koiriaLuokassa: 2,
          huomautusTeksti: "Huomautus testiin.",
          ajotaitoEra1: 4,
          ajotaitoEra2: 2,
        },
      },
    });

    const { GET } = await import("../route");
    const response = await GET(request(), {
      params: Promise.resolve({ trialEntryId: "entry-1" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(getTrialDogPdfDataServiceMock).toHaveBeenCalledWith("entry-1", {
      requestId: "req-1",
    });
    expect(
      Buffer.from(await response.arrayBuffer()).toString("latin1", 0, 4),
    ).toBe("%PDF");
  });

  it("returns a generated pdf for the 2005-2011 rule window", async () => {
    getTrialDogPdfDataServiceMock.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        data: {
          trialId: "entry-1",
          trialRuleWindowId: "trw_range_2005_2011",
          registrationNo: "FI12345/08",
          dogName: "Skeleton Test Dog",
          dogSex: "MALE",
          koepaiva: new Date("2008-09-07T00:00:00.000Z"),
          hakuKeskiarvo: null,
          haukkuKeskiarvo: null,
          hakuloysyysTappioEra1: null,
          hakuloysyysTappioEra2: null,
          hakuloysyysTappioYhteensa: null,
          ajoloysyysTappioEra1: null,
          ajoloysyysTappioEra2: null,
          ajoloysyysTappioYhteensa: null,
          tappiopisteetYhteensa: null,
          luopui: false,
          suljettu: false,
          keskeytetty: false,
          koetyyppi: "NORMAL",
          ajotaitoEra1: null,
          ajotaitoEra2: null,
        },
      },
    });

    const { GET } = await import("../route");
    const response = await GET(request(), {
      params: Promise.resolve({ trialEntryId: "entry-1" }),
    });
    const rawPdf = Buffer.from(await response.arrayBuffer()).toString("latin1");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(rawPdf.slice(0, 4)).toBe("%PDF");
  });

  it("passes data lookup errors through as json", async () => {
    getTrialDogPdfDataServiceMock.mockResolvedValue({
      status: 404,
      body: {
        ok: false,
        error: "Trial not found.",
        code: "TRIAL_NOT_FOUND",
      },
    });

    const { GET } = await import("../route");
    const response = await GET(request(), {
      params: Promise.resolve({ trialEntryId: "entry-missing" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: "Trial not found.",
      code: "TRIAL_NOT_FOUND",
    });
  });

  it("returns a generated pdf for the 2023+ rule window", async () => {
    getTrialDogPdfDataServiceMock.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        data: {
          trialId: "entry-1",
          trialRuleWindowId: "trw_post_20230801",
          registrationNo: "FI98765/23",
          dogName: "Test Dog 2023",
          dogSex: "FEMALE",
          koepaiva: new Date("2024-08-15T00:00:00.000Z"),
          hakuKeskiarvo: null,
          haukkuKeskiarvo: null,
          hakuloysyysTappioEra1: null,
          hakuloysyysTappioEra2: null,
          hakuloysyysTappioYhteensa: null,
          ajoloysyysTappioEra1: null,
          ajoloysyysTappioEra2: null,
          ajoloysyysTappioYhteensa: null,
          tappiopisteetYhteensa: null,
          luopui: false,
          suljettu: false,
          keskeytetty: false,
          koetyyppi: "NORMAL",
          ajotaitoEra1: null,
          ajotaitoEra2: null,
        },
      },
    });

    const { GET } = await import("../route");
    const response = await GET(request(), {
      params: Promise.resolve({ trialEntryId: "entry-1" }),
    });
    const rawPdf = Buffer.from(await response.arrayBuffer()).toString("latin1");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(rawPdf.slice(0, 4)).toBe("%PDF");
  });

  it.each(["trw_range_2002_2005", null, "unknown-window"])(
    "rejects unavailable pdf rule window %s",
    async (trialRuleWindowId) => {
      getTrialDogPdfDataServiceMock.mockResolvedValue({
        status: 200,
        body: {
          ok: true,
          data: {
            trialId: "entry-1",
            trialRuleWindowId,
            registrationNo: "FI12345/21",
            dogSex: "MALE",
            koepaiva: new Date("2025-09-07T00:00:00.000Z"),
            hakuKeskiarvo: null,
            haukkuKeskiarvo: null,
            hakuloysyysTappioEra1: null,
            hakuloysyysTappioEra2: null,
            hakuloysyysTappioYhteensa: null,
            ajoloysyysTappioEra1: null,
            ajoloysyysTappioEra2: null,
            ajoloysyysTappioYhteensa: null,
            tappiopisteetYhteensa: null,
            luopui: false,
            suljettu: false,
            keskeytetty: false,
            koetyyppi: "NORMAL",
            ajotaitoEra1: null,
            ajotaitoEra2: null,
          },
        },
      });

      const { GET } = await import("../route");
      const response = await GET(request(), {
        params: Promise.resolve({ trialEntryId: "entry-1" }),
      });

      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toContain(
        "application/json",
      );
      await expect(response.json()).resolves.toMatchObject({
        ok: false,
        code: "TRIAL_PDF_NOT_AVAILABLE",
      });
    },
  );
});
