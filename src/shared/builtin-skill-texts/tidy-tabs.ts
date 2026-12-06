export const tidyTabs = {
  name: "tidy-tabs",
  description:
    'Tidy the user\'s browser tabs: close duplicates, group related tabs, find ones no longer needed. Use for "tidy/organise/clean up my tabs", "too many tabs", "close duplicates", "group my tabs".',
  body: `# Tidy tabs

- Duplicates are the same page (same URL, ignoring #fragments and tracking parameters). Related sets share a site, topic or task (for example three product pages being compared). Probably done are search result pages, sign-in or confirmation pages and blank tabs.
- Leave alone the active tab, pinned or playing tabs, tabs with a form being filled, and groups the user already made.
- Duplicates: keep one copy (the active or first one) and close the others. Related sets: one group each, with a short title (1–3 words) and a colour. Probably done: suggest closing them, never close them on a guess.
- Grouping is harmless and can be undone, so you may do it right away. Closing cannot be undone: unless the user already told you to go ahead, show the plan as a short list and ask (\`ask\`) before closing anything.
- Report what you closed (titles), the groups you made and the tab count before and after.
`,
};
