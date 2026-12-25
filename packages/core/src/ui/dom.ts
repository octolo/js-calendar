export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function safeColor(value: unknown, fallback = "#4573ac"): string {
  return typeof value === "string" && CSS.supports("color", value)
    ? value
    : fallback;
}
export function focusKey(node: HTMLElement, key: string) {
  node.dataset.jscFocus = key;
  return node;
}
