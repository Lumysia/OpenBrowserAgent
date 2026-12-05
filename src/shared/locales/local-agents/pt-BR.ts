import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsPtBR: LocalAgentsLocaleMessages = {
  title: "Agentes locais",
  description:
    "Permita que agentes de programação deste computador, como Claude Code ou Codex, usem este navegador com suas abas e logins. Cada um aparece em seu próprio chat, com Parar.",
  checking: "Procurando o conector…",
  connectorTitle: "Instalar o conector",
  connectorMissing:
    "Execute isto uma vez em um terminal. Esta página continua sozinha quando terminar.",
  connectorOutdated:
    "O conector deste computador é antigo demais para agentes locais. Execute isto em um terminal para atualizá-lo.",
  connected: "Conectado",
  driving: "Usando o navegador",
  notFound: "Não encontrado neste computador",
  notFoundHint: (agent: string) =>
    `Instale o ${agent} primeiro e depois volte aqui.`,
  connect: "Conectar",
  connecting: "Conectando…",
  connectPreview: (agent: string) =>
    `O OpenBrowserAgent se adiciona ao ${agent} executando:`,
  restartHint: (agent: string) =>
    `Inicie uma nova sessão do ${agent} para usar este navegador.`,
  connectFailed: (agent: string) => `Não foi possível conectar o ${agent}`,
  access: "Acesso",
  canAct: "Pode agir",
  readOnly: "Somente leitura",
  accessDescription:
    "Em somente leitura, ele pode ver as páginas, mas não clicar, digitar nem alterá-las.",
  disconnect: "Desconectar",
  leftover: (agent: string) =>
    `O ${agent} mantém uma entrada \"openbrowseragent\" sem uso nas configurações dele. Ela não consegue mais se conectar; remova-a lá se quiser.`,
  stop: "Parar",
  chatRunning:
    "Um agente local está usando o navegador. As etapas dele aparecem aqui.",
  chatEnded:
    "Um agente local usou o navegador neste chat. Não é possível continuar aqui.",
};
