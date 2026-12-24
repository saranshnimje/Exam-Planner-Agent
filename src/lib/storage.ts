import type { StudyPlan } from "../types";

const STORAGE_KEY = "exam-planner-agent-plan-v1";
let memoryFallback: StudyPlan | null = null;

function isValidPlanShape(data: unknown): data is StudyPlan {
  if (!data || typeof data !== "object") return false;
  const p = data as Partial<StudyPlan>;
  return (
    typeof p.subject === "string" &&
    typeof p.examDateKey === "string" &&
    typeof p.hoursPerDay === "number" &&
    Array.isArray(p.days) &&
    Array.isArray(p.topics) &&
    Array.isArray(p.revisions) &&
    Array.isArray(p.agentActivity)
  );
}

export function loadSavedPlan(): StudyPlan | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallback;
    const parsed: unknown = JSON.parse(raw);
    if (isValidPlanShape(parsed)) {
      memoryFallback = parsed;
      return parsed;
    }
    return memoryFallback;
  } catch {
    return memoryFallback;
  }
}

export function savePlan(plan: StudyPlan | null): void {
  memoryFallback = plan;
  try {
    if (plan === null) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    }
  } catch {
    // localStorage may be blocked or full; keep working cleanly in memory.
  }
}
