import { getBrowserApi } from "./browser-api";
import { STORAGE_KEYS } from "./storage-keys";
import type {
  SyncBackendConfig,
  SyncBackendType,
  WebDavSyncBackendConfig,
} from "./types";

export const SYNC_BACKEND_TYPES = {
  browserSync: "browser-sync",
  webDav: "webdav",
} as const satisfies Record<string, SyncBackendType>;

export const BROWSER_SYNC_BACKEND_ID = SYNC_BACKEND_TYPES.browserSync;
export const WEBDAV_SYNC_BACKEND_ID = SYNC_BACKEND_TYPES.webDav;
export const NO_SYNC_BACKEND_ID = "local";

export type SyncCapabilities = {
  largeContent: boolean;
  listsBlobs: boolean;
  announcesChanges: boolean;
};

type SyncBackendRegistryItem = {
  id: string;
  type: SyncBackendType;
  defaultName: string;
  capabilities: SyncCapabilities;
};

export const SYNC_BACKEND_REGISTRY = [
  {
    id: BROWSER_SYNC_BACKEND_ID,
    type: SYNC_BACKEND_TYPES.browserSync,
    defaultName: "Browser Sync",
    capabilities: {
      largeContent: false,
      listsBlobs: false,
      announcesChanges: true,
    },
  },
  {
    id: WEBDAV_SYNC_BACKEND_ID,
    type: SYNC_BACKEND_TYPES.webDav,
    defaultName: "WebDAV",
    capabilities: {
      largeContent: true,
      listsBlobs: true,
      announcesChanges: false,
    },
  },
] as const satisfies readonly SyncBackendRegistryItem[];

export type { WebDavSyncBackendConfig };

export function syncBackendDefaultName(id: string) {
  return (
    SYNC_BACKEND_REGISTRY.find((item) => item.id === id)?.defaultName || id
  );
}

export const DEFAULT_SYNC_BACKENDS: SyncBackendConfig[] = [
  {
    id: BROWSER_SYNC_BACKEND_ID,
    type: SYNC_BACKEND_TYPES.browserSync,
    name: syncBackendDefaultName(BROWSER_SYNC_BACKEND_ID),
  },
];

export function normalizeSyncBackends(value: SyncBackendConfig[] | undefined) {
  const byId = new Map<string, SyncBackendConfig>();
  for (const backend of DEFAULT_SYNC_BACKENDS) byId.set(backend.id, backend);
  for (const backend of value || []) {
    if (!backend?.id || !backend?.type || !backend?.name) continue;
    if (backend.type === SYNC_BACKEND_TYPES.webDav && !backend.url) continue;
    byId.set(backend.id, backend);
  }
  return Array.from(byId.values());
}

export async function getStoredSyncBackends() {
  const result = await getBrowserApi().storage.local.get(
    STORAGE_KEYS.syncBackends,
  );
  return normalizeSyncBackends(
    result[STORAGE_KEYS.syncBackends] as SyncBackendConfig[] | undefined,
  );
}

async function getStoredActiveSyncBackendId() {
  const result = await getBrowserApi().storage.local.get(
    STORAGE_KEYS.activeSyncBackendId,
  );
  return (
    (result[STORAGE_KEYS.activeSyncBackendId] as string | undefined) ||
    NO_SYNC_BACKEND_ID
  );
}

export async function getActiveSyncBackendConfig() {
  const activeId = await getStoredActiveSyncBackendId();
  if (activeId === NO_SYNC_BACKEND_ID) return undefined;
  return (await getStoredSyncBackends()).find(
    (backend) => backend.id === activeId,
  );
}

export function syncBackendCapabilities(
  type: SyncBackendType,
): SyncCapabilities {
  return SYNC_BACKEND_REGISTRY.find((item) => item.type === type)!.capabilities;
}

export function syncBackendScope(backend: SyncBackendConfig) {
  if (backend.type !== SYNC_BACKEND_TYPES.webDav) return backend.type;
  return `${backend.type}:${backend.username || ""}@${folderOf(backend.url)}`;
}

function folderOf(url: string) {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname.replace(/\/?$/, "/")}`;
  } catch {
    return url.replace(/\/?$/, "/");
  }
}

export function webDavBackendOf(
  backends: SyncBackendConfig[],
): WebDavSyncBackendConfig {
  const stored = backends.find(
    (backend): backend is WebDavSyncBackendConfig =>
      backend.type === SYNC_BACKEND_TYPES.webDav,
  );
  return {
    id: WEBDAV_SYNC_BACKEND_ID,
    type: SYNC_BACKEND_TYPES.webDav,
    name: stored?.name || syncBackendDefaultName(WEBDAV_SYNC_BACKEND_ID),
    url: stored?.url || "",
    username: stored?.username,
    password: stored?.password,
  };
}

export function withWebDavPatch(
  backends: SyncBackendConfig[],
  patch: Partial<
    Pick<WebDavSyncBackendConfig, "name" | "url" | "username" | "password">
  >,
): SyncBackendConfig[] {
  const current = webDavBackendOf(backends);
  const next: WebDavSyncBackendConfig = {
    ...current,
    name:
      patch.name === undefined
        ? current.name
        : patch.name.trim() || syncBackendDefaultName(WEBDAV_SYNC_BACKEND_ID),
    url: patch.url === undefined ? current.url : patch.url.trim(),
    username:
      patch.username === undefined
        ? current.username
        : patch.username.trim() || undefined,
    password:
      patch.password === undefined
        ? current.password
        : patch.password || undefined,
  };
  return [
    ...backends.filter((backend) => backend.type !== SYNC_BACKEND_TYPES.webDav),
    next,
  ];
}
