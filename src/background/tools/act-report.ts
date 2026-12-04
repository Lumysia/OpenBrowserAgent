export type PageOutcome = {
  newPage: boolean;
  loading: boolean;
  pendingUrl?: string;
  urlChanged: boolean;
  title?: string;
  url: string;
  changes: string[];
  otherwiseReported: boolean;
};

export function pageOutcomeLines(outcome: PageOutcome): string[] {
  const at = `${outcome.title || "(untitled)"} | ${outcome.url}`;
  if (outcome.newPage)
    return [
      outcome.loading
        ? `New page still loading: ${outcome.url}. Refs from before are gone: take a snapshot when it has loaded.`
        : `New page: ${at}. Refs from before are gone: take a snapshot.`,
    ];
  if (outcome.pendingUrl)
    return [
      `Navigating to ${outcome.pendingUrl}, still loading. Take a snapshot when it has loaded; refs from before will be gone.`,
    ];
  const lines = outcome.urlChanged
    ? [`Same page, new URL: ${at}. Refs still work.`]
    : [];
  if (outcome.changes.length) return [...lines, ...outcome.changes];
  if (outcome.otherwiseReported) return lines;
  return [
    ...lines,
    outcome.urlChanged
      ? `Nothing in the viewport changed yet${outcome.loading ? " and the page is still loading" : ""}: wait for the text you expect, or take a snapshot.`
      : "No visible change in the viewport, and no navigation. Check with snapshot or find if you expected one.",
  ];
}
