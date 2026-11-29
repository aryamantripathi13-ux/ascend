// Tiny promise wrapper over one IndexedDB object store.
const NAME = 'ascend';
let opening;

const open = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => {
      r.result.onversionchange = () => { r.result.close(); opening = null; };
      resolve(r.result);
    };
    r.onerror = () => { opening = null; reject(r.error); };
  });

async function run(mode, fn) {
  const db = await (opening ||= open());
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const request = fn(t.objectStore('kv'));
    // Resolve on commit, not on request success: only then is the data actually saved.
    t.oncomplete = () => resolve(request.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

export const get = (key) => run('readonly', (s) => s.get(key));
export const set = (key, value) => run('readwrite', (s) => s.put(value, key));

export async function wipe() {
  await run('readwrite', (s) => s.clear());
  (await opening)?.close();
  opening = null;
  await new Promise((resolve) => {
    const r = indexedDB.deleteDatabase(NAME);
    r.onsuccess = r.onerror = r.onblocked = () => resolve();
  });
}
