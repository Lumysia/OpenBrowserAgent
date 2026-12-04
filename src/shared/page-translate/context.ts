export const PAGE_TRANSLATE_ROLE = {
  heading: "heading",
  button: "button",
  menu: "menu item",
  label: "label",
  caption: "caption",
} as const;

export type PageTranslateRole =
  (typeof PAGE_TRANSLATE_ROLE)[keyof typeof PAGE_TRANSLATE_ROLE];

const ROLES: ReadonlySet<string> = new Set(Object.values(PAGE_TRANSLATE_ROLE));

export function isPageTranslateRole(
  value: unknown,
): value is PageTranslateRole {
  return typeof value === "string" && ROLES.has(value);
}

export type PageTranslateContext = {
  headings?: string[];
  before?: string;
};

export const PAGE_TRANSLATE_CONTEXT_LIMITS = {
  description: 300,
  heading: 120,
  headings: 2,
  before: 200,
} as const;

export function clipContext(
  text: string,
  max: number,
  keep: "start" | "end" = "start",
) {
  const value = text.replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  if (keep === "end") {
    const tail = value.slice(value.length - max + 1);
    const space = tail.indexOf(" ");
    return `…${space > 0 && space < max / 2 ? tail.slice(space + 1) : tail}`;
  }
  const head = value.slice(0, max - 1);
  const space = head.lastIndexOf(" ");
  return `${space > max / 2 ? head.slice(0, space) : head}…`;
}

export function boundedContext(
  context: PageTranslateContext | undefined,
): PageTranslateContext | undefined {
  if (!context) return undefined;
  const limits = PAGE_TRANSLATE_CONTEXT_LIMITS;
  const headings = (Array.isArray(context.headings) ? context.headings : [])
    .filter((heading) => typeof heading === "string" && heading.trim())
    .slice(-limits.headings)
    .map((heading) => clipContext(heading, limits.heading));
  const before =
    typeof context.before === "string" && context.before.trim()
      ? clipContext(context.before, limits.before, "end")
      : undefined;
  if (!headings.length && !before) return undefined;
  return {
    ...(headings.length ? { headings } : {}),
    ...(before ? { before } : {}),
  };
}
