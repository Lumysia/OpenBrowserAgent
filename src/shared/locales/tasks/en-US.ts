import { plural } from "../../plural";

export const tasksEnUS = {
  title: "Tasks",
  untitled: "Untitled task",
  count: plural({ one: "{count} task", other: "{count} tasks" }),
  newTask: "New task",
  editTask: "Edit task",
  makeTask: "Make this a task",
  empty: "No tasks yet",
  emptyHint:
    "Have the agent do something later, on a schedule, or when a page changes.",
  kinds: {
    once: "Once",
    interval: "Repeat",
    daily: "Daily",
    weekly: "Weekly",
    watch: "Watch a page",
  },
  units: {
    minutes: plural({ one: "{count} minute", other: "{count} minutes" }),
    hours: plural({ one: "{count} hour", other: "{count} hours" }),
    days: plural({ one: "{count} day", other: "{count} days" }),
  },
  unitNames: {
    minutes: "minutes",
    hours: "hours",
    days: "days",
  },
  form: {
    title: "Title",
    prompt: "What to do",
    promptPlaceholder: "Check the news on this page and summarize what is new",
    watchPrompt: "Condition and what to report",
    watchPromptPlaceholder: "Tell me when the price drops below 50",
    kind: "When",
    at: "Date and time",
    every: "Every",
    unit: "Unit",
    time: "Time",
    days: "Days",
    url: "Page address",
    part: "Part of the page",
    partPage: "Main content",
    partElement: "Selected element",
    pickElement: "Pick on page",
    checkEvery: "Check every (minutes)",
    watchHint:
      "Each check reads the page without the model; the agent runs only when the watched text changed.",
    agent: "Agent",
    mayAct:
      "Runs can click, type and submit, as when you ask the agent in a chat.",
    looksOnly:
      "Runs only look: they read, search and report, and never click, type or change anything.",
    readOnly: "Only look in this task",
    device: "Runs on",
    thisDevice: "{name} (this device)",
    save: "Save task",
    invalidPrompt: "Say what the task should do.",
    invalidUrl: "Enter an http or https address.",
    invalidAt: "Pick a date and time.",
  },
  schedule: {
    unknown: "Schedule from a newer version",
    once: "Once, {time}",
    every: "Every {amount}",
    daily: "Daily at {time}",
    weekly: "{days} at {time}",
    watch: plural({
      one: "Watches {page} every {count} minute",
      other: "Watches {page} every {count} minutes",
    }),
  },
  status: {
    modelOutage: "Waiting for the AI provider",
    needsOk: "Needs your OK",
    unsupported: "Needs a newer version",
    running: "Running",
    paused: "Paused",
    pausedFailures: "Paused after repeated failures",
    needsUser: "Needs you",
    allPaused: "All tasks are paused",
    thisDevice: "Runs on this device",
    otherDevice: "Runs on {device}",
    deviceOffline: plural({
      other: "{device} hasn't been online for {count} days",
    }),
    done: "Done",
  },
  results: {
    reported: "Reported",
    nothing: "Nothing new",
    met: "Condition met",
    notMet: "Condition not met",
    unchanged: "No change",
    answered: "Answered",
    needsUser: "Needs you",
    failed: "Failed",
  },
  lastRun: "Last run {time}",
  nextRun: "Next run {time}",
  actions: {
    runNow: "Run now",
    pause: "Pause",
    resume: "Resume",
    edit: "Edit",
    delete: "Delete task",
    deleteConfirm: "Delete this task? Its past results stay in chat history.",
    openResult: "Open result",
    moveHere: "Move to this device",
  },
  notify: {
    modelOutage: "Tasks skip their runs until it works again; none are paused.",
    modelUnreachable: "The AI provider can't be used right now.",
    needsOk:
      "It does not run on this device until you allow it in the task list.",
    titlePrefix: {
      modelOutage: "Tasks are waiting for the AI provider",
      needsOk: "Task needs your OK",
      result: "Task result",
      met: "Watch",
      needsUser: "Task needs you",
      paused: "Task paused",
    },
    finished: "The task finished. Open it to see the result.",
    conditionMet: "The watched condition is met.",
    needsUser: "The task needs your answer to go on.",
    paused: "The task failed several times in a row and is paused.",
  },
  approval: {
    allow: "Allow",
    discard: "Discard",
  },
  settings: {
    title: "Scheduled tasks",
    description:
      "Tasks and watches run in the background while the browser is open.",
    pauseAll: "Pause all tasks",
    pauseAllDescription:
      "No scheduled task or watch runs until you turn this off, on every device.",
    notificationsUnavailable:
      "This browser has no system notifications: results show on the toolbar button and in the task list.",
  },
  tool: {
    tasks: { running: "Managing tasks", done: "Managed tasks" },
    taskResult: {
      running: "Reporting the outcome",
      done: "Reported the outcome",
    },
  },
};

export type TasksLocaleMessages = typeof tasksEnUS;
