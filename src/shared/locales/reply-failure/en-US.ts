export const replyFailureEnUS = {
  signIn: "Your {name} sign-in has expired.",
  signInMissing: "You’re not signed in to {name} on this device.",
  signInAgain: "Sign in again",
  keyRejected: "{name} didn’t accept the API key.",
  openKey: "Open API key",
  rateLimited:
    "{name} is limiting requests right now. Try again in a few minutes.",
  rateLimitedAt:
    "{name} is limiting requests right now. Try again after {time}.",
  quotaPlan: "You’ve reached your {name} usage limit.",
  quotaPlanResets:
    "You’ve reached your {name} usage limit. Next reset: {time}.",
  quotaWorkspace:
    "Your {name} workspace has reached its usage limit. Ask your workspace admin to raise it.",
  quotaCredit:
    "Your {name} credit or quota has run out. Add credit or check your plan on its website, then try again.",
  unavailable: "{name} had a problem on its side. Try again in a moment.",
  offline: "Couldn’t reach {name}. Check your connection and try again.",
  retry: "Retry",
};

export type ReplyFailureLocaleMessages = typeof replyFailureEnUS;
