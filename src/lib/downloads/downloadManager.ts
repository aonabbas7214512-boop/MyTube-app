import {
  removeNativeOfflineBundle,
  writeNativeOfflineBundle,
} from "@/lib/capacitor/nativeBridge";
import { removeVaultItem, saveVaultItem } from "@/lib/storage/indexedDb";
import type { Lecture, OfflineVaultRecord, TrackId } from "@/types/mytube";

type VaultListener = (record: OfflineVaultRecord) => void;

const activeTimers = new Map<string, ReturnType<typeof setInterval>>();
const queueOrder: Array<{ lecture: Lecture; trackId: TrackId }> = [];
let activeDownloadId: string | null = null;

function buildOfflinePayload(lecture: Lecture, trackId: TrackId): string {
  return JSON.stringify({
    version: 1,
    lectureId: lecture.id,
    courseId: lecture.courseId,
    trackId,
    title: lecture.title,
    summary: lecture.summary,
    youtubeId: lecture.youtubeId,
    durationSeconds: lecture.durationSeconds,
    chapters: lecture.chapters,
    keyConcepts: lecture.keyConcepts,
    cachedAt: new Date().toISOString(),
  });
}

async function processNextInQueue(
  onUpdate: VaultListener,
  existingMap: Record<string, OfflineVaultRecord>,
): Promise<void> {
  if (activeDownloadId !== null || queueOrder.length === 0) return;

  const next = queueOrder.shift();
  if (!next) return;

  const { lecture, trackId } = next;
  activeDownloadId = lecture.id;

  const targetBytes = Math.round(lecture.estimatedSizeMb * 1024 * 1024);
  let progress = existingMap[lecture.id]?.progressPercent ?? 0;
  if (progress >= 100) progress = 0;

  const startingRecord: OfflineVaultRecord = {
    lectureId: lecture.id,
    courseId: lecture.courseId,
    trackId,
    title: lecture.title,
    youtubeId: lecture.youtubeId,
    durationSeconds: lecture.durationSeconds,
    status: "downloading",
    progressPercent: Math.max(5, progress),
    sizeBytes: targetBytes,
    storageBackend: "indexeddb",
  };
  await saveVaultItem(startingRecord);
  onUpdate(startingRecord);

  const timer = setInterval(async () => {
    progress = Math.min(100, progress + 18);

    if (progress < 100) {
      const tickRecord: OfflineVaultRecord = {
        ...startingRecord,
        status: "downloading",
        progressPercent: progress,
      };
      onUpdate(tickRecord);
      return;
    }

    clearInterval(timer);
    activeTimers.delete(lecture.id);

    const payload = buildOfflinePayload(lecture, trackId);
    const nativeResult = await writeNativeOfflineBundle(lecture.id, payload);

    const completedRecord: OfflineVaultRecord = {
      ...startingRecord,
      status: "downloaded",
      progressPercent: 100,
      sizeBytes: targetBytes,
      storageBackend: nativeResult.backend,
      nativePath: nativeResult.nativePath,
      downloadedAt: Date.now(),
      cachedPayload: payload,
    };

    await saveVaultItem(completedRecord);
    onUpdate(completedRecord);

    activeDownloadId = null;
    void processNextInQueue(onUpdate, existingMap);
  }, 280);

  activeTimers.set(lecture.id, timer);
}

export async function enqueueLectureDownload(
  lecture: Lecture,
  trackId: TrackId,
  existingMap: Record<string, OfflineVaultRecord>,
  onUpdate: VaultListener,
): Promise<void> {
  const existing = existingMap[lecture.id];
  if (
    existing &&
    (existing.status === "downloaded" ||
      existing.status === "downloading" ||
      existing.status === "queued")
  ) {
    return;
  }

  const queuedRecord: OfflineVaultRecord = {
    lectureId: lecture.id,
    courseId: lecture.courseId,
    trackId,
    title: lecture.title,
    youtubeId: lecture.youtubeId,
    durationSeconds: lecture.durationSeconds,
    status: "queued",
    progressPercent: 0,
    sizeBytes: Math.round(lecture.estimatedSizeMb * 1024 * 1024),
    storageBackend: "indexeddb",
  };

  await saveVaultItem(queuedRecord);
  onUpdate(queuedRecord);

  queueOrder.push({ lecture, trackId });
  await processNextInQueue(onUpdate, existingMap);
}

export async function deleteOfflineLecture(lectureId: string): Promise<void> {
  const timer = activeTimers.get(lectureId);
  if (timer) {
    clearInterval(timer);
    activeTimers.delete(lectureId);
  }
  if (activeDownloadId === lectureId) {
    activeDownloadId = null;
  }
  const idx = queueOrder.findIndex((item) => item.lecture.id === lectureId);
  if (idx !== -1) {
    queueOrder.splice(idx, 1);
  }
  await removeVaultItem(lectureId);
  await removeNativeOfflineBundle(lectureId);
}
