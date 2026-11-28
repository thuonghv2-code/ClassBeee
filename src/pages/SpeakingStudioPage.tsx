import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { STARTER_SPEAKING_SCENARIOS } from '../data/starterSpeaking';
import { getTopicName } from '../data/topics';
import {
  Flashcard,
  LearningMode,
  SpeakingAssessment,
  SpeakingPartType,
  SpeakingScenario,
  SpeakingTurn,
  TopicId,
  UserSettings,
} from '../types/petify';
import { apiSpeakingAssess, apiSpeakingConverse, speakWithBrowserFallback } from '../utils/api';
import { BuzzMascot } from '../components/BuzzMascot';

interface SpeakingStudioPageProps {
  settings: UserSettings;
  speakingHistory: SpeakingAssessment[];
  onSaveAssessment: (assessment: SpeakingAssessment, durationSeconds: number, mode: LearningMode) => void;
  onAddFlashcard: (card: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export const SpeakingStudioPage: React.FC<SpeakingStudioPageProps> = ({
  settings,
  speakingHistory,
  onSaveAssessment,
  onAddFlashcard,
}) => {
  const [partFilter, setPartFilter] = useState<SpeakingPartType | 'all'>('all');
  const [scenario, setScenario] = useState<SpeakingScenario>(STARTER_SPEAKING_SCENARIOS[0]);
  const [mode, setMode] = useState<LearningMode>('practice');
  const [turns, setTurns] = useState<SpeakingTurn[]>([
    {
      id: 'init-1',
      role: 'examiner',
      text: STARTER_SPEAKING_SCENARIOS[0].promptQuestion,
      timestamp: Date.now(),
    },
  ]);

  // Microphone & Recording State
  const [micSupported] = useState<boolean>(
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined'
  );
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(new Array(18).fill(8));
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('audio/webm');
  const [consentToSendAudio, setConsentToSendAudio] = useState(false);
  const [typedFallback, setTypedFallback] = useState('');

  // AI Turn & Assessment State
  const [sendingTurn, setSendingTurn] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<SpeakingAssessment | null>(null);
  const [comparePrevId, setComparePrevId] = useState<string>('');
  const [savedVocab, setSavedVocab] = useState<Record<string, boolean>>({});
  const [sessionStart, setSessionStart] = useState<number>(Date.now());

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const animRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      stopStreams();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, []);

  const stopStreams = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (animRef.current) cancelAnimationFrame(animRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
  };

  const selectScenario = (sc: SpeakingScenario) => {
    setScenario(sc);
    setTurns([
      {
        id: `init-${Date.now()}`,
        role: 'examiner',
        text: sc.promptQuestion,
        timestamp: Date.now(),
      },
    ]);
    setRecordedBlob(null);
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setAssessment(null);
    setAiError(null);
    setTypedFallback('');
    setSessionStart(Date.now());
  };

  const handleEnableMic = async () => {
    if (!micSupported) {
      setMicError('Your browser does not support MediaRecorder microphone recording. You can still type responses below.');
      return;
    }
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicEnabled(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied.';
      setMicError(`Microphone unavailable (${msg}). Allow microphone permission in your browser settings or type your answer below.`);
      setMicEnabled(false);
    }
  };

  const startRecording = async () => {
    setAiError(null);
    setMicError(null);
    try {
      let stream = streamRef.current;
      if (!stream || stream.getTracks().every((t) => t.readyState === 'ended')) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        setMicEnabled(true);
      }

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      setRecordedMime(chosenMime || recorder.mimeType || 'audio/webm');

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setRecordedBlob(blob);
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
        if (animRef.current) cancelAnimationFrame(animRef.current);
        setAudioLevels(new Array(18).fill(8));
      };

      // Live sound level visualizer using Web Audio AnalyserNode
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateWave = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          const bars: number[] = [];
          for (let i = 0; i < 18; i++) {
            const val = dataArray[i % dataArray.length] || 0;
            bars.push(Math.max(6, Math.min(44, Math.round((val / 255) * 44))));
          }
          setAudioLevels(bars);
          animRef.current = requestAnimationFrame(updateWave);
        };
        updateWave();
      }

      recorder.start();
      setRecording(true);
      setRecordingSeconds(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Unable to start recording.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const playBase64Wav = (base64: string, mimeType: string) => {
    try {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play().catch(() => {});
    } catch {
      // Ignore playback error
    }
  };

  const handleSendConversationTurn = async () => {
    setAiError(null);
    if (recordedBlob && !consentToSendAudio) {
      setAiError('Please confirm consent below before sending your recorded voice to Gemini AI.');
      return;
    }
    if (!recordedBlob && !typedFallback.trim()) {
      setAiError('Record your voice or type a response first.');
      return;
    }

    setSendingTurn(true);
    try {
      let audioBase64: string | undefined;
      if (recordedBlob) {
        audioBase64 = await blobToBase64(recordedBlob);
      }

      const resp = await apiSpeakingConverse({
        scenarioTitle: scenario.title,
        part: scenario.part,
        mode,
        history: turns.map((t) => ({ role: t.role, text: t.text })),
        studentAudioBase64: audioBase64,
        studentAudioMimeType: recordedBlob ? recordedMime : undefined,
        studentTypedText: !recordedBlob ? typedFallback.trim() : undefined,
        accent: settings.preferredAccent,
        includeAudio: true,
      });

      const studentTurn: SpeakingTurn = {
        id: `stu-${Date.now()}`,
        role: 'student',
        text: resp.studentTranscript,
        timestamp: Date.now(),
        audioUrl: recordedUrl || undefined,
      };
      const partnerTurn: SpeakingTurn = {
        id: `ex-${Date.now() + 1}`,
        role: 'examiner',
        text: resp.partnerText,
        timestamp: Date.now() + 1,
      };

      setTurns((prev) => [...prev, studentTurn, partnerTurn]);
      setRecordedBlob(null);
      setRecordedUrl(null);
      setTypedFallback('');

      if (resp.partnerAudio?.base64Audio) {
        playBase64Wav(resp.partnerAudio.base64Audio, resp.partnerAudio.mimeType);
      } else {
        speakWithBrowserFallback(resp.partnerText, settings.preferredAccent, 1);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to reach AI Speaking Partner.');
    } finally {
      setSendingTurn(false);
    }
  };

  const handleSubmitForAssessment = async () => {
    setAiError(null);
    if (recordedBlob && !consentToSendAudio) {
      setAiError('Please confirm consent below before sending your voice recording to Gemini AI.');
      return;
    }
    const hasStudentTurns = turns.some((t) => t.role === 'student');
    if (!recordedBlob && !hasStudentTurns) {
      setAiError('Please record at least one spoken answer before requesting your Speaking Assessment.');
      return;
    }

    setAssessing(true);
    try {
      let audioBase64: string | undefined;
      if (recordedBlob) {
        audioBase64 = await blobToBase64(recordedBlob);
      }
      const res = await apiSpeakingAssess({
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        part: scenario.part,
        topic: scenario.topic,
        promptQuestion: scenario.promptQuestion,
        transcriptHistory: turns.map((t) => ({ role: t.role, text: t.text })),
        audioBase64,
        audioMimeType: recordedBlob ? recordedMime : undefined,
      });

      setAssessment(res);
      const elapsed = Math.max(30, Math.round((Date.now() - sessionStart) / 1000));
      onSaveAssessment(res, elapsed, mode);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Speaking assessment failed. Please retry.');
    } finally {
      setAssessing(false);
    }
  };

  const filteredScenarios = STARTER_SPEAKING_SCENARIOS.filter((s) =>
    partFilter === 'all' ? true : s.part === partFilter
  );

  const previousForScenario = speakingHistory.filter(
    (h) => h.scenarioId === scenario.id && h.id !== assessment?.id
  );
  const comparedAssessment = previousForScenario.find((h) => h.id === comparePrevId) || null;

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BuzzMascot mood="happy" size={56} />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Mic className="w-6 h-6 text-[#58CC02]" />
                <span>Speaking Studio</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Cambridge B1 Speaking Parts 1–4 & Free Conversation with real microphone recording and AI feedback.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                mode === 'practice'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Practice Mode (Tutor)
            </button>
            <button
              type="button"
              onClick={() => setMode('exam')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                mode === 'exam'
                  ? 'bg-[#FFB020] text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Exam Mode (Examiner)
            </button>
          </div>
        </div>

        {/* Part Filter & Scenario Picker */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Scenarios'],
                ['part1', 'Part 1 · Interview'],
                ['part2', 'Part 2 · Photo Turn'],
                ['part3', 'Part 3 · Discussion'],
                ['part4', 'Part 4 · General'],
                ['free-conversation', 'Free Conversation'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPartFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  partFilter === id
                    ? 'bg-[#58CC02] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {filteredScenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => selectScenario(sc)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  scenario.id === sc.id
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#58CC02] text-emerald-900 dark:text-emerald-200'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {sc.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Two-Column Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Prompt, Photo / Discussion Options & Vocabulary Support */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {scenario.isOfficialFormat ? 'Unofficial Cambridge-style Speaking' : 'Supplementary Free Conversation'}
              <span aria-hidden="true"> · </span>
              {getTopicName(scenario.topic)}
              <span aria-hidden="true"> · </span>
              {scenario.difficulty}
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
              {scenario.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {scenario.instructions}
            </p>
          </div>

          {/* Part 2 Real Photo */}
          {scenario.imageUrl && (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
              <img
                src={scenario.imageUrl}
                alt={scenario.title}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover"
              />
            </div>
          )}

          {/* Part 3 Discussion Prompt Cards */}
          {scenario.discussionOptions && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">Discussion Options:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {scenario.discussionOptions.map((opt) => (
                  <div
                    key={opt.label}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <div className="font-bold text-slate-900 dark:text-white">{opt.label}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5">{opt.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Practice Mode Vocabulary Support (Hidden in Exam Mode) */}
          {mode === 'practice' && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-100 mb-1">Helpful Vocabulary</div>
                <div className="text-slate-600 dark:text-slate-300">{scenario.vocabSupport.join(' · ')}</div>
              </div>
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-100 mb-1">Useful Sentence Starters</div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                  {scenario.usefulPhrases.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* Right: Conversation Log & Microphone Recorder */}
        <section className="lg:col-span-7 space-y-4">
          {/* Conversation Turns */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3 max-h-[380px] overflow-y-auto">
            {turns.map((t) => (
              <div
                key={t.id}
                className={`p-3.5 rounded-xl text-sm ${
                  t.role === 'examiner'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50'
                    : 'bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 ml-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {t.role === 'examiner' ? (mode === 'exam' ? 'Examiner' : 'Buzz (Speaking Partner)') : 'You'}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakWithBrowserFallback(t.text, settings.preferredAccent, 1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#58CC02] hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Listen</span>
                  </button>
                </div>
                <p className="text-slate-800 dark:text-slate-100 leading-relaxed">{t.text}</p>
              </div>
            ))}
          </div>

          {/* Real MediaRecorder Panel */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Voice Recorder
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your microphone is only activated when you click Enable Microphone or Start Recording.
                </p>
              </div>
              <div className="font-mono-tabular text-sm font-bold text-slate-700 dark:text-slate-200">
                {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
              </div>
            </div>

            {/* Waveform Visualizer */}
            <div className="h-14 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-4 flex items-center justify-center gap-1.5">
              {audioLevels.map((lvl, idx) => (
                <div
                  key={idx}
                  className={`w-2 rounded-full transition-all duration-75 ${
                    recording ? 'bg-[#58CC02]' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                  style={{ height: `${lvl}px` }}
                />
              ))}
            </div>

            {/* Recorder Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {!micEnabled && (
                <button
                  type="button"
                  onClick={handleEnableMic}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold"
                >
                  <Mic className="w-4 h-4 text-[#58CC02]" />
                  <span>Enable Microphone</span>
                </button>
              )}

              {!recording ? (
                <button
                  type="button"
                  disabled={!micSupported || sendingTurn || assessing}
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#58CC02] hover:bg-[#4eb802] text-white font-bold text-sm disabled:opacity-50"
                >
                  <Mic className="w-4 h-4" />
                  <span>{recordedBlob ? 'Record Again' : 'Start Recording'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF4B4B] hover:bg-red-600 text-white font-bold text-sm"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop Recording</span>
                </button>
              )}

              {recordedUrl && !recording && (
                <button
                  type="button"
                  onClick={() => {
                    const a = new Audio(recordedUrl);
                    a.play().catch(() => {});
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold"
                >
                  <Play className="w-4 h-4 text-[#1CB0F6]" />
                  <span>Play My Recording</span>
                </button>
              )}
            </div>

            {micError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <MicOff className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}

            {/* Explicit Consent Before Sending Audio */}
            {recordedBlob && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentToSendAudio}
                  onChange={(e) => setConsentToSendAudio(e.target.checked)}
                  className="mt-0.5 accent-[#58CC02]"
                />
                <span>
                  I consent to sending this audio recording to Gemini AI for speech transcription and feedback (recordings are not permanently stored on the server).
                </span>
              </label>
            )}

            {/* Text fallback if user has no mic */}
            {!recordedBlob && (
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Optional text input (if your microphone is unavailable — pronunciation will be marked “Not assessed”)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={typedFallback}
                    onChange={(e) => setTypedFallback(e.target.value)}
                    placeholder="Type what you would say..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
            )}

            {aiError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {aiError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={sendingTurn || assessing || recording || (!recordedBlob && !typedFallback.trim())}
                onClick={handleSendConversationTurn}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1CB0F6] hover:bg-[#0ea5e9] text-white font-semibold text-sm disabled:opacity-45"
              >
                {sendingTurn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{sendingTurn ? 'Replying...' : 'Send & Continue Conversation'}</span>
              </button>

              <button
                type="button"
                disabled={assessing || sendingTurn || recording}
                onClick={handleSubmitForAssessment}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm hover:opacity-90 disabled:opacity-45"
              >
                {assessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 text-[#58CC02]" />}
                <span>{assessing ? 'Assessing Speech...' : 'Submit for Feedback'}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Speaking Feedback Report */}
      {assessment && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Unofficial AI Practice Estimate · {assessment.audioEvaluated ? 'Audio recording analysed' : 'Text transcript only'}
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                Speaking Assessment Report
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {previousForScenario.length > 0 && (
                <select
                  value={comparePrevId}
                  onChange={(e) => setComparePrevId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  <option value="">Compare with previous attempt...</option>
                  {previousForScenario.map((p, idx) => (
                    <option key={p.id} value={p.id}>
                      Attempt from {new Date(p.createdAt).toLocaleDateString()} ({p.overallEstimateOutOf20 ?? 'Partial'}/20)
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => selectScenario(scenario)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          </div>

          {/* 4 Criterion Scores */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Grammar & Vocabulary', val: assessment.criteria.grammarAndVocabulary, prev: comparedAssessment?.criteria.grammarAndVocabulary },
              { label: 'Discourse Management', val: assessment.criteria.discourseManagement, prev: comparedAssessment?.criteria.discourseManagement },
              { label: 'Pronunciation', val: assessment.criteria.pronunciation, prev: comparedAssessment?.criteria.pronunciation },
              { label: 'Interactive Communication', val: assessment.criteria.interactiveCommunication, prev: comparedAssessment?.criteria.interactiveCommunication },
            ].map((c) => (
              <div key={c.label} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500 dark:text-slate-400">{c.label}</div>
                <div className="mt-1 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                  {c.val !== null ? `${c.val} / 5` : 'Not assessed'}
                </div>
                {comparedAssessment && c.prev !== null && c.prev !== undefined && c.val !== null && (
                  <div className="text-xs text-slate-500 mt-1">Previous: {c.prev}/5</div>
                )}
              </div>
            ))}
          </div>

          {/* Transcript */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Your Speech Transcript</div>
            <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">{assessment.transcript}</p>
          </div>

          {/* Strengths & Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50">
              <h3 className="font-bold text-emerald-900 dark:text-emerald-200 mb-2">Strengths</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                {assessment.strengths.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50">
              <h3 className="font-bold text-amber-900 dark:text-amber-200 mb-2">Areas for Improvement</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                {assessment.improvements.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Fluency, Coherence & Grammar Corrections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
              <div><strong>Fluency:</strong> {assessment.fluencyFeedback}</div>
              <div><strong>Coherence:</strong> {assessment.coherenceFeedback}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-100">Grammar Corrections</div>
              {assessment.grammarCorrections.length === 0 ? (
                <p className="text-slate-500">No major grammar errors detected in this turn!</p>
              ) : (
                assessment.grammarCorrections.map((g, i) => (
                  <div key={i} className="border-b border-slate-200 dark:border-slate-700 pb-1.5 last:border-0">
                    <div>
                      <span className="line-through text-red-600">{g.original}</span> →{' '}
                      <span className="font-semibold text-[#58CC02]">{g.corrected}</span>
                    </div>
                    <div className="text-slate-500">{g.explanation}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pronunciation Guidance with IPA & Playable Word */}
          {assessment.pronunciationTips.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Pronunciation Practice</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {assessment.pronunciationTips.map((tip, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">{tip.word}</span>
                      <button
                        type="button"
                        onClick={() => speakWithBrowserFallback(tip.word, settings.preferredAccent, 0.85)}
                        className="text-[#1CB0F6] font-semibold inline-flex items-center gap-1 hover:underline"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Listen</span>
                      </button>
                    </div>
                    <div className="font-mono-tabular text-slate-500">{tip.ipa} · Stress: {tip.stress}</div>
                    <p className="text-slate-600 dark:text-slate-300">{tip.guidance}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model Answer & Vocabulary Save */}
          <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Sample B1 Model Answer</h3>
              <button
                type="button"
                onClick={() => speakWithBrowserFallback(assessment.modelAnswer, settings.preferredAccent, 1)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1CB0F6] hover:underline"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Listen to Model Answer</span>
              </button>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{assessment.modelAnswer}</p>
          </div>

          {assessment.usefulExpressions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">Save useful expressions:</span>
              {assessment.usefulExpressions.map((expr) => (
                <button
                  key={expr}
                  type="button"
                  disabled={savedVocab[expr]}
                  onClick={() => {
                    onAddFlashcard({
                      word: expr,
                      partOfSpeech: 'expression',
                      ipa: '',
                      definition: `Useful B1 speaking expression from "${scenario.title}".`,
                      example: assessment.modelAnswer.slice(0, 120),
                      collocations: [],
                      synonyms: [],
                      topic: getTopicName(scenario.topic as TopicId),
                      source: `Speaking: ${scenario.title}`,
                    });
                    setSavedVocab((prev) => ({ ...prev, [expr]: true }));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-pink-200 dark:border-pink-800 bg-pink-50 dark:bg-pink-950/30 text-pink-800 dark:text-pink-200 font-semibold hover:opacity-85 disabled:opacity-50"
                >
                  <BookmarkPlus className="w-3 h-3" />
                  <span>{savedVocab[expr] ? `${expr} (Saved)` : expr}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
