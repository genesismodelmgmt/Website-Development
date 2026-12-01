import { EventEmitter } from 'node:events';

/**
 * Live updates for the model app.
 *
 * Anything that changes what a model sees (a job credit, a cleared balance, a
 * withdrawal, a card payment, a top-up, a document review) calls notifyModel.
 * Each open app holds a Server-Sent Events stream and reloads the moment it
 * hears its own model id, so balances move on screen without a refresh.
 *
 * In-process for now. With more than one server instance this becomes a
 * Postgres LISTEN/NOTIFY or Redis channel; the call sites stay the same.
 */
const bus = new EventEmitter();
bus.setMaxListeners(0);

export type ModelEventKind = 'wallet' | 'card' | 'jobs' | 'documents';

export function notifyModel(modelId: string, kind: ModelEventKind): void {
  bus.emit(`model:${modelId}`, kind);
}

export function onModelEvent(modelId: string, listener: (kind: ModelEventKind) => void): () => void {
  const channel = `model:${modelId}`;
  bus.on(channel, listener);
  return () => bus.off(channel, listener);
}
