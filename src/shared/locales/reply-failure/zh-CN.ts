import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureZhCN: ReplyFailureLocaleMessages = {
  signIn: "你的 {name} 登录已失效。",
  signInMissing: "这台设备还没有登录 {name}。",
  signInAgain: "重新登录",
  keyRejected: "{name} 不接受这个 API Key。",
  openKey: "打开 API Key",
  rateLimited: "{name} 暂时限制了请求，请几分钟后再试。",
  rateLimitedAt: "{name} 暂时限制了请求，请在 {time} 之后再试。",
  quotaPlan: "你已达到 {name} 的用量上限。",
  quotaPlanResets: "你已达到 {name} 的用量上限，将在 {time} 重置。",
  quotaWorkspace: "{name} 工作区已达到用量上限，请联系工作区管理员调高。",
  quotaCredit:
    "你的 {name} 额度或余额已用完。请到其官网充值或查看订阅，然后重试。",
  unavailable: "{name} 那边出了问题，请稍后再试。",
  offline: "无法连接到 {name}，请检查网络后重试。",
  retry: "重试",
};
