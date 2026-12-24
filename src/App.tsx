import { useCallback, useEffect, useState } from "react";
import { Footer } from "./components/Footer";
import { PlanScreen } from "./components/PlanScreen";
import { SetupScreen } from "./components/SetupScreen";
import { TopicScreen } from "./components/TopicScreen";
import { formatDisplayDate, getTodayKey } from "./lib/dates";
import { createId } from "./lib/planner";
import { loadSavedPlan, savePlan } from "./lib/storage";
import type {
  AgentActivityEntry,
  AgentSuggestion,
  QuizAttempt,
  StudyPlan,
  TopicContent,
} from "./types";

export default function App() {
  const [plan, setPlan] = useState<StudyPlan | null>(() => loadSavedPlan());
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [startWithRetake, setStartWithRetake] = useState(false);

  useEffect(() => {
    savePlan(plan);
  }, [plan]);

  const activeTopic =
    plan && activeTopicId ? plan.topics.find((t) => t.id === activeTopicId) ?? null : null;

  const handlePlanCreated = useCallback((newPlan: StudyPlan) => {
    setPlan(newPlan);
    setActiveTopicId(null);
    setStartWithRetake(false);
    window.scrollTo({ top: 0 });
  }, []);

  const handleStartOver = useCallback(() => {
    setPlan(null);
    setActiveTopicId(null);
    setStartWithRetake(false);
    window.scrollTo({ top: 0 });
  }, []);

  const handleStudyTopic = useCallback((topicId: string) => {
    setActiveTopicId(topicId);
    setStartWithRetake(false);
    window.scrollTo({ top: 0 });
  }, []);

  const handleRetakeFromRevision = useCallback((topicId: string) => {
    setActiveTopicId(topicId);
    setStartWithRetake(true);
    window.scrollTo({ top: 0 });
  }, []);

  const handleBackToPlan = useCallback(() => {
    setActiveTopicId(null);
    setStartWithRetake(false);
    window.scrollTo({ top: 0 });
  }, []);

  const handleSaveContent = useCallback((topicId: string, content: TopicContent) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        topics: prev.topics.map((t) =>
          t.id === topicId ? { ...t, content } : t
        ),
      };
    });
  }, []);

  const handleQuizSubmitted = useCallback(
    (params: {
      topicId: string;
      attempt: QuizAttempt;
      newStatus: "Weak" | "Okay" | "Strong";
      suggestion: AgentSuggestion | null;
      waitingRevisionAlreadyExists: boolean;
    }) => {
      setPlan((prev) => {
        if (!prev) return prev;
        const target = prev.topics.find((t) => t.id === params.topicId);
        if (!target) return prev;

        const askedQuestions = params.attempt.questions.map((q) => q.question);
        const mergedQuestions = Array.from(
          new Set([...target.previousQuestions, ...askedQuestions])
        ).slice(-15);

        const updatedTopics = prev.topics.map((t) =>
          t.id === params.topicId
            ? {
                ...t,
                status: params.newStatus,
                lastAttempt: params.attempt,
                lastMissedConcepts: params.attempt.missedConcepts,
                previousQuestions: mergedQuestions,
              }
            : t
        );

        let updatedRevisions = prev.revisions;
        let updatedActivity = prev.agentActivity;

        if (params.attempt.score >= 3) {
          const hadWaiting = prev.revisions.some(
            (r) => r.topicId === params.topicId && r.status === "waiting"
          );
          if (hadWaiting) {
            updatedRevisions = prev.revisions.map((r) =>
              r.topicId === params.topicId && r.status === "waiting"
                ? { ...r, status: "done" as const }
                : r
            );
          }

          const entry: AgentActivityEntry = {
            id: createId("activity"),
            timestamp: Date.now(),
            dateKey: getTodayKey(),
            topicId: target.id,
            topicTitle: target.title,
            noticed: `You scored ${params.attempt.score} out of 5 in ${target.title}.`,
            suggestion: hadWaiting
              ? "No extra revision needed. Marked your scheduled revision as done."
              : "No change needed. This topic is on track.",
            choice: "Plan kept as is.",
          };
          updatedActivity = [entry, ...prev.agentActivity];
        } else if (params.waitingRevisionAlreadyExists) {
          const missedLabel =
            params.attempt.missedConcepts.length > 0
              ? params.attempt.missedConcepts.join(", ")
              : target.title;
          const entry: AgentActivityEntry = {
            id: createId("activity"),
            timestamp: Date.now(),
            dateKey: getTodayKey(),
            topicId: target.id,
            topicTitle: target.title,
            noticed: `You scored ${params.attempt.score} out of 5 in ${target.title}. You missed: ${missedLabel}.`,
            suggestion: "A revision for this topic is already waiting, so no new item was added.",
            choice: "No action needed.",
          };
          updatedActivity = [entry, ...prev.agentActivity];
        }

        return {
          ...prev,
          topics: updatedTopics,
          revisions: updatedRevisions,
          agentActivity: updatedActivity,
        };
      });
    },
    []
  );

  const handleAcceptSuggestion = useCallback((suggestion: AgentSuggestion) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const alreadyWaiting = prev.revisions.some(
        (r) => r.topicId === suggestion.topicId && r.status === "waiting"
      );
      if (alreadyWaiting) return prev;

      const newRevision = {
        id: createId("rev"),
        topicId: suggestion.topicId,
        topicTitle: suggestion.topicTitle,
        dateKey: suggestion.suggestedDateKey,
        minutes: 30,
        addedByAgent: true as const,
        status: "waiting" as const,
        createdAt: Date.now(),
      };

      const entry: AgentActivityEntry = {
        id: createId("activity"),
        timestamp: Date.now(),
        dateKey: getTodayKey(),
        topicId: suggestion.topicId,
        topicTitle: suggestion.topicTitle,
        noticed: suggestion.noticedText,
        suggestion: suggestion.suggestionText,
        choice: `Yes, added 30-minute revision on ${formatDisplayDate(suggestion.suggestedDateKey)}.`,
      };

      return {
        ...prev,
        revisions: [...prev.revisions, newRevision],
        agentActivity: [entry, ...prev.agentActivity],
      };
    });
  }, []);

  const handleDeclineSuggestion = useCallback((suggestion: AgentSuggestion) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const entry: AgentActivityEntry = {
        id: createId("activity"),
        timestamp: Date.now(),
        dateKey: getTodayKey(),
        topicId: suggestion.topicId,
        topicTitle: suggestion.topicTitle,
        noticed: suggestion.noticedText,
        suggestion: suggestion.suggestionText,
        choice: "No, kept my plan as it was.",
      };
      return {
        ...prev,
        agentActivity: [entry, ...prev.agentActivity],
      };
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F2EEE6] text-[#131313] overflow-x-hidden">
      <header className="border-b border-[#DCD5C9] bg-[#F2EEE6]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <button
            type="button"
            onClick={handleBackToPlan}
            className="font-['Bricolage_Grotesque',system-ui,sans-serif] text-lg font-bold tracking-tight text-[#131313] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] rounded"
          >
            Exam Planner Agent
          </button>
          {plan && (
            <button
              type="button"
              onClick={handleBackToPlan}
              className="text-sm font-medium text-[#1E3BD8] hover:underline whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] rounded"
            >
              Study plan
            </button>
          )}
        </div>
      </header>

      <div className="flex-1">
        {!plan && <SetupScreen onPlanCreated={handlePlanCreated} />}
        {plan && !activeTopic && (
          <PlanScreen
            plan={plan}
            onStudyTopic={handleStudyTopic}
            onRetakeFromRevision={handleRetakeFromRevision}
            onStartOver={handleStartOver}
          />
        )}
        {plan && activeTopic && (
          <TopicScreen
            plan={plan}
            topic={activeTopic}
            startWithRetake={startWithRetake}
            onBack={handleBackToPlan}
            onSaveContent={handleSaveContent}
            onQuizSubmitted={handleQuizSubmitted}
            onAcceptSuggestion={handleAcceptSuggestion}
            onDeclineSuggestion={handleDeclineSuggestion}
          />
        )}
      </div>

      <Footer />
    </div>
  );
}
