export const HIDDEN_BOX_PX = 2;
export const SUBPIXEL_PX = 1;
const NORMAL_LINE_HEIGHT = 1.2;

const styleOf = (element: Element) =>
  element.ownerDocument.defaultView!.getComputedStyle(element);

export function boxOf(element: Element) {
  let current = element;
  while (current.parentElement && styleOf(current).display === "contents")
    current = current.parentElement;
  return current;
}

export function clipsOverflow(style: CSSStyleDeclaration) {
  return /hidden|clip/.test(`${style.overflowX} ${style.overflowY}`);
}

export function isHorizontalFlex(style: CSSStyleDeclaration) {
  return (
    /flex/.test(style.display) && !style.flexDirection.startsWith("column")
  );
}

export function isRow(style: CSSStyleDeclaration) {
  if (/flex/.test(style.display)) return isHorizontalFlex(style);
  return (
    /grid/.test(style.display) &&
    style.gridTemplateColumns.trim().split(/\s+/).length > 1
  );
}

const BLOCK_DISPLAY = /^(block|flow-root|flex|grid|table|list-item)\b/;

export function isBlockBox(element: Element) {
  const style = styleOf(element);
  return (
    BLOCK_DISPLAY.test(style.display) &&
    !/absolute|fixed/.test(style.position) &&
    (!style.float || style.float === "none")
  );
}

export function lineHeightOf(style: CSSStyleDeclaration) {
  return (
    parseFloat(style.lineHeight) ||
    parseFloat(style.fontSize) * NORMAL_LINE_HEIGHT
  );
}

export function hasBackground(style: CSSStyleDeclaration) {
  return (
    !/^(transparent|rgba\(.*,\s*0\))$/.test(style.backgroundColor) ||
    style.backgroundImage !== "none"
  );
}

const codeViews = new WeakMap<Element, boolean>();
const PRESERVED_SPACE = /^(pre|pre-wrap|break-spaces)$/;
const MONOSPACE = /(^|,)\s*(ui-)?monospace\s*(,|$)/i;

export function isCodeView(element: Element) {
  let known = codeViews.get(element);
  if (known === undefined) {
    const style = styleOf(element);
    known =
      PRESERVED_SPACE.test(style.whiteSpace) &&
      MONOSPACE.test(style.fontFamily);
    codeViews.set(element, known);
  }
  return known;
}

const LIGATURES = /"liga"(?!\s+(0|off))/;

export function isLigatureIcon(element: Element) {
  return LIGATURES.test(styleOf(element).fontFeatureSettings);
}

export function isVisuallyHidden(element: Element) {
  const box = element.getBoundingClientRect();
  if (box.width < HIDDEN_BOX_PX || box.height < HIDDEN_BOX_PX) return true;
  const style = styleOf(element);
  if (style.position !== "absolute" && style.position !== "fixed") return false;
  return (
    style.opacity === "0" || /^(circle\(0(px)?|inset\(50%)/.test(style.clipPath)
  );
}
