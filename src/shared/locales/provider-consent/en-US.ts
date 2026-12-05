export const providerConsentEnUS = {
  agreement:
    "I agree that content I share in chats (messages, page text, screenshots and files) is sent to {host}.",
  promptTitle: "Allow sending your content?",
  allow: "Agree",
  decline: "Not now",
  disclosure:
    "Chats send your messages, page text, screenshots and files to {host}.",
  withdraw: "Withdraw permission",
  needsPermission: "Needs permission",
  localEndpoint: "Local endpoint ({host}) — no permission needed.",
  required:
    "{host} isn’t allowed to receive your content yet. Agree when you send a message in the side panel, or in Settings → AI providers.",
};

export type ProviderConsentLocaleMessages = typeof providerConsentEnUS;
