import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import {
  notificationId,
  parseNotificationId,
  setupTaskNotificationClicks,
} from "../src/background/tasks/notify";
import { runTask } from "../src/background/tasks/scheduler";
import { eventListeners } from "./fake-chrome";
import { schedulerEnv, settle } from "./task-scheduler-env";

afterEach(() => mock.restoreAll());

test("a notification id carries its purpose, the task, the chat and the window", () => {
  assert.deepEqual(parseNotificationId(notificationId("result", "t", "c", 7)), {
    notice: "result",
    taskId: "t",
    chatId: "c",
    windowId: 7,
  });
  assert.deepEqual(parseNotificationId(notificationId("needsOk", "t")), {
    notice: "needsOk",
    taskId: "t",
    chatId: undefined,
    windowId: undefined,
  });
  assert.notEqual(
    notificationId("needsOk", "t", undefined, 1),
    notificationId("modelOutage", "t", undefined, 1),
  );
  assert.equal(parseNotificationId("other:1"), undefined);
});

test("a click after the worker restarted opens the panel in the notification's window", async () => {
  const env = await schedulerEnv();
  await runTask("t1", { manual: true });
  assert.equal(env.notifications.length, 1);
  const [shown] = env.notifications;
  assert.equal(parseNotificationId(shown.id)?.windowId, 1);
  const opened: Array<number | undefined> = [];
  Object.assign(chrome, {
    sidePanel: {
      open: async ({ windowId }: { windowId?: number }) =>
        void opened.push(windowId),
    },
    windows: {
      WINDOW_ID_NONE: -1,
      getLastFocused: () => new Promise(() => {}),
      onFocusChanged: eventListeners(),
    },
  });
  setupTaskNotificationClicks();
  env.onClicked.emit(shown.id);
  await settle();
  assert.deepEqual(opened, [1]);
});
