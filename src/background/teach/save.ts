import { getBrowserApi } from "../../shared/browser-api";
import { resolveSkillCatalog } from "../../shared/skill-catalog";
import { storage } from "../../shared/storage";
import { USER_ERROR_CODE, UserError } from "../../shared/user-errors";
import { sessionOfTab, teachSessions } from "../../shared/teach/records";
import {
  buildRecordedSkill,
  demonstrationOf,
} from "../../shared/teach/skill-files";
import type { TeachSave, TeachSaved } from "../../shared/teach/messages";
import { TEACH_STATE } from "../../shared/teach/types";
import { waitTabComplete } from "../tools/tabs";
import { updateSession } from "./recorder";

export async function saveRecording({
  tabId,
  name,
  description,
  body,
}: TeachSave): Promise<TeachSaved> {
  const session = sessionOfTab(await teachSessions.get(), tabId);
  if (!session?.draft || session.state !== TEACH_STATE.review)
    throw new UserError(
      USER_ERROR_CODE.teachGone,
      "There is no recording to save.",
    );
  const [userSkills, settings] = await Promise.all([
    storage.skills.get(),
    storage.skillSettings.get(),
  ]);
  const existingNames = resolveSkillCatalog(userSkills, settings).map(
    (entry) => entry.skill.name,
  );
  const saved = buildRecordedSkill({
    session,
    draft: { name, description, body },
    existingNames,
  });
  await storage.skills.update((skills) => [...skills, saved]);
  await updateSession(tabId, () => undefined);
  return { skillId: saved.id, name: saved.name };
}

export async function openTryTab(skillId: string) {
  const skill = (await storage.skills.get()).find(
    (item) => item.id === skillId,
  );
  const demonstration = skill ? demonstrationOf(skill) : undefined;
  if (!demonstration)
    throw new UserError(
      USER_ERROR_CODE.teachGone,
      "The skill has no recording.",
    );
  const start = demonstration.startUrl.includes("*")
    ? new URL(demonstration.startUrl.replaceAll("*", "x")).origin
    : demonstration.startUrl;
  const tab = await getBrowserApi().tabs.create({ url: start, active: true });
  if (tab.id === undefined)
    throw new UserError(
      USER_ERROR_CODE.teachTryTab,
      "The tab could not be opened.",
    );
  await waitTabComplete(tab.id);
  return { tabId: tab.id, title: tab.title || "", url: start };
}
