import api from "./api";

const QUEUE_KEY = "bp_offline_notes";

function readQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeQueue(items) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-30)));
  } catch {
    // storage quota guard
  }
}

export function queueOfflineNoteEdit(notePayload) {
  const queue = readQueue().filter((item) => item.localId !== notePayload.localId);
  queue.push({ ...notePayload, queuedAt: new Date().toISOString() });
  writeQueue(queue);
}

export function getQueuedNotesCount() {
  return readQueue().length;
}

export async function syncOfflineNotes() {
  if (!navigator.onLine) return { synced: 0 };
  const queue = readQueue();
  if (!queue.length) return { synced: 0 };

  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      if (item._id && !String(item._id).startsWith("offline_")) {
        await api.put(`/notes/${item._id}`, {
          title: item.title,
          content: item.content,
          tags: item.tags,
          folder: item.folder,
        });
      } else {
        await api.post("/notes", {
          title: item.title,
          content: item.content,
          tags: item.tags,
          folder: item.folder,
        });
      }
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }
  writeQueue(remaining);
  return { synced, remaining: remaining.length };
}
