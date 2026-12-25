import { applyAppearance, applySurfaceColors } from "@octolo/js-ui";
import type { Appearance } from "../model/types.ts";
const cssVars: Record<string, string> = {
  cellGap: "--jsc-cell-gap",
  accentColor: "--jsc-accent",
};
export const defaultAppearance: Required<
  Pick<Appearance, "theme" | "size" | "colorScheme">
> = { theme: "default", size: "normal", colorScheme: "auto" };
export function paintAppearance(root: HTMLElement, appearance: Appearance) {
  root.classList.add("jsc-surface");
  for (const name of [
    "--jsc-custom-radius",
    "--jsc-custom-border-width",
    "--jsc-custom-bg",
    "--jsc-custom-color",
    ...Object.values(cssVars),
    "--jsc-cell-radius",
    "--jsc-cell-border",
    "--jsc-event-radius",
    "--jsc-event-border",
  ])
    root.style.removeProperty(name);
  applyAppearance(root, {
    ...defaultAppearance,
    theme: appearance.theme ?? defaultAppearance.theme,
    size: appearance.size ?? defaultAppearance.size,
    colorScheme: appearance.colorScheme ?? defaultAppearance.colorScheme,
    radius: appearance.radius,
    borderWidth: appearance.borderWidth,
    prefix: "jsc",
  });
  applySurfaceColors(
    root,
    { background: appearance.themeColor, color: appearance.themeTextColor },
    "jsc",
  );
  for (const [key, variable] of Object.entries(cssVars)) {
    const value = appearance[key as keyof Appearance];
    if (
      typeof value === "string" &&
      CSS.supports(key === "accentColor" ? "color" : "gap", value)
    )
      root.style.setProperty(variable, value);
  }
  for (const [kind, config] of [
    ["cell", appearance.cells],
    ["event", appearance.events],
  ] as const) {
    if (config?.radius !== undefined) {
      if (!CSS.supports("border-radius", config.radius))
        throw new TypeError("Invalid radius");
      root.style.setProperty(`--jsc-${kind}-radius`, config.radius);
    }
    if (config?.borderWidth !== undefined) {
      if (!CSS.supports("border-width", config.borderWidth))
        throw new TypeError("Invalid border");
      root.style.setProperty(`--jsc-${kind}-border`, config.borderWidth);
    }
  }
}
