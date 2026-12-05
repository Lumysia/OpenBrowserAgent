export const CHARSET_ORIGIN = {
  override: "override",
  bom: "bom",
  header: "header",
  document: "document",
  utf8: "utf8",
  fallback: "fallback",
  invalid: "invalid",
} as const;

export type CharsetOrigin =
  (typeof CHARSET_ORIGIN)[keyof typeof CHARSET_ORIGIN];

export type DecodedText = {
  text: string;
  charset: string;
  origin: CharsetOrigin;
};

const DECLARATION_SCAN_BYTES = 2048;

const BOMS: Array<{ bytes: number[]; charset: string }> = [
  { bytes: [0xef, 0xbb, 0xbf], charset: "utf-8" },
  { bytes: [0xfe, 0xff], charset: "utf-16be" },
  { bytes: [0xff, 0xfe], charset: "utf-16le" },
];

const DECLARATIONS: Array<{
  applies: (type: string) => boolean;
  pattern: RegExp;
}> = [
  {
    applies: (type) => /html/.test(type),
    pattern: /<meta[^>]+charset\s*=\s*["']?\s*([\w.:-]+)/i,
  },
  {
    applies: (type) => !/html/.test(type),
    pattern: /^\s*<\?xml[^>]*\sencoding\s*=\s*["']([\w.:-]+)["']/,
  },
  {
    applies: (type) => /css/.test(type),
    pattern: /^@charset\s+"([\w.:-]+)";/,
  },
];

export function charsetEncoding(label: string): string | undefined {
  try {
    return new TextDecoder(label.trim()).encoding;
  } catch {
    return undefined;
  }
}

export function headerCharset(contentType: string) {
  return contentType.match(/charset\s*=\s*["']?\s*([\w.:-]+)/i)?.[1];
}

function bomCharset(bytes: Uint8Array) {
  return BOMS.find((bom) =>
    bom.bytes.every((byte, index) => bytes[index] === byte),
  )?.charset;
}

function documentCharset(bytes: Uint8Array, type: string) {
  const head = new TextDecoder("latin1").decode(
    bytes.subarray(0, DECLARATION_SCAN_BYTES),
  );
  for (const declaration of DECLARATIONS) {
    if (!declaration.applies(type)) continue;
    const label = head.match(declaration.pattern)?.[1];
    const encoding = label && charsetEncoding(label);
    if (encoding) return encoding;
  }
  return undefined;
}

export function declaredCharset(
  bytes: Uint8Array,
  contentType: string,
): { charset: string; origin: CharsetOrigin } | undefined {
  const bom = bomCharset(bytes);
  if (bom) return { charset: bom, origin: CHARSET_ORIGIN.bom };
  const header = charsetEncoding(headerCharset(contentType) || "");
  if (header) return { charset: header, origin: CHARSET_ORIGIN.header };
  const declared = documentCharset(bytes, contentType.toLowerCase());
  if (declared) return { charset: declared, origin: CHARSET_ORIGIN.document };
  return undefined;
}

function strictDecode(bytes: Uint8Array, charset: string) {
  try {
    return new TextDecoder(charset, { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

export function decodeText(
  bytes: Uint8Array,
  options: { contentType?: string; override?: string; fallback?: string } = {},
): DecodedText {
  const override = options.override && charsetEncoding(options.override);
  if (override)
    return {
      text: new TextDecoder(override).decode(bytes),
      charset: override,
      origin: CHARSET_ORIGIN.override,
    };
  const declared = declaredCharset(bytes, options.contentType || "");
  if (declared)
    return {
      ...declared,
      text: new TextDecoder(declared.charset).decode(bytes),
    };
  const utf8 = strictDecode(bytes, "utf-8");
  if (utf8 !== undefined)
    return { text: utf8, charset: "utf-8", origin: CHARSET_ORIGIN.utf8 };
  const fallback = options.fallback && charsetEncoding(options.fallback);
  const guessed =
    fallback && fallback !== "utf-8"
      ? strictDecode(bytes, fallback)
      : undefined;
  if (fallback && guessed !== undefined)
    return {
      text: guessed,
      charset: fallback,
      origin: CHARSET_ORIGIN.fallback,
    };
  return {
    text: new TextDecoder().decode(bytes),
    charset: "utf-8",
    origin: CHARSET_ORIGIN.invalid,
  };
}
