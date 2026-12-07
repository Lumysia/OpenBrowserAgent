import { getBrowserApi } from "./browser-api";

const PLACEHOLDER_BRAND = /^Not[^a-z0-9]*A[^a-z0-9]*Brand$/i;
const ENGINE_BRAND = "Chromium";

const BRAND_NAMES: Record<string, string> = {
  "Google Chrome": "Chrome",
  "Microsoft Edge": "Edge",
};

const BUILD_NAMES: Record<string, string> = {
  chrome: "Chrome",
  edge: "Edge",
  firefox: "Firefox",
  safari: "Safari",
};

export type BrowserSignals = {
  reported?: string;
  brands?: Array<{ brand: string }>;
  build?: string;
};

export function browserNameFrom({ reported, brands, build }: BrowserSignals) {
  const name = reported?.trim();
  if (name) return name;
  const named = (brands ?? [])
    .map((item) => item.brand.trim())
    .filter((brand) => brand && !PLACEHOLDER_BRAND.test(brand));
  const brand = named.find((item) => item !== ENGINE_BRAND) ?? named[0];
  if (brand) return BRAND_NAMES[brand] ?? brand;
  return build ? BUILD_NAMES[build] : undefined;
}

type RuntimeWithBrowserInfo = {
  getBrowserInfo?: () => Promise<{ name?: string }>;
};

export async function readBrowserName() {
  const runtime = getBrowserApi().runtime as RuntimeWithBrowserInfo;
  const info = await Promise.resolve()
    .then(() => runtime.getBrowserInfo?.())
    .catch(() => undefined);
  const agent = (
    globalThis.navigator as
      | (Navigator & { userAgentData?: { brands?: Array<{ brand: string }> } })
      | undefined
  )?.userAgentData;
  return browserNameFrom({
    reported: info?.name,
    brands: agent?.brands,
    build: import.meta.env?.BROWSER,
  });
}
