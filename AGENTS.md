# OpenBrowserAgent

## Project Goal

OpenBrowserAgent is a WXT/Vite/React/TypeScript browser extension for AI-assisted browsing, page understanding, and browser automation.

## Hard Constraints

- Keep the product name as `OpenBrowserAgent` unless the user explicitly requests another unrelated brand.
- Keep the repository self-contained and maintainable as a normal source project.
- Do not add third-party brand names, domains, extension IDs, or DOM prefixes unless they are required provider names or user-facing integrations.

## Stack

- WXT for extension entrypoints and manifest generation.
- React + TypeScript for UI.
- shadcn-style components live under `src/ui/components`.
- Radix primitives and `class-variance-authority` are allowed for shadcn-compatible components.
- Shared storage/types/browser helpers live under `src/shared`.

## UI Rules

- Use local shadcn/Radix components from `src/ui/components` for reusable controls and interactions. If a primitive is missing, add a local wrapper instead of building one-off DOM behavior.
- Avoid raw ad-hoc controls, feature-specific CSS, and compatibility layers. When replacing UI, remove the old selectors, state, and event handling in the same change.
- Keep the sidepanel compact, responsive, theme-aware, and consistent with OpenBrowserAgent branding. Use shared CSS variables and ensure long labels/IDs cannot push actions out of view.
- Settings surfaces must share the same visual language across sections. Reuse or extract common structures for headers, summaries, badges, actions, rows, chips, popovers, and empty states.
- Do not fix UI issues with narrow one-off patches. If a pattern repeats, fix the shared component/class/variant.
- Typography, actions, destructive states, icon-only buttons, tooltips, feedback states, icons, spacing, and microcopy should be consistent and accessible.
- Keep animations subtle and preserve real streaming/typing affordances unless the user explicitly accepts a UX tradeoff.

## Communication Rules

- Respond in Chinese when the user writes in Chinese, unless the user explicitly requests another language or the response is constrained by code, logs, commands, or external text.

## Code Quality Rules

- Prefer the best maintainable engineering solution over the smallest possible diff. Do not use narrow one-off patches to hide symptoms, bypass shared contracts, or fix only the visible call site. If a problem points to a shared abstraction, state flow, sync protocol, rendering pipeline, or data contract, fix that layer instead.
- When a bug crosses state management, synchronization, background protocols, tool execution, or UI rendering, inspect the full flow and fix the shared abstraction or contract rather than adding local special cases.
- Prefer simpler, more general logic over accumulating special cases. Refactors should reduce conceptual complexity, clarify ownership, and make future behavior easier to reason about. Check a design against these rules before proposing it: needing a per-site or per-vendor branch means the general signal hasn't been found yet.
- Do not guess root causes. If the code path or trace mapping is unclear, gather evidence first; for production/minified performance issues, build with sourcemaps or temporary diagnostics and ask the user for a new trace/repro instead of patching by assumption.
- For performance work, use trace/profile evidence when available and optimize the proven root cause rather than the easiest hotspot. Do not degrade streaming UX, animations, responsiveness, data consistency, or browser-extension protocol behavior to reduce CPU unless the user explicitly accepts that tradeoff.
- Revert or replace changes that are proven ineffective or cause functional regressions. Do not keep a performance patch just because it improves a metric if it breaks rendering, drops content, changes sync semantics, or creates stale UI.
- Refactor when it improves correctness, removes duplication, clarifies ownership, or prevents repeat regressions. Keep refactors focused on the problem area and verify behavior end to end.
- Keep React state updaters pure. Do not perform storage writes, network calls, logging-only side effects, port messages, or other side effects inside functional state updater callbacks; expose explicit APIs or effects for immediate persistence when needed.
- Do not add hardcoded language detection. UI language settings are only for extension chrome/localized UI, not assistant replies.
- Extension UI text must prefer stored UI language (`storage.language` with local registries). Use `chrome.i18n` only as fallback or where stored language is unavailable.
- Avoid hardcoded theme colors and user-facing strings. Use shared CSS variables and locale files under `src/shared/locales`.
- No comments in code. Names and structure explain it; keep one only when the code cannot be understood without it, or a file header must carry it (licence, tool directive, shebang). Never add a comment that restates a line, narrates a change or describes the setup.
- Do not add placeholder hacks, debug logs, or narrow special-case branches without an explicit product requirement.
- Code that runs on every website (page translation, smart bar, page tools) decides from structure and meaning: tags, roles, ARIA, `translate`, computed style and layout. Never from the site's hostname, its own class names or ids, or rules tuned to one page's strings. Text-shape rules (case, English words, Latin script) apply only together with a structural signal; count words with `Intl.Segmenter` and take locale data (dates, numbers) from `Intl` for the page's language. Class names of widely used libraries are a last resort when no structural signal exists. Check a rule on several unrelated sites, and pin the general rule in tests, not one site's strings.
- Don't infer what a model or service can do from its model name or hostname. Use the model catalog Pi ships, what the server reports, or an explicit provider setting with a sensible default.
- Error fallbacks look at the status code and structured error fields, and only at what this request actually sent. Loose words in error text are not evidence.
- Keep localization complete: update every supported locale for user-facing UI strings, keep Simplified and Traditional Chinese separate, and do not expose unimplemented locales. Use the terms in `docs/translation-glossary.md`, and add new concepts there in the same change.
- Prefer real streaming over simulated streaming. Do not wait for a full model response and then fake token chunks when the provider supports streaming.
- Stored data and the sync format are public: users install releases and upgrade in place. A change that existing stored or synced data would no longer read correctly needs a migration in the same change, tested against data written by the last release. Prefer additive changes (new optional fields, new record types), which older and newer versions both keep as stored. Bump the sync root format only when an older version could not handle the new one safely, and keep reading the previous format. The "no compatibility layers" rule covers UI and code, not user data.
- A new stored kind or variant (a trigger, a record type) must survive a round trip through the last release: read that release's normalizer, avoid field names it strips or reinterprets, read back what it writes for kinds it doesn't know (such as `{ kind: "unknown", storedKind }`), and test that round trip.
- Keep preferences explicit and defaulted in storage. New preferences should have a type, a storage default, and a settings control when user-facing.
- Settings changes must take effect in the UI immediately. Do not couple visible state updates to delayed `chrome.storage.sync` writes; persist a local immediate value/cache first and let sync flush in the background.
- Define each list or value once (tag groups, limits, pixel tolerances, z-layers, endpoints, policy/protocol values) in a registry, config or typed constant, and build variants from it, so copies cannot drift apart.
- UI navigation that opens options pages or existing web URLs should reuse and focus an existing tab instead of blindly creating duplicates. Use shared tab-navigation helpers for settings, source citations, references, and similar UI links; reserve raw `chrome.tabs.create` for explicit browser automation tools or product flows that must open a new tab.
- Keep source files under 500 lines by default. If a file approaches the limit, split by responsibility into components, hooks, helpers, registries, or feature modules before adding more behavior. Exceptions require a clear reason such as generated code, static data, or compact protocol/schema declarations.
- Format changed source files with Prettier before verification.

## Browser Tool Rules

- Browser automation tool names are part of the internal sidepanel/background protocol; keep them stable unless changing both sides together.
- Tools that need tab DOM access should use `chrome.scripting.executeScript` and return serializable JSON only.
- If a tool needs a Chrome permission, update `wxt.config.ts` explicitly.
- Do not silently remove existing tool names; sidepanel and background protocol compatibility matters.

## Releases

- Releases are published by `.github/workflows/release.yml` when a `v*` tag is pushed. Don't upload release files by hand. The version lives only in `package.json`: bump it with `npm version <version> --no-git-tag-version` (updates `package.json` and `package-lock.json`) through a PR first, then tag the merged commit as `v<version>`. WXT derives the manifest `version` (`0.2.0`) and `version_name` (`0.2.0-beta.1`) from it; don't add them to `wxt.config.ts`. A tag with a suffix (`v0.2.0-beta.1`) becomes a pre-release.
- `npm run release` does a stable release from `origin/main` by itself and is safe to run on a schedule. It releases only when there are `## Unreleased` notes, a `feat`, `fix`, `perf`, `revert` or breaking commit touched the product, or a shipped (non-dev) library changed. It picks the version (below 1.0 `feat` or breaking is a minor, the rest a patch), opens the bump PR, waits for both required checks, merges, tags and follows `release.yml` through the store submission. A rerun picks up where a stopped one left off. `--dry-run` only says what it would do. It needs `gh` signed in with write access, and `unzip`.
- The script holds the release when the manifest's permissions, sites, name or description, or `store/listing/`, `store/privacy-practices.txt`, the screenshots or graphics differ from the last release. Update the store dashboard, then run the command the report names (`--store-done <id>`). A hold or a failure is reported in the issue "Release needs attention", and a failed release run blocks the next release until it passes or that issue is closed. Pre-releases stay manual.
- The release title is the tag alone, for example `v0.1.0`.
- Release notes come from `CHANGELOG.md`: user-visible changes go under `## Unreleased` in the PR that makes them, written for users (what changed for them, not how). The version bump PR renames that heading to `## <version> - <date>` and adds a fresh `## Unreleased` above it. The release workflow publishes that section followed by GitHub's list of merged PRs, and fails if the section is missing; a unit test checks the current `package.json` version has one.
- The same workflow submits the Chrome package to the Chrome Web Store for review (API v2, `wxt submit`), except for pre-releases. It needs repository variables `CHROME_EXTENSION_ID`, `CHROME_PUBLISHER_ID`, `CHROME_SERVICE_ACCOUNT_EMAIL` and the secret `CHROME_SERVICE_ACCOUNT_KEY`, and is skipped until `CHROME_EXTENSION_ID` is set. The store only accepts a version higher than the one it has.
- Store listing assets live in `store/`. When a release changes permissions, kinds of data or data recipients, update `store/privacy-practices.txt`. Change `store/listing/` and the screenshots only as `store/README.md` allows: every listing change is a hand paste in every language.

## Verification

Run after meaningful changes:

```bash
npm run compile
npm run build
```

- Always run `npm run build` after UI changes before telling the user to review or reload the extension.
- Browser tests (`npm run test:browser:all`, also in CI) run the Chrome build: run `npm run build:chrome` first. They use `CHROMIUM` or a Chromium on `PATH`, headed unless `OBA_HEADLESS=1`. Build them on the shared harness (`tests/browser-harness.mjs`, `tests/cdp-input.mjs`), import product constants instead of copying them, and wait for a signal the product gives rather than a fixed delay.
- If a production/minified issue cannot be located confidently, create a sourcemap-enabled build or add temporary diagnostics, then ask for a new trace/repro. Do not commit temporary diagnostics or sourcemap-only config unless explicitly requested.

Search for unintended third-party branding before final release work:

```bash
rg -i "<unintended brand patterns>" .
```

## Git

- Use Angular-style commit messages.
- Keep commits focused and avoid mixing unrelated changes when possible.
- Before committing, review the pending diff against every rule in this file. Check each changed file for UI rules, code quality rules, browser tool protocol stability, localization completeness, source-file size, formatting, and required verification. Do not commit until the review is complete and any exceptions are explicit.
