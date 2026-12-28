import { describe, expect, it } from "vitest";

import {
  attachmentHeader,
  outputFilename,
  safeFilenameBase,
} from "@/shared/image-response";

describe("image response safety", () => {
  it("removes paths and control characters from output filenames", () => {
    const filename = outputFilename(
      "../../folder\\portrait\r\nX-Injected: yes.png",
      "webp",
    );

    expect(filename).toBe("portrait__X-Injected_ yes.webp");
    expect(filename).not.toMatch(/[\\/\r\n]/);
  });

  it("falls back for empty or dot-only names and caps long names", () => {
    expect(safeFilenameBase("...png")).toBe("image");
    expect(safeFilenameBase(`${"a".repeat(200)}.png`)).toHaveLength(120);
  });

  it("builds an ASCII fallback plus an RFC 5987 UTF-8 filename", () => {
    const header = attachmentHeader("résumé.png");

    expect(header).toContain('filename="r_sum_.png"');
    expect(header).toContain("filename*=UTF-8''r%C3%A9sum%C3%A9.png");
    expect(header).not.toMatch(/[\r\n]/);
  });
});
