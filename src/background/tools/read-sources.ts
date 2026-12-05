import {
  ATTACHMENT_KIND,
  base64FromDataUrl,
  isVisionImageMimeType,
} from "../../shared/attachments";
import { base64ToBytes } from "../../shared/binary";
import { visitedListing } from "../../shared/chat-sources";
import { hasToolGroup } from "../../shared/agents";
import { findSkill } from "../../shared/skill-catalog";
import { readChatAttachment } from "../../shared/chat-attachments";
import type { Skill, UploadedAttachment } from "../../shared/types";
import { pageTab } from "../page-agent";
import { pageText } from "../page-reading";
import { pageHeader, pageSource } from "./page";
import { binaryText, type Loaded } from "./read-text";
import { loadUrl } from "./read-url";
import {
  attachmentSource,
  skillSource,
  tabSource,
  workspaceSource,
  type Source,
} from "./source-handles";
import { findWorkspaceFile } from "./workspace-source";
import { fail, type RunContext } from "./types";

export function skillFile(run: RunContext, name: string, path: string) {
  const skill = findSkill(run.skills, name.trim());
  if (!skill)
    return {
      error: `No skill "${name}". Skills: ${run.skills.map((item) => item.name).join(", ") || "none"}.`,
    };
  const file = skill.files.find((item) => item.path === path);
  if (!file)
    return {
      error: `Skill ${skill.name} has no file "${path}". Files: ${skill.files.map((item) => item.path).join(", ")}`,
    };
  return { skill, file } as { skill: Skill; file: Skill["files"][number] };
}

export async function loadSource(
  source: Source,
  input: Record<string, unknown>,
  run: RunContext,
  signal?: AbortSignal,
): Promise<Loaded> {
  if (source.kind === "tab") {
    if (!hasToolGroup(run.agent, "pages"))
      return { result: fail("This agent cannot read pages.") };
    const tab = await pageTab(run.tab, source.tabId);
    const { text, title, description, url } = await pageText(tab.id, signal);
    const current = { ...tab, title, url };
    return {
      text: {
        label: pageHeader(current),
        text,
        details: {
          source: tabSource(tab.id),
          title,
          url,
          chars: text.length,
        },
        sources: [pageSource(current, description)],
      },
    };
  }
  if (source.kind === "artifact") {
    const artifact = await run.readArtifact(source.handle);
    if (!artifact)
      return {
        result: fail(
          `No stored output "${source.handle}" in this chat. Use a handle from a truncated, masked or unchanged result.`,
        ),
      };
    return {
      text: {
        label: `${source.handle}: ${artifact.label}`,
        text: artifact.text,
        details: { source: source.handle, label: artifact.label },
      },
    };
  }
  if (source.kind === "visited")
    return {
      text: {
        label: "visited pages",
        text: visitedListing(run.visited.current) || "No pages visited yet.",
        details: { source: "visited", pages: run.visited.current.length },
      },
    };
  if (source.kind === "url") return loadUrl(source.url, input, run, signal);
  if (source.kind === "skill") {
    const found = skillFile(run, source.name, source.path);
    if ("error" in found) return { result: fail(found.error) };
    const label = skillSource(found.skill.name, found.file.path);
    return {
      text: {
        label,
        text: found.file.content,
        details: { source: label, name: found.skill.name },
      },
    };
  }
  if (source.kind === "workspace") {
    if (!run.workspace) return { result: fail("This agent has no workspace.") };
    const found = findWorkspaceFile(run.workspace, source.path);
    if (!found.ok) return { result: fail(found.error) };
    const label = workspaceSource(found.file.path);
    return {
      text: {
        label,
        text: found.file.content,
        details: { source: label },
      },
    };
  }
  return loadAttachment(run, source.id, input, signal);
}

async function loadAttachment(
  run: RunContext,
  id: string,
  input: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Loaded> {
  const attachment: UploadedAttachment | undefined =
    run.attachments.find((item) => item.id === id) ||
    ((await readChatAttachment(id, signal)) as UploadedAttachment | undefined);
  if (!attachment)
    return {
      result: fail(
        `No attachment "${id}". Use an id from available_attachments, written as attachment:ID.`,
      ),
    };
  const details = {
    source: attachmentSource(attachment.id),
    name: attachment.name,
  };
  const sources = [{ kind: "file" as const, title: attachment.name }];
  if (
    attachment.kind === ATTACHMENT_KIND.text &&
    typeof attachment.text === "string"
  )
    return {
      text: { label: attachment.name, text: attachment.text, details, sources },
    };
  if (
    attachment.kind === ATTACHMENT_KIND.image &&
    attachment.dataUrl &&
    isVisionImageMimeType(attachment.type)
  )
    return {
      result: {
        text: `Image ${attachment.name} attached.`,
        details,
        sources,
        image: { dataUrl: attachment.dataUrl, type: attachment.type },
      },
    };
  if (!attachment.dataUrl)
    return {
      result: fail(
        `${attachment.name} (${attachment.type || "unknown type"}) has no stored content.`,
        details,
      ),
    };
  const bytes = base64ToBytes(base64FromDataUrl(attachment.dataUrl));
  return binaryText(attachment.name, bytes, input, details, sources);
}
