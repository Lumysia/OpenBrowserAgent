import assert from "node:assert/strict";
import type { ServerResponse } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { normalizeContext } from "@earendil-works/pi-ai/utils/transcript";
import { resolveModel } from "../src/background/model-resolver";
import { createProviderStream, piModel } from "../src/background/pi-provider";
import { handleProviderRequestMessage } from "../src/background/provider-requests";
import { requestModelReasoning } from "../src/shared/provider-requests";
import {
  QUICK_TASK_REASONING,
  type ReasoningEffort,
  type RequestReasoning,
} from "../src/shared/reasoning";
import { storage } from "../src/shared/storage";
import type { ModelConfig } from "../src/shared/types";
import { installChrome } from "./fake-chrome";
import {
  providerFixture,
  reply,
  type ProviderFixture,
} from "./provider-fixtures";

const EXTENSION = { id: "oba", url: "chrome-extension://oba/sidepanel.html" };

const LISTED = [
  {
    id: "vendor/gpt-6.3-astra",
    reasoning_levels: ["low", "medium", "high", "xhigh", "max"],
  },
  {
    id: "vendor/switchable",
    supported_reasoning_levels: [{ effort: "none" }, { effort: "high" }],
  },
  { id: "gpt-6.3-astra", reasoning: { supported_efforts: ["high", "low"] } },
  { id: "vendor/plain" },
];

function modelServer() {
  return providerFixture((request, response) => {
    if (request.method === "GET")
      return response
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify({ data: LISTED }));
    return reply(response, request.protocol, { text: "OK" });
  });
}

function install() {
  installChrome({
    runtime: {
      id: EXTENSION.id,
      getURL: (path: string) => `chrome-extension://oba/${path}`,
      sendMessage: (message: unknown) =>
        new Promise((done) =>
          handleProviderRequestMessage(message, EXTENSION, done),
        ),
    },
  });
}

function addedModel(name: string, extra?: Partial<ModelConfig>): ModelConfig {
  return { id: `proxy:${name}`, name, ...extra };
}

async function addProvider(baseUrl: string, models: ModelConfig[]) {
  await storage.provider.replace({
    proxy: {
      type: "openai",
      label: "Proxy",
      apiKey: "fixture",
      baseUrl,
      models,
    },
  });
}

async function sentEffort(
  server: ProviderFixture,
  modelId: string,
  stored: RequestReasoning,
) {
  const config = await resolveModel(modelId);
  const stream = await createProviderStream(config, stored)(
    piModel(config),
    normalizeContext({
      messages: [{ role: "user", content: "Hi", timestamp: 0 }],
    }),
  );
  await stream.result();
  return server.requests.at(-1)!.body.reasoning_effort;
}

function nextReport() {
  return new Promise<void>((done) => {
    const stop = storage.reportedLevels.watch(() => {
      stop();
      done();
    });
  });
}

async function menuAfterListing(stored: ReasoningEffort, modelId: string) {
  const landed = nextReport();
  await requestModelReasoning(stored, modelId);
  await landed;
  return requestModelReasoning(stored, modelId);
}

function listings(server: ProviderFixture) {
  return server.requests.filter(({ method }) => method === "GET").length;
}

test("a model added earlier gets the levels its server lists, in the menu and in the request", async () => {
  install();
  const server = await modelServer();
  try {
    await addProvider(`${server.baseUrl}/v1`, [
      addedModel("vendor/gpt-6.3-astra"),
      addedModel("vendor/plain"),
    ]);
    const id = "proxy:vendor/gpt-6.3-astra";
    assert.deepEqual(await menuAfterListing("minimal", id), {
      levels: ["low", "medium", "high", "xhigh", "max"],
      effort: "low",
    });
    assert.equal(await sentEffort(server, id, "xhigh"), "xhigh");
    assert.equal(await sentEffort(server, id, "default"), undefined);
    assert.equal(await sentEffort(server, id, QUICK_TASK_REASONING), "low");
    assert.deepEqual(
      await requestModelReasoning("high", "proxy:vendor/plain"),
      { levels: [], effort: "default" },
    );
    assert.equal(listings(server), 1);
    await addProvider(`${server.baseUrl}/moved/v1`, [
      addedModel("vendor/gpt-6.3-astra"),
    ]);
    await menuAfterListing("high", id);
    assert.equal(listings(server), 2);
  } finally {
    await server.close();
  }
});

test("declared levels win over the server's, and the server's over Pi's catalog", async () => {
  install();
  const server = await modelServer();
  try {
    await addProvider(`${server.baseUrl}/v1`, [
      addedModel("gpt-6.3-astra"),
      addedModel("vendor/gpt-6.3-astra", { thinkingLevels: ["medium"] }),
    ]);
    assert.deepEqual(await menuAfterListing("max", "proxy:gpt-6.3-astra"), {
      levels: ["low", "high"],
      effort: "high",
    });
    const declared = "proxy:vendor/gpt-6.3-astra";
    assert.deepEqual(await requestModelReasoning("max", declared), {
      levels: ["medium"],
      effort: "medium",
    });
    assert.equal(await sentEffort(server, declared, "max"), "medium");
  } finally {
    await server.close();
  }
});

test("a quick request turns reasoning off when the server says the model can", async () => {
  install();
  const server = await modelServer();
  try {
    await addProvider(`${server.baseUrl}/v1`, [
      addedModel("vendor/switchable"),
    ]);
    const id = "proxy:vendor/switchable";
    assert.deepEqual(await menuAfterListing("low", id), {
      levels: ["high"],
      effort: "high",
    });
    assert.equal(await sentEffort(server, id, QUICK_TASK_REASONING), "none");
  } finally {
    await server.close();
  }
});

test(
  "an unanswered list doesn't hold up the menu, and a failed one is not asked again at once",
  { timeout: 10_000 },
  async () => {
    install();
    const held: ServerResponse[] = [];
    const server = await providerFixture((_request, response) => {
      held.push(response);
    });
    try {
      await addProvider(`${server.baseUrl}/v1`, [addedModel("gpt-6.3-astra")]);
      const id = "proxy:gpt-6.3-astra";
      const fromCatalog = {
        levels: ["low", "medium", "high", "xhigh", "max"],
        effort: "low",
      };
      assert.deepEqual(await requestModelReasoning("minimal", id), fromCatalog);
      assert.deepEqual(await requestModelReasoning("minimal", id), fromCatalog);
      while (!held.length) await delay(10);
      const failed = nextReport();
      held[0].destroy();
      await failed;
      assert.deepEqual(await requestModelReasoning("minimal", id), fromCatalog);
      await delay(100);
      assert.equal(listings(server), 1);
    } finally {
      await server.close();
    }
  },
);
