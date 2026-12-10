// Lesson order, lock states and percentages for the learning pages.
// The database decides what can actually be read (previous_lesson() and
// lesson_unlocked() in 0005_learning.sql); these mirror the same rules so
// the pages can show done, open and locked lessons. Pure, so unit-tested.

export type Ordered = { id: string; position: number; created_at: string };

/** The order used by the database: position, then creation time, then id. */
export function byPosition<T extends Ordered>(a: T, b: T): number {
  if (a.position !== b.position) return a.position - b.position;
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export type LessonState = "done" | "open" | "locked";

/**
 * For each lesson id (in course order): done when completed; otherwise
 * locked when the course is sequential and the lesson before is not done;
 * otherwise open. Staff are never locked.
 */
export function lessonStates(
  order: readonly string[],
  sequential: boolean,
  completed: ReadonlySet<string>,
  staff = false,
): Record<string, LessonState> {
  const states: Record<string, LessonState> = {};
  order.forEach((id, index) => {
    if (completed.has(id)) states[id] = "done";
    else if (staff || !sequential || index === 0 || completed.has(order[index - 1])) states[id] = "open";
    else states[id] = "locked";
  });
  return states;
}

/** The first lesson that is open and not done, or null when all are done. */
export function nextLessonId(order: readonly string[], states: Record<string, LessonState>): string | null {
  return order.find((id) => states[id] === "open") ?? null;
}

/** Whole percent of lessons completed (0 when there are none). */
export function coursePercent(order: readonly string[], completed: ReadonlySet<string>): number {
  if (order.length === 0) return 0;
  const done = order.filter((id) => completed.has(id)).length;
  return Math.floor((done / order.length) * 100);
}

/** Whole percent of the video watched, capped at 100. */
export function watchedPercent(watched: number, duration: number): number {
  if (!(duration > 0)) return 0;
  return Math.min(100, Math.floor((watched / duration) * 100));
}

/** The same 90% rule as complete_lesson(). */
export const WATCH_SHARE = 0.9;

export function videoDone(watched: number, duration: number): boolean {
  return duration > 0 && watched >= WATCH_SHARE * duration;
}
