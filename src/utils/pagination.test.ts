import { describe, expect, it } from "vitest";
import { paginate } from "./pagination";

describe("paginate", () => {
  const items = Array.from({ length: 23 }, (_, index) => index + 1);

  it("returns the requested page of items", () => {
    expect(paginate(items, 2, 10)).toEqual({
      page: 2,
      totalPages: 3,
      pageItems: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    });
  });

  it("clamps a page past the end to the last page", () => {
    expect(paginate(items, 9, 10)).toMatchObject({ page: 3, pageItems: [21, 22, 23] });
  });

  it("reports one empty page for an empty list", () => {
    expect(paginate([], 1, 10)).toEqual({ page: 1, totalPages: 1, pageItems: [] });
  });
});
