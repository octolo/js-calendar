export interface FrameworkPreviewConfig {
  kind: "calendar" | "date-picker" | "range-picker";
  config: Record<string, unknown>;
}

export interface FrameworkPreviewController {
  update(config: FrameworkPreviewConfig): void;
  destroy(): void;
}
