import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureDeDE: ReplyFailureLocaleMessages = {
  signIn: "Ihre Anmeldung bei {name} ist abgelaufen.",
  signInMissing: "Auf diesem Gerät sind Sie nicht bei {name} angemeldet.",
  signInAgain: "Erneut anmelden",
  keyRejected: "{name} hat den API-Schlüssel nicht akzeptiert.",
  openKey: "API-Schlüssel öffnen",
  rateLimited:
    "{name} begrenzt gerade die Anfragen. Versuchen Sie es in ein paar Minuten erneut.",
  rateLimitedAt:
    "{name} begrenzt gerade die Anfragen. Versuchen Sie es nach {time} erneut.",
  quotaPlan: "Sie haben das Nutzungslimit von {name} erreicht.",
  quotaPlanResets:
    "Sie haben das Nutzungslimit von {name} erreicht. Nächste Zurücksetzung: {time}.",
  quotaWorkspace:
    "Der Arbeitsbereich bei {name} hat sein Nutzungslimit erreicht. Bitten Sie den Administrator Ihres Arbeitsbereichs, es zu erhöhen.",
  quotaCredit:
    "Guthaben oder Kontingent bei {name} sind aufgebraucht. Laden Sie Guthaben auf oder prüfen Sie Ihr Abo auf der Website und versuchen Sie es dann erneut.",
  unavailable:
    "Bei {name} ist ein Problem aufgetreten. Versuchen Sie es gleich noch einmal.",
  offline:
    "{name} war nicht erreichbar. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
  retry: "Erneut versuchen",
};
