export const PRODUCT_NAME = "OpenBrowserAgent";

export const DEFAULT_MAX_TOOL_STEPS = 100;

export const DEFAULT_WORKING_BUDGET_TOKENS = 200_000;
export const MIN_WORKING_BUDGET_TOKENS = 32_000;
export const TOKENS_PER_THOUSAND = 1_000;
export const MCP_DEFER_TOOL_COUNT = 20;
export const MCP_DEFER_BUDGET_SHARE = 0.1;
export const TAB_MENTION_TITLE_MAX_CHARS = 40;
export const PINNED_SKILLS_MAX_PER_SURFACE = 6;
export const SMART_BAR_SKILL_MAX_CHARS = 6_000;
export const SMART_BAR_LABEL_MAX_CHARS = 80;
export const APPROVAL_DETAIL_MAX_CHARS = 4_000;

export const AUTO_RETRY_IDLE_MS = 30_000;
export const AUTO_RETRY_POLL_MS = 1_000;
export const MS_PER_SECOND = 1_000;
export const MAX_AUTO_RETRIES = 1;
export const BROWSER_TOOL_TIMEOUT_MS = 25_000;
export const TAB_LOAD_WAIT_TIMEOUT_MS = 15_000;
export const CHAT_WRITE_DEBOUNCE_MS = 300;
export const CHAT_STREAM_WRITE_DEBOUNCE_MS = 1_500;

export const STREAM_RENDER_THROTTLE_MS = 80;
export const STREAM_STOP_SETTLE_MS = 10_000;
export const STREAM_REVEAL_MIN_STEP_DELAY_MS = 16;
export const STREAM_REVEAL_MAX_STEP_DELAY_MS = 52;
export const STREAM_REVEAL_BACKLOG_LARGE = 240;
export const STREAM_REVEAL_BACKLOG_MEDIUM = 120;
export const STREAM_REVEAL_BACKLOG_SMALL = 56;
export const STREAM_REVEAL_BACKLOG_TINY = 18;
export const STREAM_REVEAL_STEP_LARGE = 10;
export const STREAM_REVEAL_STEP_MEDIUM = 6;
export const STREAM_REVEAL_STEP_SMALL = 4;
export const STREAM_REVEAL_STEP_TINY = 2;
export const STREAM_REVEAL_MAX_PENDING_CHARS = 600;
export const AUTO_SCROLL_BOTTOM_THRESHOLD_PX = 48;
export const AUTO_SCROLL_AT_BOTTOM_PX = 2;
export const AUTO_SCROLL_SUBPIXEL_PX = 1;
export const AUTO_SCROLL_STREAM_THROTTLE_MS = 180;
export const ESTIMATED_CHARS_PER_TOKEN = 3.5;
export const ESTIMATED_IMAGE_CHARS = 4_800;

export const QUICK_TASK_CONCURRENCY = 4;

export const LOCAL_CHAT_TITLE_MAX_LENGTH = 42;
export const GENERATED_TITLE_MAX_LENGTH = 48;
export const SKILL_NAME_MAX_LENGTH = 64;
export const SKILL_DESCRIPTION_MAX_CHARS = 1_024;
export const SKILL_LISTED_MAX = 100;
export const WORKSPACE_PATH_MAX_LENGTH = 160;
export const WORKSPACE_FILE_MAX_CHARS = 48_000;
export const WORKSPACE_TOTAL_MAX_CHARS = 96_000;
export const SYNC_PASSPHRASE_MIN_LENGTH = 8;
export const SKILL_MAX_CHARS = WORKSPACE_TOTAL_MAX_CHARS;
export const WORKSPACE_SEARCH_RESULT_MAX_CHARS = 12_000;
export const WORKSPACE_SEARCH_PREVIEW_MAX_CHARS = 300;
export const WORKSPACE_MEMORY_MAX_CHARS = 2_200;
export const WORKSPACE_USER_MAX_CHARS = 1_400;
export const GENERATED_TITLE_MAX_CJK_CHARS = 10;
export const GENERATED_TITLE_MAX_WORDS = 10;
export const MARKDOWN_FILENAME_MAX_LENGTH = 30;
export const IMAGE_FILENAME_MAX_LABEL_LENGTH = 40;
export const IMAGE_ALT_MAX_LENGTH = 50;
export const MAX_IMAGES_PER_DOWNLOAD = 80;
export const MERMAID_RENDER_CACHE_SIZE = 40;
export const MERMAID_PNG_SCALE = 2;
export const MAX_SCANNED_ELEMENTS_FOR_IMAGES = 20_000;
export const DEFAULT_SCREENSHOT_QUALITY = 35;
export const MAX_UPLOAD_FILE_BYTES = 50_000_000;
export const MAX_UPLOAD_TOTAL_BYTES = 200_000_000;
export const BINARY_STRING_CHUNK_SIZE = 0x8000;

export const SELECTED_ELEMENT_HTML_MAX_CHARS = 4_000;
export const TAB_CONTENT_MAX_CHARS = 12_000;
export const SOURCE_TITLE_MAX_CHARS = 160;
export const SOURCE_SNIPPET_MAX_CHARS = 800;
export const VISITED_SNIPPET_MAX_CHARS = 240;
export const SOURCE_URL_MAX_CHARS = 2_048;

export const COPY_FEEDBACK_MS = 1_800;
export const QUICK_FEEDBACK_MS = 1_200;

export const AUTO_SAVE_DELAY_MS = 400;
export const TOOLTIP_DELAY_MS = 250;
export const BYTES_PER_KIB = 1024;
export const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;

export const CODE_RUN_LIMITS = {
  defaultTimeoutMs: 10_000,
  maxTimeoutMs: 30_000,
  minTimeoutMs: 100,
  memoryBytes: 128 * BYTES_PER_MIB,
  stackBytes: 256 * BYTES_PER_KIB,
  outputMaxChars: 1_000_000,
  reportMinChars: 1_000,
  reportMs: 500,
  watchdogGraceMs: 2_000,
  frameReadyTimeoutMs: 15_000,
  frameReplyGraceMs: 3_000,
  maxConcurrent: 2,
} as const;
export const LOCAL_EXECUTION_BRIDGE_LIMITS = {
  defaultTimeoutMs: 2 * 60_000,
  minTimeoutMs: 1_000,
  maxTimeoutMs: 30 * 60_000,
  timeoutGraceMs: 5_000,
  pingTimeoutMs: 5_000,
  startSettleMs: 1_000,
} as const;
export const ISO_DATE_LENGTH = 10;
export const RELATIVE_TIME_MINUTE_MS = 60_000;
export const SENT_CONTEXT_PREVIEW_COUNT = {
  tab: 2,
  attachment: 3,
  element: 2,
  text: 2,
} as const;

export const OPTIONS_PAGE_ROUTE = {
  general: "/",
  providers: "/providers",
  agents: "/agents",
  onPages: "/on-pages",
  sync: "/sync",
  advanced: "/advanced",
  welcome: "/welcome",
} as const;

export const OPTIONS_ROUTE = {
  ...OPTIONS_PAGE_ROUTE,
  skills: `${OPTIONS_PAGE_ROUTE.agents}/skills`,
  pageTranslate: `${OPTIONS_PAGE_ROUTE.onPages}/translate`,
  smartBar: `${OPTIONS_PAGE_ROUTE.onPages}/smart-bar`,
  contextMenu: `${OPTIONS_PAGE_ROUTE.onPages}/right-click`,
  mcp: `${OPTIONS_PAGE_ROUTE.advanced}/mcp`,
  localAgents: `${OPTIONS_PAGE_ROUTE.advanced}/local-agents`,
  localExecutionBridges: `${OPTIONS_PAGE_ROUTE.advanced}/bridges`,
  debug: `${OPTIONS_PAGE_ROUTE.advanced}/troubleshooting`,
} as const;

const LEGACY_OPTIONS_ROUTE: Record<string, string> = {
  "/skills": OPTIONS_ROUTE.skills,
  "/page-translation": OPTIONS_ROUTE.pageTranslate,
  "/smart-bar": OPTIONS_ROUTE.smartBar,
  "/context-menu": OPTIONS_ROUTE.contextMenu,
  "/mcp": OPTIONS_ROUTE.mcp,
  "/local-execution-bridges": OPTIONS_ROUTE.localExecutionBridges,
  "/debug": OPTIONS_ROUTE.debug,
};

export function resolveOptionsRoute(hash: string) {
  const route = hash.replace(/^#/, "").split("?")[0] || OPTIONS_ROUTE.general;
  return LEGACY_OPTIONS_ROUTE[route] ?? route;
}

export const providerOptionsHash = (providerId: string) =>
  `${OPTIONS_HASH.providers}?open=${encodeURIComponent(providerId)}`;

export function openedProviderOf(hash: string) {
  const query = hash.split("?")[1];
  return query ? new URLSearchParams(query).get("open") : null;
}

export const OPTIONS_HASH = Object.fromEntries(
  Object.entries(OPTIONS_ROUTE).map(([page, route]) => [page, `#${route}`]),
) as {
  [Page in keyof typeof OPTIONS_ROUTE]: `#${(typeof OPTIONS_ROUTE)[Page]}`;
};

export const REPO_URL = "https://github.com/Lumysia/OpenBrowserAgent";

export const PRIVACY_POLICY_TRANSLATION_URL = `${REPO_URL}/blob/main/PRIVACY.md#translation-engines`;

export function clampMaxToolSteps(value: number | undefined) {
  if (!Number.isFinite(value)) return DEFAULT_MAX_TOOL_STEPS;
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(value || 0)));
}

export function clampWorkingBudget(value: number | undefined) {
  if (!Number.isFinite(value)) return DEFAULT_WORKING_BUDGET_TOKENS;
  return Math.max(MIN_WORKING_BUDGET_TOKENS, Math.trunc(value || 0));
}

export const BROWSER_SHORTCUTS_URL = "chrome://extensions/shortcuts";

export const SIDE_PANEL_SHORTCUT = {
  default: "Ctrl+Shift+Y",
  mac: "Command+Shift+Y",
} as const;
