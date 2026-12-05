const MIN_SHARED_LABELS = 2;

function labelsOf(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    if (!/^https?:$/.test(protocol) || hostname.startsWith("[")) return [];
    return hostname.toLowerCase().split(".");
  } catch {
    return [];
  }
}

export function sameSite(first: string, second: string) {
  const left = labelsOf(first);
  const right = labelsOf(second);
  if (!left.length || !right.length) return false;
  if (left.join(".") === right.join(".")) return true;
  if (/^\d+$/.test(left.at(-1) ?? "") || /^\d+$/.test(right.at(-1) ?? ""))
    return false;
  let shared = 0;
  while (
    shared < left.length &&
    shared < right.length &&
    left.at(-1 - shared) === right.at(-1 - shared)
  )
    shared++;
  return shared >= MIN_SHARED_LABELS;
}
