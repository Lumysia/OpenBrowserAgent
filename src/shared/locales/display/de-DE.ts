import { plural } from "../../plural";
import type { DisplayMessages } from "./en-US";

export const displayDeDE: DisplayMessages = {
  counts: {
    models: plural({ one: "{count} Modell", other: "{count} Modelle" }),
    files: plural({ one: "{count} Datei", other: "{count} Dateien" }),
    characters: plural({ one: "{count} Zeichen", other: "{count} Zeichen" }),
  },
  providerTypes: {
    openai: "OpenAI (oder kompatibel)",
    "openai-responses": "OpenAI (Responses-API)",
    anthropic: "Anthropic (oder kompatibel)",
    gemini: "Google Gemini",
    ollama: "Ollama (lokal)",
  },
  mcpServerPresets: {
    exa: "Websuche und Extraktion von Webseiteninhalten.",
    parallel: "Websuche mit Auszügen und Abruf von Webseiten.",
    tinyfish: "Web- und Nachrichtensuche.",
    firecrawl:
      "Websuche, Auslesen von Webseiten und Dokumentanalyse. Niedriges kostenloses Anfragelimit.",
  },
  builtinSkills: {
    "fill-form": {
      name: "Formular ausfüllen",
      description:
        "Füllt Webformulare mit Ihren Angaben oder aus einer Datei aus, prüft jedes Feld und sendet nur ab, wenn Sie es sagen.",
    },
    "tidy-tabs": {
      name: "Tabs aufräumen",
      description:
        "Schließt doppelte Tabs, gruppiert zusammengehörige und findet Tabs, die Sie nicht mehr brauchen.",
    },
    "openbrowseragent-help": {
      name: "OpenBrowserAgent-Hilfe",
      description:
        "Beantwortet Fragen zur Nutzung und Einrichtung von OpenBrowserAgent.",
    },
    "skill-creator": {
      name: "Skill-Ersteller",
      description:
        "Erstellt, speichert oder verbessert Skills, zum Beispiel aus einer Aufgabe, die Sie gerade erledigt haben.",
    },
    "local-execution-bridge-setup": {
      name: "Lokale Ausführungs-Bridge einrichten",
      description:
        "Richtet eine lokale Ausführungs-Bridge ein, testet, aktualisiert oder entfernt sie, damit Agenten Befehle auf Ihrem Computer ausführen können.",
    },
    explain: {
      name: "Erklären",
      description:
        "Erklärt ausgewählten Text so, dass auch Laien ihn verstehen. Standardmäßig an die Smart Bar angeheftet.",
    },
    "improve-writing": {
      name: "Text verbessern",
      description:
        "Verbessert ausgewählten Text: klarer und flüssiger, mit gleicher Bedeutung. Für Textfelder an die Smart Bar angeheftet.",
    },
    "fix-spelling": {
      name: "Rechtschreibung & Grammatik korrigieren",
      description:
        "Korrigiert Rechtschreibung, Grammatik und Zeichensetzung im ausgewählten Text und ändert sonst nichts. Für Textfelder an die Smart Bar angeheftet.",
    },
    summarize: {
      name: "Zusammenfassen",
      description:
        "Fasst eine Seite, eine verlinkte Seite oder ausgewählten Text zusammen. An das Kontextmenü angeheftet.",
    },
  },
  errors: {
    noModel:
      "Es ist kein Modell eingerichtet. Fügen Sie unter „Einstellungen“ → „KI-Anbieter“ einen Anbieter hinzu.",
    noImageModel:
      "Es ist kein Bildmodell eingerichtet. Wählen Sie unter „Einstellungen“ → „KI-Anbieter“ eines aus.",
    baseUrlRequired: "Geben Sie eine Basis-URL ein.",
    bridgeNotFound: "Diese Ausführungs-Bridge gibt es nicht mehr.",
    bridgeHostRequired: "Geben Sie den Namen des Native-Messaging-Hosts ein.",
    bridgeTimeout: "Die Ausführungs-Bridge hat nicht rechtzeitig geantwortet.",
    signInRequired:
      "Melden Sie sich unter „Einstellungen“ → „KI-Anbieter“ erneut bei diesem KI-Anbieter an.",
    syncKeysLocked:
      "Ihre API-Schlüssel sind synchronisiert, aber gesperrt. Geben Sie Ihre Sync-Passphrase unter Einstellungen → Synchronisierung ein.",
    teachUnscriptable: "Diese Seite kann nicht aufgezeichnet werden.",
    tabRecording:
      "Dieser Tab wird gerade aufgezeichnet. Beenden Sie die Aufzeichnung, bevor der Agent darin arbeitet.",
    teachEmpty:
      "Es wurde nichts aufgezeichnet. Erledigen Sie die Aufgabe auf der Seite und beenden Sie dann die Aufzeichnung.",
    teachNoInstructions:
      "Das Modell hat keine Anweisungen geschrieben. Versuchen Sie es erneut.",
    teachGone: "Diese Aufzeichnung gibt es nicht mehr.",
    teachCheckTab: "Der Tab für die Prüfung konnte nicht geöffnet werden.",
    teachBusy:
      "Eine andere Aufzeichnung ist noch offen. Speichern oder verwerfen Sie sie zuerst.",
    teachTabBusy:
      "Der Agent arbeitet in diesem Tab. Warten Sie, bis er fertig ist, und zeichnen Sie dann auf.",
  },
  toolSteps: {
    failed: "Fehlgeschlagen",
    page: "Seite",
    tabs: plural({ one: "{count} Tab", other: "{count} Tabs" }),
    lines: plural({ one: "{count} Zeile", other: "{count} Zeilen" }),
    matchingLines: plural({
      one: "{count} passende Zeile",
      other: "{count} passende Zeilen",
    }),
    matchingLinesWithOccurrences: plural({
      one: "{count} passende Zeile ({occurrences})",
      other: "{count} passende Zeilen ({occurrences})",
    }),
    occurrences: plural({
      one: "{count} Vorkommen",
      other: "{count} Vorkommen",
    }),
    results: plural({ one: "{count} Ergebnis", other: "{count} Ergebnisse" }),
    items: plural({ one: "{count} Eintrag", other: "{count} Einträge" }),
    tools: plural({ one: "{count} Tool", other: "{count} Tools" }),
    filesSaved: plural({
      one: "{count} Datei gespeichert",
      other: "{count} Dateien gespeichert",
    }),
    editsApplied: plural({
      one: "{applied} von {count} Änderung übernommen",
      other: "{applied} von {count} Änderungen übernommen",
    }),
    actions: {
      open: "Geöffnet",
      switch: "Gewechselt zu",
      close: "Geschlossen",
      navigate: "Aufgerufen",
      back: "Zurückgegangen",
      forward: "Vorwärtsgegangen",
      reload: "Neu geladen",
      group: "Gruppiert",
      ungroup: "Gruppierung aufgehoben",
      list: "Aufgelistet",
      search: "Gesucht",
      read: "Gelesen",
      write: "Geschrieben",
      append: "Angehängt",
      replace: "Text ersetzt",
      delete: "Gelöscht",
      create: "Erstellt",
      patch: "Bearbeitet",
      add: "Hinzugefügt",
      update: "Aktualisiert",
      test: "Getestet",
      status: "Status abgefragt",
      resources: "Netzwerkressourcen aufgelistet",
      emulate: "Gerät emuliert",
      reset: "Emulation zurückgesetzt",
      capture: "Aufzeichnung gestartet",
      captured: "Aufzeichnung gelesen",
      request: "Anfrage gelesen",
      download: "Heruntergeladen",
      save: "Gespeichert",
      wait: "Auf Download gewartet",
      retry: "Erneut versucht",
      images: "Bilder gespeichert",
      run: "Ausgeführt",
      start: "Gestartet",
      cancel: "Abgebrochen",
      get: "Abgerufen",
      runNow: "Lauf gestartet",
      pause: "Pausiert",
      resume: "Fortgesetzt",
    },
    commandStates: {
      running: "Läuft",
      done: "Fertig",
      error: "Fehlgeschlagen",
      canceled: "Abgebrochen",
      missing: "Aufgabe nicht gefunden",
    },
    actStepSeparator: ", ",
    actSteps: {
      click: plural({
        one: "{count} Element angeklickt",
        other: "{count} Elemente angeklickt",
      }),
      type: plural({
        one: "{count} Feld ausgefüllt",
        other: "{count} Felder ausgefüllt",
      }),
      press: plural({
        one: "{count} Taste gedrückt",
        other: "{count} Tasten gedrückt",
      }),
      select: plural({
        one: "{count} Option ausgewählt",
        other: "{count} Optionen ausgewählt",
      }),
      hover: plural({
        one: "auf {count} Element gezeigt",
        other: "auf {count} Elemente gezeigt",
      }),
      scroll: plural({
        one: "{count}-mal gescrollt",
        other: "{count}-mal gescrollt",
      }),
      wait: plural({
        one: "{count}-mal gewartet",
        other: "{count}-mal gewartet",
      }),
      drag: plural({
        one: "{count} Element gezogen",
        other: "{count} Elemente gezogen",
      }),
      dialog: plural({
        one: "{count} Dialog beantwortet",
        other: "{count} Dialoge beantwortet",
      }),
      other: plural({
        one: "{count} weiteren Schritt ausgeführt",
        other: "{count} weitere Schritte ausgeführt",
      }),
    },
    runSteps: plural({ one: "{count} Schritt", other: "{count} Schritte" }),
    runFailed: plural({
      one: "{count} fehlgeschlagen",
      other: "{count} fehlgeschlagen",
    }),
    tabTitles: {
      list: "Tabs aufgelistet",
      open: "Tab geöffnet",
      switch: "Tab gewechselt",
      close: "Tabs geschlossen",
      navigate: "Seite aufgerufen",
      back: "Zurückgegangen",
      forward: "Vorwärtsgegangen",
      reload: "Seite neu geladen",
      group: "Tabs gruppiert",
      ungroup: "Gruppierung aufgehoben",
    },
    runSummary: {
      tabsOpen: plural({
        one: "{count} Tab geöffnet",
        other: "{count} Tabs geöffnet",
      }),
      tabsNavigate: plural({
        one: "{count} Seite aufgerufen",
        other: "{count} Seiten aufgerufen",
      }),
      tabsClose: plural({
        one: "{count} Tab geschlossen",
        other: "{count} Tabs geschlossen",
      }),
      tabs: plural({
        one: "{count} Tab-Aktion",
        other: "{count} Tab-Aktionen",
      }),
      snapshot: plural({
        one: "{count} Seite überblickt",
        other: "{count} Seiten überblickt",
      }),
      find: plural({
        one: "{count} Seitensuche",
        other: "{count} Seitensuchen",
      }),
      readPages: plural({
        one: "{count} Seite gelesen",
        other: "{count} Seiten gelesen",
      }),
      readFiles: plural({
        one: "{count} Datei gelesen",
        other: "{count} Dateien gelesen",
      }),
      extract: plural({
        one: "{count} Antwort extrahiert",
        other: "{count} Antworten extrahiert",
      }),
      act: plural({
        one: "{count} Seitenaktion",
        other: "{count} Seitenaktionen",
      }),
      editPage: plural({
        one: "{count} Seitenänderung",
        other: "{count} Seitenänderungen",
      }),
      webSearch: plural({
        one: "{count} Websuche",
        other: "{count} Websuchen",
      }),
      screenshot: plural({
        one: "{count} Screenshot",
        other: "{count} Screenshots",
      }),
      ask: plural({
        one: "{count} Frage gestellt",
        other: "{count} Fragen gestellt",
      }),
      toolSearch: plural({
        one: "{count} Tool geladen",
        other: "{count} Tools geladen",
      }),
      downloads: plural({
        one: "{count} Download bearbeitet",
        other: "{count} Downloads bearbeitet",
      }),
      skills: plural({
        one: "{count} Skill verwendet",
        other: "{count} Skills verwendet",
      }),
      workspace: plural({
        one: "{count} Arbeitsbereichsdatei verwendet",
        other: "{count} Arbeitsbereichsdateien verwendet",
      }),
      chatHistory: plural({
        one: "{count} Chat nachgeschlagen",
        other: "{count} Chats nachgeschlagen",
      }),
      subAgent: plural({
        one: "{count} Subagent ausgeführt",
        other: "{count} Subagenten ausgeführt",
      }),
      mcpServers: plural({
        one: "{count} MCP-Server verwaltet",
        other: "{count} MCP-Server verwaltet",
      }),
      localCommand: plural({
        one: "{count} lokaler Befehl ausgeführt",
        other: "{count} lokale Befehle ausgeführt",
      }),
      localBridges: plural({
        one: "{count} Ausführungs-Bridge verwaltet",
        other: "{count} Ausführungs-Bridges verwaltet",
      }),
      generateImage: plural({
        one: "{count} Bild generiert",
        other: "{count} Bilder generiert",
      }),
      runScript: plural({
        one: "{count} Skript ausgeführt",
        other: "{count} Skripte ausgeführt",
      }),
      runCode: plural({
        one: "{count} Codeblock ausgeführt",
        other: "{count} Codeblöcke ausgeführt",
      }),
      devtools: plural({ one: "{count} Diagnose", other: "{count} Diagnosen" }),
      tasks: plural({
        one: "{count} Aufgabe verwaltet",
        other: "{count} Aufgaben verwaltet",
      }),
      taskResult: plural({
        one: "{count} Ergebnis gemeldet",
        other: "{count} Ergebnisse gemeldet",
      }),
      skillCheck: plural({
        one: "{count} Prüfergebnis gemeldet",
        other: "{count} Prüfergebnisse gemeldet",
      }),
      other: plural({
        one: "{count} Tool aufgerufen",
        other: "{count} Tools aufgerufen",
      }),
    },
  },
};
