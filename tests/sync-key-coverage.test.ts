import assert from "node:assert/strict";
import { test } from "node:test";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { ownsKey } from "../src/shared/sync/collection";
import { SYNC_COLLECTIONS } from "../src/shared/sync/collections";

const DEVICE_LOCAL: Record<string, string> = {
  localExecutionBridges: "points at a program on one computer",
  outsideAgents: "pairs a coding agent with this computer's bridge",
  shouldShowUpdateToast: "a notice about this browser's update",
  chatTabs: "the side panel's open tabs in this window",
  agentTabs: "browser tab ids",
  runTabs: "browser tab ids",
  pageGenerations: "browser tab ids",
  pageRefFloor: "page references of this browser's tabs",
  pageTranslateTabs: "browser tab ids",
  agentDownloads: "download ids of this browser",
  sidePanelHandoff: "a hand-off between two pages of this browser",
  teachSessions: "a recording bound to a tab",
  syncStatus: "sync machinery",
  syncState: "sync machinery",
  syncClocks: "sync machinery",
  syncHlc: "sync machinery",
  syncBases: "sync machinery",
  syncEditMarker: "sync machinery",
  syncPartsSeen: "sync machinery",
  syncVisiblePages: "sync machinery",
  syncBackends: "where this device syncs to",
  activeSyncBackendId: "where this device syncs to",
  syncDeviceId: "this device's identity",
  syncKeyring: "the derived key this device holds",
  syncFormat: "sync machinery",
  taskDeviceId: "this device's identity",
  taskDeviceSyncId: "this device's identity",
  taskStates: "what this device learned running tasks",
  holidayBurstDay: "a daily animation on this device",
  pageTranslateButtonPosition: "a place on this device's screen",
  ignoreSyncedProvidersForBootstrap: "this device's setup flag",
  setupProgress: "this device's setup wizard",
  setupDone: "this device's setup wizard",
  storageMigrations: "this device's data version",
  learnedModelLimits: "what this device learned from a provider's refusals",
  providerModelLists: "the model lists this device fetched from providers",
  reportedLevels: "the reasoning levels this device's model lists report",
  rejectedSignIns: "this device's verdict on a refresh token",
  oauthHostId: "this install's id at the vendor",
};

test("every stored key syncs or is on the list of what stays on a device", () => {
  const unlisted = Object.entries(STORAGE_KEYS)
    .filter(
      ([name, key]) =>
        !SYNC_COLLECTIONS.some((collection) => ownsKey(collection, key)) &&
        !(name in DEVICE_LOCAL),
    )
    .map(([name]) => name);
  assert.deepEqual(unlisted, []);
  const wronglyListed = Object.entries(STORAGE_KEYS)
    .filter(
      ([name, key]) =>
        name in DEVICE_LOCAL &&
        SYNC_COLLECTIONS.some((collection) => ownsKey(collection, key)),
    )
    .map(([name]) => name);
  assert.deepEqual(wronglyListed, []);
});

test("provider sign-ins sync with the keys and nothing but the install id and local verdicts stays behind", () => {
  const credentials = SYNC_COLLECTIONS.find(
    (collection) => collection.name === "provider-credentials",
  );
  assert.ok(credentials?.encrypted);
  assert.ok(credentials?.atomic);
  assert.ok(ownsKey(credentials, STORAGE_KEYS.providerCredentials));
  assert.deepEqual(
    Object.keys(DEVICE_LOCAL).filter((name) => /signin|oauth/i.test(name)),
    ["rejectedSignIns", "oauthHostId"],
  );
});
