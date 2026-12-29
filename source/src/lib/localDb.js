// BudgetFlow v.3 - on-device database (IndexedDB). Nothing here ever leaves the phone.
const DB_NAME = 'budgetflow-v3';
const DB_VERSION = 1;
export const ENTITIES = ['Transaction', 'Budget', 'Category', 'Capital', 'DailyBudget', 'CustomReport'];

let dbPromise = null;
const cache = new Map(); // entity -> rows (in memory, kept in sync with IndexedDB)
const listeners = new Map(); // entity -> Set(callback)

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ENTITIES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function newId() {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export async function loadAll(entity) {
  if (cache.has(entity)) return cache.get(entity);
  const db = await openDb();
  const rows = await new Promise((resolve, reject) => {
    const r = db.transaction(entity, 'readonly').objectStore(entity).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  cache.set(entity, rows);
  return rows;
}

export async function writeRows(entity, puts = [], deleteIds = []) {
  const db = await openDb();
  const tx = db.transaction(entity, 'readwrite');
  const store = tx.objectStore(entity);
  puts.forEach((r) => store.put(r));
  deleteIds.forEach((id) => store.delete(id));
  await done(tx);
  const rows = await loadAll(entity);
  const byId = new Map(rows.map((r) => [r.id, r]));
  puts.forEach((r) => byId.set(r.id, r));
  deleteIds.forEach((id) => byId.delete(id));
  cache.set(entity, Array.from(byId.values()));
  (listeners.get(entity) || new Set()).forEach((cb) => { try { cb({ entity }); } catch { /* ignore */ } });
}

export function subscribe(entity, cb) {
  if (!listeners.has(entity)) listeners.set(entity, new Set());
  listeners.get(entity).add(cb);
  return () => listeners.get(entity).delete(cb);
}

export async function getMeta(key, fallback = null) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction('meta', 'readonly').objectStore('meta').get(key);
    r.onsuccess = () => resolve(r.result ? r.result.value : fallback);
    r.onerror = () => reject(r.error);
  });
}

export async function setMeta(key, value) {
  const db = await openDb();
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await done(tx);
}

// Replaces everything on the phone with the contents of a backup.
export async function replaceAll(data, settings) {
  const db = await openDb();
  const tx = db.transaction([...ENTITIES, 'meta'], 'readwrite');
  for (const name of ENTITIES) {
    const store = tx.objectStore(name);
    store.clear();
    for (const row of data[name] || []) store.put(row);
  }
  if (settings) tx.objectStore('meta').put({ key: 'settings', value: settings });
  await done(tx);
  cache.clear();
  for (const name of ENTITIES) (listeners.get(name) || new Set()).forEach((cb) => cb({ entity: name }));
}

export async function exportAll() {
  const entities = {};
  for (const name of ENTITIES) entities[name] = await loadAll(name);
  const settings = await getMeta('settings', {});
  return { app: 'BudgetFlow', schema: 3, exported_at: new Date().toISOString(), entities, settings };
}

export async function wipeAll() {
  const db = await openDb();
  const tx = db.transaction([...ENTITIES, 'meta'], 'readwrite');
  [...ENTITIES, 'meta'].forEach((n) => tx.objectStore(n).clear());
  await done(tx);
  cache.clear();
}

export async function countAll() {
  let n = 0;
  for (const name of ENTITIES) n += (await loadAll(name)).length;
  return n;
}
