export const pageTranslateEnUS = {
  menu: {
    translatePage: "Translate this page",
    showOriginal: "Show original",
  },
  menuItemLabel: "Translate this page / Show original",
  settingsTitle: "Page translation",
  settingsDescription:
    'Translate a page with the button on its edge, the keyboard shortcut or "Translate this page" in the right-click menu. Do the same again to show the original.',
  engine: "Translation engine",
  engineDescription: "Choose what translates pages.",
  engines: {
    model: "AI model",
    browser: "Built-in translator (on device)",
    google: "Google Translate (free)",
    microsoft: "Microsoft Translator (free)",
  },
  engineDetails: {
    model:
      "Your AI provider translates pages with the Translation model set in AI providers & models.",
    browser:
      "The browser translates on this device; no text leaves it. Each language is downloaded once.",
    google:
      "An unofficial free service, not a Google API. It can stop working at any time.",
    microsoft:
      "An unofficial free service, not a Microsoft API. It can stop working at any time.",
  },
  cloudNotice: {
    google:
      "Page text is sent to Google to translate it. If Google fails on a page, Microsoft translates the rest of it.",
    microsoft:
      "Page text is sent to Microsoft to translate it. If Microsoft fails on a page, Google translates the rest of it.",
  },
  engineNames: {
    model: "the AI model",
    browser: "the built-in translator",
    google: "Google",
    microsoft: "Microsoft",
  },
  privacyLink: "Privacy policy",
  modelDescription: "The model that translates pages.",
  targetLanguage: "Translate into",
  targetLanguageDescription:
    "Pages, video subtitles and the smart bar's Translate use this language. It doesn't change the extension's language.",
  followInterface: "Extension's language ({language})",
  display: "Display",
  displayDescription:
    "Original and translation keeps each paragraph and adds the translation under it.",
  displayModes: {
    bilingual: "Original and translation",
    translation: "Translation only",
  },
  translateMenus: "Also translate menus and buttons",
  translateMenusDescription:
    "When off, the short labels of the page's navigation, menus, buttons, tabs and footers stay as they are; headings, sentences and questions in them are still translated.",
  cache: "Saved translations",
  cacheDescription:
    "Translations are kept on this device for 30 days, so translated pages come back at once.",
  clearCache: "Clear saved translations",
  cacheCleared: "Saved translations cleared.",
  clearCacheFailed: "Couldn't clear saved translations",
  errors: {
    unavailable:
      "{engine} can't translate this page. Choose another engine in Page translation settings.",
    rateLimited:
      "{engine} is limiting requests from this network. Try again later or choose another engine in Settings.",
    refused:
      "{engine} refused to translate. Choose another engine in Settings.",
    network: "Couldn't reach {engine}. Check your connection and try again.",
    failed: "Some paragraphs couldn't be translated by {engine}.",
    allFailed:
      "Neither {engine} nor {fallback} could translate this page. Try again later or choose another engine in Settings.",
  },
  switched: {
    rateLimited:
      "Switched to {fallback} for this page: {engine} is limiting requests.",
    failed:
      "Switched to {fallback} for this page: {engine} isn't working right now.",
    unavailable:
      "Switched to {fallback} for this page: {engine} can't translate it here.",
  },
  browserMissing:
    "This browser has no built-in translator. Choose another engine.",
  notStarted:
    "Couldn't start translating this page. Reload the page and try again.",
  unavailablePage:
    "Can't translate this page: the browser doesn't let extensions change it.",
  button: {
    translating: "Translating…",
    hide: "Hide translate button",
    hideOnSite: "Hide on {site}",
    hideEverywhere: "Hide everywhere",
    setting: "Translate button on pages",
    settingDescription:
      'A small button on the edge of web pages translates the page or shows the original. Drag it to move it; it stays on the nearest edge of the window. It shows only on pages that aren\'t already in your "Translate into" language.',
    move: "Arrow keys move it along the edge; E moves it to the next edge.",
    hiddenSites: "Hidden on these sites",
    hiddenSitesDescription:
      "The button doesn't show on these sites. A site includes its subdomains.",
  },
  subtitles: {
    menu: "Translate subtitles",
    menuHide: "Hide translated subtitles",
    menuItemLabel: "Translate subtitles / Hide them (on videos)",
    noCaptions:
      "No subtitles found for this video yet. Turn on its captions in the player; they are translated as soon as they show.",
    liveOnly:
      "Translating the captions on screen as they show. To translate ahead, turn the player's captions off and on again.",
    noVideo: "No video to translate subtitles for here.",
    setting: "Translate video subtitles automatically",
    settingDescription:
      'Videos with subtitles show each line with its translation under it, on every site. "Translate subtitles" in a video\'s right-click menu turns them off or on for that video. When this is off, the menu and "Translate this page" still translate them.',
    style: {
      title: "Subtitle style",
      description:
        "How translated subtitles look over videos. Subtitles on screen change at once.",
      preview: "Preview",
      previewOriginal: "La rivière était haute ce printemps-là.",
      previewTranslation: "The river was high that spring.",
      background: "Background opacity",
      translationColor: "Translation color",
      originalColor: "Original color",
      colors: {
        grey: "Gray",
        theme: "Theme color",
      },
      pickColor: "Choose a color",
      hexColor: "Hex code",
      invalidColor: "Enter a hex color, like #ffcc00.",
      lowContrast: "May be hard to read on bright video.",
      font: "Font",
      fonts: {
        system: "System",
        serif: "Serif",
        monospace: "Monospace",
      },
      size: "Size",
      showOriginal: "Show the original line",
      showOriginalDescription: "When off, only the translation shows.",
    },
  },
};

export type PageTranslateLocaleMessages = typeof pageTranslateEnUS;
