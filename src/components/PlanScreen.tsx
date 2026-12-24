import { useState } from "react";
import { diffDays, formatActivityTime, formatDisplayDate, getTodayKey } from "../lib/dates";
import { getDayPlannedMinutes, getRevisionDayTopics, isTopicDone } from "../lib/planner";
import type { StudyPlan } from "../types";
import { StatusText } from "./StatusText";

interface PlanScreenProps {
  plan: StudyPlan;
  onStudyTopic: (topicId: string) => void;
  onRetakeFromRevision: (topicId: string) => void;
  onStartOver: () => void;
}

export function PlanScreen({
  plan,
  onStudyTopic,
  onRetakeFromRevision,
  onStartOver,
}: PlanScreenProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const todayKey = getTodayKey();
  const daysLeft = diffDays(todayKey, plan.examDateKey);
  const doneCount = plan.topics.filter((t) => isTopicDone(t.status)).length;
  const totalCount = plan.topics.length;
  const progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const revisionDayTopics = getRevisionDayTopics(plan);

  const examDateLabel = formatDisplayDate(plan.examDateKey);
  const daysLeftLabel =
    daysLeft > 1
      ? `${daysLeft} days left`
      : daysLeft === 1
        ? "1 day left (exam tomorrow)"
        : daysLeft === 0
          ? "Exam is today"
          : "Exam date passed";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-8 sm:pt-10">
      <section className="rounded-xl border border-[#DDD6CA] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#131313] break-words">
              {plan.subject}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-[#4A4640] tabular-nums">
              {daysLeftLabel} · Exam on {examDateLabel} · {plan.hoursPerDay}{" "}
              {plan.hoursPerDay === 1 ? "hr" : "hrs"}/day
            </p>
          </div>

          <div className="shrink-0">
            {!confirmingDelete ? (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="min-h-[44px] rounded-lg border border-[#C9C1B3] bg-white px-4 py-2 text-sm font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap"
              >
                Start over
              </button>
            ) : (
              <div
                role="region"
                aria-label="Confirm delete plan"
                className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5B4B4] bg-[#FEF2F2] px-3 py-2"
              >
                <span className="text-sm font-semibold text-[#991B1B] mr-1">
                  Delete this plan?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onStartOver();
                  }}
                  className="min-h-[40px] rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#991B1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] transition-colors whitespace-nowrap"
                >
                  Yes, delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="min-h-[40px] rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between gap-2 text-sm mb-2">
            <span className="font-semibold text-[#131313] tabular-nums">
              {doneCount} of {totalCount} topics done
            </span>
            <span className="text-[#5C574F] tabular-nums">{progressPercent}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Study plan progress"
            className="h-2.5 w-full overflow-hidden rounded-full bg-[#ECE7DC]"
          >
            <div
              className="h-full bg-[#1E3BD8] transition-transform duration-200 origin-left"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {plan.timeShortNotice && (
          <p className="mt-5 rounded-lg border border-[#E7C98A] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E]">
            Your time is short for this syllabus, so each topic gets less time. Add more hours if
            you can.
          </p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="text-xl font-bold text-[#131313] mb-4">
          Daily study plan
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plan.days.map((day) => {
            const isToday = day.dateKey === todayKey;
            const dayTopics = plan.topics.filter((t) => t.dayKey === day.dateKey);
            const dayRevisions = plan.revisions.filter((r) => r.dateKey === day.dateKey);
            const plannedMinutes = getDayPlannedMinutes(plan, day.dateKey);
            const dateHeading = formatDisplayDate(day.dateKey);

            return (
              <article
                key={day.dateKey}
                className={`rounded-xl bg-white p-5 flex flex-col ${
                  isToday
                    ? "border-2 border-[#1E3BD8]"
                    : "border border-[#DDD6CA]"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#EAE4D9]">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-[#131313] tabular-nums">
                      {dateHeading}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#5C574F]">
                      {isToday && (
                        <span className="font-bold text-[#1E3BD8]">Today · </span>
                      )}
                      {day.type === "revision" ? "Revision day" : "Learning day"}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#131313] tabular-nums whitespace-nowrap shrink-0">
                    {plannedMinutes} min
                  </span>
                </div>

                {day.type === "learning" ? (
                  <div className="flex-1 divide-y divide-[#EFEAE1]">
                    {dayTopics.map((topic) => (
                      <div key={topic.id} className="py-4 first:pt-4 last:pb-1">
                        <div className="flex flex-col gap-3">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-[#131313] leading-snug break-words">
                              {topic.title}
                            </p>
                            <p className="mt-1 text-xs text-[#5C574F] tabular-nums">
                              {[topic.unit, topic.difficulty, `${topic.minutes} min`]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <StatusText status={topic.status} />
                            <button
                              type="button"
                              onClick={() => onStudyTopic(topic.id)}
                              className="min-h-[44px] rounded-lg bg-[#1E3BD8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#172FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap shrink-0"
                            >
                              Study
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}

                    {dayRevisions.map((rev) => {
                      const matchedTopic = plan.topics.find((t) => t.id === rev.topicId);
                      const status = matchedTopic?.status ?? "Weak";
                      return (
                        <div key={rev.id} className="py-4 last:pb-1">
                          <div className="flex flex-col gap-3">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-[#131313] leading-snug break-words">
                                {rev.topicTitle}
                              </p>
                              <p className="mt-1 text-xs text-[#5C574F] tabular-nums">
                                <span className="font-semibold text-[#1E3BD8]">
                                  Added by agent
                                </span>
                                {` · Revision · ${rev.minutes} min`}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <StatusText status={status} />
                              {rev.status === "waiting" ? (
                                <button
                                  type="button"
                                  onClick={() => onRetakeFromRevision(rev.topicId)}
                                  className="min-h-[44px] rounded-lg border border-[#1E3BD8] bg-white px-4 py-2 text-sm font-semibold text-[#1E3BD8] hover:bg-[#EEF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap shrink-0"
                                >
                                  Retake quiz
                                </button>
                              ) : (
                                <span className="text-sm font-semibold text-[#15803D] whitespace-nowrap">
                                  Revision done
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {dayTopics.length === 0 && dayRevisions.length === 0 && (
                      <p className="py-6 text-sm text-[#5C574F]">Light day. Revise or rest.</p>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 divide-y divide-[#EFEAE1]">
                    {dayRevisions.map((rev) => {
                      const matchedTopic = plan.topics.find((t) => t.id === rev.topicId);
                      const status = matchedTopic?.status ?? "Weak";
                      return (
                        <div key={rev.id} className="py-4 last:pb-1">
                          <div className="flex flex-col gap-3">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-[#131313] leading-snug break-words">
                                {rev.topicTitle}
                              </p>
                              <p className="mt-1 text-xs text-[#5C574F] tabular-nums">
                                <span className="font-semibold text-[#1E3BD8]">
                                  Added by agent
                                </span>
                                {` · Revision · ${rev.minutes} min`}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <StatusText status={status} />
                              {rev.status === "waiting" ? (
                                <button
                                  type="button"
                                  onClick={() => onRetakeFromRevision(rev.topicId)}
                                  className="min-h-[44px] rounded-lg border border-[#1E3BD8] bg-white px-4 py-2 text-sm font-semibold text-[#1E3BD8] hover:bg-[#EEF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap shrink-0"
                                >
                                  Retake quiz
                                </button>
                              ) : (
                                <span className="text-sm font-semibold text-[#15803D] whitespace-nowrap">
                                  Revision done
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div className="pt-4">
                      <p className="text-xs font-medium text-[#5C574F] mb-2">
                        Priority topics to revise
                      </p>
                      {revisionDayTopics.length === 0 ? (
                        <p className="py-2 text-sm text-[#15803D] font-medium">
                          All topics are Strong. Do one calm final review.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#EFEAE1]">
                          {revisionDayTopics.map((topic) => (
                            <li
                              key={topic.id}
                              className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#131313] break-words">
                                  {topic.title}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C574F]">
                                  {topic.unit && <span>{topic.unit} ·</span>}
                                  <StatusText status={topic.status} />
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onStudyTopic(topic.id)}
                                className="min-h-[40px] self-start sm:self-center rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors whitespace-nowrap shrink-0"
                              >
                                Study
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="activity-heading">
        <h2 id="activity-heading" className="text-xl font-bold text-[#131313] mb-4">
          Agent activity
        </h2>

        <div className="rounded-xl border border-[#DDD6CA] bg-white p-5 sm:p-6">
          {plan.agentActivity.length === 0 ? (
            <p className="text-sm text-[#5C574F]">
              No agent activity yet. Take a topic quiz and the agent will log what it noticed,
              what it suggested, and what you chose.
            </p>
          ) : (
            <ul className="divide-y divide-[#EAE4D9]">
              {plan.agentActivity.map((entry) => (
                <li key={entry.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-[#131313]">{entry.topicTitle}</span>
                    <span className="text-xs text-[#5C574F] tabular-nums">
                      {formatActivityTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm text-[#2D2A26]">
                    <span className="font-semibold text-[#131313]">Noticed:</span> {entry.noticed}
                  </p>
                  <p className="text-sm text-[#2D2A26]">
                    <span className="font-semibold text-[#131313]">Suggestion:</span>{" "}
                    {entry.suggestion}
                  </p>
                  <p className="text-sm text-[#2D2A26]">
                    <span className="font-semibold text-[#131313]">Your choice:</span>{" "}
                    {entry.choice}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
