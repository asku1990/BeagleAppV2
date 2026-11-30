import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AdminDogKennelsPageClient } from "../admin-dog-kennels-page-client";

const { listQuery } = vi.hoisted(() => ({ listQuery: vi.fn() }));

vi.mock("@/queries/admin/dogs/kennels", () => ({
  useAdminDogKennelsQuery: listQuery,
  useCreateAdminDogKennelMutation: () => ({ isPending: false }),
}));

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
