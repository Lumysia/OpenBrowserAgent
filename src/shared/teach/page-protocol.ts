import type { PageToastTheme } from "../page-toast";

export const TEACH_RECORDER_GLOBAL = "__obaTeachRecorder";

export type TeachPageConfig = {
  theme: PageToastTheme;
  messages: { recording: string; stop: string; stopHint: string };
  typed: { key: string; fingerprints: string[] };
};

export type ExampleReply = { value?: string; secret?: boolean };
