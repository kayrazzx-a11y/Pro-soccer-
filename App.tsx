import React, { useState, useEffect, useRef } from 'react';
import Game3D from './components/GameField';
import { Joystick } from './components/Joystick';
import { generateCommentary, generateTacticalAdvice } from './services/geminiService';
import { Team, GameState, MatchStats, Platform } from './types';

const App: React.FC = () => {
  const [platform, setPlatform] = useState<Platform>('UNKNOWN');
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [matchStats, setMatchStats] = useState<MatchStats>({
    homeScore: 0,
    awayScore: 0,
    time: 0,
    commentary: "FIFA 26 Mobile Deneyimine Hoşgeldiniz."
  });
  
  // Controls
  const [inputVector, setInputVector] = useState({ x: 0, y: 0 });
  const [currentAction, setCurrentAction] = useState<'SHOOT' | 'PASS' | 'TACKLE' | null>(null);
  const [isPressing, setIsPressing] = useState(false);
  const keysPressed = useRef<{[key: string]: boolean}>({});

  // Showcase State
  const [showcaseAnim, setShowcaseAnim] = useState<'SLIDE' | 'DRIBBLE'>('SLIDE');

  const [loadingCommentary, setLoadingCommentary] = useState(false);
  const [swipeVector, setSwipeVector] = useState<{ x: number, y: number } | null>(null);
  const touchStart = useRef<{x:number, y:number} | null>(null);

  // PC Controls Listener
  useEffect(() => {
    if (platform !== 'PC') return;

    const handleKeyDown = (e: KeyboardEvent) => {
        keysPressed.current[e.code] = true;
        updatePCInput();
    };
    const handleKeyUp = (e: KeyboardEvent) => {
        keysPressed.current[e.code] = false;
        updatePCInput();
    };

    const updatePCInput = () => {
        let x = 0;
        let y = 0;
        if(keysPressed.current['KeyW']) y = -1;
        if(keysPressed.current['KeyS']) y = 1;
        if(keysPressed.current['KeyA']) x = -1;
        if(keysPressed.current['KeyD']) x = 1;
        setInputVector({x, y});

        if(keysPressed.current['Space']) handleAction('SHOOT');
        if(keysPressed.current['KeyK']) handleAction('PASS');
        if(keysPressed.current['KeyL']) handleAction('TACKLE');
        
        setIsPressing(!!keysPressed.current['ShiftLeft']);
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
    }
  }, [platform]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (gameState === GameState.PLAYING) {
      interval = setInterval(() => {
        setMatchStats(prev => {
          return { ...prev, time: prev.time + 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [gameState]);

  const handleJoystickMove = (x: number, y: number) => setInputVector({ x, y });
  const handleJoystickStop = () => setInputVector({ x: 0, y: 0 });

  const handleAction = (action: 'SHOOT' | 'PASS' | 'TACKLE') => {
    setCurrentAction(action);
  };

  const handleGoal = async (team: Team) => {
    setGameState(GameState.GOAL);
    const isHome = team === Team.HOME;
    setMatchStats(prev => ({
      ...prev,
      homeScore: isHome ? prev.homeScore + 1 : prev.homeScore,
      awayScore: !isHome ? prev.awayScore + 1 : prev.awayScore,
      commentary: "GOL! GOL! GOL!"
    }));
    setLoadingCommentary(true);
    const comment = await generateCommentary(
      `${team === Team.HOME ? 'EV SAHİBİ' : 'DEPLASMAN'} TAKIMI GOL ATTI!`,
      isHome ? matchStats.homeScore + 1 : matchStats.homeScore,
      !isHome ? matchStats.awayScore + 1 : matchStats.awayScore
    );
    setMatchStats(prev => ({ ...prev, commentary: comment }));
    setLoadingCommentary(false);
  };
  
  const handleFoul = () => {
      setMatchStats(prev => ({ ...prev, commentary: "FAUL! HAKEM DÜDÜĞÜNÜ ÇALDI!" }));
  }

  const handleStartGame = async () => {
     setGameState(GameState.PLAYING);
     setMatchStats(prev => ({ ...prev, time: 0, homeScore: 0, awayScore: 0, commentary: "Başlama vuruşu yapıldı!" }));
  };

  const onTouchStart = (e: React.TouchEvent) => {
      if (gameState !== GameState.FREEKICK && gameState !== GameState.PENALTY) return;
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  
  const onTouchEnd = (e: React.TouchEvent) => {
      if ((gameState !== GameState.FREEKICK && gameState !== GameState.PENALTY) || !touchStart.current) return;
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;
      setSwipeVector({ x: dx, y: dy });
      setTimeout(() => setSwipeVector(null), 100);
      touchStart.current = null;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (platform === 'UNKNOWN') {
      return (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white gap-4">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-600 italic mb-2">PLATFORM SEÇİN</h1>
              <button onClick={() => setPlatform('MOBILE')} className="w-64 py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-xl text-white shadow-lg active:scale-95 transition-all">MOBİL</button>
              <button onClick={() => setPlatform('PC')} className="w-64 py-4 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-xl text-white shadow-lg active:scale-95 transition-all">PC (KLAVYE)</button>
          </div>
      )
  }

  return (
    <div 
        className="relative w-full h-full bg-slate-900 text-white font-sans overflow-hidden select-none"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
    >
      <div className="absolute inset-0 z-0">
        <Game3D 
          gameState={gameState}
          setGameState={setGameState}
          inputVector={inputVector}
          action={currentAction}
          isPressing={isPressing}
          clearAction={() => setCurrentAction(null)}
          onGoal={handleGoal}
          onFoul={handleFoul}
          swipeVector={swipeVector}
          showcaseAnim={showcaseAnim}
        />
      </div>

      {/* HUD (Only in playing) */}
      {gameState === GameState.PLAYING && (
        <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-10 pointer-events-none">
            <div className="flex items-center gap-4 bg-slate-950/80 backdrop-blur-md rounded-b-xl px-6 py-2 border-x border-b border-white/20 shadow-2xl mx-auto">
            <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-full bg-red-600 shadow-[0_0_10px_red]"></div>
                <span className="font-bold text-2xl text-white">{matchStats.homeScore}</span>
            </div>
            <div className="bg-white/10 px-3 py-1 rounded text-lg font-mono font-bold tracking-widest">
                {formatTime(matchStats.time)}
            </div>
            <div className="flex items-center gap-3">
                <span className="font-bold text-2xl text-white">{matchStats.awayScore}</span>
                <div className="w-4 h-4 rounded-full bg-blue-600 shadow-[0_0_10px_blue]"></div>
            </div>
            </div>
            <div className="absolute top-20 left-1/2 transform -translate-x-1/2 w-[90%] text-center pointer-events-auto">
                <div className={`transition-all duration-500 px-4 py-2 rounded-full backdrop-blur-md border border-white/10 shadow-lg inline-block ${loadingCommentary ? 'bg-yellow-500/20' : 'bg-black/60'}`}>
                    <p className="text-sm font-medium text-white drop-shadow-md italic">
                        {loadingCommentary ? "..." : matchStats.commentary}
                    </p>
                </div>
            </div>
        </div>
      )}
      
      {/* Showcase UI */}
      {gameState === GameState.ANIMATION_SHOWCASE && (
          <div className="absolute inset-0 z-50 pointer-events-none flex flex-col justify-between p-8">
              <div className="pointer-events-auto self-start">
                  <button onClick={() => setGameState(GameState.MENU)} className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-lg border border-white/20 text-white font-bold hover:bg-white/20 transition-all">
                      ← GERİ
                  </button>
              </div>
              
              <div className="pointer-events-auto flex gap-4 self-center mb-12">
                  <button 
                    onClick={() => setShowcaseAnim('SLIDE')}
                    className={`px-8 py-4 rounded-xl font-black text-xl uppercase tracking-wider border-2 transition-all shadow-lg ${showcaseAnim === 'SLIDE' ? 'bg-yellow-500 border-yellow-300 text-black scale-110' : 'bg-black/60 border-white/20 text-white hover:bg-black/80'}`}
                  >
                      Kayma (Slide)
                  </button>
                  <button 
                    onClick={() => setShowcaseAnim('DRIBBLE')}
                    className={`px-8 py-4 rounded-xl font-black text-xl uppercase tracking-wider border-2 transition-all shadow-lg ${showcaseAnim === 'DRIBBLE' ? 'bg-yellow-500 border-yellow-300 text-black scale-110' : 'bg-black/60 border-white/20 text-white hover:bg-black/80'}`}
                  >
                      Çalım (Messi)
                  </button>
              </div>

              <div className="absolute top-1/2 right-8 transform -translate-y-1/2 w-64 pointer-events-none opacity-80">
                   <div className="bg-black/60 p-4 rounded-xl border border-white/10 text-sm">
                       <h3 className="font-bold text-yellow-400 mb-2">ANİMASYON DETAYI</h3>
                       <p>{showcaseAnim === 'SLIDE' ? "Gerçekçi fizik tabanlı kayarak müdahale. Oyuncu hız alır, ağırlık merkezini düşürür ve hedef odaklı kayar." : "Yüksek çeviklik gerektiren 'Messi' vücut çalımı. Omuz düşürme ve ani yön değiştirme içerir."}</p>
                   </div>
              </div>
          </div>
      )}

      {platform === 'PC' && gameState === GameState.PLAYING && (
          <div className="absolute bottom-4 left-4 bg-black/50 p-3 rounded-lg text-xs z-50">
              <h3 className="font-bold mb-1">PC Kontrolleri</h3>
              <p><span className="font-bold">WASD:</span> Hareket</p>
              <p><span className="font-bold">Space:</span> Şut</p>
              <p><span className="font-bold">K:</span> Pas</p>
              <p><span className="font-bold">L:</span> Kay</p>
              <p><span className="font-bold">L-Shift:</span> Baskı</p>
          </div>
      )}

      {gameState === GameState.FREEKICK && (
          <div className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center">
              <div className="bg-black/40 p-4 rounded-xl backdrop-blur-sm animate-pulse">
                  <p className="text-2xl font-bold text-yellow-400">SERBEST VURUŞ</p>
                  <p className="text-white">{platform === 'MOBILE' ? 'Ekrana çizgi çekerek şut at!' : 'Şut tuşunu kullan!'}</p>
              </div>
          </div>
      )}

      {/* Controls */}
      {gameState === GameState.PLAYING && platform === 'MOBILE' && (
        <>
          <Joystick onMove={handleJoystickMove} onStop={handleJoystickStop} />
          
          <div className="absolute bottom-6 right-6 z-50 pointer-events-auto touch-none">
             <div className="grid grid-cols-2 gap-2">
                <button 
                    onTouchStart={(e) => { e.stopPropagation(); setIsPressing(true); }}
                    onTouchEnd={(e) => { e.stopPropagation(); setIsPressing(false); }}
                    className={`w-16 h-16 rounded-full border-2 text-white font-bold text-xs flex items-center justify-center transition-transform ${isPressing ? 'scale-90 bg-slate-600' : 'bg-slate-700/80 border-slate-400'}`}
                >
                  BASKI
                </button>
                
                <button 
                    onTouchStart={(e) => { e.stopPropagation(); e.preventDefault(); handleAction('TACKLE'); }}
                    className="w-16 h-16 rounded-full bg-yellow-700/80 border-2 border-yellow-400 text-white font-bold text-xs flex items-center justify-center active:scale-90 transition-transform"
                >
                  KAY
                </button>

                <button 
                    onTouchStart={(e) => { e.stopPropagation(); e.preventDefault(); handleAction('PASS'); }}
                    className="w-20 h-20 rounded-full bg-blue-600/90 border-4 border-blue-400 text-white font-bold text-lg shadow-lg flex items-center justify-center active:scale-90 transition-transform col-start-1"
                >
                  PAS
                </button>

                <button 
                    onTouchStart={(e) => { e.stopPropagation(); e.preventDefault(); handleAction('SHOOT'); }}
                    className="w-24 h-24 rounded-full bg-red-600/90 border-4 border-red-400 text-white font-bold text-xl shadow-lg flex items-center justify-center active:scale-90 transition-transform col-start-2 -mt-4"
                >
                  ŞUT
                </button>
             </div>
          </div>
        </>
      )}

      {/* Menu */}
      {gameState !== GameState.PLAYING && gameState !== GameState.FREEKICK && gameState !== GameState.PENALTY && gameState !== GameState.ANIMATION_SHOWCASE && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
           <div className="bg-slate-900 p-8 rounded-2xl shadow-2xl border border-slate-700 text-center max-w-md w-full">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-600 italic mb-2">
                PRO FUTBOL 26
              </h1>
              
              {gameState === GameState.GOAL && (
                <h2 className="text-6xl font-bold text-white mb-6 animate-bounce drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">GOL!</h2>
              )}
              
              <div className="flex flex-col gap-3">
                <button 
                    onClick={handleStartGame}
                    className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-xl text-white shadow-lg active:scale-95 transition-all"
                >
                    {gameState === GameState.MENU ? "MAÇA BAŞLA" : "DEVAM ET"}
                </button>
                
                <button 
                    onClick={() => setGameState(GameState.ANIMATION_SHOWCASE)}
                    className="w-full py-4 bg-slate-700 hover:bg-slate-600 border border-white/20 rounded-xl font-bold text-xl text-white shadow-lg active:scale-95 transition-all"
                >
                    ANİMASYONLAR
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default App;