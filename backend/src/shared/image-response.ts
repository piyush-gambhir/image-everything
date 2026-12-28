export function outputFilename(
  originalName: string,
  extension: string,
): string {
  const safeExtension = extension.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${safeFilenameBase(originalName)}.${safeExtension || "bin"}`;
}

export function safeFilenameBase(name: string, fallback = "image"): string {
  const leaf = name.replace(/\\/g, "/").split("/").pop() ?? "";
  const extensionIndex = leaf.lastIndexOf(".");
  const withoutExtension =
    extensionIndex > 0 ? leaf.slice(0, extensionIndex) : leaf;
  const safe = replaceUnsafeCodePoints(withoutExtension.normalize("NFKC"))
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/^\.+/, "")
    .replace(/[. ]+$/, "")
    .trim();
  return Array.from(safe || fallback)
    .slice(0, 120)
    .join("");
}

export function attachmentHeader(filename: string): string {
  const safeFilename = replaceUnsafeCodePoints(filename).replace(
    /[\\/"]/g,
    "_",
  );
  const asciiFallback = safeFilename
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/[;=]/g, "_");
  const encoded = encodeURIComponent(safeFilename).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export function replaceUnsafeCodePoints(value: string): string {
  return Array.from(value, (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    const isControl = codePoint <= 0x1f || codePoint === 0x7f;
    const isUnpairedSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
    return isControl || isUnpairedSurrogate ? "_" : character;
  }).join("");
}
