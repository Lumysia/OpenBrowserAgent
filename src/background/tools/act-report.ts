export type PageOutcome = {
  newPage: boolean;
  loading: boolean;
  pendingUrl?: string;
  urlChanged: boolean;
  title?: string;
  url: string;
  changes: string[];
  otherwiseReported: boolean;
  inert?: string;
};

export function pageOutcomeLines(outcome: PageOutcome): string[] {
  const at = `${outcome.title || "(untitled)"} | ${outcome.url}`;
  if (outcome.newPage)
    return [
      outcome.loading
        ? `New page still loading: ${outcome.url}. Refs from before are gone.`
        : `New page: ${at}. Refs from before are gone.`,
    ];
  if (outcome.pendingUrl)
    return [
      `Navigating to ${outcome.pendingUrl}, still loading. Refs from before will be gone.`,
    ];
  const lines = outcome.urlChanged
    ? [`Same page, new URL: ${at}. Refs still work.`]
    : [];
  if (outcome.changes.length) return [...lines, ...outcome.changes];
  if (outcome.otherwiseReported) return lines;
  if (outcome.inert) return [...lines, outcome.inert];
  return [
    ...lines,
    outcome.urlChanged
      ? `Nothing in the viewport changed yet${outcome.loading ? "; the page is still loading" : ""}.`
      : "No visible change in the viewport, and no navigation.",
  ];
}

export const EFFECT_EXPECTED_ACTIONS = new Set(["click", "press", "hover"]);

export type StepReport = {
  index: number;
  label: string;
  action: string;
  trusted: boolean;
  lines: string[];
  mutated: boolean;
};

export function inertLine(report: StepReport, canTrust: boolean) {
  if (
    report.lines.length ||
    report.mutated ||
    !EFFECT_EXPECTED_ACTIONS.has(report.action)
  )
    return undefined;
  const hint =
    canTrust && !report.trusted
      ? " It used scripted input, which some pages ignore; trusted: true sends real input."
      : "";
  return `Step ${report.index + 1} (${report.label}) had no effect: nothing on the page changed.${hint}`;
}

export function stepReportLines(
  reports: StepReport[],
  options: { quiet: boolean; canTrust: boolean },
) {
  return reports.flatMap((report) => {
    if (report.lines.length)
      return [
        `After step ${report.index + 1} (${report.label}):`,
        ...report.lines,
      ];
    const inert = options.quiet && inertLine(report, options.canTrust);
    return inert ? [inert] : [];
  });
}
