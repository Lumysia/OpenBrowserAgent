export const UI_STATE = {
  idle: "idle",
  loading: "loading",
  done: "done",
  error: "error",
  removing: "removing",
  entering: "entering",
  leaving: "leaving",
  visible: "visible",
  broken: "broken",
} as const;

type UiState = (typeof UI_STATE)[keyof typeof UI_STATE];

export const stateWhen = (flag: unknown, state: UiState) =>
  flag ? state : undefined;
