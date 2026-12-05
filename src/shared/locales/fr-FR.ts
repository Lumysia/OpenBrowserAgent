import { plural } from "../plural";
import { contextMenuFrFR } from "./context-menu/fr-FR";
import { providerConsentFrFR } from "./provider-consent/fr-FR";
import { providerSignInFrFR } from "./provider-sign-in/fr-FR";
import { displayFrFR } from "./display/fr-FR";
import { pageTranslateFrFR } from "./page-translate/fr-FR";
import { pageToolsFrFR } from "./page-tools/fr-FR";
import { downloadsFrFR } from "./downloads/fr-FR";
import { smartBarFrFR } from "./smart-bar/fr-FR";
import { syncFrFR } from "./sync/fr-FR";
import { themesFrFR } from "./themes/fr-FR";
import { settingsFrFR } from "./settings/fr-FR";
import { setupFrFR } from "./setup/fr-FR";
import { tasksFrFR } from "./tasks/fr-FR";
import { teachFrFR } from "./teach/fr-FR";
import { localAgentsFrFR } from "./local-agents/fr-FR";
import type { LocaleMessages } from "./en-US";

export const frFR: LocaleMessages = {
  app: {
    tagline: "Votre agent IA dans le navigateur",
    brandLine: "OpenBrowserAgent – {tagline}",
  },
  common: {
    add: "Ajouter",
    cancel: "Annuler",
    delete: "Supprimer",
    save: "Enregistrer",
    saved: "Enregistré",
    settings: "Paramètres",
    plainText: "Texte",
    errorDetail: "{message} : {detail}",
    copy: "Copier",
    copied: "Copié",
    edit: "Modifier",
    help: "Aide",
    language: "Langue",
    confirm: "Confirmer",
    moreInfo: "Plus d’infos",
  },
  words: { newChat: "Nouvelle discussion", agent: "Naviguer", ask: "Demander" },
  sidepanel: {
    addProvider: "Ajouter un fournisseur d’IA",
    chatHistory: "Historique des discussions",
    backToChat: "Retour à la discussion",
    exportChatOpenAi: "Exporter la discussion en JSON OpenAI",
    importChatOpenAi: "Importer une discussion JSON OpenAI",
    clearAllChats: "Effacer toutes les discussions",
    chatLoading: "Chargement de la discussion…",
    chatLoadFailed:
      "Impossible de charger cette discussion. Vérifiez la connexion de synchronisation et réessayez.",
    retryLoadChat: "Réessayer",
    chatUnavailable:
      "Les messages de cette discussion ne sont pas disponibles sur cet appareil.",
    exportChatFailed: "Impossible d’exporter cette discussion.",
    noChatsYet: "Aucune discussion",
    removeChat: "Supprimer la discussion",
    pinChat: "Épingler la discussion",
    unpinChat: "Désépingler la discussion",
    subAgentChat: "Discussion de sous-agent",
    subAgentBadge: "Sous-agent",
    backToParentChat: "Retour à la discussion parente",
    openSubAgentChat: "Ouvrir la discussion du sous-agent",
    subAgentRunning: "En cours",
    subAgentCompleted: "Terminé",
    questionSubmit: "Envoyer les réponses",
    questionCustomPlaceholder: "Saisissez votre propre réponse…",
    questionNoAnswer: "Aucune réponse",
    questionUnanswered: "Question sans réponse",
    forkTitleSuffix: "Branche",
    messageCount: plural({
      one: "{count} message",
      other: "{count} messages",
    }),
    relativeMinutesAgo: "il y a {count} min",
    relativeHoursAgo: "il y a {count} h",
    relativeDaysAgo: "il y a {count} j",
    whatDoYouWant: "Que voulez-vous faire ?",
    emptyDescription:
      "Automatisez des tâches, faites des recherches et contrôlez votre navigateur.",
    typingPhrases: [
      "Cogite…",
      "Fouille…",
      "Démêle…",
      "Recoupe…",
      "Jongle…",
      "Distille…",
      "Invoque…",
      "Bricole…",
      "Peaufine…",
      "Clique…",
    ],
    runInfo: {
      title: "Infos d’exécution",
      currentTurn: "Tour actuel",
      wholeChat: "Discussion entière",
      ttft: "TTFT",
      tps: "TPS",
      input: "Entrée",
      outputTokens: "Sortie",
      cached: "En cache",
      cacheWrite: "Écriture cache",
      reasoning: "Raisonnement",
      estimated: "env.",
      tokenUnit: "tok.",
      perSecond: "{value}/s",
      modelCalls: "Appels au modèle",
      largestRequest: "Plus grande requête",
      cachedShare: "{percent} % de l’entrée depuis le cache",
      uncached: "Hors cache",
      unavailable: "Indisponible",
    },
    contextSummaryTitle: "Résumé du contexte",
    contextSummaryDescription:
      "L’ancien contexte de conversation a été compacté pour cette requête.",
    contextSummaryFailedTitle: "Échec du compactage du contexte",
    contextSummaryFailedDescription:
      "L’ancien contexte n’a pas pu être résumé ; l’exécution continue avec le contexte complet et réessaiera plus tard.",
    willBeSentToAi: "Sera envoyé à l’IA",
    willBeSentAsPageContext: "Sera envoyé comme contexte de page",
    currentPage: "Page actuelle",
    elementSelected: "Élément sélectionné",
    selectedText: "Texte sélectionné",
    willBeSentWithMessage: "Sera envoyé avec votre message",
    removeSelectedText: "Retirer le texte sélectionné",
    addOpenTabs: "Ajouter des onglets ouverts…",
    addCurrentTab: "Ajouter l’onglet actuel",
    attachFiles: "Joindre des fichiers",
    attachFilesHint: "Images ou fichiers locaux",
    removeAttachment: "Retirer la pièce jointe",
    removeTab: "Retirer l’onglet",
    attachmentTooLarge:
      "Certains fichiers étaient trop volumineux pour être joints : {names}",
    attachmentsUnsupportedRetry:
      "Le modèle n’a pas pu prendre ces pièces jointes directement : il n’a reçu que le texte et les détails des fichiers.",
    attachmentOnlyMessage: "Veuillez examiner les fichiers joints.",
    skillOnlyMessage: "Utilisez la compétence sélectionnée.",
    noSkillsFound: "Aucune compétence correspondante",
    noTabsFound: "Aucun onglet correspondant",
    approvalQuestion: "Autoriser {name} ?",
    approvalAllow: "Autoriser une fois",
    approvalDeny: "Ne pas autoriser",
    mentionTab: "Mentionner un onglet",
    fileMetadataOnly: "Détails du fichier uniquement",
    replaceUnavailableAttachments: "Remplacer les fichiers indisponibles",
    replaceUnavailableAttachmentsDescription:
      "Choisissez des fichiers de remplacement ou renvoyez sans eux.",
    resendWithoutMissingFiles: "Renvoyer sans les fichiers manquants",
    resendMessage: "Renvoyer",
    forkChat: "Créer une branche de la discussion",
    toolRawData: "Données brutes",
    runStop: {
      length: "La réponse a été coupée : limite de sortie",
      aborted: "Arrêtée",
      error: "La réponse s’est terminée par une erreur",
      continue: "Continuer",
      continueMessage: "Veuillez reprendre là où la réponse s’est arrêtée.",
    },
    sourcesCount: plural({ other: "Sources · {count}" }),
    linkNotOpened: "Page non ouverte par l’agent",
    sourceSearchResult: "Résultat de recherche",
    attachmentUnavailable: "Indisponible sur cet appareil",
    showMoreContext: plural({
      one: "Afficher {count} élément de plus",
      other: "Afficher {count} éléments de plus",
    }),
    allOpenTabs: "Tous les onglets ouverts",
    selectElement: "Sélectionner un élément",
    selectElementPrompt: "Sélectionnez un élément – Échap pour annuler",
    selectModel: "Sélectionner un modèle",
    reasoningEffort: "Effort de raisonnement",
    modelAndEffort: "Modèle et effort de raisonnement",
    reasoningEffortUnknown:
      "Niveaux inconnus pour ce modèle. Indiquez-les dans les paramètres avancés du modèle.",
    reasoningEffortDefault: "Par défaut",
    reasoningEffortMinimal: "Minimal",
    reasoningEffortLow: "Faible",
    reasoningEffortMedium: "Moyen",
    reasoningEffortHigh: "Élevé",
    reasoningEffortXhigh: "Très élevé",
    reasoningEffortMax: "Maximal",
    noModelsConfigured: "Aucun modèle configuré",
    askDescription: "Poser des questions sur les pages web",
    send: "Envoyer",
    queueMessage: "Mettre en file d’attente",
    queuedMessages: "Messages en file d’attente",
    queuedMessagesDescription: plural({
      one: "{count} message en attente. Il sera envoyé après la réponse en cours.",
      other:
        "{count} messages en attente. Ils seront envoyés après la réponse en cours.",
    }),
    editingMessage: "Modification du message",
    editingMessageDescription:
      "Seule la zone de saisie est active. Appuyez sur Échap ou Annuler pour arrêter la modification.",
    stop: "Arrêter",
    previousUserMessage: "Votre message précédent",
    nextUserMessage: "Votre message suivant",
    error: "Erreur",
    generatedImage: "Image générée",
    capturedTabImage: "Capture d’écran de l’onglet",
    mermaidPreview: "Aperçu du diagramme Mermaid",
    tabFallbackTitle: "Onglet {id}",
    mermaidRenderFailed:
      "Impossible de dessiner ce diagramme : voici sa source.",
    downloadMermaidSvg: "Télécharger le SVG",
    downloadMermaidPng: "Télécharger le PNG",
    loadImage: "Charger l’image",
    openImage: "Ouvrir l’image",
    remoteImageNotLoaded:
      "Cette image provient d’un autre site. Elle ne se charge que si vous le choisissez.",
    footnotes: "Notes de bas de page",
    footnoteBackReference: "Revenir à la référence {label}",
    downloadGeneratedImage: "Télécharger l’image",
    downloadCapturedTabImage: "Télécharger la capture d’écran",
    copyImage: "Copier l’image",
    copyPrompt: "Copier le prompt",
    tool: {
      tabs: { running: "Gestion des onglets", done: "Onglets gérés" },
      snapshot: {
        running: "Lecture de la structure de la page",
        done: "Structure de la page lue",
      },
      find: {
        running: "Recherche dans la page",
        done: "Recherche dans la page effectuée",
      },
      read: { running: "Lecture", done: "Lu" },
      extract: {
        running: "Extraction de la réponse",
        done: "Réponse extraite",
      },
      act: { running: "Action sur la page", done: "Action effectuée" },
      editPage: { running: "Modification de la page", done: "Page modifiée" },
      webSearch: {
        running: "Recherche sur le web",
        done: "Recherche web effectuée",
      },
      screenshot: {
        running: "Capture d’écran",
        done: "Capture d’écran effectuée",
      },
      ask: { running: "Question posée", done: "Réponse reçue" },
      toolSearch: { running: "Chargement des outils", done: "Outils chargés" },
      downloads: {
        running: "Gestion des téléchargements",
        done: "Téléchargements gérés",
      },
      skills: {
        running: "Mise à jour des compétences",
        done: "Compétences mises à jour",
      },
      workspace: {
        running: "Mise à jour de l’espace de travail",
        done: "Espace de travail mis à jour",
      },
      chatHistory: {
        running: "Lecture de l’historique des discussions",
        done: "Historique des discussions lu",
      },
      subAgent: { running: "Sous-agent en cours", done: "Sous-agent terminé" },
      mcpServers: {
        running: "Gestion des serveurs MCP",
        done: "Serveurs MCP gérés",
      },
      localCommand: {
        running: "Commande locale en cours",
        done: "Commande locale exécutée",
      },
      localBridges: {
        running: "Gestion des ponts d’exécution",
        done: "Ponts d’exécution gérés",
      },
      generateImage: { running: "Génération d’image", done: "Image générée" },
      runCode: { running: "Exécution du code", done: "Code exécuté" },
      runScript: { running: "Exécution du script", done: "Script exécuté" },
      devtools: { running: "Diagnostic en cours", done: "Diagnostic effectué" },
    },
    clearAllChatsConfirm:
      "Supprimer toutes les discussions, y compris celles épinglées ? Cette action est irréversible.",
    clearAllChatsAction: "Supprimer toutes les discussions",
  },
  options: {
    general: "Général",
    generalDescription:
      "Ajustez l’apparence, la langue, l’automatisation et la gestion du contexte de l’extension.",
    agents: "Agents",
    agentsDescription:
      "Créez des profils d’agent avec leur propre rôle, comportement et espace de travail.",
    defaultAgentSummary:
      "Agent qui pilote le navigateur pour naviguer, rechercher et automatiser.",
    builtinAgentBadge:
      "Intégré · sans espace de travail ni mémoire · lecture seule",
    newAgent: "Nouvel agent",
    importAgentZip: "Importer une archive d’agent",
    downloadAgentZip: "Télécharger l’archive d’agent",
    importAgentPackageMissingManifest:
      "L’archive d’agent ne contient pas agent.json.",
    importAgentPackageInvalidManifest:
      "L’archive d’agent contient un agent.json invalide.",
    agentName: "Nom de l’agent",
    agentDescription: "Description de l’agent",
    agentIcon: "Icône de l’agent",
    agentIconLabels: {
      bot: "Robot",
      compass: "Boussole",
      search: "Recherche",
      help: "Aide",
      languages: "Langues",
      sparkles: "Étincelles",
      globe: "Globe",
      bookOpen: "Livre",
      wrench: "Outils",
      fileText: "Document",
    },
    agentPrompt: "Instructions",
    agentPromptPlaceholder:
      "Comment cet agent doit se comporter, à quoi il sert, ce qu’il doit éviter.",
    agentModel: "Modèle",
    agentTools: "Outils",
    agentToolsDescription:
      "Choisissez ce que cet agent peut faire. Avec « Demander », vous confirmez chaque utilisation.",
    agentCapabilityRows: {
      pagesAndWeb: {
        label: "Lire les pages et le web",
        description:
          "Lire, rechercher et extraire le contenu des pages, faire des captures et chercher sur le web.",
      },
      browser: {
        label: "Piloter le navigateur",
        description:
          "Gérer les onglets, cliquer, saisir, modifier les pages et enregistrer des fichiers.",
      },
      skillsAndImages: {
        label: "Compétences, sous-agents et images",
        description:
          "Utiliser des compétences, déléguer à des sous-agents et créer des images.",
      },
      connectedTools: {
        label: "Outils connectés",
        description: "Utiliser les outils des serveurs MCP connectés.",
      },
      localCommands: {
        label: "Commandes sur cet ordinateur",
        description: "Exécuter des commandes via un pont d’exécution local.",
      },
      manage: {
        label: "Discussions, tâches et serveurs",
        description:
          "Chercher dans les discussions enregistrées, planifier des tâches et ajouter des serveurs MCP.",
      },
    },
    agentCapabilityStates: {
      allow: "Autoriser",
      ask: "Demander",
      off: "Non",
      mixed: "Certains activés",
    },
    builtinAgentToolsDescription:
      "Les outils des agents intégrés sont affichés pour référence et ne sont pas modifiables.",
    agentWorkspaceToggle: "Espace de travail privé",
    agentWorkspaceToggleDescription:
      "Fichiers et mémoire conservés d’une discussion à l’autre.",
    agentToolGroups: {
      pages: "Lire les pages",
      browser: "Piloter le navigateur",
      web: "Recherche web",
      images: "Générer des images",
      skills: "Compétences",
      history: "Historique des discussions",
      subAgents: "Sous-agents",
      mcp: "Outils MCP",
      mcpServers: "Serveurs MCP",
      localExecution: "Commandes locales",
      scripts: "JavaScript de page",
      devtools: "Diagnostics développeur",
      tasks: "Tâches planifiées",
    },
    agentToolGroupDescriptions: {
      pages:
        "Structure, recherche, lecture et extraction du contenu des pages ; captures d’écran.",
      browser:
        "Gérer les onglets, cliquer, saisir et modifier les pages, exporter des fichiers.",
      web: "Rechercher sur le web avec le moteur de recherche par défaut.",
      images:
        "Créer et modifier des images (si activé dans Fournisseurs d’IA).",
      skills: "Utiliser les compétences activées, en créer ou les améliorer.",
      history: "Rechercher, lire et supprimer les discussions enregistrées.",
      subAgents:
        "Déléguer des tâches à des agents qui s’exécutent dans leurs propres discussions.",
      mcp: "Utiliser les outils des serveurs MCP connectés.",
      mcpServers: "Ajouter, tester et supprimer des serveurs MCP.",
      localExecution:
        "Exécuter des commandes sur cet ordinateur via un pont d’exécution.",
      scripts:
        "Exécuter du JavaScript personnalisé dans les pages. Désactivé par défaut.",
      devtools:
        "Enregistrement du réseau et de la console, ressources réseau et émulation d’appareils.",
      tasks:
        "Créer, modifier, lancer, mettre en pause et supprimer des tâches planifiées et des surveillances de pages. Ce que l’agent configure attend votre accord.",
    },
    deleteAgent: "Supprimer l’agent",
    agentWorkspace: "Espace de travail de l’agent",
    agentWorkspaceDescription:
      "Fichiers privés de cet agent. Il voit toujours MEMORY.md et USER.md et lit les autres au besoin.",
    agentWorkspaceNewFile: "Nouveau fichier d’espace de travail",
    agentWorkspaceSaveError: "Impossible d’enregistrer l’espace de travail",
    agentWorkspaceErrors: {
      pathRequired: "Saisissez un chemin de fichier.",
      pathTooLong:
        "Un chemin de fichier peut compter au plus {limit} caractères.",
      relativePath:
        "Un chemin de fichier ne peut pas contenir de segments . ou ..",
      fileTooLarge: "Un fichier peut contenir au plus {limit} caractères.",
      workspaceTooLarge:
        "L’espace de travail peut contenir au plus {limit} caractères au total.",
      fileNotFound: "Ce fichier n’existe plus.",
      findNotFound: "Le texte à remplacer est introuvable.",
      workspaceNotFound: "L’espace de travail de cet agent n’existe plus.",
      conflict:
        "Ce fichier a changé pendant votre modification. Rouvrez-le pour consulter la dernière version avant d’enregistrer.",
    },
    agentWorkspaceNewFilePlaceholder: "NOTES.md",
    resetDefaultAgents: "Réinitialiser les agents par défaut",
    resetDefaultAgentsDescription:
      "Rétablit les agents intégrés et supprime les agents personnalisés et leurs espaces de travail.",
    sync: "Synchronisation",
    providers: "Fournisseurs d’IA",
    mcpServers: "Serveurs MCP",
    localExecutionBridges: "Ponts d’exécution locaux",
    localExecutionBridgesDescription:
      "Permettez aux agents d’exécuter des commandes shell sur cet ordinateur ou un hôte distant via un pont.",
    localExecutionBridgesEmpty: "Aucun pont d’exécution pour le moment",
    newLocalExecutionBridge: "Nouveau pont d’exécution",
    localExecutionBridgeUntitled: "Pont d’exécution",
    localExecutionBridgeName: "Nom du pont d’exécution",
    localExecutionBridgeDescription: "Description",
    localExecutionBridgeHostName: "Nom de l’hôte de messagerie native",
    localExecutionBridgeHostAddress: "Adresse de l’hôte d’exécution",
    localExecutionBridgeHostAddressPlaceholder:
      "Laissez vide pour un usage local, ou saisissez une adresse comprise par votre pont",
    localExecutionBridgeSecret: "Secret du pont",
    localExecutionBridgeRegenerateSecret: "Régénérer le secret",
    localExecutionBridgeKey: "ID de configuration du shell",
    localExecutionBridgeDefaultCwd: "Répertoire de travail par défaut",
    localExecutionBridgeTimeoutMs: "Délai d’expiration par défaut (ms)",
    localExecutionBridgeSetup: "Configurer sur cet ordinateur",
    localExecutionBridgeSetupDescription:
      "Exécutez cette commande dans un terminal sur cet ordinateur (Node.js est nécessaire). Elle installe le pont pour cette extension et affiche ses réglages.",
    localExecutionBridgeBrowser: "Navigateur",
    localExecutionBridgeInstallerOutput: "Sortie de l’installateur",
    localExecutionBridgeInstallerOutputPlaceholder:
      "Collez tout ce que l’installateur a affiché",
    localExecutionBridgeInstallerOutputInvalid:
      "Ce n’est pas la sortie de l’installateur : il faut le hostName et le secret qu’il affiche.",
    localExecutionBridgeInstallerHint:
      "Le pont est ajouté (ou mis à jour si vous avez relancé l’installateur), puis testé. Vous pouvez aussi demander à l’agent de le configurer.",
    localExecutionBridgeAddFromOutput: "Ajouter et tester",
    localExecutionBridgeTest: "Tester le pont",
    localExecutionBridgeTesting: "Test en cours…",
    localExecutionBridgeTestSuccess: "Le pont a répondu avec succès.",
    localExecutionBridgeTestError: "Échec du test du pont",
    deleteLocalExecutionBridge: "Supprimer le pont d’exécution",
    skills: "Compétences",
    providerDescription:
      "Utilisez votre propre clé API et connectez OpenBrowserAgent à vos fournisseurs d’IA préférés.",
    mcpServersDescription:
      "Configurez les serveurs MCP Streamable HTTP distants que les agents peuvent utiliser.",
    mcpServersEmpty: "Aucun serveur MCP pour le moment",
    newMcpServer: "Nouveau serveur MCP",
    mcpServerName: "Nom du serveur",
    mcpServerDescription: "Description",
    mcpServerUrl: "URL du point de terminaison",
    mcpServerUrlPlaceholder: "https://example.com/mcp",
    mcpServerHeaders: "En-têtes (JSON)",
    mcpOmitOrigin: "Envoyer sans l’Origin du navigateur",
    mcpOmitOriginHint:
      "À activer si le serveur refuse les requêtes venant d’un navigateur, par exemple avec « Browser-origin requests are not allowed. ». Les requêtes vers ce serveur partent alors sans l’en-tête Origin que le navigateur ajoute.",
    mcpOmitOriginUnsupported:
      "Ce navigateur ne peut pas retirer l’en-tête Origin : un serveur qui refuse les requêtes des navigateurs ne fonctionnera pas ici.",
    mcpServerEnabled: "Activé",
    mcpEnableRequiresTest: "Testez ce serveur MCP avant de l’activer.",
    mcpEnableTooltipTested: plural({
      one: "Test réussi. {count} outil trouvé.",
      other: "Test réussi. {count} outils trouvés.",
    }),
    mcpImportJson: "Coller la configuration JSON MCP",
    mcpImportButton: "Importer le JSON MCP",
    mcpImportSuccess: plural({
      one: "{count} serveur MCP importé.",
      other: "{count} serveurs MCP importés.",
    }),
    mcpImportNone: "Aucun serveur MCP HTTP distant trouvé dans le JSON collé.",
    mcpImportError: "Échec de l’importation MCP",
    mcpTestError: "Échec du test du serveur",
    mcpTestServer: "Tester le serveur",
    mcpTesting: "Test en cours…",
    mcpTestSuccess: plural({
      one: "{count} outil trouvé.",
      other: "{count} outils trouvés.",
    }),
    mcpTools: "Outils disponibles",
    deleteMcpServer: "Supprimer le serveur MCP",
    resetDefaults: "Réinitialiser",
    resetBuiltins: "Réinitialiser les éléments intégrés",
    mcpPresets: "Serveurs recommandés",
    mcpPresetsDescription:
      "Serveurs de recherche hébergés qui fonctionnent sans clé API. Chacun envoie vos recherches à son propre service. À l’ajout, le serveur est testé puis activé si le test réussit.",
    mcpPresetAdd: "Ajouter",
    selectModel: "Sélectionner un modèle",
    selectModelDescription:
      "Choisissez le modèle principal des discussions. Les agents fonctionnent mieux avec les modèles prenant en charge les appels d’outils.",
    imageModelDescription:
      "Choisissez un modèle pour que l’agent puisse créer et modifier des images.",
    imageModelOff: "Désactivée",
    providerConnection: "Connexion",
    providerConnectionHint: "Définissez le nom et la clé API.",
    providerName: "Nom",
    deleteProvider: "Supprimer le fournisseur d’IA",
    apiKey: "Clé API",
    baseUrl: "URL de base",
    thinkingSwitch: "Interrupteur de réflexion",
    thinkingSwitchHint:
      "Comment la barre intelligente et la traduction de page demandent aux modèles d’ici de ne pas réfléchir. « Automatique » choisit d’après ce qui est connu du modèle et du serveur.",
    thinkingSwitchAuto: "Automatique",
    thinkingSwitchChatTemplate: "Modèle de chat (enable_thinking)",
    thinkingSwitchReasoningEffort: "Effort de raisonnement (reasoning_effort)",
    thinkingSwitchNone: "Ne rien envoyer",
    models: "Modèles",
    modelHint: "Récupérez les modèles, puis sélectionnez-en un à ajouter",
    fetchModels: "Récupérer les modèles",
    fetchingModels: "Récupération des modèles",
    searchFetchedModels: "Rechercher parmi les modèles récupérés…",
    selectFetchedModel: "Sélectionner un modèle récupéré",
    noFetchedModelsMatch: "Aucun modèle correspondant",
    allFetchedModelsAdded: "Tous les modèles récupérés sont déjà ajoutés",
    addSelected: "Ajouter la sélection",
    addCustomModelName: "Ajouter un nom de modèle personnalisé",
    addCustom: "Ajouter un modèle personnalisé",
    testModel: "Tester",
    testingModel: "Test en cours…",
    testModelSuccess: "Le modèle a répondu correctement.",
    testModelError: "Échec du test du modèle",
    fetchModelsError: "Impossible de charger les modèles",
    configuredModels: "Modèles configurés",
    modelDisplayName: "Nom affiché",
    modelContextLength: "Longueur de contexte",
    modelContextLengthAuto: "Automatique",
    modelContextLengthDescription:
      "Tokens disponibles pour ce modèle. Laissez vide pour utiliser la valeur signalée par le fournisseur, si disponible.",
    modelReasoningLevels: "Niveaux de raisonnement",
    modelReasoningLevelsDescription:
      "Niveaux que ce modèle accepte. Laissez tout désactivé pour suivre le catalogue de modèles ; un modèle absent du catalogue ne propose que « Par défaut ».",
    noModelsAddedYet: "Aucun modèle ajouté.",
    skillsDescription:
      "Créez des compétences de navigation réutilisables, que vous ou l’agent pouvez choisir pour un message.",
    newSkill: "Nouvelle compétence",
    importSkillZip: "Importer une archive",
    importingSkillZip: "Importation…",
    importSkillZipError: "Échec de l’importation de la compétence",
    importAgentError: "Échec de l’importation de l’agent",
    importSkillPackageMissingEntry:
      "SKILL.md est introuvable dans l’archive importée.",
    untitledSkill: "Compétence sans titre",
    title: "Titre",
    description: "Description",
    skillFiles: "Fichiers de compétence",
    replaceFile: "Remplacer le fichier",
    filePath: "Chemin du fichier",
    downloadFile: "Télécharger le fichier",
    downloadSkillPackage: "Télécharger .skill",
    duplicateSkill: "Dupliquer",
    addFile: "Ajouter un fichier",
    uploadFile: "Importer un fichier",
    editFile: "Modifier le fichier",
    saveFile: "Enregistrer le fichier",
    deleteFile: "Supprimer le fichier",
    updatedAt: "Mis à jour",
    skillCheck: {
      entry: { ok: "SKILL.md existe", failed: "SKILL.md est manquant" },
      name: {
        ok: "Le nom dans les métadonnées est en kebab-case",
        failed: "Le nom dans les métadonnées doit être en kebab-case",
      },
      description: {
        ok: "La description est présente",
        failed: "La description est manquante",
      },
      size: {
        ok: "La taille respecte la limite",
        failed:
          "Les fichiers d’une compétence peuvent contenir {max} caractères au total",
      },
    },
    deleteSkill: "Supprimer la compétence",
    builtinSkillBadge: "Intégrée",
    overrideSkillBadge: "Compétence intégrée personnalisée",
    customizeSkill: "Personnaliser",
    customizeSkillHint:
      "Les compétences intégrées sont en lecture seule. Personnalisez-en une pour modifier votre propre copie.",
    revertSkillToBuiltin: "Revenir à la version intégrée",
    viewFile: "Afficher le fichier",
    skillInvokeMode: "Utilisation",
    skillInvoke: {
      auto: { label: "Auto", hint: "Utilisée quand votre demande s’y prête" },
      manual: {
        label: "Manuelle",
        hint: "Uniquement quand vous la choisissez avec / ou +",
      },
      off: { label: "Désactivée", hint: "Jamais utilisée" },
    },
    tooManyAutoSkills: "Beaucoup de compétences sont en Auto",
    tooManyAutoSkillsDescription:
      "Plus de {limit} compétences sont en Auto : l’agent lit une très longue liste avant chaque requête. Passez les moins utiles en Manuelle ou Désactivée.",
    languageDescription: "Choisissez la langue de l’interface de l’extension.",
    colorScheme: "Palette de couleurs",
    colorSchemeDescription:
      "Choisissez une couleur d’accent douce pour les boutons, les onglets et les surlignages.",
    appearance: "Apparence",
    appearanceDescription:
      "Choisissez le thème clair ou sombre, ou suivez le réglage du système.",
    systemTheme: "Système",
    lightTheme: "Clair",
    darkTheme: "Sombre",
    syncSettingsDescription:
      "Gardez la même configuration sur tous vos appareils : choisissez où synchroniser, puis ce qui est synchronisé.",
    syncBackendBrowserSync: "Synchronisation intégrée du compte navigateur",
    syncBackendWebDavSync: "Synchronisation WebDAV",
    syncBackendBrowserSyncHint: "Par le compte connecté à ce navigateur.",
    syncBackendWebDavSyncHint:
      "Par un serveur WebDAV de votre choix ; il peut aussi contenir les discussions et les fichiers.",
    syncBackendWebDavUrl: "URL WebDAV",
    syncBackendUsername: "Nom d’utilisateur",
    syncBackendPassword: "Mot de passe ou mot de passe d’application",
    autoScroll: "Défilement automatique",
    autoScrollDescription:
      "Garder automatiquement la dernière réponse de l’IA visible pendant la génération des messages.",
    autoRetry: "Nouvelle tentative automatique",
    autoRetryDescription:
      "Continuer automatiquement une fois si l’agent ne produit rien de nouveau pendant 30 secondes.",
    maxToolSteps: "Nombre maximal d’étapes d’outils",
    maxToolStepsDescription:
      "Définit combien d’étapes d’outils l’agent peut exécuter. Utilisez 0 pour désactiver les appels d’outils.",
    workingBudget: "Contexte de travail",
    workingBudgetDescription:
      "La quantité que l’agent garde sous les yeux pendant qu’il travaille, en milliers de tokens. Près de la limite, les anciens résultats d’outils sont mis de côté et la conversation est résumée. La fenêtre de contexte du modèle reste la limite haute.",
    helperModelDescription:
      "Sert aux tâches en arrière-plan comme les résumés. Par défaut, le modèle de la discussion.",
    modelSameAsChat: "Identique au modèle de la discussion",
    debugDescription:
      "Outils développeur pour réinitialiser les données d’OpenBrowserAgent.",
    debugResetTitle: "Effacer les données OpenBrowserAgent",
    debugResetDescription:
      "Supprime définitivement les données OpenBrowserAgent sélectionnées ci-dessous. Action irréversible.",
    debugResetConfirmLabel: "Saisissez {phrase} pour confirmer.",
    debugResetConfirmPhrase: "RESET",
    debugResetScope: "Emplacement de stockage",
    debugResetScopeAll: "Local + cloud",
    debugResetScopeLocal: "Local uniquement",
    debugResetScopeSync: "Cloud uniquement",
    debugResetTargets: "Types de données",
    debugResetTargetAll: "Tout",
    debugResetTargetSettings: "Paramètres",
    debugResetTargetProviders: "Fournisseurs d’IA",
    debugResetTargetAgents: "Agents",
    debugResetTargetSkills: "Compétences",
    debugResetTargetMcpServers: "Serveurs MCP",
    debugResetTargetLocalExecutionBridges: "Ponts d’exécution locaux",
    debugResetTargetChats: "Discussions",
    debugResetButton: "Effacer toutes les données de l’application",
    debugResetting: "Effacement…",
    debugResetSuccess: "Les données OpenBrowserAgent ont été effacées.",
    debugResetError: "Impossible d’effacer les données",
    debugToolsTitle: "Outils enregistrés",
    debugToolsDescription: "Outils de l’agent sélectionné ({count}).",
    debugToolCore: "Toujours chargé",
    debugToolOnDemand: "Chargé à la demande",
    debugToolRequired: "Paramètres requis",
    advanced: "Avancé",
    apiStyle: "Type d’API",
    apiStyleHint:
      "Gardez Chat Completions, sauf si votre service ne propose que l’API Responses.",
    deleteAgentWithWorkspace: "Le supprimer avec son espace de travail",
  },
  smartBar: smartBarFrFR,
  contextMenu: contextMenuFrFR,
  downloads: downloadsFrFR,
  providerConsent: providerConsentFrFR,
  providerSignIn: providerSignInFrFR,
  sync: syncFrFR,
  themes: themesFrFR,
  display: displayFrFR,
  pageTranslate: pageTranslateFrFR,
  pageTools: pageToolsFrFR,
  settings: settingsFrFR,
  setup: setupFrFR,
  tasks: tasksFrFR,
  teach: teachFrFR,
  localAgents: localAgentsFrFR,
};
