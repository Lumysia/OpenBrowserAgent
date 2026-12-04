const END_MARKER = "[[end]]";

export function markItems(items: Array<{ id: number; text: string }>) {
  return [
    ...items.flatMap((item) => [`[[${item.id}]]`, item.text]),
    END_MARKER,
  ].join("\n");
}

const HEADER = /^\s*\[\[\s*(\d+|end)\s*\]\]\s*(.*)$/i;
const FENCE = /^\s*```/;

type MarkedItem = { id: number; text: string };

export function createMarkedStreamParser() {
  let buffer = "";
  let current: { id: number; lines: string[] } | undefined;
  let ended = false;
  const done = new Set<number>();

  const finish = (): MarkedItem[] => {
    const item = current;
    current = undefined;
    if (!item || done.has(item.id)) return [];
    const text = item.lines.join("\n").trim();
    if (!text) return [];
    done.add(item.id);
    return [{ id: item.id, text }];
  };

  const line = (value: string): MarkedItem[] => {
    if (ended || FENCE.test(value)) return [];
    const header = HEADER.exec(value);
    if (header) {
      const completed = finish();
      if (header[1].toLowerCase() === "end") ended = true;
      else
        current = {
          id: Number(header[1]),
          lines: header[2] ? [header[2]] : [],
        };
      return completed;
    }
    current?.lines.push(value);
    return [];
  };

  return {
    push(delta: string): MarkedItem[] {
      buffer += delta;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      return lines.flatMap(line);
    },
    end(): MarkedItem[] {
      const rest = buffer;
      buffer = "";
      return [...(rest ? line(rest) : []), ...(ended ? [] : finish())];
    },
    partial(): MarkedItem | undefined {
      if (ended || !current || done.has(current.id)) return undefined;
      const tail = /^\s*(\[|`)/.test(buffer) ? "" : buffer;
      const text = [...current.lines, tail].join("\n").trim();
      return text ? { id: current.id, text } : undefined;
    },
  };
}
