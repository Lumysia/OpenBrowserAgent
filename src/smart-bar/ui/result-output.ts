import {
  dictionaryPlainText,
  readDictionaryAnswer,
  SMART_BAR_RESULT_FORMAT,
  type DictionaryEntry,
  type DictionaryLabels,
} from "../../shared/smart-bar-dictionary";
import type { SmartBarResult } from "./store";

export type SmartBarOutput = {
  entry?: DictionaryEntry;
  pending: boolean;
  shown: string;
  copy: string;
  write: string;
};

export function smartBarOutput(
  result: SmartBarResult,
  labels: DictionaryLabels,
): SmartBarOutput {
  const plain = (text: string, pending = false) => ({
    pending,
    shown: text,
    copy: text.trim(),
    write: text.trim(),
  });
  if (
    result.format !== SMART_BAR_RESULT_FORMAT.dictionary ||
    result.status === "error" ||
    result.status === "tooLong"
  )
    return plain(result.text);
  const reading = readDictionaryAnswer(
    result.text,
    result.status !== "streaming",
  );
  if (reading.kind === "pending") return plain("", true);
  if (reading.kind === "text") return plain(reading.text);
  const { entry } = reading;
  return {
    entry,
    pending: false,
    shown: "",
    copy: dictionaryPlainText(entry, labels),
    write: entry.translation || "",
  };
}
