import type { DetectLanguage, LanguageDetection } from "./speech-language";

type LanguageDetectorInstance = {
  detect(text: string): Promise<LanguageDetection[]>;
};

export type LanguageDetectorApi = {
  availability(): Promise<string>;
  create(): Promise<LanguageDetectorInstance>;
};

export function languageDetect(
  api: () => LanguageDetectorApi | undefined = () =>
    (globalThis as { LanguageDetector?: LanguageDetectorApi }).LanguageDetector,
): DetectLanguage {
  let detector: Promise<LanguageDetectorInstance | undefined> | undefined;
  return async (text) => {
    detector ??= createDetector(api());
    const instance = await detector;
    if (!instance) detector = undefined;
    return instance?.detect(text);
  };
}

async function createDetector(api: LanguageDetectorApi | undefined) {
  try {
    if (!api || (await api.availability()) !== "available") return undefined;
    return await api.create();
  } catch {
    return undefined;
  }
}
