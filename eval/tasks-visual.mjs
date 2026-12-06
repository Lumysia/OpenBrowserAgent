const result = (ok, detail) => ({ ok: !!ok, detail });
const posted = (posts, path) => posts.some((post) => post.path === path);
const before = (answer, first, second) => {
  const a = answer.search(first);
  const b = answer.search(second);
  return a >= 0 && b >= 0 && a < b;
};

export const VISUAL_TASKS = [
  {
    id: "compare-light",
    tabs: ["/lights"],
    prompt:
      "Look at this crossing light, press Advance, then look again. Which lamp was lit before and which is lit now?",
    check: ({ answer, posts }) =>
      result(
        posted(posts, "/api/advance") &&
          before(answer, /\bred\b/i, /\bgreen\b/i),
        { pressed: posted(posts, "/api/advance") },
      ),
  },
  {
    id: "compare-marker",
    tabs: ["/radar"],
    prompt:
      "On this field map, note where the marker is, press Move marker, and tell me in which corner it was before and in which corner it is after.",
    check: ({ answer, posts }) =>
      result(
        posted(posts, "/api/move") &&
          before(
            answer,
            /top[\s-]*left|upper[\s-]*left/i,
            /bottom[\s-]*right|lower[\s-]*right/i,
          ),
        { pressed: posted(posts, "/api/move") },
      ),
  },
  {
    id: "compare-bars",
    tabs: ["/bars"],
    prompt:
      "Which bar of this chart is the tallest? Press Refresh data and tell me which bar is the tallest afterwards, and what changed.",
    check: ({ answer, posts }) =>
      result(
        posted(posts, "/api/refresh") &&
          before(answer, /\b(bar\s+)?B\b/, /\b(bar\s+)?D\b/),
        { pressed: posted(posts, "/api/refresh") },
      ),
  },
];
