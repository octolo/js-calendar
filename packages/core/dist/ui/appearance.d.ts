import type { Appearance } from "../model/types.ts";
export declare const defaultAppearance: Required<Pick<Appearance, "theme" | "size" | "colorScheme">>;
export declare function paintAppearance(root: HTMLElement, appearance: Appearance): void;
