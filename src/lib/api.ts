import type { Difficulty, QuizQuestion, RawSyllabusTopic, TopicContent } from "../types";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your internet connection and try again.", 0, "NETWORK_ERROR");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError("Something went wrong on the server. Please try again.", response.status);
    }
  }

  if (!response.ok) {
    const errObj = payload as { error?: string; code?: string } | null;
    if (response.status === 429) {
      throw new ApiError(
        "The free limit is reached for now. Wait one minute and try again.",
        429,
        errObj?.code ?? "RATE_LIMIT"
      );
    }
    throw new ApiError(
      errObj?.error || "Could not complete the request. Please try again.",
      response.status,
      errObj?.code
    );
  }

  return payload as T;
}

export async function parseSyllabusApi(params: {
  subject: string;
  syllabus: string;
}): Promise<{ isSyllabus: boolean; topics: RawSyllabusTopic[] }> {
  return postJson("/api/parse-syllabus", params);
}

export async function generateTopicContentApi(params: {
  subject: string;
  topicTitle: string;
  unit: string;
  difficulty: Difficulty;
}): Promise<TopicContent> {
  return postJson("/api/generate-topic", params);
}

export async function retakeQuizApi(params: {
  subject: string;
  topicTitle: string;
  unit: string;
  missedConcepts: string[];
  previousQuestions: string[];
}): Promise<{ quiz: QuizQuestion[] }> {
  return postJson("/api/retake-quiz", params);
}
