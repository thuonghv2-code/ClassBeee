import {
  ListeningExercise,
  ListeningScriptLine,
  ReadingExercise,
  SpeakingAssessment,
  VocabularyItem,
  WritingAssessment,
} from '../types/petify';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function apiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) return { ok: false, aiConfigured: false };
  return res.json();
}

export function apiGenerateReading(params: {
  topic: string;
  topicName: string;
  part: string;
  difficulty: string;
}): Promise<ReadingExercise> {
  return postJson<ReadingExercise>('/api/generate-reading', params);
}

export function apiGenerateListening(params: {
  topic: string;
  topicName: string;
  part: string;
  difficulty: string;
}): Promise<ListeningExercise> {
  return postJson<ListeningExercise>('/api/generate-listening', params);
}

export function apiGenerateAudio(params: {
  text?: string;
  scriptLines?: ListeningScriptLine[];
  accent?: 'British' | 'American';
  voiceGender?: 'female' | 'male';
}): Promise<{ base64Audio: string; mimeType: string }> {
  return postJson<{ base64Audio: string; mimeType: string }>('/api/generate-audio', params);
}

export function apiSpeakingConverse(params: {
  scenarioTitle: string;
  part: string;
  mode: 'practice' | 'exam';
  history: { role: 'examiner' | 'student'; text: string }[];
  studentAudioBase64?: string;
  studentAudioMimeType?: string;
  studentTypedText?: string;
  accent?: 'British' | 'American';
  includeAudio?: boolean;
}): Promise<{
  studentTranscript: string;
  partnerText: string;
  partnerAudio: { base64Audio: string; mimeType: string } | null;
}> {
  return postJson('/api/speaking/converse', params);
}

export function apiSpeakingAssess(params: {
  scenarioId: string;
  scenarioTitle: string;
  part: string;
  topic: string;
  promptQuestion: string;
  transcriptHistory: { role: 'examiner' | 'student'; text: string }[];
  audioBase64?: string;
  audioMimeType?: string;
}): Promise<SpeakingAssessment> {
  return postJson<SpeakingAssessment>('/api/speaking/assess', params);
}

export function apiWritingAssess(params: {
  taskId: string;
  taskTitle: string;
  part: string;
  promptText: string;
  bulletPoints: string[];
  text: string;
  versionNumber: number;
}): Promise<WritingAssessment> {
  return postJson<WritingAssessment>('/api/writing/assess', params);
}

export function apiExplainVocabulary(params: {
  word: string;
  contextSentence?: string;
  topic?: string;
}): Promise<VocabularyItem> {
  return postJson<VocabularyItem>('/api/vocabulary/explain', params);
}

export function apiGetRecommendations(params: {
  skillStats: Record<string, { completedCount: number; averagePercent: number | null; isAIEstimate: boolean }>;
  recentMistakes: string[];
  dueFlashcardsCount: number;
  dailyGoalMinutes: number;
}): Promise<{
  headline: string;
  recommendations: { skill: string; message: string; suggestedAction: string }[];
  dailyPlan: { minutes: number; task: string; targetPage: string }[];
}> {
  return postJson('/api/recommendations', params);
}

export function speakWithBrowserFallback(text: string, accent: 'British' | 'American' = 'British', rate = 1): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'American' ? 'en-US' : 'en-GB';
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) => v.lang.startsWith(utter.lang)) || voices.find((v) => v.lang.startsWith('en'));
    if (matched) utter.voice = matched;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
