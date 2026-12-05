import type { SmartBarLocaleMessages } from "./en-US";

export const smartBarEsES: SmartBarLocaleMessages = {
  barLabel: "Barra inteligente",
  actions: {
    ask: "Preguntar en el panel lateral",
    translate: "Traducir",
    search: "Búsqueda con IA",
    copy: "Copiar",
  },
  copied: "Copiado",
  closeMenu: "Opciones de la barra inteligente",
  hideOnSite: "Ocultar en {site}",
  turnOff: "Desactivar la barra inteligente",
  close: "Cerrar",
  stop: "Detener",
  retry: "Reintentar",
  replace: "Reemplazar",
  insertBelow: "Insertar debajo",
  continueInSidePanel: "Continuar en el panel lateral",
  readSource: "Leer el original en voz alta",
  readResult: "Leer el resultado en voz alta",
  stopReading: "Detener la lectura",
  noVoice: "No hay ninguna voz instalada para {language}.",
  writing: "Escribiendo…",
  thinking: "Pensando…",
  emptyResult: "El modelo no ha devuelto texto.",
  connectionLost:
    "Se perdió la conexión con OpenBrowserAgent. Vuelve a intentarlo.",
  selectionChanged:
    "El texto seleccionado ha cambiado. Copia el resultado en vez de reemplazarlo.",
  selectionTooLong:
    "La selección es demasiado larga (más de {max} caracteres). Continúa en el panel lateral.",
  dictionary: {
    pronunciation: "Pronunciación",
    inContext: "En este contexto",
    examples: "Ejemplos",
    synonyms: "Sinónimos",
    collocations: "Colocaciones",
    entry: "Entrada de diccionario",
  },
  settingsTitle: "Barra inteligente",
  settingsDescription:
    "Acciones rápidas de IA junto al texto seleccionado. No se envía nada hasta que eliges una.",
  enable: "Mostrar la barra inteligente",
  enableDescription:
    "Desactivada de forma predeterminada. Al activarla, OpenBrowserAgent detecta la selección de texto en las páginas permitidas.",
  trigger: "Cuándo mostrarla",
  triggerDescription:
    "El atajo de teclado funciona en ambos modos. Configúralo en los ajustes de atajos de extensiones del navegador.",
  triggerSelection: "Al seleccionar texto",
  triggerShortcut: "Solo con el atajo",
  sites: "Sitios",
  sitesDescription:
    "Se conservan ambas listas; el modo decide cuál se aplica. Un sitio incluye sus subdominios.",
  siteModeBlockList: "En todas partes excepto en los sitios bloqueados",
  siteModeAllowList: "Solo en los sitios permitidos",
  blockedSites: "Sitios bloqueados",
  allowedSites: "Sitios permitidos",
  sitePlaceholder: "example.com",
  addSite: "Añadir sitio",
  removeSite: "Quitar {host}",
  invalidSite: "Introduce un sitio como example.com.",
  noSites: "Aún no hay sitios.",
  pageActions: "Acciones para el texto de la página",
  pageActionsDescription: "Se muestran al seleccionar texto en una página.",
  editActions: "Acciones para el texto que estás editando",
  editActionsDescription:
    "Se muestran al seleccionar texto en un campo de texto. El resultado puede reemplazar la selección.",
  pinnedDescription:
    "Las habilidades fijadas se ejecutan sobre el texto seleccionado con el modelo de la barra inteligente y muestran el resultado en una tarjeta.",
  modelDescription:
    "Modelo para Explicar, Traducir y las acciones de escritura.",
};
