import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { LearningMode, ListeningScriptLine } from '../types/petify';
import { apiGenerateAudio, speakWithBrowserFallback } from '../utils/api';

interface AudioPlayerProps {
  exerciseId: string;
  scriptLines: ListeningScriptLine[];
  plainText: string;
  mode: LearningMode;
  accent: 'British' | 'American';
  voiceGender: 'female' | 'male';
  defaultSpeed: 0.75 | 1 | 1.25 | 1.5;
  onRecordingFinished?: () => void;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  exerciseId,
  scriptLines,
  plainText,
  mode,
  accent,
  voiceGender,
  defaultSpeed,
  onRecordingFinished,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usingBrowserFallback, setUsingBrowserFallback] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.25 | 1.5>(mode === 'exam' ? 1 : defaultSpeed);

  // Exam Mode plays twice rule
  const [examPlaysCount, setExamPlaysCount] = useState(0);

  // Reset when exercise changes
  useEffect(() => {
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setErrorMsg(null);
    setUsingBrowserFallback(false);
    setExamPlaysCount(0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [exerciseId, accent, voiceGender]);

  useEffect(() => {
    if (mode === 'exam') {
      setSpeed(1);
    } else {
      setSpeed(defaultSpeed);
    }
  }, [mode, defaultSpeed]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = mode === 'exam' ? 1 : speed;
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [speed, volume, muted, mode]);

  const loadAndPlayGeminiAudio = async (): Promise<void> => {
    if (mode === 'exam' && examPlaysCount >= 2 && !isPlaying) {
      setErrorMsg('Exam Mode limit reached: in Cambridge B1 Listening, each recording is played twice.');
      return;
    }

    if (audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        await audioRef.current.play();
        setIsPlaying(true);
      }
      return;
    }

    setLoadingAudio(true);
    setErrorMsg(null);
    setUsingBrowserFallback(false);

    try {
      const { base64Audio, mimeType } = await apiGenerateAudio({
        scriptLines,
        text: plainText,
        accent,
        voiceGender,
      });
      const bytes = Uint8Array.from(atob(base64Audio), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      // Play once audio element mounts/updates
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.playbackRate = mode === 'exam' ? 1 : speed;
          audioRef.current.volume = muted ? 0 : volume;
          audioRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }
      }, 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI speech audio.';
      setErrorMsg(`${msg} Using browser voice synthesis fallback.`);
      setUsingBrowserFallback(true);
      const started = speakWithBrowserFallback(plainText, accent, mode === 'exam' ? 1 : speed);
      if (started) {
        setIsPlaying(true);
        if (mode === 'exam') {
          setExamPlaysCount((c) => c + 1);
        }
      }
    } finally {
      setLoadingAudio(false);
    }
  };

  const handleRestart = () => {
    if (mode === 'exam' && examPlaysCount >= 2) return;
    if (usingBrowserFallback) {
      speakWithBrowserFallback(plainText, accent, mode === 'exam' ? 1 : speed);
      setIsPlaying(true);
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleStopFallback = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (mode === 'exam') return; // Prevent skipping in strict Exam Mode
    const val = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onLoadedMetadata={() => {
            if (audioRef.current) setDuration(audioRef.current.duration || 0);
          }}
          onTimeUpdate={() => {
            if (audioRef.current) setCurrentTime(audioRef.current.currentTime || 0);
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (mode === 'exam') {
              setExamPlaysCount((c) => c + 1);
            }
            onRecordingFinished?.();
          }}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-[#1CB0F6]">
            {usingBrowserFallback ? 'Browser Speech Fallback' : 'Gemini AI Studio Audio'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Voice style: {accent} English ({voiceGender})</span>
          {mode === 'exam' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                Exam plays used: {examPlaysCount}/2
              </span>
            </>
          )}
        </div>

        {/* Speed Controls */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
          {([0.75, 1, 1.25, 1.5] as const).map((rate) => {
            const disabled = mode === 'exam' && rate !== 1;
            return (
              <button
                key={rate}
                type="button"
                disabled={disabled}
                onClick={() => setSpeed(rate)}
                className={`px-2.5 py-1 text-xs font-mono-tabular rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  speed === rate
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                {rate}x
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Controls + Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingAudio || (mode === 'exam' && examPlaysCount >= 2 && !isPlaying)}
            onClick={usingBrowserFallback && isPlaying ? handleStopFallback : loadAndPlayGeminiAudio}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1CB0F6] hover:bg-[#0ea5e9] text-white font-semibold text-sm transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loadingAudio ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing Audio</span>
              </>
            ) : isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>{audioUrl ? 'Resume' : 'Play Recording'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={loadingAudio || (!audioUrl && !usingBrowserFallback) || (mode === 'exam' && examPlaysCount >= 2)}
            onClick={handleRestart}
            title="Restart recording"
            aria-label="Restart recording"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Scrubber & Time */}
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 w-10 text-right shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            disabled={!audioUrl || mode === 'exam'}
            onChange={handleSeek}
            aria-label="Audio playback timeline"
            className="w-full accent-[#1CB0F6] cursor-pointer disabled:cursor-not-allowed"
          />
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 w-10 shrink-0">
            {formatTime(duration)}
          </span>
        </div>

        {/* Volume */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            aria-label="Volume"
            className="w-20 accent-[#1CB0F6] cursor-pointer"
          />
        </div>
      </div>

      {errorMsg && (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
