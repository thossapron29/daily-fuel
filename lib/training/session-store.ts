import { localRows, putRows, owned, scopeKey, latestProfile, type Scope } from './storage';
import { type Session, startWorkout } from './session';
import type { SavedPlan } from './plans';
import { Conflict, pendingStore, reconcile, type Pending } from './outbox';

export async function beginSession(s: Scope, row: SavedPlan) {
  const profile = await latestProfile(s);
  if (!profile) throw Error('ตั้งค่าโปรไฟล์ก่อนเริ่มฝึก');
  const session = startWorkout(row, profile.data);
  if (s.db) {
    const { error } = await s.db.from('workout_sessions').insert({ ...owned(s), ...session });
    if (error)
      throw Error(
        error.code === '23505'
          ? 'มีการฝึกค้างอยู่ โหลดหน้าใหม่เพื่อเล่นต่อ'
          : 'เริ่มฝึกไม่ได้ ตรวจการเชื่อมต่อและข้อจำกัด',
      );
  } else {
    const rows = localRows<Session>(s, 'sessions');
    if (rows.some((x) => !x.ended_at)) throw Error('มีการฝึกค้างอยู่ โหลดหน้าใหม่เพื่อเล่นต่อ');
    putRows(s, 'sessions', [session, ...rows]);
  }
  return session;
}
const columns = 'id,plan_id,started_at,ended_at,version,change_id,data';
async function current(s: Scope, id?: string): Promise<Session | null> {
  if (!s.db)
    return localRows<Session>(s, 'sessions').find((x) => (id ? x.id === id : !x.ended_at)) ?? null;
  const query = s.db.from('workout_sessions').select(columns).match(owned(s));
  const { data, error } = await (id ? query.eq('id', id) : query.is('ended_at', null)).maybeSingle();
  if (error) throw Error('โหลดการฝึกไม่ได้');
  return data;
}
export type Resume = { session: Session; pending?: Pending };
export async function resumeSession(s: Scope): Promise<Resume | null> {
  const pending = s.db ? await pendingStore.get(scopeKey(s)) : undefined;
  if (pending) return { session: pending.session, pending };
  const session = await current(s);
  return session ? { session } : null;
}
async function push(s: Scope, session: Session, base: number) {
  const { id, data, ended_at, change_id } = session;
  const values = { data, ended_at, change_id, version: base + 1 };
  if (s.db) {
    const { data: ack, error } = await s.db
      .from('workout_sessions')
      .update(values)
      .match({ ...owned(s), id, version: base })
      .select('id')
      .maybeSingle();
    if (error?.code === 'P0001') throw new Conflict();
    if (error) throw Error('ซิงก์ไม่สำเร็จ ตรวจการเชื่อมต่อและโปรไฟล์');
    if (!ack) throw new Conflict();
  } else {
    const rows = localRows<Session>(s, 'sessions');
    if (!rows.some((x) => x.id === id && x.version === base && !x.ended_at)) throw new Conflict();
    putRows(
      s,
      'sessions',
      rows.map((x) => (x.id === id ? { ...x, ...values } : x)),
    );
  }
}
export type SyncState = 'saved' | 'writing' | 'waiting' | 'conflict' | 'failed';
export function workoutWriter(s: Scope, initial: Resume, notify: (state: SyncState) => void) {
  let session = initial.session;
  let base = initial.pending?.base ?? session.version;
  let attempt = initial.pending?.attempt ?? null;
  let dirty = !!initial.pending;
  let syncing = false;
  let timer: ReturnType<typeof setTimeout>;
  let conflicted = false;
  const key = scopeKey(s);
  const snapshot = () => ({ session, base, attempt });
  // Serialize IndexedDB writes even if the network is slow.
  let stored = Promise.resolve();
  function persist() {
    if (!s.db) return stored;
    const p = dirty ? snapshot() : null;
    stored = stored
      .catch(() => {})
      .then(async () => {
        if (p) await pendingStore.put(key, p);
        else await pendingStore.clear(key);
      });
    stored.catch(() => notify('failed'));
    return stored;
  }
  async function flush() {
    if (syncing || !dirty || conflicted) return;
    clearTimeout(timer);
    syncing = true;
    try {
      while (dirty) {
        await stored;
        if (s.db && !navigator.onLine) {
          notify('waiting');
          return;
        }
        if (attempt) {
          const remote = await current(s, session.id);
          if (!remote) throw new Conflict();
          const merged = reconcile(snapshot(), remote);
          if (!merged) {
            base = remote.version;
            attempt = null;
            dirty = false;
            await persist();
            continue;
          }
          base = merged.base;
        }
        const sending = session;
        attempt = sending.change_id;
        await persist();
        await push(s, sending, base);
        base++;
        attempt = null;
        dirty = session.change_id !== sending.change_id;
        await persist();
      }
      notify('saved');
    } catch (e) {
      conflicted = e instanceof Conflict;
      notify(conflicted ? 'conflict' : !s.db || !attempt ? 'failed' : 'waiting');
    } finally {
      syncing = false;
    }
  }
  function change(next: Session) {
    session = next;
    dirty = true;
    notify('writing');
    persist();
    clearTimeout(timer);
    if (s.db) timer = setTimeout(flush, next.ended_at ? 0 : 250);
    else void flush();
  }
  return {
    change,
    flush,
    dirty: () => dirty,
    retry: () => {
      persist();
      void flush();
    },
  };
}
