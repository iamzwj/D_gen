export const FILM_IMAGE_STALE_TIMEOUT_MS = 30 * 60 * 1000;
export const FILM_VIDEO_STALE_TIMEOUT_MS = 30 * 60 * 1000;

// Only an explicit rejection permits resubmitting without a provider task ID.
export function isFilmRateLimit(error) {
  return error?.status === 429 || error?.upstreamCode === 429 ||
    /操作过于频繁，请稍后再试/.test(error?.message || '');
}

export function clearRejectedFilmSubmission(task, slot, kind) {
  if (!task || task.providerId) return;
  if (!task.explicitRejection && !isFilmRateLimit({ message: task.error })) return;
  task.submitting = false;
  slot[kind + 'Submitting'] = false;
}

export function isStaleFilmTimeout(task, slot, kind, now = Date.now()) {
  if (!task || !task.providerId) return false;
  const errorText = String(task.error || slot?.[kind + 'Error'] || '');
  if (/超过\s*30\s*分钟仍未完成/.test(errorText)) return true;
  const submittedAt = task.submittedAt || task.startedAt;
  const limit = kind === 'video' ? FILM_VIDEO_STALE_TIMEOUT_MS : FILM_IMAGE_STALE_TIMEOUT_MS;
  return Boolean(submittedAt) && !['succeeded', 'failed'].includes(task.providerStatus) &&
    now - submittedAt > limit;
}

export function isStaleFilmImageTimeout(task, slot, kind, now = Date.now()) {
  if (kind === 'video') return false;
  return isStaleFilmTimeout(task, slot, kind, now);
}
