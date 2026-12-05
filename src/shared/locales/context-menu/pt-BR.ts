import type { ContextMenuLocaleMessages } from "./en-US";

export const contextMenuPtBR: ContextMenuLocaleMessages = {
  items: {
    ask: "Perguntar sobre esta página",
    askSelection: 'Perguntar sobre "%s"',
    summarizePage: "Resumir esta página",
    summarizeSelection: "Resumir o texto selecionado",
    searchPage: "Pesquisar na web sobre esta página",
    searchSelection: 'Pesquisar "%s" na web',
    translateSelection: 'Traduzir "%s"',
    summarizeLink: "Resumir a página do link",
    copyMarkdown: "Copiar como Markdown",
  },
  searchSelectionRequest: "Pesquisar na web sobre o texto selecionado",
  copied: "Copiado como Markdown",
  copyFailed:
    "Não foi possível copiar para a área de transferência. Clique na página e tente novamente.",
  copyUnavailable:
    "Não é possível copiar esta página: o navegador não permite que extensões a leiam.",
  settingsDescription:
    "Ações do OpenBrowserAgent no menu que abre quando você clica com o botão direito em uma página.",
  enable: "Mostrar no menu de contexto",
  enableDescription:
    "Adiciona um submenu do OpenBrowserAgent quando você clica com o botão direito em uma página, link, imagem ou texto selecionado.",
  itemsTitle: "Itens do menu",
  itemsDescription:
    "As ações que abrem o painel lateral entregam a página ao seu agente. Copiar como Markdown não usa IA.",
  pinnedDescription:
    "As habilidades fixadas rodam no painel lateral sobre a página, o texto selecionado ou o link em que você clica com o botão direito.",
  itemLabels: {
    ask: "Perguntar sobre esta página ou o texto selecionado",
    translateSelection:
      "Traduzir o texto selecionado (com “Traduzir” da barra inteligente)",
    searchWeb: "Pesquisar na web sobre esta página ou o texto selecionado",
    copyMarkdown: "Copiar como Markdown",
  },
};
