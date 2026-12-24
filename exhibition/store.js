// Saves the owner's changes. Shared database when the page has one, this browser otherwise.
const KEY = 'madekey-exhibition-v1';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const writeLocal = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };

export const store = {
  mode: 'local', canEdit: !window.claude, assets: null, docs: {}, local: readLocal(), listeners: [], ready: false, queue: new Map(), busy: new Set(),
  onChange(fn) { this.listeners.push(fn); },
  emit() { const all = { ...this.docs, ...this.local }; this.listeners.forEach(f => f(all)); },
  get(id) { return this.local[id] || this.docs[id] || null; },
  async start(status) {
    this.emit();
    if (!window.claude?.use) { this.ready = true; status('local'); return; }
    const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => window.claude.use(n).catch(() => null)));
    this.assets = assets;
    try { this.canEdit = !!(user && await user.canEdit()); } catch { this.canEdit = false; }
    if (!db) { this.ready = true; status('nodb'); return; }
    this.db = db; this.mode = 'shared'; this.local = Object.fromEntries(Object.entries(this.local).filter(([, d]) => d.onlyHere));
    status('loading');
    const timer = setTimeout(() => status('slow'), 10000);
    db.collection('items').onSnapshot(snap => {
      clearTimeout(timer); const d = {}; snap.docs.forEach(s => { d[s.id] = s.data(); });
      for (const id of [...this.queue.keys(), ...this.busy]) if (this.docs[id]) d[id] = this.docs[id]; else delete d[id];   // our unsaved edit wins until it lands
      this.docs = d; this.ready = true; this.emit(); status('ok');
    }, () => { clearTimeout(timer); status('error'); });
  },
  // data null removes the stored record, which brings a default item back
  put(id, data, status) {
    const here = this.mode === 'local' || data?.onlyHere || (!data && this.local[id]);
    const box = here ? this.local : this.docs;
    if (data) box[id] = data; else delete box[id];
    this.emit();
    if (here) { status(writeLocal(this.local) ? 'saved-here' : 'error'); return; }
    this.queue.set(id, data); this.flush(id, status);
  },
  async flush(id, status) {
    if (this.busy.has(id)) return;                          // one write at a time per document
    this.busy.add(id); status('saving');
    try { while (this.queue.has(id)) { const d = this.queue.get(id); this.queue.delete(id); const ref = this.db.doc('items/' + id); d ? await ref.set(d) : await ref.delete(); } status('saved'); }
    catch (e) { console.warn('save failed', e); status('error'); }
    this.busy.delete(id);
  },
};

// 3D files cannot be uploaded to the page, so they stay in this browser
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('madekey-models', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function saveModel(id, blob) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(blob, id); t.oncomplete = ok; t.onerror = () => no(t.error); }); }
export async function loadModel(id) { const d = await idb(); return new Promise((ok, no) => { const r = d.transaction('f').objectStore('f').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
