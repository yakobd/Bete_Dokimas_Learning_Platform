import type { IconName } from "@/components/ui/Icon";

/** Icons an admin can pick for a course type card. */
export const COURSE_TYPE_ICONS = ["book", "rings", "cross", "users", "chat", "home", "spark", "layers", "globe"] as const satisfies readonly IconName[];

export type CourseTypeIcon = (typeof COURSE_TYPE_ICONS)[number];

/** The stored icon name, or "book" if it is not one of ours. */
export function courseTypeIcon(name: string): CourseTypeIcon {
  return (COURSE_TYPE_ICONS as readonly string[]).includes(name) ? (name as CourseTypeIcon) : "book";
}
