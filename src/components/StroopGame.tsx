/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Play, RotateCcw, Award, CheckCircle, 
  Sparkles, Zap, ShieldAlert, Volume2, VolumeX, Flame
} from 'lucide-react';
import { GameId, GameRecord } from '../types';
import { GAMES_METADATA } from '../gameData';
import { sound } from '../utils/audio';

interface StroopGameProps {
  onBack: () => void;
  onRecordResult: (record: Omit<GameRecord, 'id' | 'date'>) => void;
}

interface ColorOption {
  id: string;
  name: string; // "红"
  label: string; // "红色"
  hex: string; // hex colour value
  textColorClass: string; // tailwind text class
  bgColorClass: string; // tailwind bg class
}

const COLOR_OPTIONS: ColorOption[] = [
  { id: 'red', name: '红', label: '红色', hex: '#EF4444', textColorClass: 'text-rose-500', bgColorClass: 'bg-rose-500' },
  { id: 'green', name: '绿', label: '绿色', hex: '#22C55E', textColorClass: 'text-emerald-500', bgColorClass: 'bg-emerald-500' },
  { id: 'blue', name: '蓝', label: '蓝色', hex: '#3B82F6', textColorClass: 'text-blue-500', bgColorClass: 'bg-blue-500' },
  { id: 'yellow', name: '黄', label: '黄色', hex: '#EAB308', textColorClass: 'text-yellow-400', bgColorClass: 'bg-yellow-400' },
];

export default function StroopGame({ onBack, onRecordResult }: StroopGameProps) {
  const metadata = GAMES_METADATA[GameId.STROOP];

  // Game setup states
  const [gameState, setGameState] = useState<'idle' | 'running' | 'completed'>('idle');
  const [isInverseMode, setIsInverseMode] = useState<boolean>(false); // false = classic (match font color), true = inverse (match text meaning)
  
  // Running game states
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(30); // 30s game round
  const [currentWord, setCurrentWord] = useState<ColorOption>(COLOR_OPTIONS[0]);
  const [currentInk, setCurrentInk] = useState<ColorOption>(COLOR_OPTIONS[1]);
  
  // Session logs
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [incorrectCount, setIncorrectCount] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [isWrongFlash, setIsWrongFlash] = useState<boolean>(false);
  const [isCorrectFlash, setIsCorrectFlash] = useState<boolean>(false);
  
  const [bestScore, setBestScore] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load high score
  useEffect(() => {
    const modeKey = isInverseMode ? 'inverse' : 'classic';
    const saved = localStorage.getItem(`brain_stroop_best_${modeKey}`);
    if (saved) {
      setBestScore(parseInt(saved, 10));
    } else {
      setBestScore(0);
    }
  }, [isInverseMode]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const generateNextChallenge = () => {
    // Generate a random word index
    const wordIdx = Math.floor(Math.random() * COLOR_OPTIONS.length);
    // Generate a random ink color index (try to make it different from word index, but allow occasionally same)
    let inkIdx = Math.floor(Math.random() * COLOR_OPTIONS.length);
    
    // 80% chance to force word and ink color to be different, creating cognitive interference (Stroop effect)
    if (inkIdx === wordIdx && Math.random() < 0.8) {
      inkIdx = (wordIdx + 1) % COLOR_OPTIONS.length;
    }

    setCurrentWord(COLOR_OPTIONS[wordIdx]);
    setCurrentInk(COLOR_OPTIONS[inkIdx]);
  };

  const startGame = () => {
    setScore(0);
    setCombo(0);
    setTimeLeft(30);
    setCorrectCount(0);
    setIncorrectCount(0);
    setMaxCombo(0);
    setIsWrongFlash(false);
    setIsCorrectFlash(false);
    setGameState('running');
    generateNextChallenge();
    sound.playSuccess();
  };

  const handleOptionClick = (option: ColorOption) => {
    if (gameState !== 'running') return;

    // Check condition based on game mode
    // Classic Mode: match ink color. Inverse Mode: match word meaning.
    const isCorrect = isInverseMode 
      ? option.id === currentWord.id // Inverse: Word meaning matching
      : option.id === currentInk.id;  // Classic: Font color matching

    if (isCorrect) {
      // Correct!
      sound.playCorrect();
      setCorrectCount(prev => prev + 1);
      
      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > maxCombo) {
        setMaxCombo(newCombo);
      }

      // Score calculation: Base score (10) + Combo bonus (combo)
      const basePoints = 10;
      const comboBonus = Math.floor(newCombo / 5) * 5; // extra points for every 5 consecutive hits
      setScore(prev => prev + basePoints + comboBonus);
      
      setIsCorrectFlash(true);
      setTimeout(() => setIsCorrectFlash(false), 150);

      generateNextChallenge();
    } else {
      // Incorrect!
      sound.playWrong();
      setIncorrectCount(prev => prev + 1);
      setCombo(0);
      
      // Deduct points, but don't go below 0
      setScore(prev => Math.max(0, prev - 5));
      
      setIsWrongFlash(true);
      setTimeout(() => setIsWrongFlash(false), 250);
      
      generateNextChallenge();
    }
  };

  const endGame = () => {
    setGameState('completed');
    sound.playSuccess();

    // Accuracy Calculation
    const total = correctCount + incorrectCount;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    // Record stats
    onRecordResult({
      gameId: GameId.STROOP,
      score,
      accuracy,
      levelReached: maxCombo, // record max combo as achievement level
    });

    // Update Local Storage
    const modeKey = isInverseMode ? 'inverse' : 'classic';
    const savedBest = localStorage.getItem(`brain_stroop_best_${modeKey}`);
    const currentBest = savedBest ? parseInt(savedBest, 10) : 0;
    
    if (score > currentBest) {
      localStorage.setItem(`brain_stroop_best_${modeKey}`, score.toString());
      setBestScore(score);
    }
  };

  // Timer effect for managing the active game countdown safely
  useEffect(() => {
    if (gameState !== 'running') return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          return 0;
        }
        sound.playTick();
        return prev - 1;
      });
    }, 1000);

    timerRef.current = timer;

    return () => {
      clearInterval(timer);
      timerRef.current = null;
    };
  }, [gameState]);

  // Handle game termination as a post-render effect when time hits zero
  useEffect(() => {
    if (gameState === 'running' && timeLeft === 0) {
      endGame();
    }
  }, [timeLeft, gameState]);

  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  return (
    <div id="stroop-game-container" className="w-full max-w-4xl mx-auto px-4 py-6">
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
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-950/40 text-indigo-300 rounded-full text-xs font-medium border border-indigo-500/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            科学依据: 斯特鲁普抑制控制
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Stage */}
        <div className="lg:col-span-8 flex flex-col items-center">
          
          <AnimatePresence mode="wait">
            {gameState === 'idle' && (
              <motion.div
                key="stroop-idle"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-400 rounded-2xl mb-4 border border-emerald-500/20">
                  <Sparkles className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2 font-display">{metadata.title}</h2>
                <p className="text-slate-400 text-sm max-w-lg mx-auto mb-6 leading-relaxed">
                  {metadata.description}
                </p>

                {/* Training Mode Switcher */}
                <div className="max-w-md mx-auto mb-8 bg-slate-950 p-4 rounded-xl border border-white/10">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                    选择训练工作模式
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      id="btn-mode-classic"
                      onClick={() => setIsInverseMode(false)}
                      className={`p-3 rounded-xl border transition-all text-left flex flex-col justify-between h-20 ${
                        !isInverseMode
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/15'
                          : 'bg-slate-900 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <span className="text-sm font-bold">标准字色辨识 (Classic)</span>
                      <span className="text-[10px] opacity-85 font-normal leading-tight">点击与【字体颜色】相符的按钮，抑制字义干扰。</span>
                    </button>
                    <button
                      id="btn-mode-inverse"
                      onClick={() => setIsInverseMode(true)}
                      className={`p-3 rounded-xl border transition-all text-left flex flex-col justify-between h-20 ${
                        isInverseMode
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/15'
                          : 'bg-slate-900 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <span className="text-sm font-bold">逆向字义理解 (Inverse)</span>
                      <span className="text-[10px] opacity-85 font-normal leading-tight">点击与【字面汉字】相符的按钮，抑制颜色干扰。</span>
                    </button>
                  </div>
                </div>

                <button
                  id="btn-start-stroop"
                  onClick={startGame}
                  className="w-full max-w-sm mx-auto py-4 px-6 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 text-lg hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="w-5 h-5 fill-current" />
                  开始颜色抗干扰训练
                </button>

                {bestScore > 0 && (
                  <div className="mt-6 flex items-center justify-center gap-1 text-xs text-amber-400">
                    <Award className="w-4 h-4" />
                    <span>当前模式最佳分数: <strong className="text-sm font-mono">{bestScore}</strong> 分</span>
                  </div>
                )}
              </motion.div>
            )}

            {gameState === 'running' && (
              <motion.div
                key="stroop-running"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`w-full flex flex-col items-center rounded-2xl p-2 transition-all duration-200 ${
                  isWrongFlash 
                    ? 'bg-rose-950/20 shadow-lg shadow-rose-950/20 border border-rose-500/30' 
                    : isCorrectFlash 
                    ? 'bg-emerald-950/20 shadow-lg shadow-emerald-950/20 border border-emerald-500/30' 
                    : 'border border-transparent'
                }`}
              >
                {/* Score and Timer HUD */}
                <div className="w-full flex justify-between items-center bg-slate-900 border border-white/10 rounded-xl p-4 mb-6">
                  <div className="text-left flex items-center gap-3">
                    <div>
                      <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">训练得分</span>
                      <span className="text-2xl font-black text-indigo-400 font-mono">
                        {score}
                      </span>
                    </div>
                    {combo >= 3 && (
                      <div className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded-md text-xs font-black animate-pulse">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{combo} 连击</span>
                      </div>
                    )}
                  </div>

                  <div className="text-center px-6 py-1.5 rounded-full border border-white/10 bg-slate-950 relative overflow-hidden">
                    <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">剩余时间</span>
                    <span className={`text-xl font-bold font-mono ${timeLeft <= 8 ? 'text-rose-500 animate-pulse font-extrabold' : 'text-emerald-400'}`}>
                      {timeLeft} <span className="text-xs">秒</span>
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">模式</span>
                    <span className="text-sm font-extrabold text-slate-300">
                      {isInverseMode ? '逆向字义' : '标准字色'}
                    </span>
                  </div>
                </div>

                {/* Active Stroop Card */}
                <div className="w-full max-w-md bg-slate-950 rounded-2xl border border-white/10 p-8 sm:p-12 mb-6 flex flex-col items-center justify-center min-h-[180px] sm:min-h-[220px] shadow-lg shadow-black/40 relative">
                  <div className="absolute top-3 left-4 text-[10px] text-slate-600 font-bold tracking-widest uppercase">
                    {isInverseMode ? '🔴 快速判断字面汉字' : '🔵 快速判断字体颜色'}
                  </div>

                  <motion.div
                    key={`${currentWord.id}-${currentInk.id}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-6xl sm:text-7xl font-extrabold font-display select-none select-none filter drop-shadow-md"
                    style={{ color: currentInk.hex }}
                  >
                    {currentWord.name}
                  </motion.div>
                </div>

                {/* Option Buttons */}
                <div className="w-full max-w-md grid grid-cols-2 gap-3">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      id={`stroop-option-${opt.id}`}
                      onClick={() => handleOptionClick(opt)}
                      className="group relative py-3.5 px-4 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-slate-200 border border-white/10 hover:border-white/20 font-bold rounded-xl text-md flex items-center justify-between gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`w-3.5 h-3.5 rounded-full ${opt.bgColorClass} border border-white/10`} />
                        <span>{opt.label}</span>
                      </div>
                      <span className="text-slate-600 group-hover:text-slate-400 font-mono text-xs font-normal">
                        {isInverseMode && opt.name === currentWord.name ? '← 字面' : !isInverseMode && opt.id === currentInk.id ? '← 颜色' : ''}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  id="btn-abort-stroop"
                  onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    setGameState('idle');
                  }}
                  className="mt-8 flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-lg transition-all border border-white/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  退出训练
                </button>
              </motion.div>
            )}

            {gameState === 'completed' && (
              <motion.div
                key="stroop-completed"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-400 rounded-2xl mb-4 border border-emerald-500/20">
                  <CheckCircle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-1 font-display">脑力爆发，挑战完成！</h2>
                <p className="text-slate-400 text-sm mb-6">
                  在30秒的瞬时反应中，您在 <span className="text-emerald-400 font-bold">{isInverseMode ? '逆向字义' : '标准字色'}</span> 模式下取得了卓越的表现。
                </p>

                {/* Score Card */}
                <div className="max-w-md mx-auto grid grid-cols-2 gap-3 mb-8">
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">最终得分</span>
                    <span className="text-3xl font-black font-mono text-emerald-400">
                      {score} <span className="text-xs font-normal">分</span>
                    </span>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">应答准确率</span>
                    <span className={`text-2xl font-black font-mono ${correctCount / (correctCount + incorrectCount) > 0.85 ? 'text-indigo-400' : 'text-amber-400'}`}>
                      {correctCount + incorrectCount > 0 
                        ? Math.round((correctCount / (correctCount + incorrectCount)) * 100) 
                        : 0}%
                    </span>
                  </div>
                  <div className="bg-slate-950 p-3 rounded-xl border border-white/10 text-center col-span-2">
                    <div className="flex justify-between px-3 items-center text-xs">
                      <span className="text-slate-400">答对 / 答错</span>
                      <span className="font-bold text-slate-200 font-mono">
                        <span className="text-emerald-400">{correctCount}</span> 次 / <span className="text-rose-500">{incorrectCount}</span> 次
                      </span>
                    </div>
                    <div className="flex justify-between px-3 items-center text-xs mt-2 border-t border-white/8 pt-2">
                      <span className="text-slate-400">最高连击 combo</span>
                      <span className="font-bold text-amber-400 font-mono flex items-center gap-0.5">
                        <Flame className="w-3 h-3 fill-current" /> {maxCombo}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
                  <button
                    id="btn-retry-stroop"
                    onClick={startGame}
                    className="flex-1 py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md shadow-emerald-500/10 transition-all flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    再次挑战
                  </button>
                  <button
                    id="btn-change-mode"
                    onClick={() => setGameState('idle')}
                    className="flex-1 py-3 px-5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition-all"
                  >
                    返回设置
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>

        {/* Info Sidebar */}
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
