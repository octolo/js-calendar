import type { OverlayAppearanceOptions, MenuItemStyle } from "@octolo/js-overlay";
import type { Appearance } from "../model/types.ts";
export declare function overlayAppearance(appearance: Appearance): OverlayAppearanceOptions & {
    itemStyle?: MenuItemStyle;
};
