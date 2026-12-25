import {
  createBlock,
  createContentRow,
  createDialog,
} from "@octolo/js-overlay";
import type {
  Appearance,
  OverlayAdapter,
  OverlayContent,
} from "../model/types.ts";
import { paintAppearance } from "../ui/appearance.ts";
import { overlayAppearance } from "../ui/overlay-appearance.ts";

/** Uses the existing Octolo dialog lifecycle; application mount owns its returned cleanup. */
export class OctoloOverlayAdapter implements OverlayAdapter {
  #closers = new Set<() => void>();
  open(content: OverlayContent, appearance: Appearance): () => void {
    const body = createBlock([], {
      grow: true,
      scroll: true,
      padding: "0.75rem 1rem 1rem",
    });
    body.classList.add("jsc-modal-body");
    let dialog: ReturnType<typeof createDialog> | undefined,
      layout: ReturnType<typeof createBlock> | undefined,
      cleanup: void | (() => void),
      closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      this.#closers.delete(close);
      dialog?.destroy();
      if (typeof cleanup === "function") cleanup();
      layout?.destroy();
    };
    const heading = createContentRow({
      label: content.title,
      border: "bottom",
      padding: "0.3rem 0.2rem 0.3rem 1rem",
      inlineActions: [
        {
          name: "close-dialog",
          label: "Fermer",
          icon: "×",
          action: close,
        },
      ],
    });
    heading.classList.add("jsc-modal-header");
    layout = createBlock([heading, body], { grow: true });
    layout.classList.add("jsc-modal");
    paintAppearance(layout, appearance);
    try {
      dialog = createDialog(layout, {
        label: content.title,
        ...overlayAppearance(appearance),
        onOpenChange: (open) => {
          if (!open) queueMicrotask(close);
        },
      });
      paintAppearance(dialog.element, appearance);
      this.#closers.add(close);
      cleanup = content.render(body, close);
      if (!closed) dialog.open();
      return close;
    } catch (error) {
      close();
      throw error;
    }
  }
  destroy() {
    for (const close of [...this.#closers]) close();
  }
}
