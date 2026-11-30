import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { AdminMutationError } from "@/queries/admin/mutation-error";
import { AdminDogKennelsPageClient } from "../admin-dog-kennels-page-client";

const { listQuery, createMutation } = vi.hoisted(() => ({
  listQuery: vi.fn(),
  createMutation: vi.fn(),
}));

vi.mock("@/queries/admin/dogs/kennels", () => ({
  useAdminDogKennelsQuery: listQuery,
  useCreateAdminDogKennelMutation: createMutation,
}));

beforeEach(() => {
  listQuery.mockReturnValue({ isSuccess: true, data: { items: [] } });
  createMutation.mockReturnValue({ isPending: false });
});

it("sorts kennel names ignoring surrounding whitespace", () => {
  listQuery.mockReturnValue({
    isSuccess: true,
    data: {
      items: [
        { id: "1", name: " KORPIVAINUN" },
        { id: "2", name: "AAMUKASTEEN" },
      ],
    },
  });
  const html = renderToStaticMarkup(<AdminDogKennelsPageClient />);
  expect(html).toMatch(/<li[^>]*>AAMUKASTEEN<\/li><li[^>]*> KORPIVAINUN<\/li>/);
  expect(html).not.toMatch(/<button[^>]* disabled=""[^>]*>Lisää<\/button>/);
});

it("disables Add while the initial kennel list is pending", () => {
  listQuery.mockReturnValue({ isPending: true });
  const html = renderToStaticMarkup(<AdminDogKennelsPageClient />);
  expect(html).toMatch(/<button[^>]* disabled=""[^>]*>Lisää<\/button>/);
});

it.each(["INVALID_KENNEL_NAME", "KENNEL_ALREADY_EXISTS"])(
  "associates %s with the name input",
  (code) => {
    createMutation.mockReturnValue({
      isError: true,
      error: new AdminMutationError("Failed to create kennel", code),
    });

    const html = renderToStaticMarkup(<AdminDogKennelsPageClient />);
    expect(html).toMatch(/<input[^>]*aria-invalid="true"/);
    expect(html).toMatch(/<input[^>]*aria-describedby="kennel-name-error"/);
    expect(html).toMatch(/<p id="kennel-name-error" role="alert"/);
  },
);

it.each(["UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"])(
  "announces %s without marking the name invalid",
  (code) => {
    createMutation.mockReturnValue({
      isError: true,
      error: new AdminMutationError("Failed to create kennel", code),
    });

    const html = renderToStaticMarkup(<AdminDogKennelsPageClient />);
    expect(html).toMatch(/<input[^>]*aria-invalid="false"/);
    expect(html).not.toContain("kennel-name-error");
    expect(html).toMatch(/<form.*<p role="alert"/);
  },
);
