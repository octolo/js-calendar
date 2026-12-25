export declare function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K];
export declare function safeColor(value: unknown, fallback?: string): string;
export declare function focusKey(node: HTMLElement, key: string): HTMLElement;
