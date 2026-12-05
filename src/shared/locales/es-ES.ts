import { plural } from "../plural";
import { contextMenuEsES } from "./context-menu/es-ES";
import { providerConsentEsES } from "./provider-consent/es-ES";
import { providerSignInEsES } from "./provider-sign-in/es-ES";
import { displayEsES } from "./display/es-ES";
import { pageTranslateEsES } from "./page-translate/es-ES";
import { pageToolsEsES } from "./page-tools/es-ES";
import { downloadsEsES } from "./downloads/es-ES";
import { smartBarEsES } from "./smart-bar/es-ES";
import { syncEsES } from "./sync/es-ES";
import { themesEsES } from "./themes/es-ES";
import { settingsEsES } from "./settings/es-ES";
import { setupEsES } from "./setup/es-ES";
import { tasksEsES } from "./tasks/es-ES";
import { teachEsES } from "./teach/es-ES";
import { localAgentsEsES } from "./local-agents/es-ES";
import type { LocaleMessages } from "./en-US";

export const esES: LocaleMessages = {
  app: {
    tagline: "Tu agente de IA en el navegador",
    brandLine: "OpenBrowserAgent – {tagline}",
  },
  common: {
    add: "Añadir",
    cancel: "Cancelar",
    delete: "Eliminar",
    save: "Guardar",
    saved: "Guardado",
    settings: "Configuración",
    plainText: "Texto",
    errorDetail: "{message}: {detail}",
    copy: "Copiar",
    copied: "Copiado",
    edit: "Editar",
    help: "Ayuda",
    language: "Idioma",
    confirm: "Confirmar",
    moreInfo: "Más información",
  },
  words: { newChat: "Nuevo chat", agent: "Navegar", ask: "Preguntar" },
  sidepanel: {
    addProvider: "Añadir proveedor de IA",
    chatHistory: "Historial de chats",
    backToChat: "Volver al chat",
    exportChatOpenAi: "Exportar chat como JSON de OpenAI",
    importChatOpenAi: "Importar chat JSON de OpenAI",
    clearAllChats: "Borrar todos los chats",
    chatLoading: "Cargando chat…",
    chatLoadFailed:
      "No se ha podido cargar este chat. Comprueba la conexión de sincronización e inténtalo de nuevo.",
    retryLoadChat: "Reintentar",
    chatUnavailable:
      "Los mensajes de este chat no están disponibles en este dispositivo.",
    exportChatFailed: "No se ha podido exportar este chat.",
    noChatsYet: "Aún no hay chats",
    removeChat: "Eliminar chat",
    pinChat: "Fijar chat",
    unpinChat: "Dejar de fijar chat",
    subAgentChat: "Chat de subagente",
    subAgentBadge: "Sub",
    backToParentChat: "Volver al chat principal",
    openSubAgentChat: "Abrir chat del subagente",
    subAgentRunning: "En curso",
    subAgentCompleted: "Completado",
    questionSubmit: "Enviar respuestas",
    questionCustomPlaceholder: "Escribe tu propia respuesta…",
    questionNoAnswer: "Sin respuesta",
    questionUnanswered: "Pregunta sin responder",
    forkTitleSuffix: "Bifurcación",
    messageCount: plural({
      one: "{count} mensaje",
      other: "{count} mensajes",
    }),
    relativeMinutesAgo: "hace {count} min",
    relativeHoursAgo: "hace {count} h",
    relativeDaysAgo: "hace {count} d",
    whatDoYouWant: "¿Qué quieres hacer?",
    emptyDescription: "Automatiza tareas, busca y controla tu navegador.",
    typingPhrases: [
      "Cavilando…",
      "Husmeando…",
      "Desenredando…",
      "Triangulando…",
      "Domando…",
      "Destilando…",
      "Conjurando…",
      "Trasteando…",
      "Puliendo…",
      "Haciendo clic…",
    ],
    runInfo: {
      title: "Información de ejecución",
      currentTurn: "Turno actual",
      wholeChat: "Chat completo",
      ttft: "TTFT",
      tps: "TPS",
      input: "Entrada",
      outputTokens: "Salida",
      cached: "En caché",
      cacheWrite: "Escritura en caché",
      reasoning: "Razonamiento",
      estimated: "aprox.",
      tokenUnit: "tok.",
      perSecond: "{value}/s",
      modelCalls: "Llamadas al modelo",
      largestRequest: "Solicitud más grande",
      cachedShare: "{percent} % de la entrada desde caché",
      uncached: "Sin caché",
      unavailable: "No disponible",
    },
    contextSummaryTitle: "Resumen de contexto",
    contextSummaryDescription:
      "El contexto anterior de la conversación se ha compactado para esta solicitud.",
    contextSummaryFailedTitle: "Ha fallado la compactación del contexto",
    contextSummaryFailedDescription:
      "No se ha podido resumir el contexto anterior; la ejecución sigue con el contexto completo y lo reintentará más tarde.",
    willBeSentToAi: "Se enviará a la IA",
    willBeSentAsPageContext: "Se enviará como contexto de página",
    currentPage: "Página actual",
    elementSelected: "Elemento seleccionado",
    selectedText: "Texto seleccionado",
    willBeSentWithMessage: "Se enviará con tu mensaje",
    removeSelectedText: "Quitar texto seleccionado",
    addOpenTabs: "Añadir pestañas abiertas…",
    addCurrentTab: "Añadir pestaña actual",
    attachFiles: "Adjuntar archivos",
    attachFilesHint: "Imágenes o archivos locales",
    removeAttachment: "Quitar adjunto",
    removeTab: "Quitar pestaña",
    attachmentTooLarge:
      "Algunos archivos eran demasiado grandes para adjuntarlos: {names}",
    attachmentsUnsupportedRetry:
      "El modelo no ha podido recibir estos adjuntos directamente, así que solo ha recibido el texto y los detalles de los archivos.",
    attachmentOnlyMessage: "Revisa los archivos adjuntos.",
    skillOnlyMessage: "Usa la habilidad seleccionada.",
    noSkillsFound: "No hay habilidades que coincidan",
    noTabsFound: "No hay pestañas que coincidan",
    approvalQuestion: "¿Permitir {name}?",
    approvalAllow: "Permitir una vez",
    approvalDeny: "No permitir",
    mentionTab: "Mencionar una pestaña",
    fileMetadataOnly: "Solo detalles del archivo",
    replaceUnavailableAttachments: "Reemplazar archivos no disponibles",
    replaceUnavailableAttachmentsDescription:
      "Elige reemplazos o reenvía sin ellos.",
    resendWithoutMissingFiles: "Reenviar sin archivos faltantes",
    resendMessage: "Reenviar",
    forkChat: "Bifurcar chat",
    toolRawData: "Datos sin procesar",
    runStop: {
      length: "La respuesta se cortó: límite de salida",
      aborted: "Detenida",
      error: "La respuesta terminó con un error",
      continue: "Continuar",
      continueMessage:
        "Por favor, continúa desde donde se interrumpió la respuesta.",
    },
    sourcesCount: plural({ other: "Fuentes · {count}" }),
    linkNotOpened: "El agente no la abrió",
    sourceSearchResult: "Resultado de búsqueda",
    attachmentUnavailable: "No disponible en este dispositivo",
    showMoreContext: plural({
      one: "Mostrar {count} elemento más",
      other: "Mostrar {count} elementos más",
    }),
    allOpenTabs: "Todas las pestañas abiertas",
    selectElement: "Seleccionar elemento",
    selectElementPrompt: "Selecciona un elemento · Esc para cancelar",
    selectModel: "Seleccionar modelo",
    reasoningEffort: "Esfuerzo de razonamiento",
    modelAndEffort: "Modelo y esfuerzo de razonamiento",
    reasoningEffortUnknown:
      "No se conocen niveles para este modelo. Indícalos en los ajustes avanzados del modelo.",
    reasoningEffortDefault: "Predeterminado",
    reasoningEffortMinimal: "Mínimo",
    reasoningEffortLow: "Bajo",
    reasoningEffortMedium: "Medio",
    reasoningEffortHigh: "Alto",
    reasoningEffortXhigh: "Muy alto",
    reasoningEffortMax: "Máximo",
    noModelsConfigured: "No hay modelos configurados",
    askDescription: "Haz preguntas sobre páginas web",
    send: "Enviar",
    queueMessage: "Poner en cola",
    queuedMessages: "Mensajes en cola",
    queuedMessagesDescription: plural({
      one: "{count} mensaje en espera. Se enviará después de la respuesta actual.",
      other:
        "{count} mensajes en espera. Se enviarán después de la respuesta actual.",
    }),
    editingMessage: "Editando mensaje",
    editingMessageDescription:
      "Solo el cuadro de mensaje está activo. Pulsa Esc o Cancelar para dejar de editar.",
    stop: "Detener",
    previousUserMessage: "Tu mensaje anterior",
    nextUserMessage: "Tu mensaje siguiente",
    error: "Error",
    generatedImage: "Imagen generada",
    capturedTabImage: "Captura de pantalla de la pestaña",
    mermaidPreview: "Vista previa del diagrama Mermaid",
    tabFallbackTitle: "Pestaña {id}",
    mermaidRenderFailed:
      "No se pudo dibujar este diagrama; se muestra su código fuente.",
    downloadMermaidSvg: "Descargar SVG",
    downloadMermaidPng: "Descargar PNG",
    loadImage: "Cargar imagen",
    openImage: "Abrir imagen",
    remoteImageNotLoaded:
      "Esta imagen procede de otro sitio. Solo se carga si tú lo eliges.",
    footnotes: "Notas al pie",
    footnoteBackReference: "Volver a la referencia {label}",
    downloadGeneratedImage: "Descargar imagen",
    downloadCapturedTabImage: "Descargar captura de pantalla",
    copyImage: "Copiar imagen",
    copyPrompt: "Copiar instrucciones",
    tool: {
      tabs: { running: "Gestionando pestañas", done: "Pestañas gestionadas" },
      snapshot: {
        running: "Leyendo la estructura de la página",
        done: "Estructura de la página leída",
      },
      find: {
        running: "Buscando en la página",
        done: "Búsqueda en la página realizada",
      },
      read: { running: "Leyendo", done: "Leído" },
      extract: { running: "Extrayendo respuesta", done: "Respuesta extraída" },
      act: {
        running: "Actuando en la página",
        done: "Acción realizada en la página",
      },
      editPage: { running: "Editando la página", done: "Página editada" },
      webSearch: {
        running: "Buscando en la web",
        done: "Búsqueda web realizada",
      },
      screenshot: {
        running: "Haciendo captura de pantalla",
        done: "Captura de pantalla realizada",
      },
      ask: { running: "Haciendo una pregunta", done: "Pregunta respondida" },
      toolSearch: {
        running: "Cargando herramientas",
        done: "Herramientas cargadas",
      },
      downloads: {
        running: "Gestionando descargas",
        done: "Descargas gestionadas",
      },
      skills: {
        running: "Actualizando habilidades",
        done: "Habilidades actualizadas",
      },
      workspace: {
        running: "Actualizando el espacio de trabajo",
        done: "Espacio de trabajo actualizado",
      },
      chatHistory: {
        running: "Leyendo el historial de chats",
        done: "Historial de chats leído",
      },
      subAgent: {
        running: "Ejecutando subagente",
        done: "Subagente terminado",
      },
      mcpServers: {
        running: "Gestionando servidores MCP",
        done: "Servidores MCP gestionados",
      },
      localCommand: {
        running: "Ejecutando comando local",
        done: "Comando local ejecutado",
      },
      localBridges: {
        running: "Gestionando puentes de ejecución",
        done: "Puentes de ejecución gestionados",
      },
      generateImage: { running: "Generando imagen", done: "Imagen generada" },
      runCode: { running: "Ejecutando código", done: "Código ejecutado" },
      runScript: { running: "Ejecutando script", done: "Script ejecutado" },
      devtools: {
        running: "Ejecutando diagnóstico",
        done: "Diagnóstico realizado",
      },
    },
    clearAllChatsConfirm:
      "¿Eliminar todos los chats, también los fijados? No se puede deshacer.",
    clearAllChatsAction: "Eliminar todos los chats",
  },
  options: {
    general: "General",
    generalDescription:
      "Ajusta la apariencia, el idioma, la automatización y el contexto de la extensión.",
    agents: "Agentes",
    agentsDescription:
      "Crea perfiles de agente con su propio rol, comportamiento y espacio de trabajo.",
    defaultAgentSummary:
      "Operador del navegador para navegar, buscar y automatizar.",
    builtinAgentBadge:
      "Integrado · sin espacio de trabajo ni memoria · solo lectura",
    newAgent: "Nuevo agente",
    importAgentZip: "Importar paquete de agente",
    downloadAgentZip: "Descargar paquete de agente",
    importAgentPackageMissingManifest:
      "Al paquete de agente le falta agent.json.",
    importAgentPackageInvalidManifest:
      "El paquete de agente contiene un agent.json no válido.",
    agentName: "Nombre del agente",
    agentDescription: "Descripción del agente",
    agentIcon: "Icono del agente",
    agentIconLabels: {
      bot: "Bot",
      compass: "Brújula",
      search: "Búsqueda",
      help: "Ayuda",
      languages: "Idiomas",
      sparkles: "Destellos",
      globe: "Globo",
      bookOpen: "Libro",
      wrench: "Herramientas",
      fileText: "Documento",
    },
    agentPrompt: "Instrucciones",
    agentPromptPlaceholder:
      "Cómo debe comportarse este agente, para qué sirve y qué evitar.",
    agentModel: "Modelo",
    agentTools: "Herramientas",
    agentToolsDescription:
      "Elige qué puede hacer este agente. Con «Preguntar», confirmas cada uso.",
    agentCapabilityRows: {
      pagesAndWeb: {
        label: "Leer páginas y la web",
        description:
          "Leer, buscar y extraer el contenido de las páginas, hacer capturas y buscar en la web.",
      },
      browser: {
        label: "Manejar el navegador",
        description:
          "Gestionar pestañas, hacer clic, escribir, editar páginas y guardar archivos.",
      },
      skillsAndImages: {
        label: "Habilidades, subagentes e imágenes",
        description:
          "Usar habilidades, delegar en subagentes y crear imágenes.",
      },
      connectedTools: {
        label: "Herramientas conectadas",
        description: "Usar las herramientas de los servidores MCP conectados.",
      },
      localCommands: {
        label: "Comandos en este ordenador",
        description: "Ejecutar comandos mediante un puente de ejecución local.",
      },
      manage: {
        label: "Chats, tareas y servidores",
        description:
          "Buscar en los chats guardados, programar tareas y añadir servidores MCP.",
      },
    },
    agentCapabilityStates: {
      allow: "Permitir",
      ask: "Preguntar",
      off: "No",
      mixed: "Algunas activas",
    },
    builtinAgentToolsDescription:
      "Las herramientas de los agentes integrados se muestran como referencia y no se pueden editar.",
    agentWorkspaceToggle: "Espacio de trabajo privado",
    agentWorkspaceToggleDescription:
      "Archivos y memoria que se conservan entre chats.",
    agentToolGroups: {
      pages: "Leer páginas",
      browser: "Manejar el navegador",
      web: "Búsqueda web",
      images: "Generar imágenes",
      skills: "Habilidades",
      history: "Historial de chats",
      subAgents: "Subagentes",
      mcp: "Herramientas MCP",
      mcpServers: "Servidores MCP",
      localExecution: "Comandos locales",
      scripts: "JavaScript de página",
      devtools: "Diagnóstico para desarrolladores",
      tasks: "Tareas programadas",
    },
    agentToolGroupDescriptions: {
      pages:
        "Capturar la estructura, buscar, leer y extraer contenido de páginas; capturas de pantalla.",
      browser:
        "Gestionar pestañas, hacer clic, escribir y editar páginas, exportar archivos.",
      web: "Buscar en la web con el buscador predeterminado.",
      images:
        "Crear y editar imágenes (si está activado en Proveedores de IA).",
      skills: "Usar las habilidades activadas y crearlas o mejorarlas.",
      history: "Buscar, leer y eliminar chats guardados.",
      subAgents:
        "Delegar tareas a agentes que se ejecutan en sus propios chats.",
      mcp: "Usar las herramientas de los servidores MCP conectados.",
      mcpServers: "Añadir, probar y eliminar servidores MCP.",
      localExecution:
        "Ejecutar comandos en este equipo mediante un puente de ejecución.",
      scripts:
        "Ejecutar JavaScript personalizado en las páginas. Desactivado de forma predeterminada.",
      devtools:
        "Registro de red y consola, recursos de red y emulación de dispositivos.",
      tasks:
        "Crear, cambiar, ejecutar, pausar y eliminar tareas programadas y vigilancias de páginas. Lo que configura el agente espera tu aprobación.",
    },
    deleteAgent: "Eliminar agente",
    agentWorkspace: "Espacio de trabajo del agente",
    agentWorkspaceDescription:
      "Archivos privados de este agente. Siempre ve MEMORY.md y USER.md; los demás los lee cuando hace falta.",
    agentWorkspaceNewFile: "Nuevo archivo del espacio de trabajo",
    agentWorkspaceSaveError: "No se pudo guardar el espacio de trabajo",
    agentWorkspaceErrors: {
      pathRequired: "Escribe una ruta de archivo.",
      pathTooLong:
        "Una ruta de archivo puede tener como máximo {limit} caracteres.",
      relativePath: "Una ruta de archivo no puede contener segmentos . o ..",
      fileTooLarge: "Un archivo puede contener como máximo {limit} caracteres.",
      workspaceTooLarge:
        "El espacio de trabajo puede contener como máximo {limit} caracteres en total.",
      fileNotFound: "Este archivo ya no existe.",
      findNotFound: "No se ha encontrado el texto que hay que reemplazar.",
      workspaceNotFound: "El espacio de trabajo de este agente ya no existe.",
      conflict:
        "Este archivo ha cambiado mientras lo editabas. Vuelve a abrirlo para revisar la última versión antes de guardar.",
    },
    agentWorkspaceNewFilePlaceholder: "NOTES.md",
    resetDefaultAgents: "Restablecer agentes predeterminados",
    resetDefaultAgentsDescription:
      "Restaura los agentes integrados y elimina los agentes personalizados y sus espacios de trabajo.",
    sync: "Sincronización",
    providers: "Proveedores de IA",
    mcpServers: "Servidores MCP",
    localExecutionBridges: "Puentes de ejecución locales",
    localExecutionBridgesDescription:
      "Permite que los agentes ejecuten comandos de shell en este equipo o en un host remoto mediante un puente.",
    localExecutionBridgesEmpty: "Aún no hay puentes de ejecución",
    newLocalExecutionBridge: "Nuevo puente de ejecución",
    localExecutionBridgeUntitled: "Puente de ejecución",
    localExecutionBridgeName: "Nombre del puente de ejecución",
    localExecutionBridgeDescription: "Descripción",
    localExecutionBridgeHostName: "Nombre del host de mensajería nativa",
    localExecutionBridgeHostAddress: "Dirección del host de ejecución",
    localExecutionBridgeHostAddressPlaceholder:
      "Déjalo vacío para local o introduce una dirección que entienda tu puente",
    localExecutionBridgeSecret: "Secreto del puente",
    localExecutionBridgeRegenerateSecret: "Regenerar secreto",
    localExecutionBridgeKey: "ID de configuración de shell",
    localExecutionBridgeDefaultCwd: "Directorio de trabajo predeterminado",
    localExecutionBridgeTimeoutMs: "Tiempo de espera predeterminado (ms)",
    localExecutionBridgeSetup: "Configurar en este equipo",
    localExecutionBridgeSetupDescription:
      "Ejecuta este comando en un terminal de este equipo (necesita Node.js). Instala el puente para esta extensión y muestra su configuración.",
    localExecutionBridgeBrowser: "Navegador",
    localExecutionBridgeInstallerOutput: "Salida del instalador",
    localExecutionBridgeInstallerOutputPlaceholder:
      "Pega todo lo que mostró el instalador",
    localExecutionBridgeInstallerOutputInvalid:
      "Esto no es la salida del instalador: necesita el hostName y el secret que muestra el instalador.",
    localExecutionBridgeInstallerHint:
      "El puente se añade (o se actualiza, si volviste a ejecutar el instalador) y se prueba. También puedes pedir al agente que lo configure.",
    localExecutionBridgeAddFromOutput: "Añadir y probar",
    localExecutionBridgeTest: "Probar puente",
    localExecutionBridgeTesting: "Probando…",
    localExecutionBridgeTestSuccess: "El puente ha respondido correctamente.",
    localExecutionBridgeTestError: "Ha fallado la prueba del puente",
    deleteLocalExecutionBridge: "Eliminar puente de ejecución",
    skills: "Habilidades",
    providerDescription:
      "Usa tu propia clave y conecta OpenBrowserAgent con tus proveedores de IA favoritos.",
    mcpServersDescription:
      "Configura servidores MCP Streamable HTTP remotos que los agentes pueden usar.",
    mcpServersEmpty: "Aún no hay servidores MCP",
    newMcpServer: "Nuevo servidor MCP",
    mcpServerName: "Nombre del servidor",
    mcpServerDescription: "Descripción",
    mcpServerUrl: "URL del endpoint",
    mcpServerUrlPlaceholder: "https://example.com/mcp",
    mcpServerHeaders: "Cabeceras (JSON)",
    mcpOmitOrigin: "Enviar sin el Origin del navegador",
    mcpOmitOriginHint:
      "Actívalo si el servidor rechaza las solicitudes de navegadores, por ejemplo con «Browser-origin requests are not allowed.». Las solicitudes a este servidor se envían entonces sin la cabecera Origin que añade el navegador.",
    mcpOmitOriginUnsupported:
      "Este navegador no puede quitar la cabecera Origin, así que un servidor que rechaza las solicitudes de navegadores no funcionará aquí.",
    mcpServerEnabled: "Activado",
    mcpEnableRequiresTest: "Prueba este servidor MCP antes de activarlo.",
    mcpEnableTooltipTested: plural({
      one: "Prueba superada. Se ha encontrado {count} herramienta.",
      other: "Prueba superada. Se han encontrado {count} herramientas.",
    }),
    mcpImportJson: "Pegar configuración JSON de MCP",
    mcpImportButton: "Importar JSON de MCP",
    mcpImportSuccess: plural({
      one: "Se ha importado {count} servidor MCP.",
      other: "Se han importado {count} servidores MCP.",
    }),
    mcpImportNone:
      "No se encontraron servidores MCP HTTP remotos en el JSON pegado.",
    mcpImportError: "Error al importar MCP",
    mcpTestError: "La prueba del servidor falló",
    mcpTestServer: "Probar servidor",
    mcpTesting: "Probando…",
    mcpTestSuccess: plural({
      one: "Se ha encontrado {count} herramienta.",
      other: "Se han encontrado {count} herramientas.",
    }),
    mcpTools: "Herramientas disponibles",
    deleteMcpServer: "Eliminar servidor MCP",
    resetDefaults: "Restablecer predeterminados",
    resetBuiltins: "Restablecer integrados",
    mcpPresets: "Servidores recomendados",
    mcpPresetsDescription:
      "Servidores de búsqueda alojados que funcionan sin clave API. Cada uno envía tus búsquedas a su propio servicio. Al añadirlo, se prueba y se activa si la prueba sale bien.",
    mcpPresetAdd: "Añadir",
    selectModel: "Seleccionar modelo",
    selectModelDescription:
      "Elige el modelo de chat principal. Los agentes funcionan mejor con modelos compatibles con llamadas a herramientas.",
    imageModelDescription:
      "Elige un modelo para que el agente pueda crear y editar imágenes.",
    imageModelOff: "Desactivada",
    providerConnection: "Conexión",
    providerConnectionHint: "Define el nombre y la clave API.",
    providerName: "Nombre",
    deleteProvider: "Eliminar proveedor de IA",
    apiKey: "Clave API",
    baseUrl: "URL base",
    thinkingSwitch: "Interruptor de pensamiento",
    thinkingSwitchHint:
      "Cómo la barra inteligente y la traducción de páginas piden a estos modelos que no piensen. «Automático» elige según lo que se sabe del modelo y del servidor.",
    thinkingSwitchAuto: "Automático",
    thinkingSwitchChatTemplate: "Plantilla de chat (enable_thinking)",
    thinkingSwitchReasoningEffort:
      "Esfuerzo de razonamiento (reasoning_effort)",
    thinkingSwitchNone: "No enviar nada",
    models: "Modelos",
    modelHint: "Obtén los modelos y luego selecciona uno para añadirlo",
    fetchModels: "Obtener modelos",
    fetchingModels: "Obteniendo modelos",
    searchFetchedModels: "Buscar modelos obtenidos…",
    selectFetchedModel: "Seleccionar modelo obtenido",
    noFetchedModelsMatch: "Ningún modelo obtenido coincide",
    allFetchedModelsAdded: "Ya se han añadido todos los modelos obtenidos",
    addSelected: "Añadir seleccionado",
    addCustomModelName: "Añadir nombre de modelo personalizado",
    addCustom: "Añadir personalizado",
    testModel: "Probar",
    testingModel: "Probando",
    testModelSuccess: "El modelo ha respondido correctamente.",
    testModelError: "Ha fallado la prueba del modelo",
    fetchModelsError: "No se pudieron cargar los modelos",
    configuredModels: "Modelos configurados",
    modelDisplayName: "Nombre visible",
    modelContextLength: "Longitud de contexto",
    modelContextLengthAuto: "Automático",
    modelContextLengthDescription:
      "Tokens disponibles para este modelo. Déjalo en blanco para usar el valor que indique el proveedor, si está disponible.",
    modelReasoningLevels: "Niveles de razonamiento",
    modelReasoningLevelsDescription:
      "Niveles que acepta este modelo. Déjalos todos desactivados para usar el catálogo de modelos; los modelos que no figuran en él solo ofrecen «Predeterminado».",
    noModelsAddedYet: "Aún no hay modelos añadidos.",
    skillsDescription:
      "Crea habilidades reutilizables para el navegador que puedes elegir tú o el agente para un mensaje.",
    newSkill: "Nueva habilidad",
    importSkillZip: "Importar paquete",
    importingSkillZip: "Importando…",
    importSkillZipError: "Error al importar la habilidad",
    importAgentError: "No se pudo importar el agente",
    importSkillPackageMissingEntry:
      "No se ha encontrado SKILL.md en el paquete importado.",
    untitledSkill: "Habilidad sin título",
    title: "Título",
    description: "Descripción",
    skillFiles: "Archivos de la habilidad",
    replaceFile: "Reemplazar archivo",
    filePath: "Ruta del archivo",
    downloadFile: "Descargar archivo",
    downloadSkillPackage: "Descargar .skill",
    duplicateSkill: "Duplicar",
    addFile: "Añadir archivo",
    uploadFile: "Subir archivo",
    editFile: "Editar archivo",
    saveFile: "Guardar archivo",
    deleteFile: "Eliminar archivo",
    updatedAt: "Actualizado",
    skillCheck: {
      entry: { ok: "SKILL.md existe", failed: "Falta SKILL.md" },
      name: {
        ok: "El nombre en los metadatos usa kebab-case",
        failed: "El nombre en los metadatos debe usar kebab-case",
      },
      description: { ok: "Tiene descripción", failed: "Falta la descripción" },
      size: {
        ok: "El tamaño está dentro del límite",
        failed:
          "Los archivos de una habilidad pueden tener {max} caracteres en total",
      },
    },
    deleteSkill: "Eliminar habilidad",
    builtinSkillBadge: "Integrada",
    overrideSkillBadge: "Habilidad integrada personalizada",
    customizeSkill: "Personalizar",
    customizeSkillHint:
      "Las habilidades integradas son de solo lectura. Personaliza una para editar tu propia copia.",
    revertSkillToBuiltin: "Volver a la versión integrada",
    viewFile: "Ver archivo",
    skillInvokeMode: "Uso",
    skillInvoke: {
      auto: { label: "Automático", hint: "Se usa cuando tu petición encaja" },
      manual: { label: "Manual", hint: "Solo cuando la eliges con / o +" },
      off: { label: "Desactivada", hint: "No se usa nunca" },
    },
    tooManyAutoSkills: "Hay muchas habilidades en Automático",
    tooManyAutoSkillsDescription:
      "Más de {limit} habilidades están en Automático, así que el agente lee una lista muy larga antes de cada petición. Pon en Manual o Desactivada las que uses poco.",
    languageDescription: "Elige el idioma de la interfaz de la extensión.",
    colorScheme: "Esquema de color",
    colorSchemeDescription:
      "Elige un color de acento suave para botones, pestañas y resaltados.",
    appearance: "Apariencia",
    appearanceDescription: "Elige claro, oscuro o seguir el sistema.",
    systemTheme: "Sistema",
    lightTheme: "Claro",
    darkTheme: "Oscuro",
    syncSettingsDescription:
      "Mantén la misma configuración en todos tus dispositivos: elige dónde se sincroniza y luego qué se sincroniza.",
    syncBackendBrowserSync:
      "Sincronización integrada de la cuenta del navegador",
    syncBackendWebDavSync: "Sincronización WebDAV",
    syncBackendBrowserSyncHint:
      "A través de la cuenta con la que este navegador ha iniciado sesión.",
    syncBackendWebDavSyncHint:
      "A través de un servidor WebDAV que elijas; también puede guardar chats y archivos.",
    syncBackendWebDavUrl: "URL de WebDAV",
    syncBackendUsername: "Usuario",
    syncBackendPassword: "Contraseña o contraseña de aplicación",
    autoScroll: "Desplazamiento automático",
    autoScrollDescription:
      "Mantiene visible automáticamente la última respuesta de la IA mientras se generan los mensajes.",
    autoRetry: "Reintento automático",
    autoRetryDescription:
      "Continúa automáticamente una vez si el agente no produce salida nueva durante 30 segundos.",
    maxToolSteps: "Máximo de pasos con herramientas",
    maxToolStepsDescription:
      "Define cuántos pasos de herramientas puede ejecutar el agente. Usa 0 para desactivar las llamadas a herramientas.",
    workingBudget: "Contexto de trabajo",
    workingBudgetDescription:
      "Cuánto mantiene a la vista el agente mientras trabaja, en miles de tokens. Cerca del límite, la salida antigua de las herramientas se aparta y el chat se resume. Nunca supera la ventana de contexto del modelo.",
    helperModelDescription:
      "Se usa para tareas en segundo plano, como resúmenes. De forma predeterminada, el modelo del chat.",
    modelSameAsChat: "Igual que el modelo del chat",
    debugDescription:
      "Herramientas para desarrolladores para restablecer los datos de OpenBrowserAgent.",
    debugResetTitle: "Borrar datos de OpenBrowserAgent",
    debugResetDescription:
      "Elimina de forma permanente los datos de OpenBrowserAgent seleccionados abajo. No se puede deshacer.",
    debugResetConfirmLabel: "Escribe {phrase} para confirmar.",
    debugResetConfirmPhrase: "RESET",
    debugResetScope: "Ubicación de almacenamiento",
    debugResetScopeAll: "Local + nube",
    debugResetScopeLocal: "Solo local",
    debugResetScopeSync: "Solo nube",
    debugResetTargets: "Tipos de datos",
    debugResetTargetAll: "Todo",
    debugResetTargetSettings: "Configuración",
    debugResetTargetProviders: "Proveedores de IA",
    debugResetTargetAgents: "Agentes",
    debugResetTargetSkills: "Habilidades",
    debugResetTargetMcpServers: "Servidores MCP",
    debugResetTargetLocalExecutionBridges: "Puentes de ejecución locales",
    debugResetTargetChats: "Chats",
    debugResetButton: "Borrar todos los datos de la aplicación",
    debugResetting: "Borrando…",
    debugResetSuccess: "Se han borrado los datos de OpenBrowserAgent.",
    debugResetError: "No se pudieron borrar los datos",
    debugToolsTitle: "Herramientas registradas",
    debugToolsDescription: "Herramientas del agente seleccionado ({count}).",
    debugToolCore: "Siempre cargada",
    debugToolOnDemand: "Cargada bajo demanda",
    debugToolRequired: "Parámetros obligatorios",
    advanced: "Avanzado",
    apiStyle: "Tipo de API",
    apiStyleHint:
      "Mantén Chat Completions salvo que tu servicio solo ofrezca la API Responses.",
    deleteAgentWithWorkspace: "Eliminarlo con su espacio de trabajo",
  },
  smartBar: smartBarEsES,
  contextMenu: contextMenuEsES,
  downloads: downloadsEsES,
  providerConsent: providerConsentEsES,
  providerSignIn: providerSignInEsES,
  sync: syncEsES,
  themes: themesEsES,
  display: displayEsES,
  pageTranslate: pageTranslateEsES,
  pageTools: pageToolsEsES,
  settings: settingsEsES,
  setup: setupEsES,
  tasks: tasksEsES,
  teach: teachEsES,
  localAgents: localAgentsEsES,
};
