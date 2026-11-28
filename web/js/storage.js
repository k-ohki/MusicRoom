// Recordings kept in the browser's IndexedDB (in the iOS / Windows apps: the app's own web storage).
// Nothing ever leaves the device.
//   recordings: saved multitrack recordings { id, name, created, tracks }
//   session:    the tracks currently on the recorder, so a reload doesn't lose them

const DB_NAME = 'musicroom';
const DB_VERSION = 1;
let dbPromise = null;

export const storageAvailable = () => typeof indexedDB !== 'undefined';

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('recordings')) db.createObjectStore('recordings', { keyPath: 'id', autoIncrement: true });
        if (!db.objectStoreNames.contains('session')) db.createObjectStore('session');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
}

/** Run one request in a transaction and resolve with its result once the transaction commits. */
async function run(store, mode, makeRequest) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = makeRequest(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Tracks hold plain data only ({ events: [{ t, kind, arg }], muted, len }), so they clone safely.
const plainTracks = (tracks) => tracks.map(({ events, muted, len }) => ({ events, muted, len }));

export async function listRecordings() {
  const all = await run('recordings', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.created - a.created);
}

export function saveRecording(name, tracks) {
  return run('recordings', 'readwrite', (s) => s.add({ name, created: Date.now(), tracks: plainTracks(tracks) }));
}

export function getRecording(id) {
  return run('recordings', 'readonly', (s) => s.get(id));
}

export async function renameRecording(id, name) {
  const rec = await getRecording(id);
  if (rec) await run('recordings', 'readwrite', (s) => s.put({ ...rec, name }));
}

export function deleteRecording(id) {
  return run('recordings', 'readwrite', (s) => s.delete(id));
}

export function saveSession(tracks) {
  return run('session', 'readwrite', (s) => s.put(plainTracks(tracks), 'tracks'));
}

export async function loadSession() {
  return (await run('session', 'readonly', (s) => s.get('tracks'))) || [];
}

/** Ask the browser not to clear our data under storage pressure (best effort). */
export function askPersistence() {
  try { navigator.storage?.persist?.(); } catch { /* not supported */ }
}
