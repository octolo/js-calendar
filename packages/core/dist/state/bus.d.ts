export declare class EventBus {
    #private;
    on(name: string, listener: (detail: unknown) => void): () => boolean;
    emit(name: string, detail: unknown): void;
    clear(): void;
}
