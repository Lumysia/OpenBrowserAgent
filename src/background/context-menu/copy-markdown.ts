import { isScriptableUrl } from "../../shared/browser";
import { COPY_FEEDBACK_MS } from "../../shared/config";
import { getMessages } from "../../shared/i18n";
import { storage } from "../../shared/storage";
import { getBrowserApi } from "../../shared/browser-api";
import { pageToastTheme } from "../page-toast";
import { callPage } from "../page-agent";
import { flashBadge, showPageNote } from "../page-feedback";

export async function copyPageMarkdown(tab: chrome.tabs.Tab | undefined) {
  if (tab?.id === undefined) return;
  const [language, preferences] = await Promise.all([
    storage.language.get(),
    storage.preferences.get(),
  ]);
  const t = getMessages(language).contextMenu;
  const page = isScriptableUrl(tab.url)
    ? await callPage<{ text: string }>(tab.id, "mainMarkdown").catch(
        () => undefined,
      )
    : undefined;
  if (!page) return flashBadge(tab.id, t.copyUnavailable);
  const markdown = pageDocument(page.title, page.url, page.value.text);
  const [result] = await getBrowserApi().scripting.executeScript({
    target: { tabId: tab.id },
    func: writeClipboard,
    args: [markdown],
  });
  const copied = result?.result === true;
  if (!copied) console.warn("Copy as Markdown failed");
  await showPageNote(
    tab.id,
    copied ? t.copied : t.copyFailed,
    pageToastTheme(preferences.colorScheme, preferences.accentColor),
    copied
      ? { tone: "info", durationMs: COPY_FEEDBACK_MS }
      : { tone: "error", durationMs: COPY_FEEDBACK_MS * 2 },
  );
}

export function pageDocument(title: string, url: string, text: string) {
  const [first, ...rest] = text.split("\n");
  const [heading, body] = /^# /.test(first)
    ? [first, rest.join("\n").trim()]
    : [title.trim() && `# ${title.trim()}`, text];
  return [heading, `<${url}>`, body].filter(Boolean).join("\n\n");
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  const selection = document.getSelection();
  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, index) =>
        selection.getRangeAt(index),
      )
    : [];
  const active = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  root.append(area);
  document.documentElement.append(host);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  host.remove();
  active?.focus?.({ preventScroll: true });
  if (selection) {
    selection.removeAllRanges();
    ranges.forEach((range) => selection.addRange(range));
  }
  return copied;
}
