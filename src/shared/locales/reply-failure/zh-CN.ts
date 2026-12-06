import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureZhCN: ReplyFailureLocaleMessages = {
  signIn: "你的 {name} 登录已失效。",
  signInMissing: "这台设备还没有登录 {name}。",
  signInAgain: "重新登录",
  keyRejected: "{name} 不接受这个 API Key。",
  openKey: "打开 API Key",
  rateLimited: "{name} 暂时限制了请求，请几分钟后再试。",
  rateLimitedAt: "{name} 暂时限制了请求，请在 {time} 之后再试。",
  unavailable: "{name} 那边出了问题，请稍后再试。",
  offline: "无法连接到 {name}，请检查网络后重试。",
  retry: "重试",
};
