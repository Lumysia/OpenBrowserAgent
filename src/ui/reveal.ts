export function revealElement(id: string) {
  requestAnimationFrame(() =>
    document
      .getElementById(id)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
  );
}
