import { getBrowserApi } from "../shared/browser-api";
import { readSetupFinished, watchSetupFinished } from "../shared/setup-gate";
import { TOOLBAR_MENU_PAGE } from "../shared/side-panel";

let finished: boolean | undefined;

function apply(value: boolean) {
  finished = value;
  const api = getBrowserApi();
  return (api.action ?? api.browserAction)
    ?.setPopup({ popup: value ? TOOLBAR_MENU_PAGE : "" })
    ?.catch(console.warn);
}

export function setupSetupGate() {
  getBrowserApi()
    .sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false })
    .catch(console.warn);
  readSetupFinished().then(apply).catch(console.warn);
  watchSetupFinished(apply);
}

export function knownSetupFinished() {
  return finished;
}

export async function setupFinished() {
  if (finished === undefined) await apply(await readSetupFinished());
  return finished!;
}
