import type {
  OverlayAppearanceOptions,
  MenuItemStyle,
} from "@octolo/js-overlay";
import type { Appearance } from "../model/types.ts";

export function overlayAppearance(
  appearance: Appearance,
): OverlayAppearanceOptions & {
  itemStyle?: MenuItemStyle;
} {
  const borderWidth =
    appearance.borderWidth && /^\d+(\.\d+)?px$/.test(appearance.borderWidth)
      ? parseFloat(appearance.borderWidth)
      : undefined;
  return {
    theme: appearance.theme,
    size: appearance.size,
    colorScheme: appearance.colorScheme,
    radius: appearance.radius,
    itemStyle: {
      background: appearance.themeColor,
      color: appearance.themeTextColor,
      ...(borderWidth !== undefined ? { borderWidth } : {}),
    },
  };
}
