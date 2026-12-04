import { readFile } from "node:fs/promises";
import type { Plugin } from "vite";

const QUICKJS_PACKAGE = "/@jitl/quickjs-";

export function quickjsWasmUrl(): Plugin {
  return {
    name: "oba-quickjs-wasm-url",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes(QUICKJS_PACKAGE) || !code.includes("new URL(")) return;
      return code.replaceAll("new URL(", "new URL(/* @vite-ignore */ ");
    },
  };
}

const WORKER_MAX_BYTES = 100 * 1024;

export async function checkSandboxWorker(file: string) {
  const code = await readFile(file, "utf8");
  if (code.includes("data:application/wasm") || code.length > WORKER_MAX_BYTES)
    throw new Error(
      `${file} is ${code.length} bytes or inlines the QuickJS .wasm; check scripts/quickjs-wasm-plugin.ts.`,
    );
}
