import { getBrowserApi } from "./browser-api";
import { normalizeMcpServers } from "./mcp";
import { mcpServerFromPreset, MCP_SERVER_PRESETS } from "./mcp-presets";
import { chooseChatModel, chooseImageModel } from "./model-choice";
import { storage } from "./storage";
import { STORAGE_KEYS } from "./storage-keys";

type Migration = {
  id: string;
  until: string;
  run: () => Promise<void>;
};

const REMOVED_USER_ID_KEY = "userId";
const REMOVED_DEBUG_LOGGING_KEY = "debug-logging-enabled";

async function imageModelIsTheSwitch() {
  const providers = await storage.provider.get();
  await storage.preferences.update((current) => {
    const { imageGenerationEnabled: enabled, ...preferences } =
      current as typeof current & { imageGenerationEnabled?: unknown };
    if (enabled === undefined) return current;
    return {
      ...preferences,
      selectedImageModelId:
        enabled === true
          ? (
              chooseImageModel(providers, preferences) ??
              chooseChatModel(providers, preferences)
            )?.model.id
          : undefined,
    };
  });
}

const MIGRATIONS: readonly Migration[] = [
  {
    id: "store-mcp-presets",
    until: "0.2.0-beta.8",
    run: () =>
      storage.mcpServers
        .update((servers) => {
          const ids = new Set(servers.map((server) => server.id));
          const missing = MCP_SERVER_PRESETS.filter(
            (item) => !ids.has(item.id),
          ).map((item) => mcpServerFromPreset(item, 0));
          return missing.length
            ? normalizeMcpServers([...missing, ...servers])
            : servers;
        })
        .then(() => undefined),
  },
  {
    id: "remove-user-id",
    until: "0.2.0-beta.8",
    run: () => getBrowserApi().storage.local.remove(REMOVED_USER_ID_KEY),
  },
  {
    id: "remove-debug-logging",
    until: "0.2.0-beta.9",
    run: () => getBrowserApi().storage.local.remove(REMOVED_DEBUG_LOGGING_KEY),
  },
  {
    id: "setup-done-before-guided-setup",
    until: "0.2.0-beta.12",
    run: () => storage.setupDone.set(true),
  },
  {
    id: "image-model-is-the-switch",
    until: "0.2.0-beta.16",
    run: imageModelIsTheSwitch,
  },
];

export async function runStorageMigrations(fresh: boolean) {
  const local = getBrowserApi().storage.local;
  const key = STORAGE_KEYS.storageMigrations;
  const done = new Set(
    ((await local.get(key))[key] as string[] | undefined) ?? [],
  );
  for (const migration of MIGRATIONS) {
    if (done.has(migration.id)) continue;
    if (!fresh) await migration.run();
    done.add(migration.id);
    await local.set({ [key]: [...done] });
  }
}
