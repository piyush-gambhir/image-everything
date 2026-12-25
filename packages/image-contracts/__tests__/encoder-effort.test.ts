import { describe, expect, it } from "vitest";

import { getToolOptionsSchema } from "../src";

describe("encoder effort", () => {
  it.each([
    ["compress", {}],
    ["convert", { format: "avif" }],
    ["encode", { width: 1, height: 1 }],
    ["from-base64", {}],
  ] as const)(
    "keeps an omitted %s effort distinct from a chosen one",
    (tool, options) => {
      const schema = getToolOptionsSchema(tool);
      expect(schema.parse(options)).not.toHaveProperty("effort");
      expect(schema.parse({ ...options, effort: 4 })).toHaveProperty(
        "effort",
        4,
      );
      expect(schema.safeParse({ ...options, effort: 10 }).success).toBe(false);
    },
  );
});
