// App.tsx
import { useState, useEffect, useRef } from 'react';
import AudioPlayer from "./components/AudioPlayer";
import { ThreeVisualizer } from "./components/ThreeVisualizer";
import { Tabs, Tab } from "./components/ui/tabs";
import { AttractorsVisualizer } from "./components/AttractorsVisualizer";
import { FlockVisualizer } from "./components/FlockVisualizer";
import { StarsVisualizer } from "./components/StarsVisualizer";

export default function App() {
  const [amplitude, setAmplitude] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [playing, setPlaying] = useState(false);
  const [particleType, setParticleType] = useState(0);
  const lastInteraction = useRef(Date.now());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const [tgUserId, setTgUserId] = useState<string | null>(null);
  const [songs, setSongs] = useState<any[]>([]);
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const bodyClasses = theme === 'dark'
        ? 'bg-gradient-to-br from-black via-gray-900 to-gray-950 text-white'
        : 'bg-gradient-to-br from-white via-gray-50 to-white text-gray-800';

    document.body.className = bodyClasses;
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const userIdFromUrl = urlParams.get('user_id');
    const tg = window.Telegram?.WebApp;
    if (tg) {
      const user = tg.initDataUnsafe?.user;
      if (user) {
        setTgUserId(user.id.toString());
      } else if (userIdFromUrl) {
            setTgUserId(userIdFromUrl);
      } else {
        console.error("User data not available");
        setLoading(false);
      }
    } else if (userIdFromUrl) {
        setTgUserId(userIdFromUrl);
        console.log("Using user ID from URL:", userIdFromUrl);
    } else {
        setTgUserId("0");
        console.log("Using test user ID for development");
    }
  }, []);

  useEffect(() => {
    if (!tgUserId) return;

    const fetchSongs = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log(`Fetching songs for user: ${tgUserId}`);
      const response = await fetch(`/api/songs?user_id=${tgUserId}`);

      const responseText = await response.text();
      console.log("Raw API response:", responseText);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = JSON.parse(responseText);
      
      if (data.songs.length === 0) {
        setError("У вас пока нет добавленных песен");
      } else {
        setSongs(data.songs);
        console.log("Loaded songs:", data.songs);
      }
    } catch (err) {
      setError("Ошибка загрузки плейлиста");
      console.error("Failed to fetch songs:", err);
    } finally {
      setLoading(false);
    }
  };

    fetchSongs();
  }, [tgUserId]);

  const handleNext = () => {
    setCurrentSongIndex(prev => (prev + 1) % songs.length);
  };

  const handlePrev = () => {
    setCurrentSongIndex(prev => (prev - 1 + songs.length) % songs.length);
  };

  const currentSong = songs[currentSongIndex] || null;

  useEffect(() => {
    const handleInteraction = () => {
      lastInteraction.current = Date.now();
      const ui = document.querySelector('.ui-container');
      ui?.classList.remove('opacity-0', 'pointer-events-none');
    };

    const interval = setInterval(() => {
      const now = Date.now();
      const inactiveTime = now - lastInteraction.current;

      const ui = document.querySelector('.ui-container');
      if (!ui) return;

      if (inactiveTime > 4000) {
        ui.classList.add('opacity-0', 'pointer-events-none');
      } else {
        ui.classList.remove('opacity-0', 'pointer-events-none');
      }

    }, 500);

    window.addEventListener('mousemove', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);

    return () => {
      window.removeEventListener('mousemove', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      clearInterval(interval);
    };
  }, [playing]);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');
  const [isAudioReady, setIsAudioReady] = useState(false);

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {audioContextRef.current && analyserRef.current && (
        <>
          {particleType === 0 && (
            <ThreeVisualizer 
              audioContext={audioContextRef.current} 
              analyser={analyserRef.current} 
              isPlaying={playing}
              theme={theme}
            />
          )}
          {particleType === 1 && (
          <AttractorsVisualizer 
            audioContext={audioContextRef.current} 
            analyser={analyserRef.current} 
            isPlaying={playing}
            theme={theme}
          />
        )}
        {particleType === 2 && (
          <FlockVisualizer 
            audioContext={audioContextRef.current} 
            analyser={analyserRef.current} 
            isPlaying={playing}
            theme={theme}
          />
        )}
        {particleType === 3 && (
          <StarsVisualizer 
            audioContext={audioContextRef.current} 
            analyser={analyserRef.current} 
            isPlaying={playing}
            theme={theme}
          />
        )}
        </>
      )}

      <div className="ui-container relative z-10 flex flex-col items-center justify-center min-h-screen w-full p-4 transition-all duration-500">
        <div className={`text-center mb-8 ${theme === 'dark' 
          ? 'text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]' 
          : 'text-gray-800 drop-shadow-[0_0_10px_rgba(0,0,0,0.1)]'}`}
        >
        </div>

        {loading && (
          <div className={`text-center py-8 rounded-xl mb-6 max-w-md w-full ${
            theme === 'dark' ? 'bg-black/30' : 'bg-white/50'
          }`}>
            <div className="animate-pulse">Загрузка плейлиста...</div>
          </div>
        )}
        
        {error && (
          <div className={`text-center py-8 rounded-xl mb-6 max-w-md w-full ${
            theme === 'dark' ? 'bg-red-900/30' : 'bg-red-100'
          }`}>
            <div className="font-medium mb-2">⚠️ Внимание</div>
            <p>{error}</p>
          </div>
        )}

        <div className={`text-center mb-8 ${theme === 'dark' 
          ? 'text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]' 
          : 'text-gray-800 drop-shadow-[0_0_10px_rgba(0,0,0,0.1)]'}`}
        >
        </div>

        <div className={`w-full max-w-xl rounded-2xl p-6 backdrop-blur-sm ${
          theme === 'dark' 
            ? 'bg-black/30 border border-gray-700' 
            : 'bg-white/50 border border-gray-300'}`}
        >
          {!loading && !error && songs.length > 0 && (
          <AudioPlayer 
              currentSong={currentSong || undefined}
              onAmplitudeChange={(amp) => setAmplitude(amp)}
              theme={theme}
              onPlayingChange={(playing) => setPlaying(playing)}
              onNext={handleNext}
              onPrev={handlePrev}
              hasNext={currentSongIndex < songs.length - 1}
              hasPrev={currentSongIndex > 0}
              songPosition={`${currentSongIndex + 1} / ${songs.length}`}
              onReady={(ready) => {
                setIsAudioReady(ready);
                if (ready && !audioContextRef.current) {
                  const ctx = new AudioContext();
                  const analyser = ctx.createAnalyser();
                  analyser.fftSize = 256;
                  audioContextRef.current = ctx;
                  analyserRef.current = analyser;
                }
              }}
            />
          )}
          
          {!loading && !error && songs.length === 0 && (
            <div className="text-center py-6">
              <p className="mb-4">Ваш плейлист пуст</p>
              <button 
                className={`px-4 py-2 rounded-lg ${
                  theme === 'dark' 
                    ? 'bg-gray-700 hover:bg-gray-600' 
                    : 'bg-gray-200 hover:bg-gray-300'
                }`}
                onClick={() => window.location.reload()}
              >
                Обновить
              </button>
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <Tabs theme={theme}>
              {[0, 1, 2, 3].map((type) => (
                <Tab
                  key={type}
                  theme={theme}
                  isActive={particleType === type}
                  onClick={() => setParticleType(type)}
                >
                  {[
                    'Волновые', 
                    'Аттракторы', 
                    'Стая', 
                    'Звёздные'
                  ][type]}
                </Tab>
              ))}
            </Tabs>
          </div>
        </div>

        <button 
          onClick={toggleTheme}
          className={`mt-6 px-5 py-2 rounded-full flex items-center gap-2 font-medium border backdrop-blur-md ${
            theme === 'dark'
              ? 'bg-white/5 text-white border-white/10 hover:bg-white/10'
              : 'bg-white/80 text-gray-800 border-gray-300 hover:bg-white'
          } transition-all duration-300`}
        >
          {theme === 'light' ? '🌙 Тёмная тема' : '☀️ Светлая тема'}
        </button>
      </div>
    </div>
  );
}