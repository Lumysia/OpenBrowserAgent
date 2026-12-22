export const STORAGE_KEYS = {
  language: "language",
  preferences: "preferences",
  provider: "provider",
  agents: "agents",
  agentWorkspaces: "agent-workspaces",
  skills: "skills",
  skillSettings: "skill-settings",
  mcpServers: "mcp-servers",
  localExecutionBridges: "local-execution-bridges",
  shouldShowUpdateToast: "should-show-update-toast",
  chats: "chats",
  chatTabs: "chat-tabs",
  chatAttachments: "chat-attachments",
  syncStatus: "sync-status",
  syncState: "sync-state",
  syncClocks: "sync-clocks",
  syncHlc: "sync-hlc",
  syncBases: "sync-bases",
  syncEditMarker: "sync-edit-marker",
  syncPartsSeen: "sync-parts-seen",
  syncVisiblePages: "sync-visible-pages",
  agentTabs: "agent-tabs",
  agentDownloads: "agent-downloads",
  runTabs: "run-tabs",
  pageGenerations: "page-generations",
  pageRefFloor: "page-ref-floor",
  pageTranslateTabs: "page-translate-tabs",
  setupProgress: "setup-progress",
  teachSessions: "teach-sessions",
  syncBackends: "sync-backends",
  activeSyncBackendId: "active-sync-backend-id",
  syncDeviceId: "sync-device-id",
  syncGroups: "sync-groups",
  syncKeyring: "sync-keyring",
  syncFormat: "sync-format",
  holidayBurstDay: "holiday-burst-day",
  pageTranslateButtonPosition: "page-translate-button-position",
  ignoreSyncedProvidersForBootstrap: "ignore-synced-providers-for-bootstrap",
  learnedModelLimits: "learned-model-limits",
  providerCredentials: "provider-credentials",
  providerModelLists: "provider-model-lists",
  reportedLevels: "reported-reasoning-levels",
  rejectedSignIns: "rejected-sign-ins",
  oauthHostId: "oauth-host-id",
  setupDone: "setup-done",
  storageMigrations: "storage-migrations",
  sidePanelHandoff: "smart-bar-handoff",
  tasks: "tasks",
  taskDevices: "task-devices",
  taskDeviceId: "task-device-id",
  taskDeviceSyncId: "task-device-sync-id",
  taskStates: "task-states",
  outsideAgents: "outside-agents",
} as const;

export const SYNC_GROUPS = {
  keys: "syncKeys",
  chats: "syncChats",
  files: "syncFiles",
} as const;

export type SyncGroup = (typeof SYNC_GROUPS)[keyof typeof SYNC_GROUPS];

export type SyncGroupSettings = Record<SyncGroup, boolean>;

export const DEFAULT_SYNC_GROUP_SETTINGS: SyncGroupSettings = {
  [SYNC_GROUPS.keys]: false,
  [SYNC_GROUPS.chats]: false,
  [SYNC_GROUPS.files]: true,
};

export function mergeSyncGroupSettings(
  value: Partial<SyncGroupSettings> | undefined,
): SyncGroupSettings {
  return { ...DEFAULT_SYNC_GROUP_SETTINGS, ...value };
}
