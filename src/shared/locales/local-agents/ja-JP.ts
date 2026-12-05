import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsJaJP: LocalAgentsLocaleMessages = {
  title: "ローカルエージェント",
  description:
    "このコンピューター上のコーディングエージェント（Claude Code や Codex など）が、あなたのタブとログイン状態のままこのブラウザーを使えるようにします。それぞれが個別のチャットとして表示され、いつでも停止できます。",
  checking: "コネクターを探しています…",
  connectorTitle: "コネクターをインストール",
  connectorMissing:
    "ターミナルでこのコマンドを一度実行してください。完了するとこのページが自動で先に進みます。",
  connectorOutdated:
    "このコンピューターのコネクターは古く、ローカルエージェントに対応していません。ターミナルでこのコマンドを実行して更新してください。",
  connected: "接続済み",
  driving: "ブラウザーを使用中",
  notFound: "このコンピューターに見つかりません",
  notFoundHint: (agent: string) =>
    `先に ${agent} をインストールしてから戻ってきてください。`,
  connect: "接続",
  connecting: "接続しています…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent は次のコマンドを実行して ${agent} に自身を追加します：`,
  restartHint: (agent: string) =>
    `${agent} の新しいセッションを開始すると、このブラウザーを使えます。`,
  connectFailed: (agent: string) => `${agent} に接続できませんでした`,
  access: "権限",
  canAct: "操作できる",
  readOnly: "読み取り専用",
  accessDescription:
    "読み取り専用ではページを見られますが、クリック、入力、変更はできません。",
  disconnect: "接続を解除",
  leftover: (agent: string) =>
    `${agent} の設定に使われていない「openbrowseragent」の項目が残っています。もう接続できませんが、必要ならそこで削除してください。`,
  stop: "停止",
  chatRunning:
    "ローカルエージェントがブラウザーを使っています。手順はここに表示されます。",
  chatEnded:
    "このチャットではローカルエージェントがブラウザーを使いました。ここでは続けられません。",
};
