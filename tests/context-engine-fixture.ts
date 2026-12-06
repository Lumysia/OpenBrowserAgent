import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { JsonObject } from "@earendil-works/pi-ai";
import { createContextEngine } from "../src/background/context/engine";
import { contextLimits } from "../src/background/context/policy";
import { assistantMessage, piModel } from "../src/background/pi-provider";
import { textSlice } from "../src/background/tools/read-text";
import { memoryArtifacts } from "./pi-runtime-helpers";

export const model = piModel({
  provider: "openai",
  apiKey: "",
  baseUrl: "",
  modelName: "fixture",
});

export function run(contextWindow = 20_000) {
  const summaries: string[] = [];
  const store = memoryArtifacts();
  const engine = createContextEngine({
    chatId: "chat",
    store,
    limits: contextLimits(contextWindow),
    compactArgs: (name) => name === "editPage",
    async summarize(_system, prompt) {
      summaries.push(prompt);
      return `summary ${summaries.length}`;
    },
  });
  const messages: AgentMessage[] = [
    {
      role: "system",
      content: "Prompt",
      toolsAdded: [
        {
          name: "snapshot",
          description: "snapshot",
          parameters: { type: "object" },
        },
      ],
      timestamp: 0,
    },
    { role: "user", content: "Task", timestamp: 0 },
  ];
  let calls = 0;
  async function turn(
    output: string,
    input: JsonObject = {},
    say = "",
    name = "snapshot",
    image = false,
  ) {
    const id = `call-${++calls}`;
    messages.push({
      ...assistantMessage(model),
      content: [
        ...(say ? [{ type: "text" as const, text: say }] : []),
        { type: "toolCall" as const, id, name, arguments: input },
      ],
    });
    const { text } = await engine.acceptToolOutput({
      toolCallId: id,
      toolName: name,
      input: { ...input, call: calls },
      text: output,
      repeatable: true,
    });
    messages.push({
      role: "toolResult",
      toolCallId: id,
      toolName: name,
      content: [
        { type: "text", text },
        ...(image
          ? [{ type: "image" as const, data: "AA==", mimeType: "image/png" }]
          : []),
      ],
      isError: false,
      timestamp: 0,
    });
    return text;
  }
  const read = async (handle: string | undefined, offset = 0) => {
    const artifact = await store.get("chat", String(handle));
    return textSlice(String(handle), artifact?.text || "", { offset }, 17_500);
  };
  return { engine, messages, turn, summaries, read };
}

export const page = (index: number, chars = 6_000) =>
  `page ${index} `.repeat(chars / 8).slice(0, chars);
export const resultText = (message: AgentMessage | undefined) =>
  message?.role === "toolResult" && message.content[0]?.type === "text"
    ? message.content[0].text
    : "";
export const handleIn = (text: string) => text.match(/art-[0-9a-f]{8}/)?.[0];
