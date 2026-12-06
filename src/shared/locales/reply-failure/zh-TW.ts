import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureZhTW: ReplyFailureLocaleMessages = {
  signIn: "你的 {name} 登入已失效。",
  signInMissing: "這台裝置還沒有登入 {name}。",
  signInAgain: "重新登入",
  keyRejected: "{name} 不接受這組 API Key。",
  openKey: "開啟 API Key",
  rateLimited: "{name} 暫時限制了請求，請幾分鐘後再試。",
  rateLimitedAt: "{name} 暫時限制了請求，請在 {time} 之後再試。",
  quotaPlan: "你已達到 {name} 的用量上限。",
  quotaPlanResets: "你已達到 {name} 的用量上限，將在 {time} 重設。",
  quotaWorkspace: "{name} 工作區已達到用量上限，請聯絡工作區管理員調高。",
  quotaCredit:
    "你的 {name} 額度或餘額已用完。請到其官網儲值或查看訂閱方案，然後重試。",
  unavailable: "{name} 那邊出了問題，請稍後再試。",
  offline: "無法連線到 {name}，請檢查網路後重試。",
  retry: "重試",
};
