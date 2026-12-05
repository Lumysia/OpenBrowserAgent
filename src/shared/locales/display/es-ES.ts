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
    explain: {
      name: "Explicar",
      description:
        "Explica el texto seleccionado para que lo entienda quien no es experto. Fijada en la barra inteligente por defecto.",
    },
    "improve-writing": {
      name: "Mejorar redacción",
      description:
        "Mejora la redacción del texto seleccionado: más claro y fluido, con el mismo significado. Fijada en la barra inteligente para campos de texto.",
    },
    "fix-spelling": {
      name: "Corregir ortografía y gramática",
      description:
        "Corrige la ortografía, la gramática y la puntuación del texto seleccionado sin cambiar nada más. Fijada en la barra inteligente para campos de texto.",
    },
    summarize: {
      name: "Resumir",
      description:
        "Resume una página, una página enlazada o el texto seleccionado. Fijada en el menú contextual.",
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
    signInRequired:
      "Vuelve a iniciar sesión en este proveedor de IA en «Configuración» → «Proveedores de IA».",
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
    runSteps: plural({ one: "{count} paso", other: "{count} pasos" }),
    runFailed: plural({ one: "{count} con error", other: "{count} con error" }),
    tabTitles: {
      list: "Pestañas listadas",
      open: "Pestaña abierta",
      switch: "Pestaña cambiada",
      close: "Pestañas cerradas",
      navigate: "Página abierta",
      back: "Página anterior",
      forward: "Página siguiente",
      reload: "Página recargada",
      group: "Pestañas agrupadas",
      ungroup: "Grupo de pestañas deshecho",
    },
    runSummary: {
      tabsOpen: plural({
        one: "{count} pestaña abierta",
        other: "{count} pestañas abiertas",
      }),
      tabsNavigate: plural({
        one: "{count} página abierta",
        other: "{count} páginas abiertas",
      }),
      tabsClose: plural({
        one: "{count} pestaña cerrada",
        other: "{count} pestañas cerradas",
      }),
      tabs: plural({
        one: "{count} acción en pestañas",
        other: "{count} acciones en pestañas",
      }),
      snapshot: plural({
        one: "{count} página revisada",
        other: "{count} páginas revisadas",
      }),
      find: plural({
        one: "{count} búsqueda en la página",
        other: "{count} búsquedas en páginas",
      }),
      readPages: plural({
        one: "{count} página leída",
        other: "{count} páginas leídas",
      }),
      readFiles: plural({
        one: "{count} archivo leído",
        other: "{count} archivos leídos",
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
        one: "{count} herramienta cargada",
        other: "{count} herramientas cargadas",
      }),
      downloads: plural({
        one: "{count} descarga gestionada",
        other: "{count} descargas gestionadas",
      }),
      skills: plural({
        one: "{count} habilidad usada",
        other: "{count} habilidades usadas",
      }),
      workspace: plural({
        one: "{count} archivo del espacio de trabajo usado",
        other: "{count} archivos del espacio de trabajo usados",
      }),
      chatHistory: plural({
        one: "{count} chat consultado",
        other: "{count} chats consultados",
      }),
      subAgent: plural({
        one: "{count} subagente ejecutado",
        other: "{count} subagentes ejecutados",
      }),
      mcpServers: plural({
        one: "{count} servidor MCP gestionado",
        other: "{count} servidores MCP gestionados",
      }),
      localCommand: plural({
        one: "{count} comando local ejecutado",
        other: "{count} comandos locales ejecutados",
      }),
      localBridges: plural({
        one: "{count} puente de ejecución gestionado",
        other: "{count} puentes de ejecución gestionados",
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
        one: "{count} fragmento de código ejecutado",
        other: "{count} fragmentos de código ejecutados",
      }),
      devtools: plural({
        one: "{count} diagnóstico",
        other: "{count} diagnósticos",
      }),
      tasks: plural({
        one: "{count} tarea gestionada",
        other: "{count} tareas gestionadas",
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
