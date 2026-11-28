import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple in-memory LRU-style cache to minimize redundant API calls
const exerciseCache = new Map<string, { data: unknown; expiresAt: number }>();
const audioCache = new Map<string, { base64Audio: string; mimeType: string; expiresAt: number }>();

function hashKey(obj: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

function getCached<T>(cache: Map<string, { data?: T; base64Audio?: string; mimeType?: string; expiresAt: number }>, key: string) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry;
}

async function withTimeoutAndRetry<T>(fn: () => Promise<T>, timeoutMs = 45000, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await Promise.race([
        fn(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI request timed out. Please try again.')), timeoutMs)
        ),
      ]);
      return result;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Do not retry on client/auth/quota errors
      if (
        msg.includes('API_KEY') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('403') ||
        msg.includes('400') ||
        msg.includes('429') ||
        msg.includes('GEMINI_API_KEY')
      ) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function safeParseJson<T>(raw: string | undefined): T {
  if (!raw) throw new Error('Empty response from Gemini API.');
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

export function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : 'Unexpected server error';
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: 'AI service key is not configured in Settings > Secrets yet.', code: 'NO_API_KEY' };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return { status: 403, message: 'Gemini API authentication failed. Please check the API key in Settings > Secrets.', code: 'AUTH_ERROR' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'AI rate limit or quota reached. Please wait a moment and try again.', code: 'RATE_LIMITED' };
  }
  if (raw.includes('timed out')) {
    return { status: 504, message: 'The AI request took too long to respond. Please try again.', code: 'TIMEOUT' };
  }
  return { status: 500, message: raw.slice(0, 220), code: 'AI_ERROR' };
}

/* =========================================================
 * 1. READING EXERCISE GENERATOR
 * ======================================================= */
const READING_QUESTION_COUNTS: Record<string, number> = {
  part1: 5,
  part2: 5,
  part3: 5,
  part4: 5,
  part5: 6,
  part6: 6,
  'true-false': 5,
  'matching-headings': 4,
  'vocab-context': 5,
  'main-ideas': 4,
  details: 5,
  inferences: 4,
  skimming: 4,
  scanning: 5,
  'gap-filling': 5,
};

export async function generateReadingExercise(params: {
  topic: string;
  topicName: string;
  part: string;
  difficulty: string;
}) {
  const cacheKey = hashKey({ fn: 'reading', ...params, bucket: Math.floor(Date.now() / (1000 * 60 * 30)) });
  const cached = getCached(exerciseCache, cacheKey);
  if (cached?.data) return cached.data;

  const ai = getAIClient();
  const expectedCount = READING_QUESTION_COUNTS[params.part] || 5;
  const isOfficial = ['part1', 'part2', 'part3', 'part4', 'part5', 'part6'].includes(params.part);

  const partGuide: Record<string, string> = {
    part1: 'Create 5 short realistic notices, signs, or text messages (labels "Text 1" to "Text 5"). Each has 1 MCQ question (A, B, C) asking what it means.',
    part2: 'Create 8 short venue/course/book descriptions (labels A–H) and 5 matching people profiles as questions 1–5. Correct answers must be single letters A–H.',
    part3: 'Create a 4-paragraph engaging CEFR B1 article (labels "Paragraph 1" to "Paragraph 4") and 5 MCQ questions (A, B, C) testing detail, attitude, reason, and main idea.',
    part4: 'Create a cohesive article with exact markers [GAP 1] through [GAP 5], provide 8 candidate sentences (A–H, 3 distractors) in extraSentences, and 5 questions whose correctAnswer is a single letter A–H.',
    part5: 'Create a B1 text with 6 numbered blanks (1) [____] to (6) [____] and 6 MCQ questions (A, B, C, D) testing vocabulary & collocations.',
    part6: 'Create a B1 text with 6 numbered blanks (1) [____] to (6) [____] where each gap requires ONE grammatical word (preposition, auxiliary, relative pronoun, etc.). Set type="open-cloze" and correctAnswer to the single lowercase word.',
  };

  const specificRule =
    partGuide[params.part] ||
    `Create an engaging supplementary reading activity of type "${params.part}" with ${expectedCount} questions suitable for CEFR B1 learners.`;

  let generated: Record<string, unknown> | null = null;
  let lastValidationErr = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate an original Cambridge B1 Preliminary (PET) style Reading exercise.
Topic: ${params.topicName} (${params.topic})
Format/Part: ${params.part} (${isOfficial ? 'Unofficial Cambridge-style exam format' : 'Supplementary practice activity'})
Difficulty: ${params.difficulty}
Required exact number of questions: ${expectedCount}
Task details: ${specificRule}
${lastValidationErr ? `Previous output failed validation (${lastValidationErr}). Fix this strictly.` : ''}

CRITICAL QUALITY RULES:
- Every passage must be 100% original, engaging, and age-appropriate CEFR B1/B1+ English.
- Every question MUST have a single unambiguous correct answer.
- "evidenceQuote" MUST be an exact substring that literally appears inside one of the passages! Never invent quotes.
- For MCQ options, include prefix letters like "A. ...", "B. ...", "C. ..." (or "A".."H" for matching/gap-sentence) and set correctAnswer to the exact letter ("A", "B", "C", etc.), except open-cloze/gap-filling where correctAnswer is the exact missing word.
- Include 3-4 useful B1 vocabulary items from the passage.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              instructions: { type: Type.STRING },
              durationMinutes: { type: Type.INTEGER },
              passages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                  required: ['label', 'text'],
                },
              },
              extraSentences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                  required: ['label', 'text'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    prompt: { type: Type.STRING },
                    type: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswer: { type: Type.STRING },
                    acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    explanation: { type: Type.STRING },
                    distractorExplanation: { type: Type.STRING },
                    evidenceQuote: { type: Type.STRING },
                    paraphraseNote: { type: Type.STRING },
                    readingSkillTag: { type: Type.STRING },
                  },
                  required: ['number', 'prompt', 'type', 'correctAnswer', 'explanation', 'distractorExplanation', 'evidenceQuote', 'readingSkillTag'],
                },
              },
              vocabulary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    partOfSpeech: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    example: { type: Type.STRING },
                    collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
                    synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['word', 'partOfSpeech', 'ipa', 'definition', 'example', 'collocations', 'synonyms'],
                },
              },
            },
            required: ['title', 'instructions', 'passages', 'questions', 'vocabulary'],
          },
        },
      })
    );

    const parsed = safeParseJson<{
      title: string;
      instructions: string;
      durationMinutes?: number;
      passages: { label: string; text: string }[];
      extraSentences?: { label: string; text: string }[];
      questions: {
        number: number;
        prompt: string;
        type: string;
        options?: string[];
        correctAnswer: string;
        acceptableAnswers?: string[];
        explanation: string;
        distractorExplanation: string;
        evidenceQuote: string;
        paraphraseNote?: string;
        readingSkillTag: string;
      }[];
      vocabulary: unknown[];
    }>(response.text);

    if (!parsed.passages?.length || !parsed.questions || parsed.questions.length !== expectedCount) {
      lastValidationErr = `Expected ${expectedCount} questions, got ${parsed.questions?.length ?? 0}`;
      continue;
    }

    const fullPassageLower = parsed.passages.map((p) => p.text).join(' ').toLowerCase();
    const invalidQ = parsed.questions.find((q) => !q.correctAnswer || !q.prompt);
    if (invalidQ) {
      lastValidationErr = 'A question is missing prompt or correctAnswer';
      continue;
    }

    // Normalize evidenceQuote fallback if slightly altered punctuation
    const normalizedQuestions = parsed.questions.map((q, idx) => {
      let quote = q.evidenceQuote || '';
      if (quote && !fullPassageLower.includes(quote.toLowerCase())) {
        // Attempt shorter 5-word slice match from quote
        const words = quote.split(/\s+/).filter(Boolean);
        if (words.length >= 4) {
          const slice = words.slice(0, 4).join(' ');
          if (!fullPassageLower.includes(slice.toLowerCase())) {
            quote = parsed.passages[0]?.text.split(/[.!?]/)[0]?.trim() || quote;
          }
        }
      }
      const qType =
        params.part === 'part6' || params.part === 'gap-filling'
          ? 'open-cloze'
          : params.part === 'part2' || params.part === 'matching-headings'
          ? 'matching'
          : params.part === 'part4'
          ? 'gap-sentence'
          : params.part === 'true-false'
          ? 'true-false'
          : 'mcq';

      return {
        ...q,
        id: `ai-rq-${Date.now()}-${idx + 1}`,
        number: idx + 1,
        type: qType,
        evidenceQuote: quote,
      };
    });

    generated = {
      id: `ai-reading-${params.part}-${Date.now()}`,
      title: parsed.title,
      topic: params.topic,
      part: params.part,
      isOfficialFormat: isOfficial,
      difficulty: params.difficulty,
      instructions: `${isOfficial ? 'Unofficial Cambridge-style practice. ' : 'Supplementary Practice. '}${parsed.instructions}`,
      durationMinutes: parsed.durationMinutes || 10,
      passages: parsed.passages,
      extraSentences: parsed.extraSentences || undefined,
      questions: normalizedQuestions,
      vocabulary: parsed.vocabulary || [],
      generatedByAI: true,
    };
    break;
  }

  if (!generated) {
    throw new Error(`Could not validate generated reading exercise: ${lastValidationErr}`);
  }

  exerciseCache.set(cacheKey, { data: generated, expiresAt: Date.now() + 1000 * 60 * 30 });
  return generated;
}

/* =========================================================
 * 2. LISTENING EXERCISE GENERATOR
 * ======================================================= */
const LISTENING_QUESTION_COUNTS: Record<string, number> = {
  part1: 7,
  part2: 6,
  part3: 6,
  part4: 6,
  dictation: 3,
  'true-false': 5,
  'main-ideas': 4,
  'specific-info': 5,
  opinions: 4,
  attitudes: 4,
  'vocab-recognition': 5,
};

const AVAILABLE_SCENE_KEYS = [
  'clock-210',
  'clock-225',
  'clock-230',
  'clock-415',
  'clock-900',
  'transport-train',
  'transport-bus',
  'transport-bike',
  'transport-car',
  'weather-clear-night',
  'weather-rain',
  'weather-wind',
  'weather-sunny',
  'item-bottle',
  'item-headphones',
  'item-notebook',
  'item-camera',
  'item-umbrella',
  'food-soup',
  'food-cake',
  'food-salad',
  'food-pizza',
  'food-fruit',
  'sport-basketball',
  'sport-climbing',
  'sport-swimming',
  'sport-tennis',
  'place-computer-lab',
  'place-library',
  'place-garden',
  'place-museum',
  'place-cafe',
];

export async function generateListeningExercise(params: {
  topic: string;
  topicName: string;
  part: string;
  difficulty: string;
}) {
  const cacheKey = hashKey({ fn: 'listening', ...params, bucket: Math.floor(Date.now() / (1000 * 60 * 30)) });
  const cached = getCached(exerciseCache, cacheKey);
  if (cached?.data) return cached.data;

  const ai = getAIClient();
  const expectedCount = LISTENING_QUESTION_COUNTS[params.part] || 5;
  const isOfficial = ['part1', 'part2', 'part3', 'part4'].includes(params.part);

  const partGuide: Record<string, string> = {
    part1: `Create 7 short everyday recordings. Each question MUST include visualOptions with 3 options (A, B, C), each picking a valid sceneKey from this exact list: ${AVAILABLE_SCENE_KEYS.join(', ')}.`,
    part2: 'Create 6 short two-speaker conversations with 6 MCQ questions (A, B, C) testing attitude, agreement, or reason.',
    part3: 'Create a single-speaker announcement or talk with 6 gap-fill questions (type="gap-fill"). Each correctAnswer must be 1–2 words or a number/time/date literally spoken in the script.',
    part4: 'Create an engaging radio interview between an Interviewer and a Guest with 6 MCQ questions (A, B, C).',
    dictation: 'Create 3 clear spoken B1 sentences (type="dictation") with audioSegmentText and exact correctAnswer matching the spoken sentence.',
  };

  let generated: Record<string, unknown> | null = null;
  let lastValidationErr = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate an original Cambridge B1 Preliminary (PET) style Listening exercise.
Topic: ${params.topicName} (${params.topic})
Part: ${params.part} (${isOfficial ? 'Unofficial Cambridge-style exam format' : 'Supplementary listening activity'})
Difficulty: ${params.difficulty}
Exact required questions: ${expectedCount}
Task guide: ${partGuide[params.part] || `Create a ${params.part} listening activity with ${expectedCount} questions.`}
${lastValidationErr ? `Previous output failed validation: ${lastValidationErr}. Fix strictly.` : ''}

RULES:
- Natural spoken B1 English scriptLines with speaker names, text, and voiceGender ("female" or "male").
- Keep total script concise enough for smooth audio synthesis (180–340 words total).
- "evidenceQuote" must literally appear inside scriptLines text.
- Include 2–3 useful B1 vocabulary items and 3 useful expressions.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              instructions: { type: Type.STRING },
              contextDescription: { type: Type.STRING },
              durationMinutes: { type: Type.INTEGER },
              scriptLines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    text: { type: Type.STRING },
                    voiceGender: { type: Type.STRING },
                  },
                  required: ['speaker', 'text', 'voiceGender'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    prompt: { type: Type.STRING },
                    type: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    visualOptions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          caption: { type: Type.STRING },
                          sceneKey: { type: Type.STRING },
                        },
                        required: ['label', 'caption', 'sceneKey'],
                      },
                    },
                    correctAnswer: { type: Type.STRING },
                    acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    explanation: { type: Type.STRING },
                    distractorExplanation: { type: Type.STRING },
                    evidenceQuote: { type: Type.STRING },
                    audioSegmentText: { type: Type.STRING },
                  },
                  required: ['number', 'prompt', 'type', 'correctAnswer', 'explanation', 'distractorExplanation', 'evidenceQuote'],
                },
              },
              vocabulary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    partOfSpeech: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    example: { type: Type.STRING },
                    collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
                    synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['word', 'partOfSpeech', 'ipa', 'definition', 'example', 'collocations', 'synonyms'],
                },
              },
              usefulExpressions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'instructions', 'contextDescription', 'scriptLines', 'questions', 'vocabulary', 'usefulExpressions'],
          },
        },
      })
    );

    const parsed = safeParseJson<{
      title: string;
      instructions: string;
      contextDescription: string;
      durationMinutes?: number;
      scriptLines: { speaker: string; text: string; voiceGender: string }[];
      questions: {
        number: number;
        prompt: string;
        type: string;
        options?: string[];
        visualOptions?: { label: string; caption: string; sceneKey: string }[];
        correctAnswer: string;
        acceptableAnswers?: string[];
        explanation: string;
        distractorExplanation: string;
        evidenceQuote: string;
        audioSegmentText?: string;
      }[];
      vocabulary: unknown[];
      usefulExpressions: string[];
    }>(response.text);

    if (!parsed.scriptLines?.length || !parsed.questions || parsed.questions.length !== expectedCount) {
      lastValidationErr = `Expected ${expectedCount} questions, got ${parsed.questions?.length ?? 0}`;
      continue;
    }

    const transcript = parsed.scriptLines.map((l) => `${l.speaker}: ${l.text}`).join('\n\n');
    const qType =
      params.part === 'part1'
        ? 'picture-mcq'
        : params.part === 'part3'
        ? 'gap-fill'
        : params.part === 'dictation'
        ? 'dictation'
        : params.part === 'true-false'
        ? 'true-false'
        : 'mcq';

    const normalizedQuestions = parsed.questions.map((q, idx) => ({
      ...q,
      id: `ai-lq-${Date.now()}-${idx + 1}`,
      number: idx + 1,
      type: qType,
      visualOptions:
        qType === 'picture-mcq'
          ? (q.visualOptions || []).slice(0, 3).map((vo, vIdx) => ({
              label: ['A', 'B', 'C'][vIdx] || vo.label,
              caption: vo.caption,
              sceneKey: AVAILABLE_SCENE_KEYS.includes(vo.sceneKey) ? vo.sceneKey : AVAILABLE_SCENE_KEYS[vIdx],
            }))
          : undefined,
    }));

    generated = {
      id: `ai-listening-${params.part}-${Date.now()}`,
      title: parsed.title,
      topic: params.topic,
      part: params.part,
      isOfficialFormat: isOfficial,
      difficulty: params.difficulty,
      instructions: `${isOfficial ? 'Unofficial Cambridge-style practice. ' : 'Supplementary Practice. '}${parsed.instructions}`,
      durationMinutes: parsed.durationMinutes || 8,
      contextDescription: parsed.contextDescription,
      scriptLines: parsed.scriptLines.map((l) => ({
        speaker: l.speaker,
        text: l.text,
        voiceGender: l.voiceGender === 'male' ? 'male' : 'female',
      })),
      transcript,
      questions: normalizedQuestions,
      vocabulary: parsed.vocabulary || [],
      usefulExpressions: parsed.usefulExpressions || [],
      generatedByAI: true,
    };
    break;
  }

  if (!generated) {
    throw new Error(`Could not validate generated listening exercise: ${lastValidationErr}`);
  }

  exerciseCache.set(cacheKey, { data: generated, expiresAt: Date.now() + 1000 * 60 * 30 });
  return generated;
}

/* =========================================================
 * 3. GEMINI TEXT-TO-SPEECH AUDIO GENERATION
 * ======================================================= */
export async function generateSpeechAudio(params: {
  text?: string;
  scriptLines?: { speaker: string; text: string; voiceGender?: 'female' | 'male' }[];
  accent?: 'British' | 'American';
  voiceGender?: 'female' | 'male';
}): Promise<{ base64Audio: string; mimeType: string }> {
  const cacheKey = hashKey(params);
  const cached = getCached(audioCache, cacheKey);
  if (cached?.base64Audio && cached?.mimeType) {
    return { base64Audio: cached.base64Audio, mimeType: cached.mimeType };
  }

  const ai = getAIClient();
  const accentLabel = params.accent === 'American' ? 'clear natural American English' : 'clear natural British English';
  const defaultVoice = params.voiceGender === 'male' ? 'Puck' : 'Kore';

  // Check if dialogue has 2 distinct speakers for multiSpeakerVoiceConfig (gemini-3.8-flash-tts)
  const lines = params.scriptLines || [];
  const distinctSpeakers = Array.from(new Set(lines.map((l) => l.speaker)));

  let base64Audio: string | undefined;

  if (distinctSpeakers.length === 2 && lines.length >= 2 && lines.length <= 16) {
    const s1 = distinctSpeakers[0];
    const s2 = distinctSpeakers[1];
    const s1Gender = lines.find((l) => l.speaker === s1)?.voiceGender || 'female';
    const s2Gender = lines.find((l) => l.speaker === s2)?.voiceGender || 'male';
    const s1Voice = s1Gender === 'male' ? 'Puck' : 'Kore';
    const s2Voice = s2Gender === 'male' ? (s1Voice === 'Puck' ? 'Charon' : 'Puck') : (s1Voice === 'Kore' ? 'Zephyr' : 'Kore');

    const parts = lines.map((line) => ({
      text: `${line.speaker}: ${line.text}`,
      speechMetadata: {
        speaker: line.speaker,
        style: `Natural, clear B1 listening exam audio in ${accentLabel} at a steady conversational pace.`,
      },
    }));

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{ role: 'user', parts }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                { speaker: s1, voiceConfig: { prebuiltVoiceConfig: { voiceName: s1Voice } } },
                { speaker: s2, voiceConfig: { prebuiltVoiceConfig: { voiceName: s2Voice } } },
              ],
            },
          },
        },
      })
    );

    base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  } else {
    const combinedText =
      lines.length > 0
        ? lines.map((l) => (distinctSpeakers.length > 1 ? `${l.speaker} says: ${l.text}` : l.text)).join(' ... ')
        : params.text || '';

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: combinedText.slice(0, 4500),
                speechMetadata: {
                  style: `Friendly, natural, clear ${accentLabel} voice suitable for CEFR B1 English learners.`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: defaultVoice },
            },
          },
        },
      })
    );

    base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  }

  if (!base64Audio) {
    throw new Error('Gemini TTS did not return audio data.');
  }

  const result = { base64Audio, mimeType: 'audio/wav' };
  audioCache.set(cacheKey, { ...result, expiresAt: Date.now() + 1000 * 60 * 60 });
  return result;
}

/* =========================================================
 * 4. TRANSCRIBE + SPEAKING CONVERSATION & ASSESSMENT
 * ======================================================= */
export async function transcribeAudio(base64Audio: string, mimeType: string): Promise<string> {
  const ai = getAIClient();
  const response = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe the spoken English accurately. Include natural hesitations if clearly spoken, and do not invent words not spoken.',
          },
        ],
      },
    })
  );
  return (response.text || '').trim();
}

export async function generateSpeakingPartnerTurn(params: {
  scenarioTitle: string;
  part: string;
  mode: 'practice' | 'exam';
  history: { role: 'examiner' | 'student'; text: string }[];
  studentAudioBase64?: string;
  studentAudioMimeType?: string;
  studentTypedText?: string;
  accent?: 'British' | 'American';
  includeAudio?: boolean;
}) {
  const ai = getAIClient();
  let studentTranscript = (params.studentTypedText || '').trim();

  if (params.studentAudioBase64 && params.studentAudioMimeType) {
    studentTranscript = await transcribeAudio(params.studentAudioBase64, params.studentAudioMimeType);
  }

  if (!studentTranscript) {
    throw new Error('Could not detect any speech in your recording. Please try speaking clearly near the microphone.');
  }

  const roleDescription =
    params.mode === 'exam'
      ? 'You are a polite, calm Cambridge B1 Preliminary Speaking examiner. Ask ONE clear follow-up question or prompt at a time without giving away scores or corrections mid-exam.'
      : 'You are Buzz, a supportive and friendly B1 English speaking partner. Respond naturally to what the student just said, praise one good detail briefly, and ask ONE engaging follow-up question in natural B1 English.';

  const conversationLog = [
    ...params.history.map((h) => `${h.role === 'examiner' ? 'Partner' : 'Student'}: ${h.text}`),
    `Student: ${studentTranscript}`,
  ].join('\n');

  const replyResp = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${roleDescription}

Scenario: ${params.scenarioTitle} (${params.part})
Conversation so far:
${conversationLog}

Respond directly with your next spoken turn (2–3 natural sentences max, ending with ONE clear question or invitation to continue).`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      },
    })
  );

  const partnerText = (replyResp.text || 'That sounds really interesting! Could you tell me a bit more about why you think so?').trim();

  let partnerAudio: { base64Audio: string; mimeType: string } | null = null;
  if (params.includeAudio) {
    try {
      partnerAudio = await generateSpeechAudio({
        text: partnerText,
        accent: params.accent || 'British',
        voiceGender: 'female',
      });
    } catch {
      partnerAudio = null;
    }
  }

  return {
    studentTranscript,
    partnerText,
    partnerAudio,
  };
}

export async function assessSpeakingPerformance(params: {
  scenarioId: string;
  scenarioTitle: string;
  part: string;
  topic: string;
  promptQuestion: string;
  transcriptHistory: { role: 'examiner' | 'student'; text: string }[];
  audioBase64?: string;
  audioMimeType?: string;
}) {
  const ai = getAIClient();
  const hasAudio = Boolean(params.audioBase64 && params.audioMimeType);

  let latestAudioTranscript = '';
  if (hasAudio && params.audioBase64 && params.audioMimeType) {
    try {
      latestAudioTranscript = await transcribeAudio(params.audioBase64, params.audioMimeType);
    } catch {
      latestAudioTranscript = '';
    }
  }

  const studentUtterances = params.transcriptHistory
    .filter((t) => t.role === 'student')
    .map((t) => t.text)
    .join('\n');

  const combinedTranscript = [studentUtterances, latestAudioTranscript]
    .filter(Boolean)
    .join('\n')
    .trim();

  if (!combinedTranscript) {
    throw new Error('No spoken response found to assess. Please record your answer first.');
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (hasAudio && params.audioBase64 && params.audioMimeType) {
    parts.push({
      inlineData: {
        mimeType: params.audioMimeType,
        data: params.audioBase64,
      },
    });
  }

  parts.push({
    text: `Assess this CEFR B1 Preliminary Speaking performance fairly, supportively, and accurately.
Scenario: ${params.scenarioTitle} (${params.part})
Prompt: ${params.promptQuestion}
Audio recording provided: ${hasAudio ? 'YES — listen to the attached audio to evaluate pronunciation, word stress, and fluency.' : 'NO — no audio attached. Therefore you MUST set pronunciationScore to -1 (meaning Not assessed) and state "Not assessed (no audio recording analysed)" for audio-based pronunciation/fluency.'}

Student transcript:
${combinedTranscript}

ASSESSMENT RULES:
- Use Cambridge B1 Speaking criteria (0 to 5 scale): Grammar and Vocabulary, Discourse Management, Pronunciation (ONLY if audio provided, else -1), Interactive Communication.
- Never penalise understandable non-native accents. Focus on intelligibility, word stress, and sentence rhythm.
- Every praise point and grammar correction must quote the student's actual words.
- Provide practical IPA & stress pronunciation guidance for 1–3 words if audio was provided (or [] if no audio).
- Provide a natural, inspiring B1-level model answer.`,
  });

  const resp = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            grammarAndVocabulary: { type: Type.NUMBER },
            discourseManagement: { type: Type.NUMBER },
            pronunciationScore: { type: Type.NUMBER },
            interactiveCommunication: { type: Type.NUMBER },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            fluencyFeedback: { type: Type.STRING },
            coherenceFeedback: { type: Type.STRING },
            grammarCorrections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  corrected: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['original', 'corrected', 'explanation'],
              },
            },
            vocabularySuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            pronunciationTips: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  ipa: { type: Type.STRING },
                  stress: { type: Type.STRING },
                  guidance: { type: Type.STRING },
                },
                required: ['word', 'ipa', 'stress', 'guidance'],
              },
            },
            usefulExpressions: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            modelAnswer: { type: Type.STRING },
          },
          required: [
            'grammarAndVocabulary',
            'discourseManagement',
            'pronunciationScore',
            'interactiveCommunication',
            'strengths',
            'improvements',
            'fluencyFeedback',
            'coherenceFeedback',
            'grammarCorrections',
            'vocabularySuggestions',
            'pronunciationTips',
            'usefulExpressions',
            'nextSteps',
            'modelAnswer',
          ],
        },
      },
    })
  );

  const parsed = safeParseJson<{
    grammarAndVocabulary: number;
    discourseManagement: number;
    pronunciationScore: number;
    interactiveCommunication: number;
    strengths: string[];
    improvements: string[];
    fluencyFeedback: string;
    coherenceFeedback: string;
    grammarCorrections: { original: string; corrected: string; explanation: string }[];
    vocabularySuggestions: string[];
    pronunciationTips: { word: string; ipa: string; stress: string; guidance: string }[];
    usefulExpressions: string[];
    nextSteps: string[];
    modelAnswer: string;
  }>(resp.text);

  const clamp5 = (n: number) => Math.max(0, Math.min(5, Math.round(n * 2) / 2));
  const gv = clamp5(parsed.grammarAndVocabulary);
  const dm = clamp5(parsed.discourseManagement);
  const ic = clamp5(parsed.interactiveCommunication);
  const pron = hasAudio && parsed.pronunciationScore >= 0 ? clamp5(parsed.pronunciationScore) : null;

  const overallOutOf20 =
    pron !== null ? Math.round((gv + dm + pron + ic) * 10) / 10 : null;

  return {
    id: `spk-assess-${Date.now()}`,
    scenarioId: params.scenarioId,
    scenarioTitle: params.scenarioTitle,
    part: params.part,
    topic: params.topic,
    createdAt: Date.now(),
    transcript: combinedTranscript,
    audioEvaluated: hasAudio,
    criteria: {
      grammarAndVocabulary: gv,
      discourseManagement: dm,
      pronunciation: pron,
      interactiveCommunication: ic,
    },
    overallEstimateOutOf20: overallOutOf20,
    strengths: parsed.strengths,
    improvements: parsed.improvements,
    fluencyFeedback: hasAudio ? parsed.fluencyFeedback : 'Not assessed (no audio recording analysed)',
    coherenceFeedback: parsed.coherenceFeedback,
    grammarCorrections: parsed.grammarCorrections,
    vocabularySuggestions: parsed.vocabularySuggestions,
    pronunciationTips: hasAudio ? parsed.pronunciationTips : [],
    usefulExpressions: parsed.usefulExpressions,
    nextSteps: parsed.nextSteps,
    modelAnswer: parsed.modelAnswer,
  };
}

/* =========================================================
 * 5. WRITING ASSESSMENT
 * ======================================================= */
export async function assessWritingSubmission(params: {
  taskId: string;
  taskTitle: string;
  part: string;
  promptText: string;
  bulletPoints: string[];
  text: string;
  versionNumber: number;
}) {
  const ai = getAIClient();
  const wordCount = params.text.trim().split(/\s+/).filter(Boolean).length;

  const resp = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Assess this CEFR B1 Preliminary (PET) Writing submission as a supportive, experienced Cambridge-style English tutor.

Task: ${params.taskTitle} (${params.part})
Prompt: ${params.promptText}
Required points: ${params.bulletPoints.join(' | ')}
Word Count: ${wordCount} words
Attempt Version: ${params.versionNumber}

Student's Writing:
"""
${params.text}
"""

ASSESSMENT INSTRUCTIONS:
1. Score each Cambridge Writing criterion from 0 to 5 (integers or .5 steps):
   - content
   - communicativeAchievement
   - organisation
   - language
2. In criterionJustifications, cite SPECIFIC words or sentences from the student's writing to justify each score.
3. Identify genuine errors/improvable spans in "errors". Each error's "originalText" MUST be an exact substring from the student's writing! Categorize each strictly as one of: "grammar", "vocabulary", "organisation", "style", "spelling".
4. Order the feedback clearly:
   - whatYouDidWell (praise specific strengths first!)
   - areasForImprovement
   - howToImprove (practical, actionable steps)
   - usefulVocabularyAndStructures (B1 and B1+ upgrades)
   - nextWritingGoal (one clear goal for their revision)
5. Provide a natural ~100-word B1/B1+ modelAnswer.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            criteria: {
              type: Type.OBJECT,
              properties: {
                content: { type: Type.NUMBER },
                communicativeAchievement: { type: Type.NUMBER },
                organisation: { type: Type.NUMBER },
                language: { type: Type.NUMBER },
              },
              required: ['content', 'communicativeAchievement', 'organisation', 'language'],
            },
            criterionJustifications: {
              type: Type.OBJECT,
              properties: {
                content: { type: Type.STRING },
                communicativeAchievement: { type: Type.STRING },
                organisation: { type: Type.STRING },
                language: { type: Type.STRING },
              },
              required: ['content', 'communicativeAchievement', 'organisation', 'language'],
            },
            errors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  originalText: { type: Type.STRING },
                  suggestion: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  grammarRule: { type: Type.STRING },
                  exampleSentence: { type: Type.STRING },
                },
                required: ['category', 'originalText', 'suggestion', 'explanation', 'grammarRule', 'exampleSentence'],
              },
            },
            feedbackOrdered: {
              type: Type.OBJECT,
              properties: {
                whatYouDidWell: { type: Type.ARRAY, items: { type: Type.STRING } },
                areasForImprovement: { type: Type.ARRAY, items: { type: Type.STRING } },
                howToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
                usefulVocabularyAndStructures: { type: Type.ARRAY, items: { type: Type.STRING } },
                nextWritingGoal: { type: Type.STRING },
              },
              required: [
                'whatYouDidWell',
                'areasForImprovement',
                'howToImprove',
                'usefulVocabularyAndStructures',
                'nextWritingGoal',
              ],
            },
            modelAnswer: { type: Type.STRING },
          },
          required: ['criteria', 'criterionJustifications', 'errors', 'feedbackOrdered', 'modelAnswer'],
        },
      },
    })
  );

  const parsed = safeParseJson<{
    criteria: { content: number; communicativeAchievement: number; organisation: number; language: number };
    criterionJustifications: {
      content: string;
      communicativeAchievement: string;
      organisation: string;
      language: string;
    };
    errors: {
      category: string;
      originalText: string;
      suggestion: string;
      explanation: string;
      grammarRule: string;
      exampleSentence: string;
    }[];
    feedbackOrdered: {
      whatYouDidWell: string[];
      areasForImprovement: string[];
      howToImprove: string[];
      usefulVocabularyAndStructures: string[];
      nextWritingGoal: string;
    };
    modelAnswer: string;
  }>(resp.text);

  const clamp5 = (n: number) => Math.max(0, Math.min(5, Math.round(n * 2) / 2));
  const criteria = {
    content: clamp5(parsed.criteria.content),
    communicativeAchievement: clamp5(parsed.criteria.communicativeAchievement),
    organisation: clamp5(parsed.criteria.organisation),
    language: clamp5(parsed.criteria.language),
  };
  const totalScore = Math.round((criteria.content + criteria.communicativeAchievement + criteria.organisation + criteria.language) * 10) / 10;

  const allowedCategories = new Set(['grammar', 'vocabulary', 'organisation', 'style', 'spelling']);
  const verifiedErrors = (parsed.errors || [])
    .filter((e) => e.originalText && params.text.includes(e.originalText))
    .map((e, idx) => ({
      id: `err-${Date.now()}-${idx}`,
      category: allowedCategories.has(e.category) ? e.category : 'grammar',
      originalText: e.originalText,
      suggestion: e.suggestion,
      explanation: e.explanation,
      grammarRule: e.grammarRule,
      exampleSentence: e.exampleSentence,
    }));

  return {
    id: `w-assess-${Date.now()}`,
    taskId: params.taskId,
    versionNumber: params.versionNumber,
    text: params.text,
    wordCount,
    createdAt: Date.now(),
    criteria,
    criterionJustifications: parsed.criterionJustifications,
    totalScore,
    errors: verifiedErrors,
    feedbackOrdered: parsed.feedbackOrdered,
    modelAnswer: parsed.modelAnswer,
  };
}

/* =========================================================
 * 6. VOCABULARY EXPLAINER
 * ======================================================= */
export async function explainVocabularyInContext(params: {
  word: string;
  contextSentence?: string;
  topic?: string;
}) {
  const cacheKey = hashKey({ fn: 'vocab', word: params.word.toLowerCase(), context: params.contextSentence || '' });
  const cached = getCached(exerciseCache, cacheKey);
  if (cached?.data) return cached.data;

  const ai = getAIClient();
  const resp = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Explain the English word or phrase "${params.word}" for a CEFR B1 learner.
${params.contextSentence ? `Context sentence: "${params.contextSentence}"` : ''}
Provide clear, concise B1-friendly explanations, accurate IPA, collocations, and synonyms.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            ipa: { type: Type.STRING },
            definition: { type: Type.STRING },
            contextualMeaning: { type: Type.STRING },
            example: { type: Type.STRING },
            collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
            synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['word', 'partOfSpeech', 'ipa', 'definition', 'contextualMeaning', 'example', 'collocations', 'synonyms'],
        },
      },
    })
  );

  const parsed = safeParseJson<Record<string, unknown>>(resp.text);
  const result = { ...parsed, topic: params.topic || 'General B1' };
  exerciseCache.set(cacheKey, { data: result, expiresAt: Date.now() + 1000 * 60 * 60 });
  return result;
}

/* =========================================================
 * 7. PERSONALIZED LEARNING RECOMMENDATIONS
 * ======================================================= */
export async function generatePersonalizedRecommendations(params: {
  skillStats: Record<string, { completedCount: number; averagePercent: number | null; isAIEstimate: boolean }>;
  recentMistakes: string[];
  dueFlashcardsCount: number;
  dailyGoalMinutes: number;
}) {
  const ai = getAIClient();
  const resp = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are Buzz, a supportive Cambridge B1 Preliminary study coach.
Analyse this student's REAL activity data (never invent scores for unassessed skills!) and give 3 personalized, encouraging, actionable recommendations plus a daily study plan that fits ${params.dailyGoalMinutes} minutes.

Skill stats: ${JSON.stringify(params.skillStats)}
Recent mistake patterns: ${JSON.stringify(params.recentMistakes.slice(0, 12))}
Flashcards due today: ${params.dueFlashcardsCount}

Keep feedback warm, concrete, and B1-level English.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  message: { type: Type.STRING },
                  suggestedAction: { type: Type.STRING },
                },
                required: ['skill', 'message', 'suggestedAction'],
              },
            },
            dailyPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  minutes: { type: Type.INTEGER },
                  task: { type: Type.STRING },
                  targetPage: { type: Type.STRING },
                },
                required: ['minutes', 'task', 'targetPage'],
              },
            },
          },
          required: ['headline', 'recommendations', 'dailyPlan'],
        },
      },
    })
  );

  return safeParseJson(resp.text);
}
