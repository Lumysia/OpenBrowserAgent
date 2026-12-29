import assert from "node:assert/strict";
import { test } from "node:test";
import { isLocalHost, providerHost } from "../src/shared/provider-host";
import type { ProviderConfig } from "../src/shared/types";

const at = (baseUrl: string, type: ProviderConfig["type"] = "openai") => ({
  type,
  baseUrl,
});

test("hosts on this device or the local network are local", () => {
  for (const host of [
    "localhost",
    "LOCALHOST",
    "app.localhost",
    "nas.local",
    "nas.local.",
    "127.0.0.1",
    "127.8.9.10",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.20",
    "169.254.1.1",
    "0.0.0.0",
    "::1",
    "[::1]",
    "::",
    "fd12:3456::1",
    "fc00::1",
    "fe80::1",
    "[fe80::1%25eth0]",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:c0a8:101",
  ])
    assert.equal(isLocalHost(host), true, host);
  for (const host of [
    "api.openai.com",
    "local",
    "localhost.example.com",
    "mylocal",
    "8.8.8.8",
    "172.15.0.1",
    "172.32.0.1",
    "192.169.0.1",
    "11.0.0.1",
    "128.0.0.1",
    "256.1.1.1",
    "2001:db8::1",
    "::ffff:808:808",
    "::2",
    "fec0::1",
    "1:2:3:4:5:6:7:8:9",
    "1::2::3",
  ])
    assert.equal(isLocalHost(host), false, host);
});

test("the host and whether it is local come from the base URL or the type's default", () => {
  const cases: Array<[ProviderConfig, boolean, string]> = [
    [at("https://api.openai.com/v1"), false, "api.openai.com"],
    [{ type: "openai" }, false, "api.openai.com"],
    [{ type: "anthropic" }, false, "api.anthropic.com"],
    [{ type: "gemini" }, false, "generativelanguage.googleapis.com"],
    [{ type: "ollama" }, true, "localhost:11434"],
    [at("http://localhost:11434", "ollama"), true, "localhost:11434"],
    [at("http://127.0.0.1:8080/v1"), true, "127.0.0.1:8080"],
    [at("http://[::1]:8080/v1"), true, "[::1]:8080"],
    [at("http://[2001:db8::1]:8080/v1"), false, "[2001:db8::1]:8080"],
    [at("http://192.168.0.2:1234/v1"), true, "192.168.0.2:1234"],
    [at("http://gpu-box.local:8000/v1"), true, "gpu-box.local:8000"],
    [at("https://API.Example.com:443/v1"), false, "api.example.com"],
    [at("https://api.example.com:8443/v1"), false, "api.example.com:8443"],
    [
      at("http://ollama.example.com:11434", "ollama"),
      false,
      "ollama.example.com:11434",
    ],
    [at("  https://proxy.example.com/v1  "), false, "proxy.example.com"],
  ];
  for (const [provider, local, host] of cases) {
    assert.deepEqual(providerHost(provider), { host, local }, provider.baseUrl);
  }
});
