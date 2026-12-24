import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { ApiError, generateTopicContentApi, retakeQuizApi } from "../lib/api";
import { formatDisplayDate, getTodayKey } from "../lib/dates";
import {
  buildAgentSuggestion,
  gradeQuiz,
  hasWaitingRevision,
  shuffleQuizOptions,
} from "../lib/planner";
import type {
  AgentSuggestion,
  QuizAttempt,
  QuizQuestion,
  StudyPlan,
  StudyTopic,
  TopicContent,
} from "../types";
import { StatusText } from "./StatusText";

interface TopicScreenProps {
  plan: StudyPlan;
  topic: StudyTopic;
  startWithRetake: boolean;
  onBack: () => void;
  onSaveContent: (topicId: string, content: TopicContent) => void;
  onQuizSubmitted: (params: {
    topicId: string;
    attempt: QuizAttempt;
    newStatus: "Weak" | "Okay" | "Strong";
    suggestion: AgentSuggestion | null;
    waitingRevisionAlreadyExists: boolean;
  }) => void;
  onAcceptSuggestion: (suggestion: AgentSuggestion) => void;
  onDeclineSuggestion: (suggestion: AgentSuggestion) => void;
}

type TopicViewMode = "notes" | "quiz" | "result";

export function TopicScreen({
  plan,
  topic,
  startWithRetake,
  onBack,
  onSaveContent,
  onQuizSubmitted,
  onAcceptSuggestion,
  onDeclineSuggestion,
}: TopicScreenProps) {
  const [viewMode, setViewMode] = useState<TopicViewMode>("notes");
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [isLoadingRetake, setIsLoadingRetake] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Writing your notes and quiz...");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastErrorKind, setLastErrorKind] = useState<"content" | "retake" | null>(null);

  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
  const [activeIsRetake, setActiveIsRetake] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([-1, -1, -1, -1, -1]);

  const [currentAttempt, setCurrentAttempt] = useState<QuizAttempt | null>(null);
  const [pendingSuggestion, setPendingSuggestion] = useState<AgentSuggestion | null>(null);
  const [suggestionDecision, setSuggestionDecision] = useState<"accepted" | "declined" | null>(null);
  const [alreadyHadRevision, setAlreadyHadRevision] = useState(false);

  const autoRetakeTriggeredRef = useRef(false);
  const contentFetchInFlightRef = useRef(false);
  const retakeFetchInFlightRef = useRef(false);

  const loadInitialContent = useCallback(async () => {
    if (topic.content || contentFetchInFlightRef.current) return;
    contentFetchInFlightRef.current = true;
    setErrorMessage(null);
    setLastErrorKind(null);
    setLoadingMessage("Writing your notes and quiz...");
    setIsLoadingContent(true);

    try {
      const content = await generateTopicContentApi({
        subject: plan.subject,
        topicTitle: topic.title,
        unit: topic.unit,
        difficulty: topic.difficulty,
      });
      onSaveContent(topic.id, content);
    } catch (error) {
      setLastErrorKind("content");
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not load notes and quiz. Please try again.");
      }
    } finally {
      contentFetchInFlightRef.current = false;
      setIsLoadingContent(false);
    }
  }, [onSaveContent, plan.subject, topic.content, topic.difficulty, topic.id, topic.title, topic.unit]);

  const startRetakeQuiz = useCallback(async () => {
    if (retakeFetchInFlightRef.current) return;
    retakeFetchInFlightRef.current = true;
    setErrorMessage(null);
    setLastErrorKind(null);
    setLoadingMessage("Writing 5 new quiz questions...");
    setIsLoadingRetake(true);
    setPendingSuggestion(null);
    setSuggestionDecision(null);
    setAlreadyHadRevision(false);

    try {
      const data = await retakeQuizApi({
        subject: plan.subject,
        topicTitle: topic.title,
        unit: topic.unit,
        missedConcepts: topic.lastMissedConcepts,
        previousQuestions: topic.previousQuestions,
      });
      const shuffled = shuffleQuizOptions(data.quiz);
      setActiveQuestions(shuffled);
      setActiveIsRetake(true);
      setSelectedAnswers([-1, -1, -1, -1, -1]);
      setCurrentAttempt(null);
      setViewMode("quiz");
    } catch (error) {
      setLastErrorKind("retake");
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not prepare a retake quiz. Please try again.");
      }
    } finally {
      retakeFetchInFlightRef.current = false;
      setIsLoadingRetake(false);
    }
  }, [plan.subject, topic.lastMissedConcepts, topic.previousQuestions, topic.title, topic.unit]);

  useEffect(() => {
    if (!topic.content) {
      void loadInitialContent();
    }
  }, [loadInitialContent, topic.content]);

  useEffect(() => {
    if (startWithRetake && topic.content && !autoRetakeTriggeredRef.current) {
      autoRetakeTriggeredRef.current = true;
      void startRetakeQuiz();
    }
  }, [startRetakeQuiz, startWithRetake, topic.content]);

  const handleStartQuiz = () => {
    if (!topic.content) return;
    const shuffled = shuffleQuizOptions(topic.content.quiz);
    setActiveQuestions(shuffled);
    setActiveIsRetake(false);
    setSelectedAnswers([-1, -1, -1, -1, -1]);
    setCurrentAttempt(null);
    setPendingSuggestion(null);
    setSuggestionDecision(null);
    setAlreadyHadRevision(false);
    setErrorMessage(null);
    setViewMode("quiz");
  };

  const allAnswered = selectedAnswers.length === 5 && selectedAnswers.every((v) => v >= 0 && v <= 3);

  const handleSelectOption = (questionIndex: number, optionIndex: number) => {
    setSelectedAnswers((prev) => {
      const next = prev.slice();
      next[questionIndex] = optionIndex;
      return next;
    });
  };

  const handleSubmitQuiz = () => {
    if (!allAnswered || activeQuestions.length !== 5) return;

    const { score, missedConcepts } = gradeQuiz(activeQuestions, selectedAnswers);
    const newStatus: "Weak" | "Okay" | "Strong" =
      score <= 2 ? "Weak" : score === 3 ? "Okay" : "Strong";

    const attempt: QuizAttempt = {
      id: `attempt-${Date.now()}`,
      dateKey: getTodayKey(),
      timestamp: Date.now(),
      isRetake: activeIsRetake,
      questions: activeQuestions,
      selectedAnswers: selectedAnswers.slice(),
      score,
      missedConcepts,
    };

    const waitingRevisionAlreadyExists = hasWaitingRevision(plan, topic.id);
    const suggestion = buildAgentSuggestion({
      plan,
      topic,
      score,
      missedConcepts,
    });

    setCurrentAttempt(attempt);
    setPendingSuggestion(suggestion);
    setSuggestionDecision(null);
    setAlreadyHadRevision(score <= 2 && waitingRevisionAlreadyExists);
    setViewMode("result");

    onQuizSubmitted({
      topicId: topic.id,
      attempt,
      newStatus,
      suggestion,
      waitingRevisionAlreadyExists,
    });
  };

  const handleAccept = () => {
    if (!pendingSuggestion || suggestionDecision) return;
    setSuggestionDecision("accepted");
    onAcceptSuggestion(pendingSuggestion);
  };

  const handleDecline = () => {
    if (!pendingSuggestion || suggestionDecision) return;
    setSuggestionDecision("declined");
    onDeclineSuggestion(pendingSuggestion);
  };

  const isBusy = isLoadingContent || isLoadingRetake;
  const canShowRetakeOnNotes = topic.status === "Weak" || topic.status === "Okay";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-8 sm:pt-10">
      <div className="mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 py-2 -ml-2 text-sm font-semibold text-[#1E3BD8] hover:bg-[#E7E1D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          Back to plan
        </button>
      </div>

      <section className="rounded-xl border border-[#DDD6CA] bg-white p-5 sm:p-8">
        <div className="pb-5 border-b border-[#EAE4D9]">
          <p className="text-xs font-medium text-[#5C574F] tabular-nums">
            {[topic.unit, topic.difficulty, `${topic.minutes} min`, formatDisplayDate(topic.dayKey)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#131313] break-words">
              {topic.title}
            </h1>
            <StatusText status={topic.status} />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-[#E5B4B4] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            <p className="font-medium">{errorMessage}</p>
            <button
              type="button"
              onClick={() => {
                if (lastErrorKind === "retake") {
                  void startRetakeQuiz();
                } else {
                  void loadInitialContent();
                }
              }}
              disabled={isBusy}
              className="mt-2.5 min-h-[40px] rounded-lg border border-[#B91C1C] bg-white px-4 py-1.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B] transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {isBusy && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center gap-3 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-4 text-sm font-medium text-[#1E3BD8]"
          >
            <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
            <span>{loadingMessage}</span>
          </div>
        )}

        {!isLoadingContent && topic.content && viewMode === "notes" && (
          <div className="mt-6 space-y-7">
            <div>
              <h2 className="text-lg font-bold text-[#131313] mb-2">Summary</h2>
              <p className="text-base leading-relaxed text-[#26231F]">{topic.content.notes.summary}</p>
            </div>

            <div className="pt-6 border-t border-[#EAE4D9]">
              <h2 className="text-lg font-bold text-[#131313] mb-3">Key points</h2>
              <ul className="space-y-2.5 text-base leading-relaxed text-[#26231F] list-disc pl-5">
                {topic.content.notes.keyPoints.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </div>

            <div className="pt-6 border-t border-[#EAE4D9]">
              <h2 className="text-lg font-bold text-[#131313] mb-3">Key terms</h2>
              <dl className="divide-y divide-[#EFEAE1]">
                {topic.content.notes.keyTerms.map((item, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0">
                    <dt className="text-sm font-bold text-[#131313]">{item.term}</dt>
                    <dd className="mt-1 text-base text-[#26231F]">{item.meaning}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-lg border border-[#DDD6CA] bg-[#F7F4EE] p-4">
              <h2 className="text-sm font-bold text-[#131313] mb-1">Exam tip</h2>
              <p className="text-base leading-relaxed text-[#26231F]">
                {topic.content.notes.examTip}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="button"
                onClick={handleStartQuiz}
                disabled={isBusy}
                className="min-h-[48px] flex-1 rounded-lg bg-[#1E3BD8] px-6 py-3 text-base font-semibold text-white hover:bg-[#172FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:opacity-60 transition-colors"
              >
                Start quiz
              </button>
              {canShowRetakeOnNotes && (
                <button
                  type="button"
                  onClick={() => void startRetakeQuiz()}
                  disabled={isBusy}
                  className="min-h-[48px] rounded-lg border border-[#1E3BD8] bg-white px-5 py-3 text-base font-semibold text-[#1E3BD8] hover:bg-[#EEF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  Retake quiz
                </button>
              )}
            </div>
          </div>
        )}

        {!isLoadingRetake && viewMode === "quiz" && activeQuestions.length === 5 && (
          <div className="mt-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#131313]">
                {activeIsRetake ? "Retake quiz (5 new questions)" : "Topic quiz (5 questions)"}
              </h2>
              <span className="text-sm text-[#5C574F] tabular-nums">
                {selectedAnswers.filter((v) => v >= 0).length} of 5 answered
              </span>
            </div>

            <div className="space-y-8">
              {activeQuestions.map((q, qIdx) => (
                <fieldset
                  key={`${qIdx}-${q.question.slice(0, 12)}`}
                  className="pb-7 border-b border-[#EAE4D9] last:border-b-0 last:pb-0"
                >
                  <legend className="text-base font-semibold text-[#131313] leading-snug mb-3">
                    <span className="tabular-nums mr-1.5">{qIdx + 1}.</span>
                    {q.question}
                  </legend>
                  <div className="space-y-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isChecked = selectedAnswers[qIdx] === optIdx;
                      const inputId = `q-${qIdx}-opt-${optIdx}`;
                      return (
                        <label
                          key={inputId}
                          htmlFor={inputId}
                          className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-base leading-snug transition-colors ${
                            isChecked
                              ? "border-[#1E3BD8] bg-[#EEF2FF] text-[#131313] font-medium"
                              : "border-[#D6CFC2] bg-white text-[#26231F] hover:bg-[#F7F4EE]"
                          }`}
                        >
                          <input
                            id={inputId}
                            type="radio"
                            name={`question-${qIdx}`}
                            checked={isChecked}
                            onChange={() => handleSelectOption(qIdx, optIdx)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#1E3BD8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8]"
                          />
                          <span className="min-w-0 break-words">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleSubmitQuiz}
                disabled={!allAnswered}
                className="min-h-[48px] flex-1 rounded-lg bg-[#1E3BD8] px-6 py-3 text-base font-semibold text-white hover:bg-[#172FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:bg-[#C7C1B5] disabled:text-[#524D45] disabled:cursor-not-allowed transition-colors"
              >
                Submit
              </button>
              <button
                type="button"
                onClick={() => setViewMode("notes")}
                className="min-h-[48px] rounded-lg border border-[#C9C1B3] bg-white px-5 py-3 text-base font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors"
              >
                View notes
              </button>
            </div>
          </div>
        )}

        {viewMode === "result" && currentAttempt && (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DDD6CA] bg-[#F7F4EE] p-5">
              <div>
                <p className="text-sm font-medium text-[#5C574F]">Quiz score</p>
                <p className="mt-0.5 text-3xl font-bold text-[#131313] tabular-nums">
                  {currentAttempt.score} out of 5
                </p>
              </div>
              <StatusText status={topic.status} />
            </div>

            {currentAttempt.score >= 3 && (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5 text-base font-medium text-[#166534]">
                Good. This topic is on track.
              </div>
            )}

            {currentAttempt.score <= 2 && pendingSuggestion && (
              <section
                aria-label="Agent suggestion"
                className="rounded-xl border-2 border-[#1E3BD8] bg-[#F4F6FF] p-5 space-y-2.5"
              >
                <h2 className="text-base font-bold text-[#1E3BD8]">Study plan suggestion</h2>
                <p className="text-base text-[#131313]">
                  <span className="font-semibold">Noticed:</span> {pendingSuggestion.noticedText}
                </p>
                <p className="text-base text-[#131313]">
                  <span className="font-semibold">Suggestion:</span>{" "}
                  {pendingSuggestion.suggestionText}
                </p>
                <p className="text-base text-[#131313]">
                  <span className="font-semibold">Question:</span> {pendingSuggestion.questionText}
                </p>

                {suggestionDecision === null ? (
                  <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleAccept}
                      className="min-h-[46px] flex-1 rounded-lg bg-[#1E3BD8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors"
                    >
                      Yes, update my plan
                    </button>
                    <button
                      type="button"
                      onClick={handleDecline}
                      className="min-h-[46px] flex-1 rounded-lg border border-[#C9C1B3] bg-white px-5 py-2.5 text-sm font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors"
                    >
                      No, keep my plan
                    </button>
                  </div>
                ) : (
                  <p className="pt-2 text-sm font-semibold text-[#1E3BD8]">
                    {suggestionDecision === "accepted"
                      ? `Added a 30-minute revision on ${formatDisplayDate(
                          pendingSuggestion.suggestedDateKey
                        )}.`
                      : "Okay. Your plan was not changed."}
                  </p>
                )}
              </section>
            )}

            {currentAttempt.score <= 2 && !pendingSuggestion && alreadyHadRevision && (
              <div className="rounded-lg border border-[#E7C98A] bg-[#FFFBEB] px-4 py-3.5 text-sm font-medium text-[#92400E]">
                A 30-minute revision for this topic is already waiting in your plan, so no extra
                item was added.
              </div>
            )}

            <div className="pt-2">
              <h2 className="text-lg font-bold text-[#131313] mb-4">Answer review</h2>
              <div className="divide-y divide-[#EAE4D9]">
                {currentAttempt.questions.map((q, qIdx) => {
                  const chosenIdx = currentAttempt.selectedAnswers[qIdx];
                  const isCorrect = chosenIdx === q.correctIndex;
                  return (
                    <div key={qIdx} className="py-4 first:pt-0 last:pb-0 space-y-2">
                      <p className="text-base font-semibold text-[#131313] leading-snug">
                        <span className="tabular-nums mr-1.5">{qIdx + 1}.</span>
                        {q.question}
                      </p>
                      <div className="flex items-start gap-2 text-sm">
                        {isCorrect ? (
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0 text-[#15803D]"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="w-4 h-4 mt-0.5 shrink-0 text-[#B91C1C]"
                            aria-hidden="true"
                          />
                        )}
                        <p className={isCorrect ? "text-[#15803D] font-medium" : "text-[#B91C1C] font-medium"}>
                          Your answer: {q.options[chosenIdx]}
                        </p>
                      </div>
                      {!isCorrect && (
                        <p className="text-sm font-medium text-[#15803D]">
                          Correct answer: {q.options[q.correctIndex]}
                        </p>
                      )}
                      <p className="text-sm text-[#45423D]">{q.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-4 border-t border-[#EAE4D9] sm:flex-row">
              {(topic.status === "Weak" || topic.status === "Okay") && (
                <button
                  type="button"
                  onClick={() => void startRetakeQuiz()}
                  disabled={isBusy}
                  className="min-h-[48px] flex-1 rounded-lg border border-[#1E3BD8] bg-white px-5 py-3 text-base font-semibold text-[#1E3BD8] hover:bg-[#EEF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:opacity-60 transition-colors"
                >
                  Retake quiz
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="min-h-[48px] flex-1 rounded-lg bg-[#1E3BD8] px-6 py-3 text-base font-semibold text-white hover:bg-[#172FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] transition-colors"
              >
                Back to plan
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
