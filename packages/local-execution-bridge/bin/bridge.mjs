#!/usr/bin/env node
if (process.argv[2] === "mcp") await import("./runtime/mcp-server.mjs");
else await import("./runtime/native-host.mjs");
