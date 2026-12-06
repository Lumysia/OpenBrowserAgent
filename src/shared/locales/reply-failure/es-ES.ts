import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureEsES: ReplyFailureLocaleMessages = {
  signIn: "Tu inicio de sesión en {name} ha caducado.",
  signInMissing: "No has iniciado sesión en {name} en este dispositivo.",
  signInAgain: "Iniciar sesión de nuevo",
  keyRejected: "{name} no aceptó la clave API.",
  openKey: "Abrir clave API",
  rateLimited:
    "{name} está limitando las solicitudes ahora mismo. Inténtalo de nuevo en unos minutos.",
  rateLimitedAt:
    "{name} está limitando las solicitudes ahora mismo. Inténtalo de nuevo después de las {time}.",
  unavailable:
    "{name} tuvo un problema por su parte. Inténtalo de nuevo en un momento.",
  offline:
    "No se pudo conectar con {name}. Revisa tu conexión e inténtalo de nuevo.",
  retry: "Reintentar",
};
