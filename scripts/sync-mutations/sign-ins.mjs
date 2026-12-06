export default [
  {
    name: "a sign-in record is merged field by field",
    file: "src/shared/sync/plan.ts",
    from: "  if (!atomic && base && mineDataChanged && theirsDataChanged)",
    to: "  if (base && mineDataChanged && theirsDataChanged)",
  },
  {
    name: "a sign-in is not sealed with the keys",
    file: "src/shared/sync/collections.ts",
    from: `    key: STORAGE_KEYS.providerCredentials,
    atomic: true,
    ...keys,`,
    to: `    key: STORAGE_KEYS.providerCredentials,
    atomic: true,`,
  },
  {
    name: "a device refreshes without first taking what another device refreshed",
    file: "src/shared/sign-in/tokens.ts",
    from: "    if (await ports.sync()) credential = await usableCredential(providerId);",
    to: "",
  },
  {
    name: "a refreshed sign-in overwrites whatever is stored",
    file: "src/shared/sign-in/tokens.ts",
    from: "    credentials[providerId]?.refresh === from.refresh",
    to: "    true",
  },
  {
    name: "a refused refresh gives up without waiting for another device's tokens",
    file: "src/shared/sign-in/tokens.ts",
    from: "          rotation < MAX_ROTATIONS",
    to: "          rotation < 0",
  },
  {
    name: "signing out revokes the token this device last saw",
    file: "src/shared/sign-in/flows.ts",
    from: `    if (!(await providerCredential(providerId))) return;
    await ports.sync();`,
    to: `    if (!(await providerCredential(providerId))) return;`,
  },
  {
    name: "a device without the passphrase refreshes a sign-in it cannot share",
    file: "src/shared/sign-in/tokens.ts",
    from: "    if (!isFresh(credential) && (await signInSyncState()).locked)",
    to: "    if (false)",
  },
  {
    name: "the sign-in port syncs while the keys are locked",
    file: "src/shared/sign-in/ports.ts",
    from: "    if (!state.shared || state.locked || !state.reachable) return false;",
    to: "    if (!state.shared || !state.reachable) return false;",
  },
];
