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
    from: `    await ports.sync();
    const credential = await providerCredential(providerId);
    if (!credential) return;`,
    to: `    const credential = await providerCredential(providerId);
    if (!credential) return;`,
  },
  {
    name: "a device without the passphrase refreshes a sign-in it cannot share",
    file: "src/shared/sign-in/tokens.ts",
    from: "    if (!isFresh(providerId, credential) && (await signInSyncState()).locked)",
    to: "    if (false)",
  },
  {
    name: "the sign-in port syncs while the keys are locked",
    file: "src/shared/sign-in/ports.ts",
    from: "    if (!state.shared || state.locked) return false;",
    to: "    if (!state.shared) return false;",
  },
  {
    name: "a refused refresh does not try one pull while the last round failed",
    file: "src/shared/sign-in/tokens.ts",
    from: "    if (!(await ports.sync(true))) return undefined;",
    to: "    if (!(await ports.sync())) return undefined;",
  },
  {
    name: "an access token the provider refused is used again",
    file: "src/shared/sign-in/tokens.ts",
    from: "  credential.expires - REFRESH_MARGIN_MS > Date.now() &&\n  refusedAccess.get(providerId) !== credential.access;",
    to: "  credential.expires - REFRESH_MARGIN_MS > Date.now();",
  },
];
