import { plural } from "../plural";
import { contextMenuDeDE } from "./context-menu/de-DE";
import { providerConsentDeDE } from "./provider-consent/de-DE";
import { providerSignInDeDE } from "./provider-sign-in/de-DE";
import { displayDeDE } from "./display/de-DE";
import { pageTranslateDeDE } from "./page-translate/de-DE";
import { pageToolsDeDE } from "./page-tools/de-DE";
import { downloadsDeDE } from "./downloads/de-DE";
import { smartBarDeDE } from "./smart-bar/de-DE";
import { syncDeDE } from "./sync/de-DE";
import { themesDeDE } from "./themes/de-DE";
import { settingsDeDE } from "./settings/de-DE";
import { setupDeDE } from "./setup/de-DE";
import { tasksDeDE } from "./tasks/de-DE";
import { teachDeDE } from "./teach/de-DE";
import { localAgentsDeDE } from "./local-agents/de-DE";
import type { LocaleMessages } from "./en-US";

export const deDE: LocaleMessages = {
  app: {
    tagline: "Ihr KI-Agent im Browser",
    brandLine: "OpenBrowserAgent – {tagline}",
  },
  common: {
    add: "Hinzufügen",
    cancel: "Abbrechen",
    delete: "Löschen",
    save: "Speichern",
    saved: "Gespeichert",
    settings: "Einstellungen",
    plainText: "Text",
    errorDetail: "{message}: {detail}",
    copy: "Kopieren",
    copied: "Kopiert",
    edit: "Bearbeiten",
    help: "Hilfe",
    language: "Sprache",
    confirm: "Bestätigen",
    moreInfo: "Mehr Infos",
  },
  words: { newChat: "Neuer Chat", agent: "Browsen", ask: "Fragen stellen" },
  sidepanel: {
    addProvider: "KI-Anbieter hinzufügen",
    chatHistory: "Chatverlauf",
    backToChat: "Zurück zum Chat",
    exportChatOpenAi: "Chat als OpenAI-JSON exportieren",
    importChatOpenAi: "OpenAI-JSON-Chat importieren",
    clearAllChats: "Alle Chats löschen",
    chatLoading: "Chat wird geladen…",
    chatLoadFailed:
      "Dieser Chat konnte nicht geladen werden. Prüfen Sie die Sync-Verbindung und versuchen Sie es erneut.",
    retryLoadChat: "Erneut versuchen",
    chatUnavailable:
      "Die Nachrichten dieses Chats sind auf diesem Gerät nicht verfügbar.",
    exportChatFailed: "Dieser Chat konnte nicht exportiert werden.",
    noChatsYet: "Noch keine Chats",
    removeChat: "Chat entfernen",
    pinChat: "Chat anheften",
    unpinChat: "Chat nicht mehr anheften",
    subAgentChat: "Subagenten-Chat",
    subAgentBadge: "Sub",
    backToParentChat: "Zurück zum übergeordneten Chat",
    openSubAgentChat: "Subagenten-Chat öffnen",
    subAgentRunning: "Läuft",
    subAgentCompleted: "Abgeschlossen",
    questionSubmit: "Antworten senden",
    questionCustomPlaceholder: "Eigene Antwort eingeben…",
    questionNoAnswer: "Keine Antwort",
    questionUnanswered: "Frage nicht beantwortet",
    forkTitleSuffix: "Verzweigung",
    messageCount: plural({
      one: "{count} Nachricht",
      other: "{count} Nachrichten",
    }),
    relativeMinutesAgo: "vor {count} Min.",
    relativeHoursAgo: "vor {count} Std.",
    relativeDaysAgo: "vor {count} Tg.",
    whatDoYouWant: "Was möchten Sie tun?",
    emptyDescription:
      "Aufgaben automatisieren, suchen und den Browser steuern.",
    typingPhrases: [
      "Grübelt…",
      "Ermittelt…",
      "Entwirrt…",
      "Trianguliert…",
      "Bändigt…",
      "Destilliert…",
      "Beschwört…",
      "Tüftelt…",
      "Poliert…",
      "Klickt…",
    ],
    runInfo: {
      title: "Ausführungsinfo",
      currentTurn: "Aktuelle Runde",
      wholeChat: "Gesamter Chat",
      ttft: "TTFT",
      tps: "TPS",
      input: "Eingabe",
      outputTokens: "Ausgabe",
      cached: "Gecacht",
      cacheWrite: "Cache-Schreibzugriff",
      reasoning: "Reasoning",
      estimated: "ca.",
      tokenUnit: "tok.",
      perSecond: "{value}/s",
      modelCalls: "Modellaufrufe",
      largestRequest: "Größte Anfrage",
      cachedShare: "{percent} % der Eingabe aus dem Cache",
      uncached: "Nicht gecacht",
      unavailable: "Nicht verfügbar",
    },
    contextSummaryTitle: "Kontextzusammenfassung",
    contextSummaryDescription:
      "Älterer Gesprächskontext wurde für diese Anfrage komprimiert.",
    contextSummaryFailedTitle: "Kontextkomprimierung fehlgeschlagen",
    contextSummaryFailedDescription:
      "Älterer Kontext konnte nicht zusammengefasst werden; die Ausführung wird mit dem vollständigen Kontext fortgesetzt und es wird später erneut versucht.",
    willBeSentToAi: "Wird an die KI gesendet",
    willBeSentAsPageContext: "Wird als Seitenkontext gesendet",
    currentPage: "Aktuelle Seite",
    elementSelected: "Element ausgewählt",
    selectedText: "Ausgewählter Text",
    willBeSentWithMessage: "Wird mit Ihrer Nachricht gesendet",
    removeSelectedText: "Ausgewählten Text entfernen",
    addOpenTabs: "Offene Tabs hinzufügen…",
    addCurrentTab: "Aktuellen Tab hinzufügen",
    attachFiles: "Dateien anhängen",
    attachFilesHint: "Bilder oder lokale Dateien",
    removeAttachment: "Anhang entfernen",
    removeTab: "Tab entfernen",
    attachmentTooLarge: "Einige Dateien waren zu groß zum Anhängen: {names}",
    attachmentsUnsupportedRetry:
      "Das Modell konnte diese Anhänge nicht direkt verarbeiten und hat nur Text und Dateidetails erhalten.",
    attachmentOnlyMessage: "Bitte prüfen Sie die angehängten Dateien.",
    skillOnlyMessage: "Verwenden Sie den ausgewählten Skill.",
    noSkillsFound: "Keine passenden Skills",
    noTabsFound: "Keine passenden Tabs",
    approvalQuestion: "{name} zulassen?",
    approvalAllow: "Einmal zulassen",
    approvalDeny: "Nicht zulassen",
    mentionTab: "Tab erwähnen",
    fileMetadataOnly: "Nur Dateidetails",
    replaceUnavailableAttachments: "Nicht verfügbare Dateien ersetzen",
    replaceUnavailableAttachmentsDescription:
      "Wählen Sie Ersatzdateien aus oder senden Sie ohne sie erneut.",
    resendWithoutMissingFiles: "Ohne fehlende Dateien erneut senden",
    resendMessage: "Erneut senden",
    forkChat: "Chat verzweigen",
    toolRawData: "Rohdaten",
    runStop: {
      length: "Die Antwort wurde abgeschnitten: Ausgabelimit",
      aborted: "Gestoppt",
      error: "Die Antwort wurde durch einen Fehler beendet",
      continue: "Fortsetzen",
      continueMessage:
        "Bitte dort weitermachen, wo die Antwort abgebrochen ist.",
    },
    sourcesCount: plural({ other: "Quellen · {count}" }),
    linkNotOpened: "Vom Agenten nicht geöffnet",
    sourceSearchResult: "Suchergebnis",
    attachmentUnavailable: "Auf diesem Gerät nicht verfügbar",
    showMoreContext: plural({
      one: "{count} weiteres Element anzeigen",
      other: "{count} weitere Elemente anzeigen",
    }),
    allOpenTabs: "Alle geöffneten Tabs",
    selectElement: "Element auswählen",
    selectElementPrompt: "Element auswählen – Esc zum Abbrechen",
    selectModel: "Modell auswählen",
    reasoningEffort: "Reasoning-Aufwand",
    modelAndEffort: "Modell und Reasoning-Aufwand",
    reasoningEffortUnknown:
      "Für dieses Modell sind keine Stufen bekannt. Gib sie in den erweiterten Einstellungen des Modells an.",
    reasoningEffortDefault: "Standard",
    reasoningEffortMinimal: "Minimal",
    reasoningEffortLow: "Niedrig",
    reasoningEffortMedium: "Mittel",
    reasoningEffortHigh: "Hoch",
    reasoningEffortXhigh: "Sehr hoch",
    reasoningEffortMax: "Maximal",
    noModelsConfigured: "Keine Modelle konfiguriert",
    askDescription: "Fragen zu Webseiten stellen",
    send: "Senden",
    queueMessage: "Nachricht einreihen",
    queuedMessages: "Eingereihte Nachrichten",
    queuedMessagesDescription: plural({
      one: "{count} Nachricht wartet. Sie wird nach der aktuellen Antwort gesendet.",
      other:
        "{count} Nachrichten warten. Sie werden nach der aktuellen Antwort gesendet.",
    }),
    editingMessage: "Nachricht wird bearbeitet",
    editingMessageDescription:
      "Nur das Eingabefeld ist aktiv. Drücken Sie Esc oder „Abbrechen“, um die Bearbeitung zu beenden.",
    stop: "Stoppen",
    previousUserMessage: "Vorherige eigene Nachricht",
    nextUserMessage: "Nächste eigene Nachricht",
    error: "Fehler",
    generatedImage: "Generiertes Bild",
    capturedTabImage: "Tab-Screenshot",
    mermaidPreview: "Mermaid-Diagrammvorschau",
    tabFallbackTitle: "Tab {id}",
    mermaidRenderFailed:
      "Dieses Diagramm ließ sich nicht zeichnen – hier ist der Quelltext.",
    downloadMermaidSvg: "SVG herunterladen",
    downloadMermaidPng: "PNG herunterladen",
    loadImage: "Bild laden",
    openImage: "Bild öffnen",
    remoteImageNotLoaded:
      "Dieses Bild stammt von einer anderen Website. Es wird erst geladen, wenn Sie es auswählen.",
    footnotes: "Fußnoten",
    footnoteBackReference: "Zurück zu Verweis {label}",
    downloadGeneratedImage: "Bild herunterladen",
    downloadCapturedTabImage: "Screenshot herunterladen",
    copyImage: "Bild kopieren",
    copyPrompt: "Prompt kopieren",
    tool: {
      tabs: { running: "Tabs werden verwaltet", done: "Tabs verwaltet" },
      snapshot: {
        running: "Seitenstruktur wird gelesen",
        done: "Seitenstruktur gelesen",
      },
      find: { running: "Seite wird durchsucht", done: "Seite durchsucht" },
      read: { running: "Wird gelesen", done: "Gelesen" },
      extract: {
        running: "Antwort wird extrahiert",
        done: "Antwort extrahiert",
      },
      act: {
        running: "Interagiert mit der Seite",
        done: "Mit der Seite interagiert",
      },
      editPage: { running: "Seite wird bearbeitet", done: "Seite bearbeitet" },
      webSearch: { running: "Websuche läuft", done: "Websuche abgeschlossen" },
      screenshot: {
        running: "Screenshot wird erstellt",
        done: "Screenshot erstellt",
      },
      ask: { running: "Frage wird gestellt", done: "Frage beantwortet" },
      toolSearch: { running: "Tools werden geladen", done: "Tools geladen" },
      downloads: {
        running: "Downloads werden verwaltet",
        done: "Downloads verwaltet",
      },
      skills: {
        running: "Skills werden aktualisiert",
        done: "Skills aktualisiert",
      },
      workspace: {
        running: "Arbeitsbereich wird aktualisiert",
        done: "Arbeitsbereich aktualisiert",
      },
      chatHistory: {
        running: "Chatverlauf wird gelesen",
        done: "Chatverlauf gelesen",
      },
      subAgent: {
        running: "Subagent läuft",
        done: "Subagent abgeschlossen",
      },
      mcpServers: {
        running: "MCP-Server werden verwaltet",
        done: "MCP-Server verwaltet",
      },
      localCommand: {
        running: "Lokaler Befehl läuft",
        done: "Lokaler Befehl ausgeführt",
      },
      localBridges: {
        running: "Ausführungs-Bridges werden verwaltet",
        done: "Ausführungs-Bridges verwaltet",
      },
      generateImage: {
        running: "Bild wird generiert",
        done: "Bild generiert",
      },
      runCode: { running: "Code läuft", done: "Code ausgeführt" },
      runScript: { running: "Skript läuft", done: "Skript ausgeführt" },
      devtools: { running: "Diagnose läuft", done: "Diagnose abgeschlossen" },
    },
    clearAllChatsConfirm:
      "Alle Chats löschen, auch angeheftete? Das lässt sich nicht rückgängig machen.",
    clearAllChatsAction: "Alle Chats löschen",
  },
  options: {
    general: "Allgemein",
    generalDescription:
      "Passen Sie Darstellung, Sprache, Automatisierung und Kontextverhalten der Erweiterung an.",
    agents: "Agenten",
    agentsDescription:
      "Erstellen Sie Agentenprofile mit eigener Rolle, eigenem Verhalten und eigenem Arbeitsbereich.",
    defaultAgentSummary:
      "Steuert den Browser für Browsing, Suche und Automatisierung.",
    builtinAgentBadge:
      "Integriert · kein Arbeitsbereich/Gedächtnis · schreibgeschützt",
    newAgent: "Neuer Agent",
    importAgentZip: "Agentenarchiv importieren",
    downloadAgentZip: "Agentenarchiv herunterladen",
    importAgentPackageMissingManifest: "Im Agentenarchiv fehlt agent.json.",
    importAgentPackageInvalidManifest:
      "Das Agentenarchiv enthält eine ungültige agent.json.",
    agentName: "Agentenname",
    agentDescription: "Agentenbeschreibung",
    agentIcon: "Agentensymbol",
    agentIconLabels: {
      bot: "Bot",
      compass: "Kompass",
      search: "Suche",
      help: "Hilfe",
      languages: "Sprachen",
      sparkles: "Funkeln",
      globe: "Globus",
      bookOpen: "Buch",
      wrench: "Tools",
      fileText: "Dokument",
    },
    agentPrompt: "Anweisungen",
    agentPromptPlaceholder:
      "Wie sich dieser Agent verhalten soll, wofür er da ist und was er vermeiden soll.",
    agentModel: "Modell",
    agentTools: "Tools",
    agentToolsDescription:
      "Legen Sie fest, was dieser Agent tun darf. Bei „Fragen“ bestätigen Sie jede Nutzung.",
    agentCapabilityRows: {
      pagesAndWeb: {
        label: "Seiten lesen und im Web suchen",
        description:
          "Seiteninhalte lesen, durchsuchen und extrahieren, Screenshots machen, im Web suchen.",
      },
      browser: {
        label: "Browser bedienen",
        description:
          "Tabs verwalten, klicken, tippen, Seiten bearbeiten und Dateien speichern.",
      },
      skillsAndImages: {
        label: "Skills, Subagenten und Bilder",
        description:
          "Skills nutzen, an Subagenten delegieren und Bilder erstellen.",
      },
      connectedTools: {
        label: "Verbundene Tools",
        description: "Die Tools verbundener MCP-Server nutzen.",
      },
      localCommands: {
        label: "Befehle auf diesem Computer",
        description: "Befehle über eine lokale Ausführungsbrücke ausführen.",
      },
      manage: {
        label: "Chats, Aufgaben und Server",
        description:
          "Gespeicherte Chats durchsuchen, Aufgaben planen und MCP-Server hinzufügen.",
      },
    },
    agentCapabilityStates: {
      allow: "Erlauben",
      ask: "Fragen",
      off: "Aus",
      mixed: "Teilweise an",
    },
    builtinAgentToolsDescription:
      "Die Tools integrierter Agenten werden nur angezeigt und sind nicht bearbeitbar.",
    agentWorkspaceToggle: "Privater Arbeitsbereich",
    agentWorkspaceToggleDescription:
      "Dateien und Gedächtnis, die über Chats hinweg bleiben.",
    agentToolGroups: {
      pages: "Seiten lesen",
      browser: "Browser bedienen",
      web: "Websuche",
      images: "Bilder generieren",
      skills: "Skills",
      history: "Chatverlauf",
      subAgents: "Subagenten",
      mcp: "MCP-Tools",
      mcpServers: "MCP-Server",
      localExecution: "Lokale Befehle",
      scripts: "Seiten-JavaScript",
      devtools: "Entwicklerdiagnose",
      tasks: "Geplante Aufgaben",
    },
    agentToolGroupDescriptions: {
      pages: "Seitenstruktur, Suche, Lesen und Extrahieren; Screenshots.",
      browser:
        "Tabs verwalten, klicken, Text eingeben, Seiten bearbeiten, Dateien exportieren.",
      web: "Mit der Standardsuchmaschine im Web suchen.",
      images:
        "Bilder generieren und bearbeiten (wenn unter „KI-Anbieter“ aktiviert).",
      skills: "Aktivierte Skills nutzen, erstellen und verbessern.",
      history: "Gespeicherte Chats suchen, lesen und löschen.",
      subAgents: "Aufgaben an Agenten in eigenen Chats delegieren.",
      mcp: "Tools verbundener MCP-Server verwenden.",
      mcpServers: "MCP-Server hinzufügen, testen und löschen.",
      localExecution:
        "Befehle über eine Ausführungs-Bridge auf diesem Computer ausführen.",
      scripts: "Eigenes JavaScript in Seiten ausführen. Standardmäßig aus.",
      devtools:
        "Netzwerk- und Konsolenaufzeichnung, Netzwerkressourcen und Geräteemulation.",
      tasks:
        "Geplante Aufgaben und Beobachtungen von Seiten erstellen, ändern, ausführen, pausieren und löschen. Was der Agent einrichtet, wartet auf Ihr OK.",
    },
    deleteAgent: "Agent löschen",
    agentWorkspace: "Arbeitsbereich des Agenten",
    agentWorkspaceDescription:
      "Private Dateien dieses Agenten. MEMORY.md und USER.md sieht er immer, andere liest er bei Bedarf.",
    agentWorkspaceNewFile: "Neue Arbeitsbereichsdatei",
    agentWorkspaceSaveError: "Arbeitsbereich konnte nicht gespeichert werden",
    agentWorkspaceErrors: {
      pathRequired: "Geben Sie einen Dateipfad ein.",
      pathTooLong: "Ein Dateipfad darf höchstens {limit} Zeichen lang sein.",
      relativePath: "Ein Dateipfad darf keine Abschnitte . oder .. enthalten.",
      fileTooLarge: "Eine Datei darf höchstens {limit} Zeichen enthalten.",
      workspaceTooLarge:
        "Der Arbeitsbereich darf insgesamt höchstens {limit} Zeichen enthalten.",
      fileNotFound: "Diese Datei existiert nicht mehr.",
      findNotFound: "Der zu ersetzende Text wurde nicht gefunden.",
      workspaceNotFound:
        "Der Arbeitsbereich dieses Agenten existiert nicht mehr.",
      conflict:
        "Diese Datei wurde während der Bearbeitung geändert. Öffnen Sie sie erneut, um vor dem Speichern die aktuelle Version zu prüfen.",
    },
    agentWorkspaceNewFilePlaceholder: "NOTES.md",
    resetDefaultAgents: "Standard-Agenten zurücksetzen",
    resetDefaultAgentsDescription:
      "Stellt die integrierten Agenten wieder her und entfernt benutzerdefinierte Agenten samt Arbeitsbereichen.",
    sync: "Synchronisierung",
    providers: "KI-Anbieter",
    mcpServers: "MCP-Server",
    localExecutionBridges: "Lokale Ausführungs-Bridges",
    localExecutionBridgesDescription:
      "Agenten führen über eine Bridge Shell-Befehle auf diesem Computer oder einem entfernten Host aus.",
    localExecutionBridgesEmpty: "Noch keine Ausführungs-Bridges",
    newLocalExecutionBridge: "Neue Ausführungs-Bridge",
    localExecutionBridgeUntitled: "Ausführungs-Bridge",
    localExecutionBridgeName: "Name der Ausführungs-Bridge",
    localExecutionBridgeDescription: "Beschreibung",
    localExecutionBridgeHostName: "Name des Native-Messaging-Hosts",
    localExecutionBridgeHostAddress: "Adresse des Ausführungs-Hosts",
    localExecutionBridgeHostAddressPlaceholder:
      "Für lokal leer lassen oder eine Adresse eingeben, die Ihre Bridge versteht",
    localExecutionBridgeSecret: "Bridge-Geheimschlüssel",
    localExecutionBridgeRegenerateSecret: "Geheimschlüssel neu generieren",
    localExecutionBridgeKey: "Shell-Konfigurations-ID",
    localExecutionBridgeDefaultCwd: "Standard-Arbeitsverzeichnis",
    localExecutionBridgeTimeoutMs: "Standard-Zeitlimit (ms)",
    localExecutionBridgeSetup: "Auf diesem Computer einrichten",
    localExecutionBridgeSetupDescription:
      "Führen Sie diesen Befehl in einem Terminal auf diesem Computer aus (Node.js wird benötigt). Er installiert die Bridge für diese Erweiterung und gibt ihre Einstellungen aus.",
    localExecutionBridgeBrowser: "Browser",
    localExecutionBridgeInstallerOutput: "Ausgabe des Installers",
    localExecutionBridgeInstallerOutputPlaceholder:
      "Fügen Sie alles ein, was der Installer ausgegeben hat",
    localExecutionBridgeInstallerOutputInvalid:
      "Das ist nicht die Ausgabe des Installers: Sie braucht hostName und secret, die der Installer ausgibt.",
    localExecutionBridgeInstallerHint:
      "Die Bridge wird hinzugefügt (oder aktualisiert, wenn Sie den Installer erneut ausgeführt haben) und getestet. Sie können auch den Agenten bitten, sie einzurichten.",
    localExecutionBridgeAddFromOutput: "Hinzufügen und testen",
    localExecutionBridgeTest: "Bridge testen",
    localExecutionBridgeTesting: "Wird getestet…",
    localExecutionBridgeTestSuccess: "Bridge hat erfolgreich geantwortet.",
    localExecutionBridgeTestError: "Bridge-Test fehlgeschlagen",
    deleteLocalExecutionBridge: "Ausführungs-Bridge löschen",
    skills: "Skills",
    providerDescription:
      "Verbinden Sie OpenBrowserAgent mit Ihren bevorzugten KI-Anbietern über Ihren eigenen Schlüssel.",
    mcpServersDescription:
      "Konfigurieren Sie entfernte Streamable-HTTP-MCP-Server, die Agenten nutzen können.",
    mcpServersEmpty: "Noch keine MCP-Server",
    newMcpServer: "Neuer MCP-Server",
    mcpServerName: "Servername",
    mcpServerDescription: "Beschreibung",
    mcpServerUrl: "Endpunkt-URL",
    mcpServerUrlPlaceholder: "https://example.com/mcp",
    mcpServerHeaders: "Header (JSON)",
    mcpOmitOrigin: "Ohne Browser-Origin senden",
    mcpOmitOriginHint:
      "Aktivieren Sie dies, wenn der Server Anfragen aus Browsern ablehnt, etwa mit „Browser-origin requests are not allowed.“. Anfragen an diesen Server gehen dann ohne den Origin-Header, den der Browser hinzufügt.",
    mcpOmitOriginUnsupported:
      "Dieser Browser kann den Origin-Header nicht entfernen; ein Server, der Browser-Anfragen ablehnt, funktioniert hier nicht.",
    mcpServerEnabled: "Aktiviert",
    mcpEnableRequiresTest:
      "Testen Sie diesen MCP-Server, bevor Sie ihn aktivieren.",
    mcpEnableTooltipTested: plural({
      one: "Test bestanden. {count} Tool gefunden.",
      other: "Test bestanden. {count} Tools gefunden.",
    }),
    mcpImportJson: "MCP-JSON-Konfiguration einfügen",
    mcpImportButton: "MCP-JSON importieren",
    mcpImportSuccess: plural({
      one: "{count} MCP-Server importiert.",
      other: "{count} MCP-Server importiert.",
    }),
    mcpImportNone:
      "Keine entfernten HTTP-MCP-Server im eingefügten JSON gefunden.",
    mcpImportError: "MCP-Import fehlgeschlagen",
    mcpTestError: "Servertest fehlgeschlagen",
    mcpTestServer: "Server testen",
    mcpTesting: "Wird getestet…",
    mcpTestSuccess: plural({
      one: "{count} Tool gefunden.",
      other: "{count} Tools gefunden.",
    }),
    mcpTools: "Verfügbare Tools",
    deleteMcpServer: "MCP-Server löschen",
    resetDefaults: "Alle zurücksetzen",
    resetBuiltins: "Nur integrierte zurücksetzen",
    mcpPresets: "Empfohlene Server",
    mcpPresetsDescription:
      "Gehostete Suchserver, die ohne API-Schlüssel funktionieren. Jeder sendet Ihre Suchanfragen an seinen eigenen Dienst. Beim Hinzufügen wird der Server getestet und eingeschaltet, wenn der Test gelingt.",
    mcpPresetAdd: "Hinzufügen",
    selectModel: "Modell auswählen",
    selectModelDescription:
      "Wählen Sie das Haupt-Chatmodell. Agenten funktionieren am besten mit Modellen, die Tool-Aufrufe unterstützen.",
    imageModelDescription:
      "Wählen Sie ein Modell, damit der Agent Bilder erstellen und bearbeiten kann.",
    imageModelOff: "Aus",
    providerConnection: "Verbindung",
    providerConnectionHint: "Legen Sie Namen und API-Schlüssel fest.",
    providerName: "Name",
    deleteProvider: "KI-Anbieter löschen",
    apiKey: "API-Schlüssel",
    baseUrl: "Basis-URL",
    thinkingSwitch: "Denkschalter",
    thinkingSwitchHint:
      "Wie Smart Bar und Seitenübersetzung die Modelle hier bitten, nicht nachzudenken. „Automatisch“ wählt nach dem, was über Modell und Server bekannt ist.",
    thinkingSwitchAuto: "Automatisch",
    thinkingSwitchChatTemplate: "Chat-Vorlage (enable_thinking)",
    thinkingSwitchReasoningEffort: "Reasoning-Aufwand (reasoning_effort)",
    thinkingSwitchNone: "Nichts senden",
    models: "Modelle",
    modelHint: "Modelle abrufen und dann eines zum Hinzufügen auswählen",
    fetchModels: "Modelle abrufen",
    fetchingModels: "Modelle werden abgerufen",
    searchFetchedModels: "Abgerufene Modelle durchsuchen…",
    selectFetchedModel: "Abgerufenes Modell auswählen",
    noFetchedModelsMatch: "Keine abgerufenen Modelle passen",
    allFetchedModelsAdded:
      "Alle abgerufenen Modelle wurden bereits hinzugefügt",
    addSelected: "Auswahl hinzufügen",
    addCustomModelName: "Benutzerdefinierten Modellnamen hinzufügen",
    addCustom: "Benutzerdefiniert hinzufügen",
    testModel: "Testen",
    testingModel: "Wird getestet",
    testModelSuccess: "Modell hat erfolgreich geantwortet.",
    testModelError: "Modelltest fehlgeschlagen",
    fetchModelsError: "Modelle konnten nicht geladen werden",
    configuredModels: "Konfigurierte Modelle",
    modelDisplayName: "Anzeigename",
    modelContextLength: "Kontextlänge",
    modelContextLengthAuto: "Automatisch",
    modelContextLengthDescription:
      "Für dieses Modell verfügbare Tokens. Leer lassen, um den vom Anbieter gemeldeten Wert zu verwenden, falls vorhanden.",
    modelReasoningLevels: "Reasoning-Stufen",
    modelReasoningLevelsDescription:
      "Stufen, die dieses Modell akzeptiert. Ohne Auswahl gilt der Modellkatalog; Modelle, die er nicht kennt, bieten nur „Standard“.",
    noModelsAddedYet: "Noch keine Modelle hinzugefügt.",
    skillsDescription:
      "Erstellen Sie wiederverwendbare Browser-Skills, die Sie oder der Agent für eine Nachricht auswählen können.",
    newSkill: "Neuer Skill",
    importSkillZip: "Archiv importieren",
    importingSkillZip: "Wird importiert…",
    importSkillZipError: "Skill-Import fehlgeschlagen",
    importAgentError: "Agent-Import fehlgeschlagen",
    importSkillPackageMissingEntry:
      "SKILL.md wurde im importierten Archiv nicht gefunden.",
    untitledSkill: "Unbenannter Skill",
    title: "Titel",
    description: "Beschreibung",
    skillFiles: "Skill-Dateien",
    replaceFile: "Datei ersetzen",
    filePath: "Dateipfad",
    downloadFile: "Datei herunterladen",
    downloadSkillPackage: ".skill herunterladen",
    duplicateSkill: "Duplizieren",
    addFile: "Datei hinzufügen",
    uploadFile: "Datei hochladen",
    editFile: "Datei bearbeiten",
    saveFile: "Datei speichern",
    deleteFile: "Datei löschen",
    updatedAt: "Aktualisiert",
    skillCheck: {
      entry: { ok: "SKILL.md vorhanden", failed: "SKILL.md fehlt" },
      name: {
        ok: "Metadatenname verwendet Kebab-Case",
        failed: "Metadatenname muss Kebab-Case verwenden",
      },
      description: {
        ok: "Beschreibung vorhanden",
        failed: "Beschreibung fehlt",
      },
      size: {
        ok: "Größe liegt im Limit",
        failed:
          "Die Dateien eines Skills dürfen zusammen {max} Zeichen enthalten",
      },
    },
    deleteSkill: "Skill löschen",
    builtinSkillBadge: "Integriert",
    overrideSkillBadge: "Angepasster integrierter Skill",
    customizeSkill: "Anpassen",
    customizeSkillHint:
      "Integrierte Skills sind schreibgeschützt. Passen Sie einen an, um Ihre eigene Kopie zu bearbeiten.",
    revertSkillToBuiltin: "Auf integrierte Version zurücksetzen",
    viewFile: "Datei anzeigen",
    skillInvokeMode: "Verwendung",
    skillInvoke: {
      auto: {
        label: "Automatisch",
        hint: "Wird verwendet, wenn Ihre Anfrage passt",
      },
      manual: {
        label: "Manuell",
        hint: "Nur, wenn Sie ihn mit / oder + auswählen",
      },
      off: { label: "Aus", hint: "Wird nie verwendet" },
    },
    tooManyAutoSkills: "Viele Skills stehen auf Automatisch",
    tooManyAutoSkillsDescription:
      "Mehr als {limit} Skills stehen auf „Automatisch“, daher liest der Agent vor jeder Anfrage eine sehr lange Liste. Stellen Sie selten genutzte Skills auf „Manuell“ oder „Aus“.",
    languageDescription: "Wählen Sie die Sprache der Erweiterungsoberfläche.",
    colorScheme: "Farbschema",
    colorSchemeDescription:
      "Wählen Sie eine sanfte Akzentfarbe für Schaltflächen, Tabs und Hervorhebungen.",
    appearance: "Darstellung",
    appearanceDescription: "Hell, dunkel oder Systemeinstellung verwenden.",
    systemTheme: "System",
    lightTheme: "Hell",
    darkTheme: "Dunkel",
    syncSettingsDescription:
      "Halten Sie Ihre Einrichtung auf jedem Gerät gleich: Wählen Sie, wohin synchronisiert wird, und dann, was synchronisiert wird.",
    syncBackendBrowserSync:
      "Integrierte Synchronisierung über das Browserkonto",
    syncBackendWebDavSync: "WebDAV-Synchronisierung",
    syncBackendBrowserSyncHint:
      "Über das Konto, mit dem dieser Browser angemeldet ist.",
    syncBackendWebDavSyncHint:
      "Über einen WebDAV-Server Ihrer Wahl – er kann auch Chats und Dateien aufnehmen.",
    syncBackendWebDavUrl: "WebDAV-URL",
    syncBackendUsername: "Benutzername",
    syncBackendPassword: "Passwort oder App-Passwort",
    autoScroll: "Automatisch scrollen",
    autoScrollDescription:
      "Die neueste KI-Ausgabe während des Streamings automatisch sichtbar halten.",
    autoRetry: "Automatisch erneut versuchen",
    autoRetryDescription:
      "Einmal automatisch fortsetzen, wenn der Agent 30 Sekunden lang keine neue Ausgabe erzeugt.",
    maxToolSteps: "Maximale Tool-Schritte",
    maxToolStepsDescription:
      "Legt fest, wie viele Tool-Schritte der Agent ausführen darf. 0 deaktiviert Tool-Aufrufe.",
    workingBudget: "Arbeitskontext",
    workingBudgetDescription:
      "Wie viel der Agent beim Arbeiten im Blick behält, in tausend Tokens. Nähert sich der Chat dem Limit, wird ältere Tool-Ausgabe beiseitegelegt und der Chat zusammengefasst. Das Kontextfenster des Modells bleibt die Obergrenze.",
    helperModelDescription:
      "Für Hintergrundaufgaben wie Zusammenfassungen. Standardmäßig das Modell des Chats.",
    modelSameAsChat: "Wie das Chatmodell",
    debugDescription:
      "Entwicklertools zum Zurücksetzen von OpenBrowserAgent-Daten.",
    debugResetTitle: "OpenBrowserAgent-Daten löschen",
    debugResetDescription:
      "Löscht die unten ausgewählten OpenBrowserAgent-Daten endgültig. Dies kann nicht rückgängig gemacht werden.",
    debugResetConfirmLabel: "Geben Sie {phrase} zur Bestätigung ein.",
    debugResetConfirmPhrase: "RESET",
    debugResetScope: "Speicherort",
    debugResetScopeAll: "Lokal + Cloud",
    debugResetScopeLocal: "Nur lokal",
    debugResetScopeSync: "Nur Cloud",
    debugResetTargets: "Datentypen",
    debugResetTargetAll: "Alle",
    debugResetTargetSettings: "Einstellungen",
    debugResetTargetProviders: "KI-Anbieter",
    debugResetTargetAgents: "Agenten",
    debugResetTargetSkills: "Skills",
    debugResetTargetMcpServers: "MCP-Server",
    debugResetTargetLocalExecutionBridges: "Lokale Ausführungs-Bridges",
    debugResetTargetChats: "Chats",
    debugResetButton: "Alle App-Daten löschen",
    debugResetting: "Wird gelöscht…",
    debugResetSuccess: "OpenBrowserAgent-Daten wurden gelöscht.",
    debugResetError: "Daten konnten nicht gelöscht werden",
    debugToolsTitle: "Registrierte Tools",
    debugToolsDescription: "Tools des gewählten Agenten ({count}).",
    debugToolCore: "Immer geladen",
    debugToolOnDemand: "Bei Bedarf geladen",
    debugToolRequired: "Erforderliche Parameter",
    advanced: "Erweitert",
    apiStyle: "API-Art",
    apiStyleHint:
      "Behalten Sie Chat Completions bei, außer Ihr Dienst bietet nur die Responses-API.",
    deleteAgentWithWorkspace: "Mit Arbeitsbereich löschen",
  },
  smartBar: smartBarDeDE,
  contextMenu: contextMenuDeDE,
  downloads: downloadsDeDE,
  providerConsent: providerConsentDeDE,
  providerSignIn: providerSignInDeDE,
  sync: syncDeDE,
  themes: themesDeDE,
  display: displayDeDE,
  pageTranslate: pageTranslateDeDE,
  pageTools: pageToolsDeDE,
  settings: settingsDeDE,
  setup: setupDeDE,
  tasks: tasksDeDE,
  teach: teachDeDE,
  localAgents: localAgentsDeDE,
};
