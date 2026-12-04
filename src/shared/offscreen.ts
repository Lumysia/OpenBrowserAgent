import type { CodeRunRequest } from "./code-sandbox/protocol";

export const OFFSCREEN_PATH = "/offscreen.html";

export const OFFSCREEN_MESSAGE = {
  htmlMarkdown: "offscreen:htmlMarkdown",
  createBlobUrl: "offscreen:createBlobUrl",
  revokeBlobUrl: "offscreen:revokeBlobUrl",
  runCode: "offscreen:runCode",
  cancelCode: "offscreen:cancelCode",
} as const;

export type OffscreenHtmlMarkdownRequest = {
  type: typeof OFFSCREEN_MESSAGE.htmlMarkdown;
  html: string;
  url: string;
};

type OffscreenCreateBlobUrlRequest = {
  type: typeof OFFSCREEN_MESSAGE.createBlobUrl;
  base64: string;
  mimeType: string;
};

type OffscreenRevokeBlobUrlRequest = {
  type: typeof OFFSCREEN_MESSAGE.revokeBlobUrl;
  url: string;
};

export type OffscreenRunCodeRequest = {
  type: typeof OFFSCREEN_MESSAGE.runCode;
  request: CodeRunRequest;
  sandboxPage: boolean;
};

export type OffscreenCancelCodeRequest = {
  type: typeof OFFSCREEN_MESSAGE.cancelCode;
  id: string;
};

export type OffscreenRequest =
  | OffscreenHtmlMarkdownRequest
  | OffscreenCreateBlobUrlRequest
  | OffscreenRevokeBlobUrlRequest
  | OffscreenRunCodeRequest
  | OffscreenCancelCodeRequest;
