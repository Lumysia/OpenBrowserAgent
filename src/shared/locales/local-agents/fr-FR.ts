import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsFrFR: LocalAgentsLocaleMessages = {
  title: "Agents locaux",
  description:
    "Permettez aux agents de programmation de cet ordinateur, comme Claude Code ou Codex, d’utiliser ce navigateur avec vos onglets et vos connexions. Chacun apparaît dans sa propre discussion, avec Arrêter.",
  checking: "Recherche du connecteur…",
  connectorTitle: "Installer le connecteur",
  connectorMissing:
    "Exécutez ceci une fois dans un terminal. Cette page continue toute seule une fois terminé.",
  connectorOutdated:
    "Le connecteur de cet ordinateur est trop ancien pour les agents locaux. Exécutez ceci dans un terminal pour le mettre à jour.",
  connected: "Connecté",
  driving: "Utilise le navigateur",
  notFound: "Introuvable sur cet ordinateur",
  notFoundHint: (agent: string) =>
    `Installez d’abord ${agent}, puis revenez ici.`,
  connect: "Connecter",
  connecting: "Connexion…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent s’ajoute à ${agent} en exécutant :`,
  restartHint: (agent: string) =>
    `Démarrez une nouvelle session ${agent} pour utiliser ce navigateur.`,
  connectFailed: (agent: string) => `Impossible de connecter ${agent}`,
  access: "Accès",
  canAct: "Peut agir",
  readOnly: "Lecture seule",
  accessDescription:
    "En lecture seule, l’agent peut regarder les pages mais pas cliquer, saisir ni les modifier.",
  disconnect: "Déconnecter",
  leftover: (agent: string) =>
    `${agent} garde une entrée « openbrowseragent » inutilisée dans ses réglages. Elle ne peut plus se connecter ; supprimez-la là-bas si vous le souhaitez.`,
  stop: "Arrêter",
  chatRunning:
    "Un agent local utilise le navigateur. Ses étapes s’affichent ici.",
  chatEnded:
    "Un agent local a utilisé le navigateur dans cette discussion. Elle ne peut pas être poursuivie ici.",
};
