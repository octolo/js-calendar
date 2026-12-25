import type { Appearance, OverlayAdapter, OverlayContent } from "../model/types.ts";
/** Uses the existing Octolo dialog lifecycle; application mount owns its returned cleanup. */
export declare class OctoloOverlayAdapter implements OverlayAdapter {
    #private;
    open(content: OverlayContent, appearance: Appearance): () => void;
    destroy(): void;
}
