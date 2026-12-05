import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsDeDE: LocalAgentsLocaleMessages = {
  title: "Lokale Agents",
  description:
    "Coding-Agents auf diesem Computer, etwa Claude Code oder Codex, dürfen diesen Browser mit Ihren Tabs und Anmeldungen verwenden. Jeder erscheint als eigener Chat, mit Stopp.",
  checking: "Connector wird gesucht…",
  connectorTitle: "Connector installieren",
  connectorMissing:
    "Führen Sie dies einmal in einem Terminal aus. Diese Seite macht danach von selbst weiter.",
  connectorOutdated:
    "Der Connector auf diesem Computer ist zu alt für lokale Agents. Führen Sie dies in einem Terminal aus, um ihn zu aktualisieren.",
  connected: "Verbunden",
  driving: "Verwendet den Browser",
  notFound: "Auf diesem Computer nicht gefunden",
  notFoundHint: (agent: string) =>
    `Installieren Sie zuerst ${agent} und kommen Sie dann zurück.`,
  connect: "Verbinden",
  connecting: "Wird verbunden…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent fügt sich ${agent} mit diesem Befehl hinzu:`,
  restartHint: (agent: string) =>
    `Starten Sie eine neue ${agent}-Sitzung, um diesen Browser zu verwenden.`,
  connectFailed: (agent: string) => `${agent} konnte nicht verbunden werden`,
  access: "Zugriff",
  canAct: "Darf handeln",
  readOnly: "Nur lesen",
  accessDescription:
    "Mit „Nur lesen“ kann der Agent Seiten ansehen, aber nicht klicken, tippen oder sie ändern.",
  disconnect: "Trennen",
  leftover: (agent: string) =>
    `${agent} behält einen ungenutzten Eintrag „openbrowseragent“ in seinen Einstellungen. Er kann sich nicht mehr verbinden; entfernen Sie ihn dort, wenn Sie möchten.`,
  stop: "Stopp",
  chatRunning:
    "Ein lokaler Agent verwendet den Browser. Seine Schritte erscheinen hier.",
  chatEnded:
    "Ein lokaler Agent hat in diesem Chat den Browser verwendet. Er kann hier nicht fortgesetzt werden.",
};
