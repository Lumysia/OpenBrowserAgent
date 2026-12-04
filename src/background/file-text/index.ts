import { officeText } from "./office";
import { pdfText } from "./pdf";

export async function documentText(bytes: Uint8Array) {
  const signature = String.fromCharCode(...bytes.subarray(0, 5));
  try {
    const text =
      signature === "%PDF-"
        ? await pdfText(bytes)
        : signature.startsWith("PK")
          ? await officeText(bytes)
          : undefined;
    return text?.trim() || undefined;
  } catch {
    return undefined;
  }
}
