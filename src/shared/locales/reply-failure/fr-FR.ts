import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureFrFR: ReplyFailureLocaleMessages = {
  signIn: "Votre connexion à {name} a expiré.",
  signInAgain: "Se reconnecter",
  keyRejected: "{name} n’a pas accepté la clé API.",
  openKey: "Ouvrir la clé API",
  rateLimited:
    "{name} limite les requêtes pour le moment. Réessayez dans quelques minutes.",
  rateLimitedAt:
    "{name} limite les requêtes pour le moment. Réessayez après {time}.",
  unavailable:
    "{name} rencontre un problème de son côté. Réessayez dans un instant.",
  offline:
    "Impossible de joindre {name}. Vérifiez votre connexion et réessayez.",
  retry: "Réessayer",
};
