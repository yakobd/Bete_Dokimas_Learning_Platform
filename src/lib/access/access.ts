import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAccessStatus, type MyAccess } from "./status";

/**
 * The signed-in student's own requests, by course id. Row Level Security
 * also shows the partner's rows, so this filters to the given user.
 */
export const getMyAccess = cache(async (userId: string): Promise<Map<string, MyAccess>> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("course_access")
    .select("course_id, status, requested_at, decided_at")
    .eq("user_id", userId);
  if (error) throw error;
  const map = new Map<string, MyAccess>();
  for (const row of data ?? []) {
    if (!isAccessStatus(row.status)) continue;
    map.set(row.course_id, {
      courseId: row.course_id,
      status: row.status,
      requestedAt: row.requested_at,
      decidedAt: row.decided_at,
    });
  }
  return map;
});

export type PublishedCourse = {
  id: string;
  slug: string;
  title_am: string;
  title_en: string;
  instructor: { name_am: string; name_en: string } | null;
  type: { title_am: string; title_en: string } | null;
};

/**
 * Published courses, as the reader sees them (Row Level Security): for the
 * register form and the dashboard. Courses of an unpublished type are still
 * listed, without the type, because they can be requested.
 */
export const getPublishedCourses = cache(async (): Promise<PublishedCourse[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, slug, title_am, title_en, instructors(name_am, name_en), course_types(title_am, title_en)")
    .eq("published", true)
    .order("position")
    .order("created_at");
  if (error) throw error;
  type Row = Omit<PublishedCourse, "instructor" | "type"> & {
    instructors: PublishedCourse["instructor"];
    course_types: PublishedCourse["type"];
  };
  return ((data ?? []) as unknown as Row[]).map(({ instructors, course_types, ...course }) => ({
    ...course,
    instructor: instructors,
    type: course_types,
  }));
});
