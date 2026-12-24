import type {
  AgentSuggestion,
  Difficulty,
  PlanDay,
  QuizQuestion,
  RawSyllabusTopic,
  StudyPlan,
  StudyTopic,
  TopicStatus,
} from "../types";
import { addDays, diffDays, formatDisplayDate, getTodayKey } from "./dates";

const MINUTES_BY_DIFFICULTY: Record<Difficulty, number> = {
  Easy: 30,
  Medium: 45,
  Hard: 60,
};

export const SAMPLE_SYLLABUS = {
  subject: "Database Management Systems",
  hoursPerDay: 2,
  daysUntilExam: 10,
  syllabus: [
    "Unit 1: Introduction to DBMS, three-level architecture, data independence, ER model",
    "Unit 2: Relational model, keys, relational algebra, SQL queries, joins",
    "Unit 3: Functional dependencies, normalization, 1NF, 2NF, 3NF, BCNF",
    "Unit 4: Transactions, ACID properties, concurrency control, deadlock",
    "Unit 5: Indexing, B+ trees, hashing, database recovery",
  ].join("\n"),
};

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildStudyPlan(input: {
  subject: string;
  examDateKey: string;
  hoursPerDay: number;
  rawTopics: RawSyllabusTopic[];
  todayKey?: string;
}): StudyPlan {
  const todayKey = input.todayKey ?? getTodayKey();
  const studyDayCount = Math.max(1, diffDays(todayKey, input.examDateKey));

  const studyDayKeys: string[] = [];
  for (let i = 0; i < studyDayCount; i++) {
    studyDayKeys.push(addDays(todayKey, i));
  }

  let revisionDayCount = 0;
  if (studyDayCount >= 7) {
    revisionDayCount = 2;
  } else if (studyDayCount >= 3) {
    revisionDayCount = 1;
  }

  const learningDayCount = studyDayCount - revisionDayCount;
  const days: PlanDay[] = studyDayKeys.map((dateKey, idx) => ({
    dateKey,
    type: idx < learningDayCount ? "learning" : "revision",
  }));

  const learningDayKeys = days.filter((d) => d.type === "learning").map((d) => d.dateKey);

  const baseMinutes = input.rawTopics.map((t) => MINUTES_BY_DIFFICULTY[t.difficulty]);
  const baseTotalMinutes = baseMinutes.reduce((sum, m) => sum + m, 0);
  const availableLearningMinutes = learningDayKeys.length * input.hoursPerDay * 60;

  let timeShortNotice = false;
  let assignedMinutes = baseMinutes.slice();

  if (availableLearningMinutes > 0 && baseTotalMinutes > availableLearningMinutes) {
    timeShortNotice = true;
    const ratio = availableLearningMinutes / baseTotalMinutes;
    assignedMinutes = baseMinutes.map((m) => Math.max(10, Math.round((m * ratio) / 5) * 5));
  }

  const totalMinutes = assignedMinutes.reduce((sum, m) => sum + m, 0);

  let earlierMinutes = 0;
  const topics: StudyTopic[] = input.rawTopics.map((raw, index) => {
    const minutes = assignedMinutes[index];
    const dayIndex =
      totalMinutes > 0 && learningDayKeys.length > 0
        ? Math.min(
            learningDayKeys.length - 1,
            Math.floor((earlierMinutes / totalMinutes) * learningDayKeys.length)
          )
        : 0;
    earlierMinutes += minutes;

    return {
      id: createId(`topic-${index + 1}`),
      order: index,
      title: raw.title,
      unit: raw.unit,
      difficulty: raw.difficulty,
      minutes,
      dayKey: learningDayKeys[dayIndex] ?? todayKey,
      status: "Not started",
      lastMissedConcepts: [],
      previousQuestions: [],
    };
  });

  return {
    subject: input.subject.trim(),
    examDateKey: input.examDateKey,
    createdDateKey: todayKey,
    hoursPerDay: input.hoursPerDay,
    timeShortNotice,
    days,
    topics,
    revisions: [],
    agentActivity: [],
  };
}

export function isTopicDone(status: TopicStatus): boolean {
  return status === "Okay" || status === "Strong";
}

export function statusFromScore(score: number): TopicStatus {
  if (score <= 2) return "Weak";
  if (score === 3) return "Okay";
  return "Strong";
}

export function getDayPlannedMinutes(plan: StudyPlan, dateKey: string): number {
  const topicMinutes = plan.topics
    .filter((t) => t.dayKey === dateKey)
    .reduce((sum, t) => sum + t.minutes, 0);
  const revisionMinutes = plan.revisions
    .filter((r) => r.dateKey === dateKey && r.status === "waiting")
    .reduce((sum, r) => sum + r.minutes, 0);
  return topicMinutes + revisionMinutes;
}

export function getRevisionDayTopics(plan: StudyPlan): StudyTopic[] {
  const priorityOrder: Record<TopicStatus, number> = {
    Weak: 0,
    "Not started": 1,
    Okay: 2,
    Strong: 3,
  };

  return plan.topics
    .filter((t) => t.status !== "Strong")
    .slice()
    .sort((a, b) => {
      const diff = priorityOrder[a.status] - priorityOrder[b.status];
      if (diff !== 0) return diff;
      return a.order - b.order;
    });
}

export function hasWaitingRevision(plan: StudyPlan, topicId: string): boolean {
  return plan.revisions.some((r) => r.topicId === topicId && r.status === "waiting");
}

export function shuffleQuizOptions(questions: QuizQuestion[]): QuizQuestion[] {
  return questions.map((q) => {
    const indices = [0, 1, 2, 3];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    const shuffledOptions = indices.map((origIdx) => q.options[origIdx]);
    const newCorrectIndex = indices.indexOf(q.correctIndex);

    return {
      question: q.question,
      options: shuffledOptions,
      correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
      explanation: q.explanation,
      concept: q.concept,
    };
  });
}

export function gradeQuiz(
  questions: QuizQuestion[],
  selectedAnswers: number[]
): { score: number; missedConcepts: string[] } {
  let score = 0;
  const missedSet = new Set<string>();

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (selectedAnswers[i] === q.correctIndex) {
      score += 1;
    } else if (q.concept.trim()) {
      missedSet.add(q.concept.trim());
    }
  }

  return {
    score,
    missedConcepts: Array.from(missedSet),
  };
}

export function chooseRevisionDate(plan: StudyPlan, todayKey: string): string {
  const candidates: string[] = [];
  for (let offset = 1; offset <= 3; offset++) {
    const candidate = addDays(todayKey, offset);
    if (candidate < plan.examDateKey) {
      candidates.push(candidate);
    }
  }

  if (candidates.length === 0) {
    return todayKey;
  }

  let bestDate = candidates[0];
  let bestMinutes = getDayPlannedMinutes(plan, bestDate);

  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    const minutes = getDayPlannedMinutes(plan, candidate);
    if (minutes < bestMinutes) {
      bestMinutes = minutes;
      bestDate = candidate;
    }
  }

  return bestDate;
}

export function buildAgentSuggestion(params: {
  plan: StudyPlan;
  topic: StudyTopic;
  score: number;
  missedConcepts: string[];
  todayKey?: string;
}): AgentSuggestion | null {
  if (params.score >= 3) {
    return null;
  }

  if (hasWaitingRevision(params.plan, params.topic.id)) {
    return null;
  }

  const todayKey = params.todayKey ?? getTodayKey();
  const suggestedDateKey = chooseRevisionDate(params.plan, todayKey);
  const formattedDate = formatDisplayDate(suggestedDateKey);
  const missedLabel =
    params.missedConcepts.length > 0 ? params.missedConcepts.join(", ") : params.topic.title;

  return {
    id: createId("suggestion"),
    topicId: params.topic.id,
    topicTitle: params.topic.title,
    score: params.score,
    missedConcepts: params.missedConcepts,
    suggestedDateKey,
    noticedText: `You scored ${params.score} out of 5 in ${params.topic.title}. You missed: ${missedLabel}.`,
    suggestionText: `Add a 30-minute revision of ${params.topic.title} on ${formattedDate}.`,
    questionText: "Should I update your plan?",
  };
}
