import type { ContextMenuLocaleMessages } from "./en-US";

export const contextMenuJaJP: ContextMenuLocaleMessages = {
  items: {
    ask: "このページについて質問",
    askSelection: "「%s」について質問",
    summarizePage: "このページを要約",
    summarizeSelection: "選択したテキストを要約",
    searchPage: "このページの関連情報をウェブ検索",
    searchSelection: "「%s」をウェブ検索",
    translateSelection: "「%s」を翻訳",
    summarizeLink: "リンク先のページを要約",
    copyMarkdown: "Markdown としてコピー",
  },
  searchSelectionRequest: "選択したテキストの関連情報をウェブ検索",
  copied: "Markdown としてコピーしました",
  copyFailed:
    "クリップボードにコピーできませんでした。ページをクリックしてもう一度お試しください。",
  copyUnavailable:
    "このページはコピーできません。ブラウザーが拡張機能による読み取りを許可していません。",
  settingsDescription:
    "ページを右クリックしたときのメニューに表示する OpenBrowserAgent の操作です。",
  enable: "コンテキストメニューに表示",
  enableDescription:
    "ページ、リンク、画像、選択したテキストを右クリックしたときに OpenBrowserAgent のサブメニューを表示します。",
  itemsTitle: "メニュー項目",
  itemsDescription:
    "サイドパネルを開く操作は、ページをエージェントに渡します。「Markdown としてコピー」は AI を使いません。",
  pinnedDescription:
    "ピン留めしたスキルは、右クリックしたページ、選択したテキスト、またはリンクに対して、サイドパネルで実行されます。",
  itemLabels: {
    ask: "このページまたは選択したテキストについて質問",
    translateSelection: "選択したテキストを翻訳（スマートバーの「翻訳」）",
    searchWeb: "このページまたは選択したテキストの関連情報をウェブ検索",
    copyMarkdown: "Markdown としてコピー",
  },
};
