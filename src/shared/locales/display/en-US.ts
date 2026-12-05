import { plural } from "../../plural";

export const displayEnUS = {
  counts: {
    models: plural({ one: "{count} model", other: "{count} models" }),
    files: plural({ one: "{count} file", other: "{count} files" }),
    characters: plural({
      one: "{count} character",
      other: "{count} characters",
    }),
  },
  providerTypes: {
    openai: "OpenAI (or compatible)",
    "openai-responses": "OpenAI (Responses API)",
    anthropic: "Anthropic (or compatible)",
    gemini: "Google Gemini",
    ollama: "Ollama (local)",
  },
  mcpServerPresets: {
    exa: "Web search and webpage content extraction.",
    parallel: "Web search with excerpts, and webpage fetching.",
    tinyfish: "Web and news search.",
    firecrawl:
      "Web search, webpage scraping and document parsing. Low free rate limit.",
  },
  builtinSkills: {
    "fill-form": {
      name: "Fill form",
      description:
        "Fills in web forms from details you give or a file, checks every field, and submits only when you say so.",
    },
    "tidy-tabs": {
      name: "Tidy tabs",
      description:
        "Closes duplicate tabs, groups related ones, and finds tabs you no longer need.",
    },
    "openbrowseragent-help": {
      name: "OpenBrowserAgent help",
      description:
        "Answers questions about using and setting up OpenBrowserAgent.",
    },
    "skill-creator": {
      name: "Skill creator",
      description:
        "Creates, saves, or improves skills, for example from a task you just did.",
    },
    "local-execution-bridge-setup": {
      name: "Local execution bridge setup",
      description:
        "Sets up, tests, updates, or removes a local execution bridge so agents can run commands on your computer.",
    },
  },
  errors: {
    noModel: "No model is set up. Add a provider in Settings → AI providers.",
    noImageModel:
      "No image model is set up. Choose one in Settings → AI providers.",
    baseUrlRequired: "Enter a base URL.",
    bridgeNotFound: "This execution bridge no longer exists.",
    bridgeHostRequired: "Enter the native messaging host name.",
    bridgeTimeout: "The execution bridge didn’t answer in time.",
    syncKeysLocked:
      "Your API keys are synced but locked. Enter your sync passphrase in Settings → Sync.",
    teachUnscriptable: "This page can't be recorded.",
    tabRecording:
      "This tab is being recorded. Stop the recording before the agent works in it.",
    teachEmpty: "Nothing was recorded. Do the task on the page, then stop.",
    teachNoInstructions: "The model wrote no instructions. Try again.",
    teachGone: "This recording is no longer there.",
    teachCheckTab: "The tab for the check could not be opened.",
    teachBusy: "Another recording is open. Save or discard it first.",
    teachTabBusy:
      "The agent is working in this tab. Wait until it is done, then record.",
  },
  toolSteps: {
    failed: "Failed",
    page: "Page",
    tabs: plural({ one: "{count} tab", other: "{count} tabs" }),
    lines: plural({ one: "{count} line", other: "{count} lines" }),
    matchingLines: plural({
      one: "{count} matching line",
      other: "{count} matching lines",
    }),
    matchingLinesWithOccurrences: plural({
      one: "{count} matching line ({occurrences})",
      other: "{count} matching lines ({occurrences})",
    }),
    occurrences: plural({
      one: "{count} occurrence",
      other: "{count} occurrences",
    }),
    results: plural({ one: "{count} result", other: "{count} results" }),
    items: plural({ one: "{count} item", other: "{count} items" }),
    tools: plural({ one: "{count} tool", other: "{count} tools" }),
    filesSaved: plural({
      one: "{count} file saved",
      other: "{count} files saved",
    }),
    editsApplied: plural({
      one: "{applied} of {count} edit applied",
      other: "{applied} of {count} edits applied",
    }),
    actions: {
      open: "Opened",
      switch: "Switched to",
      close: "Closed",
      navigate: "Navigated",
      back: "Went back",
      forward: "Went forward",
      reload: "Reloaded",
      group: "Grouped",
      ungroup: "Ungrouped",
      list: "Listed",
      search: "Searched",
      read: "Read",
      write: "Wrote",
      append: "Appended",
      replace: "Replaced text",
      delete: "Deleted",
      create: "Created",
      patch: "Edited",
      add: "Added",
      update: "Updated",
      test: "Tested",
      status: "Checked status",
      resources: "Listed network resources",
      emulate: "Emulated a device",
      reset: "Reset emulation",
      capture: "Started recording",
      captured: "Read the recording",
      request: "Read a request",
      download: "Downloaded",
      save: "Saved",
      wait: "Waited for a download",
      retry: "Retried",
      images: "Saved images",
      run: "Ran",
      start: "Started",
      cancel: "Canceled",
      get: "Looked up",
      runNow: "Started a run",
      pause: "Paused",
      resume: "Resumed",
    },
    commandStates: {
      running: "Running",
      done: "Finished",
      error: "Failed",
      canceled: "Canceled",
      missing: "Task not found",
    },
    actStepSeparator: ", ",
    actSteps: {
      click: plural({
        one: "clicked {count} element",
        other: "clicked {count} elements",
      }),
      type: plural({
        one: "typed in {count} field",
        other: "typed in {count} fields",
      }),
      press: plural({
        one: "pressed {count} key",
        other: "pressed {count} keys",
      }),
      select: plural({
        one: "selected {count} option",
        other: "selected {count} options",
      }),
      hover: plural({
        one: "hovered over {count} element",
        other: "hovered over {count} elements",
      }),
      scroll: plural({
        one: "scrolled {count} time",
        other: "scrolled {count} times",
      }),
      wait: plural({
        one: "waited {count} time",
        other: "waited {count} times",
      }),
      drag: plural({
        one: "dragged {count} element",
        other: "dragged {count} elements",
      }),
      dialog: plural({
        one: "answered {count} dialog",
        other: "answered {count} dialogs",
      }),
      other: plural({
        one: "ran {count} other step",
        other: "ran {count} other steps",
      }),
    },
    runFailed: plural({ one: "{count} failed", other: "{count} failed" }),
    runSummary: {
      tabs: plural({
        one: "managed tabs {count} time",
        other: "managed tabs {count} times",
      }),
      snapshot: plural({
        one: "read the page structure {count} time",
        other: "read the page structure {count} times",
      }),
      find: plural({
        one: "searched a page {count} time",
        other: "searched pages {count} times",
      }),
      read: plural({
        one: "read {count} source",
        other: "read {count} sources",
      }),
      extract: plural({
        one: "extracted {count} answer",
        other: "extracted {count} answers",
      }),
      act: plural({
        one: "acted on the page {count} time",
        other: "acted on the page {count} times",
      }),
      editPage: plural({
        one: "edited the page {count} time",
        other: "edited the page {count} times",
      }),
      webSearch: plural({
        one: "searched the web {count} time",
        other: "searched the web {count} times",
      }),
      screenshot: plural({
        one: "took {count} screenshot",
        other: "took {count} screenshots",
      }),
      ask: plural({
        one: "asked {count} question",
        other: "asked {count} questions",
      }),
      toolSearch: plural({
        one: "loaded tools {count} time",
        other: "loaded tools {count} times",
      }),
      downloads: plural({
        one: "managed downloads {count} time",
        other: "managed downloads {count} times",
      }),
      skills: plural({
        one: "used skills {count} time",
        other: "used skills {count} times",
      }),
      workspace: plural({
        one: "used the workspace {count} time",
        other: "used the workspace {count} times",
      }),
      chatHistory: plural({
        one: "read chat history {count} time",
        other: "read chat history {count} times",
      }),
      subAgent: plural({
        one: "ran {count} sub-agent",
        other: "ran {count} sub-agents",
      }),
      mcpServers: plural({
        one: "managed MCP servers {count} time",
        other: "managed MCP servers {count} times",
      }),
      localCommand: plural({
        one: "ran {count} local command",
        other: "ran {count} local commands",
      }),
      localBridges: plural({
        one: "managed execution bridges {count} time",
        other: "managed execution bridges {count} times",
      }),
      generateImage: plural({
        one: "generated {count} image",
        other: "generated {count} images",
      }),
      runScript: plural({
        one: "ran {count} script",
        other: "ran {count} scripts",
      }),
      runCode: plural({
        one: "ran code {count} time",
        other: "ran code {count} times",
      }),
      devtools: plural({
        one: "ran diagnostics {count} time",
        other: "ran diagnostics {count} times",
      }),
      tasks: plural({
        one: "managed tasks {count} time",
        other: "managed tasks {count} times",
      }),
      taskResult: plural({
        one: "reported {count} outcome",
        other: "reported {count} outcomes",
      }),
      skillCheck: plural({
        one: "reported {count} check",
        other: "reported {count} checks",
      }),
      other: plural({
        one: "called {count} tool",
        other: "called {count} tools",
      }),
    },
  },
};

export type DisplayMessages = typeof displayEnUS;
