import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsEsES: LocalAgentsLocaleMessages = {
  title: "Agentes locales",
  description:
    "Permite que los agentes de programación de este equipo, como Claude Code o Codex, usen este navegador con tus pestañas y sesiones iniciadas. Cada uno aparece en su propio chat, con Detener.",
  checking: "Buscando el conector…",
  connectorTitle: "Instalar el conector",
  connectorMissing:
    "Ejecuta esto una vez en un terminal. Esta página continuará sola cuando termine.",
  connectorOutdated:
    "El conector de este equipo es demasiado antiguo para los agentes locales. Ejecuta esto en un terminal para actualizarlo.",
  connected: "Conectado",
  driving: "Usando el navegador",
  notFound: "No se encontró en este equipo",
  notFoundHint: (agent: string) => `Instala primero ${agent} y vuelve aquí.`,
  connect: "Conectar",
  connecting: "Conectando…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent se añade a ${agent} ejecutando:`,
  restartHint: (agent: string) =>
    `Inicia una nueva sesión de ${agent} para usar este navegador.`,
  connectFailed: (agent: string) => `No se pudo conectar ${agent}`,
  access: "Acceso",
  canAct: "Puede actuar",
  readOnly: "Solo lectura",
  accessDescription:
    "En solo lectura puede ver las páginas, pero no hacer clic, escribir ni cambiarlas.",
  disconnect: "Desconectar",
  leftover: (agent: string) =>
    `${agent} conserva una entrada «openbrowseragent» sin uso en su configuración. Ya no puede conectarse; elimínala allí si quieres.`,
  stop: "Detener",
  chatRunning:
    "Un agente local está usando el navegador. Sus pasos se muestran aquí.",
  chatEnded:
    "Un agente local usó el navegador en este chat. No se puede continuar aquí.",
};
