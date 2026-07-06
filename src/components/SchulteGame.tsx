/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Play, RotateCcw, Award, CheckCircle, 
  XCircle, Zap, ShieldAlert, Volume2, VolumeX, Eye, Grid3X3
} from 'lucide-react';
import { GameId, GameRecord } from '../types';
import { GAMES_METADATA } from '../gameData';
import { sound } from '../utils/audio';

interface SchulteGameProps {
  onBack: () => void;
  onRecordResult: (record: Omit<GameRecord, 'id' | 'date'>) => void;
}

export default function SchulteGame({ onBack, onRecordResult }: SchulteGameProps) {
  const metadata = GAMES_METADATA[GameId.SCHULTE];
  
  // Game setup states
  const [gridSize, setGridSize] = useState<number>(5); // 5x5 is default
  const [numbers, setNumbers] = useState<number[]>([]);
  const [nextTarget, setNextTarget] = useState<number>(1);
  const [gameState, setGameState] = useState<'idle' | 'running' | 'completed'>('idle');
  
  // Scoring / Stats
  const [timeElapsed, setTimeElapsed] = useState<number>(0); // in ms
  const [mistakes, setMistakes] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ index: number; type: 'correct' | 'wrong' | null }>({ index: -1, type: null });
  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  // Load high score
  useEffect(() => {
    const saved = localStorage.getItem(`brain_schulte_best_${gridSize}`);
    if (saved) {
      setBestScore(parseFloat(saved));
    } else {
      setBestScore(null);
    }
  }, [gridSize]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Fisher-Yates Shuffle
  const generateGrid = (size: number) => {
    const total = size * size;
    const arr = Array.from({ length: total }, (_, i) => i + 1);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setNumbers(arr);
  };

  const startTraining = () => {
    generateGrid(gridSize);
    setNextTarget(1);
    setTimeElapsed(0);
    setMistakes(0);
    setFeedback({ index: -1, type: null });
    setGameState('running');
    sound.playSuccess();
    
    startTimeRef.current = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    
    timerRef.current = setInterval(() => {
      setTimeElapsed(Date.now() - startTimeRef.current);
    }, 47); // Updates frequently for a fluid decimal display
  };

  const handleCellClick = (num: number, index: number) => {
    if (gameState !== 'running') return;

    if (num === nextTarget) {
      // Correct click
      sound.playCorrect();
      setFeedback({ index, type: 'correct' });
      
      const next = nextTarget + 1;
      const totalNumbers = gridSize * gridSize;
      
      if (next > totalNumbers) {
        // Game Completed!
        if (timerRef.current) clearInterval(timerRef.current);
        const finalTime = Date.now() - startTimeRef.current;
        setTimeElapsed(finalTime);
        setGameState('completed');
        sound.playSuccess();

        // Calculate and register record
        const seconds = finalTime / 1000;
        const accuracy = Math.round((totalNumbers / (totalNumbers + mistakes)) * 100);
        
        onRecordResult({
          gameId: GameId.SCHULTE,
          score: Math.round((1000 / seconds) * 10), // custom score formula: high speed = higher score
          timeTakenMs: finalTime,
          accuracy,
          levelReached: gridSize,
        });

        // Update local storage best if necessary
        if (!bestScore || seconds < bestScore) {
          localStorage.setItem(`brain_schulte_best_${gridSize}`, seconds.toFixed(2));
          setBestScore(seconds);
        }
      } else {
        setNextTarget(next);
      }
    } else {
      // Wrong click
      sound.playWrong();
      setMistakes(prev => prev + 1);
      setFeedback({ index, type: 'wrong' });
    }

    // Reset cell feedback after a short delay
    setTimeout(() => {
      setFeedback(prev => prev.index === index ? { index: -1, type: null } : prev);
    }, 250);
  };

  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  // Grid styling helpers
  const getGridColsClass = () => {
    switch (gridSize) {
      case 3: return 'grid-cols-3';
      case 4: return 'grid-cols-4';
      case 5: return 'grid-cols-5';
      case 6: return 'grid-cols-6';
      default: return 'grid-cols-5';
    }
  };

  const formatTime = (ms: number) => {
    return (ms / 1000).toFixed(2);
  };

  return (
    <div id="schulte-game-container" className="w-full max-w-4xl mx-auto px-4 py-6">
      {/* Top Navbar */}
      <div className="flex items-center justify-between mb-6">
        <button
          id="btn-back"
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700/50"
        >
          <ArrowLeft className="w-4 h-4" />
          返回主页
        </button>
        <div className="flex items-center gap-4">
          <button
            id="btn-toggle-mute"
            onClick={toggleMute}
            className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700/50"
            title={isMuted ? '取消静音' : '静音'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-950/40 text-indigo-300 rounded-full text-xs font-medium border border-indigo-500/20">
            <Eye className="w-3.5 h-3.5" />
            科学依据: Stroop / 周边视野学说
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Game Stage (Left side, takes more space) */}
        <div className="lg:col-span-8 flex flex-col items-center">
          
          <AnimatePresence mode="wait">
            {gameState === 'idle' && (
              <motion.div
                key="schulte-idle"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-indigo-500/10 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/20">
                  <Grid3X3 className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2 font-display">{metadata.title}</h2>
                <p className="text-slate-400 text-sm max-w-lg mx-auto mb-6 leading-relaxed">
                  {metadata.description}
                </p>

                {/* Configuration: Grid Size */}
                <div className="max-w-md mx-auto mb-8 bg-slate-950 p-4 rounded-xl border border-white/10">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                    选择训练维度 (难度越大, 所需视野越广)
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[3, 4, 5, 6].map((size) => (
                      <button
                        key={size}
                        id={`btn-size-${size}`}
                        onClick={() => setGridSize(size)}
                        className={`py-2 px-3 text-sm font-semibold rounded-lg transition-all border ${
                          gridSize === size
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-500/20'
                            : 'bg-slate-900 text-slate-400 border-white/10 hover:border-white/20 hover:text-slate-200'
                        }`}
                      >
                        {size} × {size}
                        <span className="block text-[10px] opacity-75 font-normal">
                          {size === 3 ? '新手' : size === 4 ? '普通' : size === 5 ? '经典' : '极客'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  id="btn-start-training"
                  onClick={startTraining}
                  className="w-full max-w-sm mx-auto py-4 px-6 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 text-lg hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="w-5 h-5 fill-current" />
                  开始专注训练
                </button>

                {bestScore !== null && (
                  <div className="mt-6 flex items-center justify-center gap-1 text-xs text-amber-400">
                    <Award className="w-4 h-4" />
                    <span>本维度最佳纪录: <strong className="text-sm font-mono">{bestScore}</strong> 秒</span>
                  </div>
                )}
              </motion.div>
            )}

            {gameState === 'running' && (
              <motion.div
                key="schulte-running"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full flex flex-col items-center"
              >
                {/* HUD Panel */}
                <div className="w-full flex justify-between items-center bg-slate-900 border border-white/10 rounded-xl p-4 mb-4 gap-2">
                  <div className="text-left">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">下一个目标</span>
                    <span className="text-2xl font-extrabold text-indigo-400 font-mono">
                      {nextTarget} <span className="text-xs text-slate-500 font-normal">/ {gridSize * gridSize}</span>
                    </span>
                  </div>

                  <div className="text-center bg-slate-950 px-4 py-2 rounded-lg border border-white/10">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">计时秒表</span>
                    <span className="text-2xl font-black font-mono text-emerald-400">
                      {formatTime(timeElapsed)}s
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">失误次数</span>
                    <span className="text-2xl font-extrabold text-rose-500 font-mono">
                      {mistakes}
                    </span>
                  </div>
                </div>

                {/* Schulte Grid Canvas */}
                <div className="w-full bg-slate-950/50 p-3 sm:p-4 rounded-2xl border border-white/10 shadow-inner flex justify-center items-center">
                  <div className={`grid ${getGridColsClass()} gap-2 sm:gap-3 w-full max-w-[480px] aspect-square`}>
                    {numbers.map((num, idx) => {
                      const isCorrected = num < nextTarget;
                      const isFeedbackActive = feedback.index === idx;
                      const feedbackType = feedback.type;

                      return (
                        <button
                          key={idx}
                          id={`schulte-cell-${idx}`}
                          onClick={() => handleCellClick(num, idx)}
                          disabled={isCorrected}
                          className={`
                            relative text-lg sm:text-2xl font-bold font-display rounded-xl flex items-center justify-center transition-all cursor-pointer aspect-square select-none outline-none
                            ${isCorrected 
                              ? 'bg-slate-900/60 text-slate-700 border border-slate-800/40 opacity-40 shadow-none pointer-events-none' 
                              : isFeedbackActive && feedbackType === 'correct'
                              ? 'bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-500/35 scale-95'
                              : isFeedbackActive && feedbackType === 'wrong'
                              ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/35 animate-shake'
                              : 'bg-slate-900 text-slate-200 border border-white/10 hover:bg-slate-800 hover:text-white hover:border-white/20 active:bg-slate-950 active:scale-95 shadow-sm active:shadow-none'
                            }
                          `}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full max-w-[480px] mt-4">
                  <div className="flex justify-between items-center text-xs text-slate-500 font-semibold mb-1">
                    <span>训练进度</span>
                    <span>{Math.round(((nextTarget - 1) / (gridSize * gridSize)) * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-white/10">
                    <div 
                      className="bg-indigo-500 h-full transition-all duration-150 rounded-full"
                      style={{ width: `${((nextTarget - 1) / (gridSize * gridSize)) * 100}%` }}
                    />
                  </div>
                </div>

                <button
                  id="btn-abort"
                  onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    setGameState('idle');
                  }}
                  className="mt-6 flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-lg transition-all border border-white/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置本次训练
                </button>
              </motion.div>
            )}

            {gameState === 'completed' && (
              <motion.div
                key="schulte-completed"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-400 rounded-2xl mb-4 border border-emerald-500/20">
                  <CheckCircle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-1 font-display">训练大成功！</h2>
                <p className="text-slate-400 text-sm mb-6">
                  您已经按顺序成功找出了所有 <span className="text-indigo-400 font-semibold">{gridSize * gridSize}</span> 个数字。
                </p>

                {/* Detailed Performance card */}
                <div className="max-w-md mx-auto grid grid-cols-2 gap-3 mb-8">
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">完成耗时</span>
                    <span className="text-2xl font-black font-mono text-emerald-400">
                      {formatTime(timeElapsed)} <span className="text-xs font-normal">秒</span>
                    </span>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">视觉辨识精度</span>
                    <span className={`text-2xl font-black font-mono ${mistakes === 0 ? 'text-indigo-400' : 'text-amber-400'}`}>
                      {Math.round(((gridSize * gridSize) / (gridSize * gridSize + mistakes)) * 100)}%
                    </span>
                  </div>
                  <div className="bg-slate-950 p-3 rounded-xl border border-white/10 text-center col-span-2">
                    <div className="flex justify-between px-2 items-center">
                      <span className="text-xs text-slate-400">平均每个数字耗时</span>
                      <span className="text-sm font-bold font-mono text-slate-200">
                        {((timeElapsed / 1000) / (gridSize * gridSize)).toFixed(2)}s
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
                  <button
                    id="btn-retry"
                    onClick={startTraining}
                    className="flex-1 py-3 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-500/10 transition-all flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    再来一局
                  </button>
                  <button
                    id="btn-change-difficulty"
                    onClick={() => setGameState('idle')}
                    className="flex-1 py-3 px-5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition-all"
                  >
                    更改难度
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>

        {/* Scientific Info & Instructions (Right side, compact) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2 border-b border-white/10 pb-2">
              <Zap className="w-4 h-4 text-amber-400" />
              脑力锻炼要领
            </h3>
            <ul className="space-y-3">
              {metadata.instructions.map((inst, index) => (
                <li key={index} className="flex gap-2.5 text-xs text-slate-300 leading-relaxed">
                  <span className="flex-shrink-0 w-5 h-5 bg-slate-800 text-slate-400 font-bold rounded-full flex items-center justify-center font-mono">
                    {index + 1}
                  </span>
                  <span>{inst}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-slate-900 border border-white/10 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-slate-200 mb-2 flex items-center gap-2 border-b border-white/10 pb-2">
              <ShieldAlert className="w-4 h-4 text-indigo-400" />
              神经科学原理
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {metadata.scientificBasis}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
