export const CODE_SANDBOX_PATH = {
  page: "code-sandbox.html",
  worker: "code-sandbox-worker.js",
  wasm: "code-sandbox/quickjs.wasm",
} as const;

export const CODE_SANDBOX_CSP =
  "sandbox allow-scripts; default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:";

export function hasCodeSandboxPage(manifest: {
  sandbox?: { pages?: string[] };
}) {
  return !!manifest.sandbox?.pages?.includes(CODE_SANDBOX_PATH.page);
}
