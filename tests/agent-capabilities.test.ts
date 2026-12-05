import JSZip from "jszip";
import { importAgentZip } from "../entrypoints/options/workspace-import";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CAPABILITIES,
  CAPABILITY_STATE,
  capabilityState,
  withCapability,
} from "../src/shared/agent-capabilities";
import {
  DEFAULT_AGENT,
  TOOL_GROUPS,
  createAgentDraft,
  hasToolGroup,
  needsApproval,
  normalizeAgents,
} from "../src/shared/agents";
import type { Agent } from "../src/shared/types";

const row = (id: string) => CAPABILITIES.find((item) => item.id === id)!;

const apply = (
  agent: Agent,
  id: string,
  state: "allow" | "ask" | "off",
): Agent => ({ ...agent, ...withCapability(agent, row(id), state) });

test("the capability rows cover every tool group exactly once", () => {
  const groups = CAPABILITIES.flatMap((item) => item.groups);
  assert.deepEqual([...groups].sort(), [...TOOL_GROUPS].sort());
  assert.ok(CAPABILITIES.length <= 9);
});

test("a new agent is Allow on every row except page JavaScript, which is Off", () => {
  const draft = createAgentDraft("New");
  for (const capability of CAPABILITIES)
    assert.equal(
      capabilityState(draft, capability),
      capability.id === "scripts"
        ? CAPABILITY_STATE.off
        : CAPABILITY_STATE.allow,
      capability.id,
    );
  assert.equal(draft.askGroups, undefined);
});

test("Ask exists only on connected tools and commands, and it keeps the group out of the Allow list", () => {
  const draft = createAgentDraft("New");
  const asking = apply(
    apply(draft, "connectedTools", "ask"),
    "localCommands",
    "ask",
  );
  assert.equal(capabilityState(asking, row("connectedTools")), "ask");
  assert.equal(capabilityState(asking, row("localCommands")), "ask");
  assert.ok(!asking.toolGroups.includes("mcp"));
  assert.ok(!asking.toolGroups.includes("localExecution"));
  assert.deepEqual(asking.askGroups, ["mcp", "localExecution"]);
  assert.ok(
    hasToolGroup(asking, "mcp") && hasToolGroup(asking, "localExecution"),
  );
  assert.ok(needsApproval(asking, "mcp") && !needsApproval(asking, "browser"));
  const back = apply(asking, "connectedTools", "allow");
  assert.deepEqual(back.askGroups, ["localExecution"]);
  assert.ok(back.toolGroups.includes("mcp"));
  const none = apply(back, "localCommands", "off");
  assert.equal(none.askGroups, undefined);
  assert.equal(hasToolGroup(none, "localExecution"), false);
  assert.equal(
    capabilityState(apply(draft, "browser", "ask"), row("browser")),
    CAPABILITY_STATE.off,
  );
});

test("an old agent with only part of a row shows as mixed until the row is set", () => {
  const partial: Agent = {
    ...createAgentDraft("Old"),
    toolGroups: ["pages", "skills"],
  };
  assert.equal(capabilityState(partial, row("pagesAndWeb")), "mixed");
  assert.equal(capabilityState(partial, row("skillsAndImages")), "mixed");
  assert.equal(capabilityState(partial, row("browser")), "off");
  const set = apply(partial, "pagesAndWeb", "allow");
  assert.deepEqual(set.toolGroups, ["pages", "web", "skills"]);
  assert.equal(
    capabilityState(
      apply(set, "skillsAndImages", "off"),
      row("skillsAndImages"),
    ),
    "off",
  );
});

test("Ask survives a save and a reload, and an old version that ignores it sees the group as Off", () => {
  const asking = apply(createAgentDraft("Careful"), "localCommands", "ask");
  const [reloaded] = normalizeAgents([asking]).filter(
    (agent) => agent.id === asking.id,
  );
  assert.deepEqual(reloaded.askGroups, ["localExecution"]);
  assert.ok(!reloaded.toolGroups.includes("localExecution"));
  assert.equal(needsApproval(DEFAULT_AGENT, "localExecution"), false);
});

test("an agent archive keeps what the agent asks about", async () => {
  const zip = new JSZip();
  zip.file(
    "agent.json",
    JSON.stringify({
      name: "Careful",
      prompt: "",
      toolGroups: ["pages"],
      askGroups: ["localExecution"],
      workspace: false,
    }),
  );
  const file = new File(
    [await zip.generateAsync({ type: "arraybuffer" })],
    "agent.zip",
  );
  const { agent } = await importAgentZip(file);
  assert.deepEqual(agent.askGroups, ["localExecution"]);
  assert.deepEqual(agent.toolGroups, ["pages"]);
  const plain = new JSZip();
  plain.file(
    "agent.json",
    JSON.stringify({ name: "Plain", toolGroups: ["pages"] }),
  );
  const imported = await importAgentZip(
    new File([await plain.generateAsync({ type: "arraybuffer" })], "a.zip"),
  );
  assert.equal(imported.agent.askGroups, undefined);
});
