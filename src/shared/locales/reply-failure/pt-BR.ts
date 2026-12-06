import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailurePtBR: ReplyFailureLocaleMessages = {
  signIn: "Seu login em {name} expirou.",
  signInMissing: "Você não entrou em {name} neste dispositivo.",
  signInAgain: "Entrar de novo",
  keyRejected: "{name} não aceitou a chave de API.",
  openKey: "Abrir chave de API",
  rateLimited:
    "{name} está limitando as solicitações agora. Tente de novo em alguns minutos.",
  rateLimitedAt:
    "{name} está limitando as solicitações agora. Tente de novo depois das {time}.",
  unavailable:
    "{name} teve um problema do lado dele. Tente de novo daqui a pouco.",
  offline:
    "Não foi possível acessar {name}. Verifique sua conexão e tente de novo.",
  retry: "Tentar de novo",
};
