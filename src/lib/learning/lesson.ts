import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { byPosition } from "./outline";

// Everything the lesson page shows, read as the signed-in person. For a
// locked lesson, or without access, the gated parts simply come back empty.

export type LessonExercise = {
  id: string;
  question_am: string;
  question_en: string;
  options: { am: string; en: string }[];
};

export type ExerciseResult = {
  score: number;
  total: number;
  at: string;
  answers: Record<string, number>;
  correct: Record<string, number>;
};

export type Submission = {
  id: string;
  body: string;
  file_path: string | null;
  file_name: string | null;
  status: "submitted" | "accepted" | "needs_revision";
  feedback: string | null;
  reviewer_name: string | null;
  submitted_at: string;
};

export type Question = {
  id: string;
  user_id: string;
  author: string;
  body: string;
  created_at: string;
  replies: { id: string; author_name: string; body: string; created_at: string }[];
};

export type LessonPage = {
  lesson: { id: string; course_id: string; title_am: string; title_en: string; duration_seconds: number; published: boolean };
  content: { video_id: string | null; notes_am: string; notes_en: string } | null;
  files: { id: string; name: string; storage_path: string; size_bytes: number | null }[];
  exercises: LessonExercise[];
  assignment: { prompt_am: string; prompt_en: string } | null;
  submission: Submission | null;
  result: ExerciseResult | null;
  questions: Question[];
  note: string;
};

export async function getLessonPage(lessonId: string, userId: string): Promise<LessonPage | null> {
  const supabase = await createSupabaseServerClient();
  const { data: lesson, error } = await supabase
    .from("lessons")
    .select("id, course_id, title_am, title_en, duration_seconds, published")
    .eq("id", lessonId)
    .maybeSingle();
  if (error) throw error;
  if (!lesson) return null;

  const [content, files, exercises, assignment, submission, result, questions, note] = await Promise.all([
    supabase.from("lesson_content").select("video_id, notes_am, notes_en").eq("lesson_id", lessonId).maybeSingle(),
    supabase.from("lesson_files").select("id, name, storage_path, size_bytes, position, created_at").eq("lesson_id", lessonId),
    supabase
      .from("exercises")
      .select("id, question_am, question_en, options, position, created_at")
      .eq("lesson_id", lessonId),
    supabase.from("assignments").select("prompt_am, prompt_en").eq("lesson_id", lessonId).maybeSingle(),
    supabase
      .from("assignment_submissions")
      .select("id, body, file_path, file_name, status, feedback, reviewer_name, submitted_at")
      .eq("lesson_id", lessonId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.rpc("exercise_result", { p_lesson: lessonId }),
    supabase
      .from("lesson_questions")
      .select("id, user_id, body, created_at, question_replies(id, author_name, body, created_at)")
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: false }),
    supabase.from("student_notes").select("body").eq("lesson_id", lessonId).eq("user_id", userId).maybeSingle(),
  ]);
  for (const r of [content, files, exercises, assignment, submission, result, questions, note]) {
    if (r.error) throw r.error;
  }

  // Names of the people who asked: the student and their partner can read
  // each other's profiles; admins read all. The course teacher gets names
  // (only) from course_people(). Anyone else shows as "student".
  type QuestionRow = Omit<Question, "author" | "replies"> & { question_replies: Question["replies"] };
  const questionRows = (questions.data ?? []) as QuestionRow[];
  const askerIds = [...new Set(questionRows.map((q) => q.user_id))];
  const names = new Map<string, string>();
  if (askerIds.length > 0) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", askerIds);
    for (const p of profiles ?? []) names.set(p.id, p.full_name);
    if (askerIds.some((id) => !names.has(id))) {
      // Refused (an error) for students; that is fine, they keep "student".
      const { data: people } = await supabase.rpc("course_people", { p_course: lesson.course_id });
      for (const p of (people ?? []) as { user_id: string; full_name: string }[]) {
        if (!names.has(p.user_id)) names.set(p.user_id, p.full_name);
      }
    }
  }

  type Ordered = { position: number; created_at: string; id: string };
  return {
    lesson,
    content: content.data ?? null,
    files: ((files.data ?? []) as (LessonPage["files"][number] & Ordered)[]).sort(byPosition),
    exercises: ((exercises.data ?? []) as (LessonExercise & Ordered)[]).sort(byPosition),
    assignment: assignment.data ?? null,
    submission: (submission.data as Submission | null) ?? null,
    result: (result.data as ExerciseResult | null) ?? null,
    questions: questionRows.map(({ question_replies, ...q }) => ({
      ...q,
      author: names.get(q.user_id) ?? "",
      replies: [...(question_replies ?? [])].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)),
    })),
    note: note.data?.body ?? "",
  };
}
