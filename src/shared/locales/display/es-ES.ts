import { plural } from "../../plural";
import type { DisplayMessages } from "./en-US";

export const displayEsES: DisplayMessages = {
  counts: {
    models: plural({ one: "{count} modelo", other: "{count} modelos" }),
    files: plural({ one: "{count} archivo", other: "{count} archivos" }),
    characters: plural({
      one: "{count} carácter",
      other: "{count} caracteres",
    }),
  },
  providerTypes: {
    openai: "OpenAI (o compatible)",
    "openai-responses": "OpenAI (API Responses)",
    anthropic: "Anthropic (o compatible)",
    gemini: "Google Gemini",
    ollama: "Ollama (local)",
  },
  mcpServerPresets: {
    exa: "Búsqueda web y extracción del contenido de páginas.",
    parallel: "Búsqueda web con fragmentos y descarga de páginas.",
    tinyfish: "Búsqueda web y de noticias.",
    firecrawl:
      "Búsqueda web, extracción de páginas y análisis de documentos. Límite gratuito de solicitudes bajo.",
  },
  builtinSkills: {
    "fill-form": {
      name: "Rellenar formulario",
      description:
        "Rellena formularios web con los datos o el archivo que le des, revisa cada campo y solo los envía cuando tú lo digas.",
    },
    "tidy-tabs": {
      name: "Ordenar pestañas",
      description:
        "Cierra pestañas duplicadas, agrupa las relacionadas y encuentra las que ya no necesitas.",
    },
    "openbrowseragent-help": {
      name: "Ayuda de OpenBrowserAgent",
      description:
        "Responde preguntas sobre cómo usar y configurar OpenBrowserAgent.",
    },
    "skill-creator": {
      name: "Creador de habilidades",
      description:
        "Crea, guarda o mejora habilidades, por ejemplo a partir de una tarea que acabas de hacer.",
    },
    "local-execution-bridge-setup": {
      name: "Configurar puente de ejecución local",
      description:
        "Configura, prueba, actualiza o elimina un puente de ejecución local para que los agentes puedan ejecutar comandos en tu ordenador.",
    },
  },
  errors: {
    noModel:
      "No hay ningún modelo configurado. Añade un proveedor en «Configuración» → «Proveedores de IA».",
    noImageModel:
      "No hay ningún modelo de imagen configurado. Elige uno en «Configuración» → «Proveedores de IA».",
    baseUrlRequired: "Introduce una URL base.",
    bridgeNotFound: "Este puente de ejecución ya no existe.",
    bridgeHostRequired: "Introduce el nombre del host de mensajería nativa.",
    bridgeTimeout: "El puente de ejecución no respondió a tiempo.",
    syncKeysLocked:
      "Tus claves API están sincronizadas pero bloqueadas. Introduce tu frase de contraseña de sincronización en Configuración → Sincronización.",
    teachUnscriptable: "Esta página no se puede grabar.",
    tabRecording:
      "Esta pestaña se está grabando. Detén la grabación antes de que el agente trabaje en ella.",
    teachEmpty:
      "No se grabó nada. Haz la tarea en la página y luego detén la grabación.",
    teachNoInstructions:
      "El modelo no escribió instrucciones. Inténtalo de nuevo.",
    teachGone: "Esta grabación ya no existe.",
    teachCheckTab: "No se pudo abrir la pestaña para la comprobación.",
    teachBusy: "Hay otra grabación abierta. Guárdala o descártala primero.",
    teachTabBusy:
      "El agente está trabajando en esta pestaña. Espera a que termine y luego graba.",
  },
  toolSteps: {
    failed: "Error",
    page: "Página",
    tabs: plural({ one: "{count} pestaña", other: "{count} pestañas" }),
    lines: plural({ one: "{count} línea", other: "{count} líneas" }),
    matchingLines: plural({
      one: "{count} línea coincidente",
      other: "{count} líneas coincidentes",
    }),
    matchingLinesWithOccurrences: plural({
      one: "{count} línea coincidente ({occurrences})",
      other: "{count} líneas coincidentes ({occurrences})",
    }),
    occurrences: plural({
      one: "{count} aparición",
      other: "{count} apariciones",
    }),
    results: plural({ one: "{count} resultado", other: "{count} resultados" }),
    items: plural({ one: "{count} elemento", other: "{count} elementos" }),
    tools: plural({
      one: "{count} herramienta",
      other: "{count} herramientas",
    }),
    filesSaved: plural({
      one: "{count} archivo guardado",
      other: "{count} archivos guardados",
    }),
    editsApplied: plural({
      one: "{applied} de {count} cambio aplicado",
      other: "{applied} de {count} cambios aplicados",
    }),
    actions: {
      open: "Abierta",
      switch: "Cambiado a",
      close: "Cerrada",
      navigate: "Página abierta",
      back: "Página anterior",
      forward: "Página siguiente",
      reload: "Recargada",
      group: "Agrupadas",
      ungroup: "Desagrupadas",
      list: "Listado",
      search: "Búsqueda",
      read: "Lectura",
      write: "Escritura",
      append: "Texto añadido al final",
      replace: "Texto reemplazado",
      delete: "Eliminación",
      create: "Creación",
      patch: "Edición",
      add: "Alta",
      update: "Actualización",
      test: "Prueba",
      status: "Consulta de estado",
      resources: "Recursos de red listados",
      emulate: "Emulación de un dispositivo",
      reset: "Emulación restablecida",
      capture: "Inicio del registro",
      captured: "Lectura del registro",
      request: "Lectura de una solicitud",
      download: "Descarga",
      save: "Guardado",
      wait: "Espera de una descarga",
      retry: "Reintento",
      images: "Imágenes guardadas",
      run: "Ejecución",
      start: "Inicio",
      cancel: "Cancelación",
      get: "Consulta",
      runNow: "Ejecución iniciada",
      pause: "Pausa",
      resume: "Reanudación",
    },
    commandStates: {
      running: "En curso",
      done: "Terminado",
      error: "Error",
      canceled: "Cancelado",
      missing: "Tarea no encontrada",
    },
    actStepSeparator: ", ",
    actSteps: {
      click: plural({ one: "{count} clic", other: "{count} clics" }),
      type: plural({
        one: "{count} campo rellenado",
        other: "{count} campos rellenados",
      }),
      press: plural({
        one: "{count} tecla pulsada",
        other: "{count} teclas pulsadas",
      }),
      select: plural({
        one: "{count} opción seleccionada",
        other: "{count} opciones seleccionadas",
      }),
      hover: plural({
        one: "{count} elemento señalado",
        other: "{count} elementos señalados",
      }),
      scroll: plural({
        one: "{count} desplazamiento",
        other: "{count} desplazamientos",
      }),
      wait: plural({ one: "{count} espera", other: "{count} esperas" }),
      drag: plural({
        one: "{count} elemento arrastrado",
        other: "{count} elementos arrastrados",
      }),
      dialog: plural({
        one: "{count} diálogo respondido",
        other: "{count} diálogos respondidos",
      }),
      other: plural({ one: "{count} paso más", other: "{count} pasos más" }),
    },
    runFailed: plural({ one: "{count} con error", other: "{count} con error" }),
    runSummary: {
      tabs: plural({
        one: "pestañas gestionadas {count} vez",
        other: "pestañas gestionadas {count} veces",
      }),
      snapshot: plural({
        one: "estructura de la página leída {count} vez",
        other: "estructura de la página leída {count} veces",
      }),
      find: plural({
        one: "{count} búsqueda en la página",
        other: "{count} búsquedas en páginas",
      }),
      read: plural({
        one: "{count} fuente leída",
        other: "{count} fuentes leídas",
      }),
      extract: plural({
        one: "{count} respuesta extraída",
        other: "{count} respuestas extraídas",
      }),
      act: plural({
        one: "{count} acción en la página",
        other: "{count} acciones en la página",
      }),
      editPage: plural({
        one: "{count} edición de la página",
        other: "{count} ediciones de la página",
      }),
      webSearch: plural({
        one: "{count} búsqueda web",
        other: "{count} búsquedas web",
      }),
      screenshot: plural({
        one: "{count} captura de pantalla",
        other: "{count} capturas de pantalla",
      }),
      ask: plural({
        one: "{count} pregunta hecha",
        other: "{count} preguntas hechas",
      }),
      toolSearch: plural({
        one: "herramientas cargadas {count} vez",
        other: "herramientas cargadas {count} veces",
      }),
      downloads: plural({
        one: "descargas gestionadas {count} vez",
        other: "descargas gestionadas {count} veces",
      }),
      skills: plural({
        one: "habilidades usadas {count} vez",
        other: "habilidades usadas {count} veces",
      }),
      workspace: plural({
        one: "espacio de trabajo usado {count} vez",
        other: "espacio de trabajo usado {count} veces",
      }),
      chatHistory: plural({
        one: "historial de chats leído {count} vez",
        other: "historial de chats leído {count} veces",
      }),
      subAgent: plural({
        one: "{count} subagente ejecutado",
        other: "{count} subagentes ejecutados",
      }),
      mcpServers: plural({
        one: "servidores MCP gestionados {count} vez",
        other: "servidores MCP gestionados {count} veces",
      }),
      localCommand: plural({
        one: "{count} comando local ejecutado",
        other: "{count} comandos locales ejecutados",
      }),
      localBridges: plural({
        one: "puentes de ejecución gestionados {count} vez",
        other: "puentes de ejecución gestionados {count} veces",
      }),
      generateImage: plural({
        one: "{count} imagen generada",
        other: "{count} imágenes generadas",
      }),
      runScript: plural({
        one: "{count} script ejecutado",
        other: "{count} scripts ejecutados",
      }),
      runCode: plural({
        one: "código ejecutado {count} vez",
        other: "código ejecutado {count} veces",
      }),
      devtools: plural({
        one: "diagnóstico realizado {count} vez",
        other: "diagnóstico realizado {count} veces",
      }),
      tasks: plural({
        one: "tareas gestionadas {count} vez",
        other: "tareas gestionadas {count} veces",
      }),
      taskResult: plural({
        one: "{count} resultado informado",
        other: "{count} resultados informados",
      }),
      skillCheck: plural({
        one: "{count} comprobación informada",
        other: "{count} comprobaciones informadas",
      }),
      other: plural({
        one: "{count} herramienta usada",
        other: "{count} herramientas usadas",
      }),
    },
  },
};
