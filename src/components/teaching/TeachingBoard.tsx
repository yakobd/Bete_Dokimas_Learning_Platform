import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";
import type { Board } from "@/lib/teaching/data";
import { ProgressTable } from "./ProgressTable";
import { QuestionCard } from "./QuestionCard";
import { ReviewCard } from "./ReviewCard";

export const BOARD_TABS = ["progress", "review", "questions"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];

export function boardTab(value: string | string[] | undefined): BoardTab {
  return BOARD_TABS.includes(value as BoardTab) ? (value as BoardTab) : "progress";
}

/** Progress, the review queue and questions, for teachers and admins. */
export function TeachingBoard({
  board,
  initial,
  showCourse,
  beforeProgress,
}: {
  board: Board;
  initial: BoardTab;
  showCourse: boolean;
  /** Shown above the progress table (the teacher's "open lessons" links). */
  beforeProgress?: ReactNode;
}) {
  const t = useTranslations();
  return (
    <Tabs
      initial={initial}
      items={[
        {
          id: "progress",
          label: t("teacher.tt_progress"),
          content: (
            <>
              {beforeProgress}
              <ProgressTable rows={board.progress} showCourse={showCourse} />
            </>
          ),
        },
        {
          id: "review",
          label: t("teacher.tt_review"),
          count: board.reviews.length,
          content:
            board.reviews.length === 0 ? (
              <EmptyState>{t("teacher.nothingReview")}</EmptyState>
            ) : (
              <div className="space-y-3">
                {board.reviews.map((item) => (
                  <ReviewCard key={item.id} item={item} showCourse={showCourse} />
                ))}
              </div>
            ),
        },
        {
          id: "questions",
          label: t("teacher.tt_q"),
          count: board.openQuestions,
          content:
            board.questions.length === 0 ? (
              <EmptyState>{t("teacher.noQuestions")}</EmptyState>
            ) : (
              <div className="space-y-3">
                {board.questions.map((item) => (
                  <QuestionCard key={item.id} item={item} showCourse={showCourse} />
                ))}
              </div>
            ),
        },
      ]}
    />
  );
}
