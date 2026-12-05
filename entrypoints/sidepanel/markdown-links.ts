import { findSource } from "../../src/shared/chat-sources";
import { siteIconUrl } from "../../src/shared/favicon";
import type { Messages } from "../../src/shared/i18n";
import type { ChatSource } from "../../src/shared/types";
import { escapeHtml } from "./markdown-engine";

const WEB_URL = /^https?:/i;

export function markSourceLink(
  anchor: string,
  href: string,
  sources: ChatSource[],
  t: Messages,
) {
  if (!WEB_URL.test(href)) return anchor;
  const source = findSource(sources, href);
  if (!source) {
    const note = / title="/.test(anchor)
      ? ""
      : ` title="${escapeHtml(t.sidepanel.linkNotOpened)}"`;
    return anchor.replace(/^<a /, `<a class="link-unopened"${note} `);
  }
  const icon = siteIconUrl(source.url ?? href);
  const className = `source-link${icon ? " source-favicon" : ""}`;
  const style = icon
    ? ` style="--favicon:url(&quot;${escapeHtml(icon)}&quot;)"`
    : "";
  return anchor.replace(
    /^<a /,
    `<a class="${className}" data-source-kind="${source.kind === "search" ? "search" : "page"}"${style} `,
  );
}
