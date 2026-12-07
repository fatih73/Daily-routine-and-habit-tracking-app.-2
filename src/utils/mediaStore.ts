import { MediaAttachment, TaskItem } from '../types/planner';

const DB_NAME = 'cadence_media_db_v1';
const STORE_NAME = 'media_blobs';
const IDB_PREFIX = 'idb://';
const INLINE_THRESHOLD = 8192;

let dbPromise: Promise<IDBDatabase> | null = null;

function openMediaDb(): Promise<IDBDatabase> | null {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return null;
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }
  return dbPromise;
}

export async function saveMediaBlob(id: string, dataUrl: string): Promise<void> {
  const promise = openMediaDb();
  if (!promise) return;
  try {
    const db = await promise;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB errors in restricted contexts
  }
}

export async function getMediaBlob(id: string): Promise<string | null> {
  const promise = openMediaDb();
  if (!promise) return null;
  try {
    const db = await promise;
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function isIndexedDbRef(dataUrl: string): boolean {
  return dataUrl.startsWith(IDB_PREFIX);
}

export function dehydrateAttachment(att: MediaAttachment): MediaAttachment {
  if (
    att.kind === 'link' ||
    /^https?:\/\//i.test(att.dataUrl) ||
    !att.dataUrl ||
    isIndexedDbRef(att.dataUrl) ||
    att.dataUrl.length <= INLINE_THRESHOLD
  ) {
    return att;
  }
  void saveMediaBlob(att.id, att.dataUrl);
  return {
    ...att,
    dataUrl: `${IDB_PREFIX}${att.id}`,
  };
}

export async function hydrateAttachment(att: MediaAttachment): Promise<MediaAttachment> {
  if (!att.dataUrl || !isIndexedDbRef(att.dataUrl)) {
    return att;
  }
  const key = att.dataUrl.slice(IDB_PREFIX.length);
  const resolved = await getMediaBlob(key);
  if (!resolved) return att;
  return {
    ...att,
    dataUrl: resolved,
  };
}

export function dehydrateTasksForLocalStorage(tasks: TaskItem[]): TaskItem[] {
  return tasks.map((task) => {
    const dehydratedTaskAttachments = (task.attachments || []).map(dehydrateAttachment);
    const dehydratedSlots = (task.slots || []).map((slot) => ({
      ...slot,
      attachments: slot.attachments?.map(dehydrateAttachment),
    }));
    const dehydratedSubtasks = task.subtasks?.map((sub) => ({
      ...sub,
      attachments: sub.attachments?.map(dehydrateAttachment),
    }));

    const nextLogs: TaskItem['logs'] = {};
    for (const [dateKey, record] of Object.entries(task.logs || {})) {
      const nextSlots: typeof record.slots = {};
      for (const [slotId, slotEntry] of Object.entries(record.slots || {})) {
        nextSlots[slotId] = {
          ...slotEntry,
          attachments: slotEntry.attachments?.map(dehydrateAttachment),
        };
      }
      nextLogs[dateKey] = {
        ...record,
        slots: nextSlots,
      };
    }

    return {
      ...task,
      slots: dehydratedSlots,
      attachments: dehydratedTaskAttachments,
      subtasks: dehydratedSubtasks,
      logs: nextLogs,
    };
  });
}

export async function hydrateTasksMedia(tasks: TaskItem[]): Promise<TaskItem[]> {
  return Promise.all(
    tasks.map(async (task) => {
      const hydratedAttachments = await Promise.all(
        (task.attachments || []).map(hydrateAttachment)
      );
      const hydratedSlots = await Promise.all(
        (task.slots || []).map(async (slot) => ({
          ...slot,
          attachments: slot.attachments
            ? await Promise.all(slot.attachments.map(hydrateAttachment))
            : undefined,
        }))
      );
      const hydratedSubtasks = task.subtasks
        ? await Promise.all(
            task.subtasks.map(async (sub) => ({
              ...sub,
              attachments: sub.attachments
                ? await Promise.all(sub.attachments.map(hydrateAttachment))
                : undefined,
            }))
          )
        : undefined;

      const hydratedLogs: TaskItem['logs'] = {};
      for (const [dateKey, record] of Object.entries(task.logs || {})) {
        const nextSlots: typeof record.slots = {};
        for (const [slotId, slotEntry] of Object.entries(record.slots || {})) {
          nextSlots[slotId] = {
            ...slotEntry,
            attachments: slotEntry.attachments
              ? await Promise.all(slotEntry.attachments.map(hydrateAttachment))
              : undefined,
          };
        }
        hydratedLogs[dateKey] = {
          ...record,
          slots: nextSlots,
        };
      }

      return {
        ...task,
        slots: hydratedSlots,
        attachments: hydratedAttachments,
        subtasks: hydratedSubtasks,
        logs: hydratedLogs,
      };
    })
  );
}
