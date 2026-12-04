import type { RuntimeFailure } from "../runtime-messages";

export const TEACH_LIMITS = {
  warnSteps: 40,
  maxSteps: 100,
  duplicateMs: 200,
  causedNavigationMs: 5_000,
  idleMinutes: 15,
  nameChars: 80,
  labelChars: 48,
  noteChars: 500,
  activationMs: 5_000,
  unseenCheckMs: 250,
  missedClickMs: 1_000,
} as const;

export type TeachTarget = {
  role: string;
  name: string;
  tag: string;
  label?: string;
  placeholder?: string;
  nameAttribute?: string;
  id?: string;
  href?: string;
  container?: string;
  heading?: string;
  path?: string;
};

export type TeachPage = { title: string; url: string };

export type TeachField = {
  inputType: string;
  length: number;
  secret: boolean;
  submitted?: boolean;
  example?: string;
};

export const TEACH_STEP_KIND = {
  click: "click",
  field: "field",
  choose: "choose",
  toggle: "toggle",
  key: "key",
  navigate: "navigate",
  openTab: "openTab",
  switchTab: "switchTab",
} as const;

export type TeachStepKind =
  (typeof TEACH_STEP_KIND)[keyof typeof TEACH_STEP_KIND];

export type TeachStep = {
  id: string;
  kind: TeachStepKind;
  at: number;
  page: TeachPage;
  target?: TeachTarget;
  field?: TeachField;
  choice?: string;
  checked?: boolean;
  key?: string;
  site?: string;
  leadsTo?: string;
  varies?: boolean;
};

export type TeachEvent = Omit<TeachStep, "leadsTo" | "varies"> & {
  typed?: string[];
};

export type TeachUnrecorded = { input: number; frames: number };

export const TEACH_STATE = {
  recording: "recording",
  ended: "ended",
  writing: "writing",
  review: "review",
  failed: "failed",
} as const;

export type TeachState = (typeof TEACH_STATE)[keyof typeof TEACH_STATE];

export const TEACH_ENDED_BY = {
  tabClosed: "tabClosed",
  idle: "idle",
  consent: "consent",
} as const;

export type TeachEndedBy = (typeof TEACH_ENDED_BY)[keyof typeof TEACH_ENDED_BY];

export type TeachDraft = {
  name: string;
  description: string;
  body: string;
};

export type TeachSession = {
  id: string;
  tabId: number;
  tabIds: number[];
  startedAt: number;
  lastEventAt: number;
  startUrl: string;
  purpose: string;
  varies: string;
  steps: TeachStep[];
  state: TeachState;
  dropped: number;
  draft?: TeachDraft;
  failure?: RuntimeFailure;
  endedBy?: TeachEndedBy;
  redo?: { skillId: string; fromStep: number };
  typedKey?: string;
  typed?: string[];
  unrecorded?: TeachUnrecorded;
};

export type TeachStart = {
  tabId: number;
  purpose?: string;
  varies?: string;
  redo?: TeachSession["redo"];
};
