import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AdminDogKennelsPageClient } from "../admin-dog-kennels-page-client";

vi.mock("@/queries/admin/dogs/kennels", () => ({
  useAdminDogKennelsQuery: () => ({
    isSuccess: true,
    data: {
      items: [
        { id: "1", name: " KORPIVAINUN" },
        { id: "2", name: "AAMUKASTEEN" },
      ],
    },
  }),
  useCreateAdminDogKennelMutation: () => ({ isPending: false }),
}));

it("sorts kennel names ignoring surrounding whitespace", () => {
  const html = renderToStaticMarkup(<AdminDogKennelsPageClient />);
  expect(html).toMatch(/<li[^>]*>AAMUKASTEEN<\/li><li[^>]*> KORPIVAINUN<\/li>/);
});
