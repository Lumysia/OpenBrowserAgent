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
    explain: {
      name: "Explain",
      description:
        "Explains selected text so that a non-expert understands it. Pinned to the smart bar by default.",
    },
    "improve-writing": {
      name: "Improve writing",
      description:
        "Improves the writing of selected text: clearer and more fluent, same meaning. Pinned to the smart bar for text fields.",
    },
    "fix-spelling": {
      name: "Fix spelling & grammar",
      description:
        "Fixes spelling, grammar and punctuation in selected text and changes nothing else. Pinned to the smart bar for text fields.",
    },
    summarize: {
      name: "Summarize",
      description:
        "Summarizes a page, a linked page or selected text. Pinned to the right-click menu.",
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
    signInRequired: "Your sign-in to this AI provider has expired.",
    syncKeysLocked:
      "Your API keys and sign-ins are synced but locked. Enter your sync passphrase in Settings → Sync.",
    teachUnscriptable: "This page can't be recorded.",
    tabRecording:
      "This tab is being recorded. Stop the recording before the agent works in it.",
    teachEmpty: "Nothing was recorded. Do the task on the page, then stop.",
    teachNoInstructions: "The model wrote no instructions. Try again.",
    teachGone: "This recording is no longer there.",
    teachTryTab: "The tab for the skill could not be opened.",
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
    runSteps: plural({ one: "{count} step", other: "{count} steps" }),
    runFailed: plural({
      one: "{count} didn't work",
      other: "{count} didn't work",
    }),
    tabTitles: {
      list: "Listed tabs",
      open: "Opened a tab",
      switch: "Switched tabs",
      close: "Closed tabs",
      navigate: "Went to a page",
      back: "Went back",
      forward: "Went forward",
      reload: "Reloaded the page",
      group: "Grouped tabs",
      ungroup: "Ungrouped tabs",
    },
    runSummary: {
      tabsOpen: plural({
        one: "opened {count} tab",
        other: "opened {count} tabs",
      }),
      tabsNavigate: plural({
        one: "went to {count} page",
        other: "went to {count} pages",
      }),
      tabsClose: plural({
        one: "closed {count} tab",
        other: "closed {count} tabs",
      }),
      tabs: plural({ one: "{count} tab action", other: "{count} tab actions" }),
      snapshot: plural({
        one: "scanned {count} page",
        other: "scanned {count} pages",
      }),
      find: plural({
        one: "ran {count} page search",
        other: "ran {count} page searches",
      }),
      readPages: plural({
        one: "read {count} page",
        other: "read {count} pages",
      }),
      readFiles: plural({
        one: "read {count} file",
        other: "read {count} files",
      }),
      extract: plural({
        one: "extracted {count} answer",
        other: "extracted {count} answers",
      }),
      act: plural({
        one: "{count} page action",
        other: "{count} page actions",
      }),
      editPage: plural({
        one: "made {count} page edit",
        other: "made {count} page edits",
      }),
      webSearch: plural({
        one: "ran {count} web search",
        other: "ran {count} web searches",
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
        one: "loaded {count} tool",
        other: "loaded {count} tools",
      }),
      downloads: plural({
        one: "handled {count} download",
        other: "handled {count} downloads",
      }),
      skills: plural({
        one: "used {count} skill",
        other: "used {count} skills",
      }),
      workspace: plural({
        one: "used {count} workspace file",
        other: "used {count} workspace files",
      }),
      chatHistory: plural({
        one: "looked up {count} chat",
        other: "looked up {count} chats",
      }),
      subAgent: plural({
        one: "ran {count} sub-agent",
        other: "ran {count} sub-agents",
      }),
      mcpServers: plural({
        one: "managed {count} MCP server",
        other: "managed {count} MCP servers",
      }),
      localCommand: plural({
        one: "ran {count} local command",
        other: "ran {count} local commands",
      }),
      localBridges: plural({
        one: "managed {count} execution bridge",
        other: "managed {count} execution bridges",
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
        one: "ran {count} code snippet",
        other: "ran {count} code snippets",
      }),
      devtools: plural({
        one: "ran {count} diagnostic",
        other: "ran {count} diagnostics",
      }),
      tasks: plural({
        one: "managed {count} task",
        other: "managed {count} tasks",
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
