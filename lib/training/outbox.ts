import type { Session } from './session';

// One pending snapshot per workout. Keep the in-flight ID until its acknowledgement
// is durable, so a lost HTTP reply cannot create a new set or a false conflict.
export type Pending = { base: number; attempt: string | null; session: Session };
export function reconcile(p: Pending, remote: Session): Pending | null {
  if (remote.id !== p.session.id) throw Error('ข้อมูลการฝึกไม่ตรงกัน');
  if (remote.change_id === p.session.change_id) return null;
  if (remote.version === p.base) return p;
  if (remote.version === p.base + 1 && remote.change_id === p.attempt)
    return { ...p, base: remote.version, attempt: null };
  throw new Conflict();
}
export class Conflict extends Error {
  constructor() {
    super('มีการแก้ไขจากอีกเครื่อง สำเนานี้ยังไม่ถูกส่ง กรุณาตรวจสอบก่อนโหลดข้อมูลล่าสุด');
  }
}

let connection: Promise<IDBDatabase> | undefined;
async function transact(key: string, op: 'read' | 'write' | 'delete', value?: Pending) {
  const db = await (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('dailyfuel-workouts', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('pending');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
  return new Promise<Pending | undefined>((resolve, reject) => {
    const tx = db.transaction('pending', op === 'read' ? 'readonly' : 'readwrite');
    const store = tx.objectStore('pending');
    const req =
      op === 'read' ? store.get(key) : op === 'write' ? store.put(value, key) : store.delete(key);
    tx.oncomplete = () => resolve(op === 'read' ? req.result : undefined);
    tx.onabort = () => reject(tx.error);
  });
}
export const pendingStore = {
  get: (key: string) => transact(key, 'read'),
  put: (key: string, row: Pending) => transact(key, 'write', row),
  clear: (key: string) => transact(key, 'delete'),
};
