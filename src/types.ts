export type Difficulty = "Easy" | "Medium" | "Hard";

export type TopicStatus = "Not started" | "Weak" | "Okay" | "Strong";

export interface RawSyllabusTopic {
  title: string;
  unit: string;
  difficulty: Difficulty;
}

export interface TopicNotes {
  summary: string;
  keyPoints: string[];
  keyTerms: Array<{ term: string; meaning: string }>;
  examTip: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  concept: string;
}

export interface TopicContent {
  notes: TopicNotes;
  quiz: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  dateKey: string;
  timestamp: number;
  isRetake: boolean;
  questions: QuizQuestion[];
  selectedAnswers: number[];
  score: number;
  missedConcepts: string[];
}

export interface StudyTopic {
  id: string;
  order: number;
  title: string;
  unit: string;
  difficulty: Difficulty;
  minutes: number;
  dayKey: string;
  status: TopicStatus;
  content?: TopicContent;
  lastMissedConcepts: string[];
  lastAttempt?: QuizAttempt;
  previousQuestions: string[];
}

export interface PlanDay {
  dateKey: string;
  type: "learning" | "revision";
}

export interface RevisionItem {
  id: string;
  topicId: string;
  topicTitle: string;
  dateKey: string;
  minutes: number;
  addedByAgent: true;
  status: "waiting" | "done";
  createdAt: number;
}

export interface AgentSuggestion {
  id: string;
  topicId: string;
  topicTitle: string;
  score: number;
  missedConcepts: string[];
  suggestedDateKey: string;
  noticedText: string;
  suggestionText: string;
  questionText: string;
}

export interface AgentActivityEntry {
  id: string;
  timestamp: number;
  dateKey: string;
  topicId: string;
  topicTitle: string;
  noticed: string;
  suggestion: string;
  choice: string;
}

export interface StudyPlan {
  subject: string;
  examDateKey: string;
  createdDateKey: string;
  hoursPerDay: number;
  timeShortNotice: boolean;
  days: PlanDay[];
  topics: StudyTopic[];
  revisions: RevisionItem[];
  agentActivity: AgentActivityEntry[];
}
