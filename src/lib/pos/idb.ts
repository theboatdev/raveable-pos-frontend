/**
 * A minimal IndexedDB wrapper for the POS. Three stores:
 * - `kv`: cached session and sync times per gate
 * - `outbox`: sales not yet accepted by the API
 * - `recent`: the last sales made on this device
 */

const DB_NAME = 'raveable-pos';
const VERSION = 1;
export type StoreName = 'kv' | 'outbox' | 'recent';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('kv');
      db.createObjectStore('outbox', { keyPath: 'clientOrderId' }).createIndex('gateId', 'gateId');
      db.createObjectStore('recent', { keyPath: 'clientOrderId' }).createIndex('gateId', 'gateId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
}

function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  action: (objectStore: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode);
        const request = action(transaction.objectStore(store));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      }),
  );
}

export const idb = {
  get<T>(store: StoreName, key: string) {
    return run<T | undefined>(store, 'readonly', (s) => s.get(key) as IDBRequest<T | undefined>);
  },
  put(store: StoreName, value: unknown, key?: string) {
    return run(store, 'readwrite', (s) => s.put(value, key));
  },
  delete(store: StoreName, key: string) {
    return run(store, 'readwrite', (s) => s.delete(key));
  },
  byGate<T>(store: 'outbox' | 'recent', gateId: string) {
    return run<T[]>(store, 'readonly', (s) => s.index('gateId').getAll(gateId) as IDBRequest<T[]>);
  },
};
