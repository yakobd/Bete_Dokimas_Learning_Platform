// Row shapes of the content tables (supabase/migrations/0002_content.sql).
// Keep in step with the migration.

export type CourseTypeRow = {
  id: string;
  slug: string;
  icon: string;
  title_am: string;
  title_en: string;
  description_am: string;
  description_en: string;
  position: number;
  published: boolean;
};

export type InstructorRow = {
  id: string;
  user_id: string | null;
  name_am: string;
  name_en: string;
  role_am: string;
  role_en: string;
  bio_am: string;
  bio_en: string;
  photo_path: string | null;
};

export type CourseRow = {
  id: string;
  type_id: string;
  instructor_id: string;
  slug: string;
  title_am: string;
  title_en: string;
  summary_am: string;
  summary_en: string;
  about_am: string;
  about_en: string;
  outcomes_am: string[];
  outcomes_en: string[];
  cover_path: string | null;
  sequential: boolean;
  position: number;
  published: boolean;
};

export type PhaseRow = {
  id: string;
  course_id: string;
  title_am: string;
  title_en: string;
  position: number;
};

export type LessonRow = {
  id: string;
  phase_id: string;
  course_id: string;
  title_am: string;
  title_en: string;
  duration_seconds: number;
  position: number;
  published: boolean;
};

export type LessonContentRow = {
  lesson_id: string;
  video_id: string | null;
  notes_am: string;
  notes_en: string;
};

export type LessonFileRow = {
  id: string;
  lesson_id: string;
  name: string;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
  position: number;
};

export type ExerciseOption = { am: string; en: string };

export type ExerciseRow = {
  id: string;
  lesson_id: string;
  question_am: string;
  question_en: string;
  options: ExerciseOption[];
  position: number;
};

export type AssignmentRow = {
  lesson_id: string;
  prompt_am: string;
  prompt_en: string;
};

/** Tables whose rows can be published and unpublished. */
export type PublishableTable = "course_types" | "courses" | "lessons";

/** Tables whose rows are ordered by `position`. */
export type OrderedTable = "course_types" | "courses" | "phases" | "lessons" | "exercises" | "lesson_files";
