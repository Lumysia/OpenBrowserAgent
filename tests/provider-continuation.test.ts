import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeContext } from "@earendil-works/pi-ai/utils/transcript";
import {
  createProviderStream,
  piModel,
  requestText,
} from "../src/background/pi-provider";
import { installChrome } from "./fake-chrome";
import {
  providerFixture,
  reply,
  type FixtureRequest,
} from "./provider-fixtures";

const ANTHROPIC_HOST = "https://api.anthropic.com";

function hasConfigurationUpdate({ body }: FixtureRequest) {
  return (
    Array.isArray(body.input) &&
    body.input.some(
      (item: { type?: string }) => item.type === "configuration_update",
    )
  );
}

test("Anthropic requests to Anthropic's own endpoint stay stateless", async () => {
  const fixture = await providerFixture((request, response) =>
    reply(response, request.protocol, { text: "OK" }),
  );
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const local = url.replace(ANTHROPIC_HOST, fixture.baseUrl);
    return realFetch(
      input instanceof Request ? new Request(local, input) : local,
      init,
    );
  };
  try {
    const config = {
      provider: "anthropic" as const,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: `${ANTHROPIC_HOST}/v1`,
    };
    assert.equal(piModel(config).baseUrl.startsWith(ANTHROPIC_HOST), true);
    for (const turn of [1, 2])
      await (
        await createProviderStream(config)(
          piModel(config),
          normalizeContext({
            messages: [{ role: "user", content: `Hi ${turn}`, timestamp: 0 }],
          }),
          { sessionId: "chat-1" },
        )
      ).result();
    assert.equal(fixture.requests.length, 2);
    for (const { body, headers } of fixture.requests) {
      assert.equal(body.thread, undefined);
      assert.doesNotMatch(String(headers["anthropic-beta"]), /message-threads/);
    }
  } finally {
    globalThis.fetch = realFetch;
    await fixture.close();
  }
});

test("a Responses endpoint that rejects the effort update falls back to a plain request, remembered", async () => {
  installChrome();
  const fixture = await providerFixture((request, response) =>
    hasConfigurationUpdate(request)
      ? response.writeHead(400, { "Content-Type": "application/json" }).end(
          JSON.stringify({
            error: {
              message:
                "Invalid value: 'configuration_update'. Supported values are: 'message', 'function_call'.",
            },
          }),
        )
      : reply(response, request.protocol, { text: "OK" }),
  );
  try {
    const model = {
      provider: "openai-responses" as const,
      apiKey: "fixture",
      modelName: "gpt-6.1-sol",
      baseUrl: `${fixture.baseUrl}/v1`,
      ref: { key: "gpt-6.1-sol", config: "1" },
    };
    const first = await requestText(
      model,
      { prompt: "Hi" },
      { reasoning: "high" },
    );
    assert.equal(first.text, "OK");
    assert.equal(fixture.requests.length, 2);
    assert.equal(hasConfigurationUpdate(fixture.requests[0]), true);
    assert.equal(hasConfigurationUpdate(fixture.requests[1]), false);
    await requestText(model, { prompt: "Hi" }, { reasoning: "high" });
    assert.equal(fixture.requests.length, 3);
    assert.equal(hasConfigurationUpdate(fixture.requests[2]), false);
  } finally {
    await fixture.close();
  }
});
