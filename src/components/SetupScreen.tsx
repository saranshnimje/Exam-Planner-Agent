import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { addDays, getTodayKey } from "../lib/dates";
import { SAMPLE_SYLLABUS, buildStudyPlan } from "../lib/planner";
import { ApiError, parseSyllabusApi } from "../lib/api";
import type { StudyPlan } from "../types";

interface SetupScreenProps {
  onPlanCreated: (plan: StudyPlan) => void;
}

export function SetupScreen({ onPlanCreated }: SetupScreenProps) {
  const todayKey = getTodayKey();
  const minDate = addDays(todayKey, 1);
  const maxDate = addDays(todayKey, 90);

  const [subject, setSubject] = useState("");
  const [syllabus, setSyllabus] = useState("");
  const [examDate, setExamDate] = useState(addDays(todayKey, 10));
  const [hoursPerDay, setHoursPerDay] = useState(2);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);

  const handleTrySample = () => {
    const freshToday = getTodayKey();
    setSubject(SAMPLE_SYLLABUS.subject);
    setSyllabus(SAMPLE_SYLLABUS.syllabus);
    setExamDate(addDays(freshToday, SAMPLE_SYLLABUS.daysUntilExam));
    setHoursPerDay(SAMPLE_SYLLABUS.hoursPerDay);
    setErrorMessage(null);
    setCanRetry(false);
  };

  const validateAndSubmit = async () => {
    setErrorMessage(null);
    setCanRetry(false);

    const trimmedSubject = subject.trim();
    const trimmedSyllabus = syllabus.trim();
    const freshToday = getTodayKey();
    const freshMin = addDays(freshToday, 1);
    const freshMax = addDays(freshToday, 90);

    if (!trimmedSubject) {
      setErrorMessage("Please enter your subject name.");
      return;
    }
    if (trimmedSyllabus.length < 40) {
      setErrorMessage("Please paste at least 40 characters of your syllabus.");
      return;
    }
    if (trimmedSyllabus.length > 8000) {
      setErrorMessage("Syllabus text is too long. Please keep it under 8000 characters.");
      return;
    }
    if (!examDate || examDate < freshMin || examDate > freshMax) {
      setErrorMessage("Choose an exam date between tomorrow and 90 days from today.");
      return;
    }
    if (!Number.isFinite(hoursPerDay) || hoursPerDay < 1 || hoursPerDay > 8) {
      setErrorMessage("Study hours per day must be between 1 and 8.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await parseSyllabusApi({
        subject: trimmedSubject,
        syllabus: trimmedSyllabus,
      });

      if (!result.isSyllabus) {
        setErrorMessage(
          "This does not look like a syllabus. Please paste the topics or units of one subject."
        );
        return;
      }

      const plan = buildStudyPlan({
        subject: trimmedSubject,
        examDateKey: examDate,
        hoursPerDay: Math.round(hoursPerDay),
        rawTopics: result.topics,
        todayKey: freshToday,
      });

      onPlanCreated(plan);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        setCanRetry(error.status !== 400);
      } else {
        setErrorMessage("Could not read your syllabus right now. Please try again.");
        setCanRetry(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isLoading) {
      void validateAndSubmit();
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-6 sm:pt-12">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#131313] [text-wrap:balance]">
          Plan your exam, one topic at a time.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#45423D] max-w-xl">
          Paste the syllabus of one subject and pick your exam date. You will get a daily schedule,
          short notes, and a 5-question quiz for every topic.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-[#DDD6CA] bg-white p-5 sm:p-8"
      >
        <div className="space-y-6">
          <div>
            <label
              htmlFor="subject-input"
              className="block text-sm font-semibold text-[#131313] mb-2"
            >
              Subject name
            </label>
            <input
              id="subject-input"
              type="text"
              required
              maxLength={160}
              value={subject}
              disabled={isLoading}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Database Management Systems"
              className="w-full min-h-[46px] rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-2.5 text-base text-[#131313] placeholder:text-[#787268] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:bg-[#F7F5F0] disabled:opacity-70"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <label
                htmlFor="syllabus-input"
                className="block text-sm font-semibold text-[#131313]"
              >
                Syllabus
              </label>
              <span className="text-xs text-[#5C574F] tabular-nums">
                {syllabus.trim().length} / 8000 characters
              </span>
            </div>
            <textarea
              id="syllabus-input"
              required
              rows={7}
              maxLength={8000}
              value={syllabus}
              disabled={isLoading}
              onChange={(e) => setSyllabus(e.target.value)}
              placeholder="Unit 1: Introduction, architecture...&#10;Unit 2: Core concepts..."
              className="w-full rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-3 text-base leading-relaxed text-[#131313] placeholder:text-[#787268] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:bg-[#F7F5F0] disabled:opacity-70"
            />
            <p className="mt-2 text-sm text-[#5C574F]">
              Paste only the syllabus. No marks, phone numbers or personal details.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exam-date-input"
                className="block text-sm font-semibold text-[#131313] mb-2"
              >
                Exam date
              </label>
              <input
                id="exam-date-input"
                type="date"
                required
                min={minDate}
                max={maxDate}
                value={examDate}
                disabled={isLoading}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full min-h-[46px] rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-2.5 text-base text-[#131313] tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:bg-[#F7F5F0] disabled:opacity-70"
              />
            </div>

            <div>
              <label
                htmlFor="hours-input"
                className="block text-sm font-semibold text-[#131313] mb-2"
              >
                Study hours per day
              </label>
              <select
                id="hours-input"
                value={hoursPerDay}
                disabled={isLoading}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="w-full min-h-[46px] rounded-lg border border-[#C9C1B3] bg-white px-3.5 py-2.5 text-base text-[#131313] tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:bg-[#F7F5F0] disabled:opacity-70"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                  <option key={h} value={h}>
                    {h} {h === 1 ? "hour" : "hours"} per day
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-[#E5B4B4] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              <p className="font-medium">{errorMessage}</p>
              {canRetry && (
                <button
                  type="button"
                  onClick={() => void validateAndSubmit()}
                  disabled={isLoading}
                  className="mt-2 min-h-[40px] rounded-lg border border-[#B91C1C] bg-white px-4 py-1.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B] transition-colors"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-3 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-3 text-sm font-medium text-[#1E3BD8]"
            >
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Reading your syllabus...</span>
            </div>
          )}

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <button
              type="submit"
              disabled={isLoading}
              className="min-h-[48px] flex-1 rounded-lg bg-[#1E3BD8] px-6 py-3 text-base font-semibold text-white hover:bg-[#172FB0] active:bg-[#142796] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {isLoading ? "Reading your syllabus..." : "Make my plan"}
            </button>
            <button
              type="button"
              onClick={handleTrySample}
              disabled={isLoading}
              className="min-h-[48px] rounded-lg border border-[#C9C1B3] bg-white px-5 py-3 text-base font-semibold text-[#131313] hover:bg-[#F7F4EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3BD8] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              Try a sample
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
