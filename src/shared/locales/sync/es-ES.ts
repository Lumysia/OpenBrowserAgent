import { plural } from "../../plural";
import type { SyncMessages } from "./en-US";

export const syncEsES: SyncMessages = {
  statusTitle: "Estado de la sincronización",
  stateOff: "La sincronización está desactivada",
  stateNeverSynced: "Aún no se ha sincronizado",
  stateSynced: "Al día",
  stateSyncing: "Sincronizando…",
  statePending: plural({
    one: "{count} cambio esperando sincronización",
    other: "{count} cambios esperando sincronización",
  }),
  statePaused: "En pausa hasta las {time}",
  stateError: "La última sincronización ha fallado",
  stateAttention: "La sincronización necesita tu atención",
  lastSync: "Última sincronización: {time}",
  pausedRateLimit:
    "El servidor ha pedido reducir las peticiones (HTTP {status}). La sincronización se reanudará sola.",
  syncNow: "Sincronizar ahora",
  webDavOnly:
    "Solo con WebDAV: el almacenamiento de sincronización de la cuenta del navegador es demasiado pequeño.",
  groupSettings: "Ajustes",
  groupSettingsDescription:
    "Siempre se sincronizan: idioma, preferencias, proveedores de IA y servidores MCP sin sus claves, agentes con su MEMORY.md y USER.md, y habilidades sin sus archivos.",
  groupAlways: "Siempre",
  groupKeys: "Claves",
  groupKeysDescription:
    "Claves API, cabeceras de MCP e inicios de sesión con tu plan, cifrados con tu frase de contraseña de sincronización antes de salir de este dispositivo.",
  groupChats: "Chats",
  groupChatsDescription:
    "Historial de chats, sin adjuntos. Déjalo desactivado para chats solo locales.",
  groupFiles: "Archivos",
  groupFilesDescription:
    "Archivos de habilidades, archivos del espacio de trabajo de los agentes aparte de MEMORY.md y USER.md, y adjuntos de los chats (con los chats activados).",
  passphrase: "Frase de contraseña de sincronización",
  passphraseRepeat: "Repite la frase de contraseña",
  passphraseCreate:
    "Elige una frase de contraseña de sincronización. Cada dispositivo que sincroniza claves la pide una vez. No se puede recuperar: si la olvidas, elige otra y tus claves se quedan en cada dispositivo.",
  passphraseEnter:
    "Las claves están cifradas con una frase de contraseña de sincronización elegida en otro dispositivo. Introdúcela una vez para sincronizar las claves aquí.",
  passphraseChangeDescription:
    "Elige una nueva frase de contraseña de sincronización. Tus otros dispositivos la pedirán una vez.",
  passphraseTooShort: "Usa al menos {min} caracteres.",
  passphraseMismatch: "Las frases de contraseña no coinciden.",
  passphraseWrong:
    "Frase de contraseña incorrecta. Introduce la que elegiste en tu otro dispositivo.",
  passphraseSave: "Guardar frase de contraseña",
  passphraseChange: "Cambiar frase de contraseña",
  keysLocked:
    "Introduce la frase de contraseña de sincronización para sincronizar las claves en este dispositivo.",
  keysUnlocked:
    "Las claves se sincronizan cifradas con tu frase de contraseña de sincronización.",
  filesNotSynced:
    "Los archivos no se sincronizan en este dispositivo. Tus otros dispositivos los conservan tal como están.",
  warnings: {
    "unreliable-etags":
      "No se puede escribir en este servidor de forma segura. Usa un servidor WebDAV que envíe ETag fuertes.",
    "ignores-preconditions":
      "Este servidor no admite comprobaciones de versión; la sincronización lo resuelve sola.",
    "newer-format":
      "Otro dispositivo usa un formato de sincronización más reciente. Actualiza OpenBrowserAgent para seguir sincronizando.",
    "missing-content": "Falta parte del contenido sincronizado en el servidor.",
    quota:
      "El almacenamiento de sincronización de la cuenta del navegador está lleno. Desactiva algunos elementos o usa WebDAV.",
    "cloned-device":
      "Este navegador ahora se sincroniza como un dispositivo nuevo. Se conservan los cambios de ambos.",
    "recovered-root":
      "El archivo de sincronización del servidor estaba dañado. Se ha reconstruido con su copia anterior y los datos de este dispositivo.",
  },
  warningDetails: {
    "unreliable-etags":
      "Las versiones de archivo de este servidor no son fiables, así que este dispositivo no sube sus cambios. Sigue descargando los cambios de otros dispositivos.",
    "ignores-preconditions":
      "Si dos dispositivos guardan a la vez, una subida puede sobrescribir la otra. Cada dispositivo conserva sus cambios y los vuelve a combinar en la siguiente sincronización. Si ambos cambiaron el mismo valor, se conserva el cambio más reciente.",
    "missing-content":
      "Este dispositivo conserva su copia hasta que otro dispositivo la vuelva a subir.",
    "cloned-device":
      "Otro navegador se estaba sincronizando como este dispositivo, por ejemplo un perfil de navegador copiado o una copia de seguridad restaurada en otro equipo.",
    "recovered-root":
      "Ocurre cuando una subida se interrumpe a medias. No se ha perdido nada en tus dispositivos: cada uno vuelve a subir sus cambios.",
  },
  massDeleteTitle: "Confirma eliminaciones desde otro dispositivo",
  massDeleteDescription:
    "La última sincronización eliminaría {count} de {total} elementos de {collection} en este dispositivo.",
  massDeleteApply: "Eliminar en este dispositivo",
  massDeleteKeep: "Conservar y volver a subir",
  massDeleteLocalTitle: "Confirma eliminaciones en este dispositivo",
  massDeleteLocalDescription:
    "Faltan {count} de {total} elementos de {collection} en este dispositivo. La sincronización los eliminaría en todos los dispositivos.",
  massDeleteLocalApply: "Eliminar en todos los dispositivos",
  massDeleteLocalKeep: "Restaurar en este dispositivo",
  choiceTitle: "Sincronizar este dispositivo",
  choiceOff: "Desactivada",
  choiceBrowser: "Cuenta del navegador",
  choiceWebDav: "WebDAV",
  choiceOffHint: "Todo se queda en este dispositivo.",
  whatSyncs: "Qué se sincroniza",
  copyCode: "Copiar código de sincronización para otro dispositivo",
  codeCopied: "Código de sincronización copiado",
  codeTitle: "Código de sincronización",
  pasteCode: "Pegar el código de sincronización de otro dispositivo",
};
