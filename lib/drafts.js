import storage from './cache';
let pending = Promise.resolve();
function serialize(action) {
  const task = pending.then(action);
  pending = task.catch(() => {});
  return task;
}
async function read(uid) {
  const data = await storage.getItem('draft:' + uid);
  if (!data) return {};
  const parsed = JSON.parse(data);
  return parsed.body !== undefined ? { [parsed.id || 'new']: parsed } : parsed;
}
export function loadDraft(uid, id) {
  return serialize(async () => (await read(uid))[id || 'new']);
}
export function writeDraft(uid, id, data) {
  return serialize(async () => {
    const items = await read(uid);
    if (data) items[id || 'new'] = data;
    else delete items[id || 'new'];
    return storage.setItem('draft:' + uid, JSON.stringify(items));
  });
}
export function clearDrafts(uid) {
  return serialize(() => storage.removeItem('draft:' + uid));
}
