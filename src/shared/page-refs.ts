export const TOP_FRAME_ID = 0;

export const REF_SOURCE = String.raw`(?:f\d+)?e\d+`;

const FRAME_REF = /^f(\d+)e\d+$/;

export function refPrefix(frameId: number) {
  return frameId === TOP_FRAME_ID ? "" : `f${frameId}`;
}

export function frameOfRef(ref: unknown) {
  const match = FRAME_REF.exec(String(ref ?? "").trim());
  return match ? Number(match[1]) : TOP_FRAME_ID;
}
