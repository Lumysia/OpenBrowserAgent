import motionCss from "./styles/motion.css?inline";
import pageSurfaceCss from "./styles/page-surface.css?inline";
import tokensCss from "./styles/tokens.css?inline";

export function pageShadowCss(
  rootClass: string,
  rootSheets: string[],
  sheets: string[],
) {
  return [
    ":host { all: initial !important; }",
    ...[tokensCss, motionCss, ...rootSheets].map((css) =>
      css.replaceAll(":root", `.${rootClass}`),
    ),
    pageSurfaceCss,
    ...sheets,
  ].join("\n");
}
