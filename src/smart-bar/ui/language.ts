import { languageDetect } from "../../shared/language-detector";
import {
  textLanguage,
  type DetectLanguage,
} from "../../shared/speech-language";
import { selectionLanguage, type SelectionSnapshot } from "../selection";

const DETECT_WAIT_MS = 800;

export const detectLanguage = languageDetect();

function detectUntil(deadline: number): DetectLanguage {
  return (text) =>
    Promise.race([
      detectLanguage(text),
      new Promise<undefined>((resolve) =>
        setTimeout(() => resolve(undefined), deadline - Date.now()),
      ),
    ]);
}

export function selectedTextLanguage(snapshot: SelectionSnapshot) {
  return textLanguage(
    snapshot.text,
    selectionLanguage(snapshot),
    detectUntil(Date.now() + DETECT_WAIT_MS),
  );
}
