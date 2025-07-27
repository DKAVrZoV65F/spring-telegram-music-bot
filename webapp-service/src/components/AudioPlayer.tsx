// components/AudioPlayer.tsx
import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "./ui/button";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import WaveSurfer from "wavesurfer.js";

type AudioPlayerProps = {
  onAmplitudeChange: (amp: number) => void;
  theme: 'light' | 'dark';
  onPlayingChange: (playing: boolean) => void;
  onReady?: (isReady: boolean) => void;
  currentSong?: { id: number; filename: string; original_name: string; path: string };
  onNext: () => void;
  onPrev: () => void;
  hasNext: boolean;
  hasPrev: boolean;
  songPosition: string;
};

export default function AudioPlayer({
  onAmplitudeChange,
  theme,
  onPlayingChange,
  onReady,
  currentSong,
  onNext,
  onPrev,
  hasNext,
  hasPrev,
  songPosition
}: AudioPlayerProps) {
  const waveformRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const animationId = useRef<number>(0);
  const [isReady, setIsReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const userInteractedRef = useRef(false);
  const shouldPlayAfterLoadRef = useRef(false);

  const activateAudioContext = useCallback(() => {
    if (!userInteractedRef.current) {
      userInteractedRef.current = true;
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().then(() => {
          console.log('AudioContext activated');
        });
      }
    }
  }, []);

  const analyseAudio = useCallback(() => {
    if (!analyserRef.current || !playing) return;

    const buffer = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(buffer);

    const avg = buffer.reduce((a, b) => a + b, 0) / buffer.length;
    onAmplitudeChange(avg / 255);

    animationId.current = requestAnimationFrame(analyseAudio);
  }, [playing, onAmplitudeChange]);

  const setupAnalyser = useCallback(() => {
    const ws = wavesurferRef.current;
    if (!ws || !audioContextRef.current) return;

    const mediaElement = ws.getMediaElement();
    
    if (mediaElement && mediaElement instanceof HTMLMediaElement) {
      if (!analyserRef.current) {
        const analyser = audioContextRef.current.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;
      }

      if (mediaSourceRef.current) {
        mediaSourceRef.current.disconnect();
      }
      
      mediaSourceRef.current = audioContextRef.current.createMediaElementSource(
        mediaElement
      );
      
      mediaSourceRef.current.connect(analyserRef.current);
      analyserRef.current.connect(audioContextRef.current.destination);
    }
  }, []);

  useEffect(() => {
    if (!currentSong) return;
    
    setLoading(true);
    setError(null);
    
    const loadNewSong = async () => {
      try {
        if (wavesurferRef.current) {
          const audioPath = `/${currentSong.path}`;
          console.log("Loading audio:", audioPath);

          const shouldPlay = shouldPlayAfterLoadRef.current;
          if (shouldPlayAfterLoadRef.current) {
            shouldPlayAfterLoadRef.current = false;
          }
          
          await wavesurferRef.current.load(audioPath, new Uint8Array());
          wavesurferRef.current.seekTo(0);

          if (shouldPlay) {
            setTimeout(() => {
              if (wavesurferRef.current) {
                activateAudioContext();
                wavesurferRef.current.play().catch(err => {
                  console.error("Автовоспроизведение не удалось:", err);
                });
              }
            }, 100);
          }
        }
      } catch (err) {
        console.log("Игнорируемая ошибка загрузки:", err);
      } finally {
        setLoading(false);
      }
    };

    loadNewSong();
  }, [currentSong]);

  useEffect(() => {
    if (!waveformRef.current) return;

    const ws = WaveSurfer.create({
      container: waveformRef.current,
      waveColor: theme === 'dark' ? '#9ca3af' : '#6b7280',
      progressColor: theme === 'dark' ? '#f3f4f6' : '#4b5563',
      barWidth: 3,
      barGap: 2,
      cursorColor: theme === 'dark' ? '#d1d5db' : '#9ca3af',
      cursorWidth: 2,
      height: 60,
      backend: 'WebAudio',
      interact: true,
      autoplay: false
    });

    wavesurferRef.current = ws;

    const handleReady = () => {
      console.log('WaveSurfer ready');
      setIsReady(true);
      onReady?.(true);
      setLoading(false);

      if (shouldPlayAfterLoadRef.current) {
        setTimeout(() => {
          if (wavesurferRef.current) {
            wavesurferRef.current.play().catch(err => {
              console.error("Автовоспроизведение не удалось:", err);
            });
          }
        }, 100);
        shouldPlayAfterLoadRef.current = false;
      }
    };

    const handlePlay = () => {
      console.log('WaveSurfer play');
      activateAudioContext();
      
      if (!analyserRef.current) {
        setupAnalyser();
      }

      setPlaying(true);
      onPlayingChange(true);
      
      if (analyserRef.current) {
        animationId.current = requestAnimationFrame(analyseAudio);
      }
    };

    const handlePause = () => {
      console.log('WaveSurfer pause');
      setPlaying(false);
      onPlayingChange(false);
      cancelAnimationFrame(animationId.current);
    };

    const handleError = (e: Error) => {
      console.log("Игнорируемая ошибка WaveSurfer:", e);
    };

    ws.on('ready', handleReady);
    ws.on('play', handlePlay);
    ws.on('pause', handlePause);
    ws.on('error', handleError);

    if (currentSong) {
      const audioPath = `/${currentSong.path}`;
      ws.load(audioPath).catch(handleError);
    }

    return () => {
      ws.un('ready', handleReady);
      ws.un('play', handlePlay);
      ws.un('pause', handlePause);
      ws.un('error', handleError);
      
      ws.destroy();
      wavesurferRef.current = null;
      setIsReady(false);
      onReady?.(false);
      cancelAnimationFrame(animationId.current);
      
      if (audioContextRef.current) {
        audioContextRef.current.close().then(() => {
          audioContextRef.current = null;
        });
      }
    };
  }, []);

  useEffect(() => {
    const ws = wavesurferRef.current;
    if (!ws) return;

    const handleFinish = () => {
      console.log('Track finished, playing next');
      shouldPlayAfterLoadRef.current = true;
      onNext();
    };

    ws.on('finish', handleFinish);

    return () => {
      if (ws) {
        ws.un('finish', handleFinish);
      }
    };
  }, [onNext]);

  const togglePlay = useCallback(() => {
    const ws = wavesurferRef.current;
    if (!ws || !isReady) return;

    activateAudioContext();
    
    ws.playPause().then(() => {
      const nowPlaying = ws.isPlaying();
      setPlaying(nowPlaying);
      onPlayingChange(nowPlaying);
    });
  }, [isReady, onPlayingChange, activateAudioContext]);

  const showUI = () => {
    document.querySelector('.ui-container')?.classList.remove('opacity-0', 'pointer-events-none');
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
    };
    
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [togglePlay]);

  return (
    <div className="w-full flex flex-col items-center" onClick={showUI}>
      {currentSong && (
        <div className="w-full text-center mb-4">
          <div className="font-medium truncate px-4">
            {currentSong.original_name || "Без названия"}
          </div>
          <div className="text-sm opacity-75 mt-1">
            {songPosition}
          </div>
        </div>
      )}
      
      {error && (
        <div className={`mb-4 text-center text-sm p-2 rounded-lg w-full ${
          theme === 'dark' ? 'bg-red-900/30' : 'bg-red-100'
        }`}>
          {error}
        </div>
      )}
      
      <div ref={waveformRef} className="w-full max-w-md rounded-lg overflow-hidden" />

      <div className="ui-container flex flex-col items-center gap-4 p-4 transition-all duration-500">
        <div className="flex items-center justify-center gap-6 w-full">
          <Button
            onClick={onPrev}
            theme={theme}
            disabled={!hasPrev || loading}
            className={`!p-2 rounded-full ${
              !hasPrev ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <SkipBack size={20} />
          </Button>
          
          <Button
            onClick={togglePlay}
            theme={theme}
            disabled={loading || !currentSong}
            className={`flex items-center justify-center w-12 h-12 !p-0 rounded-full ${
              loading ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            {loading ? (
              <div className="w-4 h-4 border-t-2 border-white rounded-full animate-spin"></div>
            ) : playing ? (
              <Pause size={24} />
            ) : (
              <Play size={24} className="ml-1" />
            )}
          </Button>
          
          <Button
            onClick={onNext}
            theme={theme}
            disabled={!hasNext || loading}
            className={`!p-2 rounded-full ${
              !hasNext ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <SkipForward size={20} />
          </Button>
        </div>
      </div>
    </div>
  );
}