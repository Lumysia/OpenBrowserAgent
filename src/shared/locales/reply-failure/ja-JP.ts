import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureJaJP: ReplyFailureLocaleMessages = {
  signIn: "{name} のサインインの有効期限が切れました。",
  signInMissing: "このデバイスでは {name} にサインインしていません。",
  signInAgain: "もう一度サインイン",
  keyRejected: "{name} が API キーを受け付けませんでした。",
  openKey: "API キーを開く",
  rateLimited:
    "{name} がリクエストを制限しています。数分後にもう一度お試しください。",
  rateLimitedAt:
    "{name} がリクエストを制限しています。{time} 以降にもう一度お試しください。",
  quotaPlan: "{name} の使用量の上限に達しました。",
  quotaPlanResets:
    "{name} の使用量の上限に達しました。{time} にリセットされます。",
  quotaWorkspace:
    "{name} のワークスペースが使用量の上限に達しました。ワークスペースの管理者に引き上げを依頼してください。",
  quotaCredit:
    "{name} のクレジットまたは利用枠を使い切りました。公式サイトでクレジットの追加やプランの確認をしてから、もう一度お試しください。",
  unavailable:
    "{name} 側で問題が起きています。少し待ってからもう一度お試しください。",
  offline:
    "{name} に接続できませんでした。接続を確認してもう一度お試しください。",
  retry: "再試行",
};
