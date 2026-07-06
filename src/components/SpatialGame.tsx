/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Play, RotateCcw, Award, CheckCircle, 
  Heart, Brain, ShieldAlert, Volume2, VolumeX, Lightbulb, Zap
} from 'lucide-react';
import { GameId, GameRecord } from '../types';
import { GAMES_METADATA } from '../gameData';
import { sound } from '../utils/audio';

interface SpatialGameProps {
  onBack: () => void;
  onRecordResult: (record: Omit<GameRecord, 'id' | 'date'>) => void;
}

export default function SpatialGame({ onBack, onRecordResult }: SpatialGameProps) {
  const metadata = GAMES_METADATA[GameId.SPATIAL];

  // Game States
  const [gameState, setGameState] = useState<'idle' | 'showing' | 'playing' | 'completed'>('idle');
  const [level, setLevel] = useState<number>(1);
  const [lives, setLives] = useState<number>(3);
  
  // Grid config (computed from level)
  const [gridSize, setGridSize] = useState<number>(3);
  const [tileCount, setTileCount] = useState<number>(3);

  // Gameplay targets
  const [targetIndices, setTargetIndices] = useState<number[]>([]);
  const [userSelected, setUserSelected] = useState<number[]>([]);
  const [wrongIndices, setWrongIndices] = useState<number[]>([]);
  const [showFailureReview, setShowFailureReview] = useState<boolean>(false);

  const [bestLevel, setBestLevel] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());

  // Load high score
  useEffect(() => {
    const saved = localStorage.getItem('brain_spatial_best_level');
    if (saved) {
      setBestLevel(parseInt(saved, 10));
    }
  }, []);

  // Compute grid config on level changes
  const updateGridConfig = (lvl: number) => {
    let size = 3;
    let targets = 3;

    if (lvl === 1) { size = 3; targets = 3; }
    else if (lvl === 2) { size = 3; targets = 4; }
    else if (lvl === 3) { size = 4; targets = 4; }
    else if (lvl === 4) { size = 4; targets = 5; }
    else if (lvl === 5) { size = 4; targets = 6; }
    else if (lvl === 6) { size = 5; targets = 6; }
    else if (lvl === 7) { size = 5; targets = 7; }
    else if (lvl === 8) { size = 5; targets = 8; }
    else if (lvl === 9) { size = 6; targets = 8; }
    else {
      // Level 10 and beyond
      size = 6;
      targets = 8 + Math.floor((lvl - 9) / 2);
    }

    setGridSize(size);
    setTileCount(targets);
    return { size, targets };
  };

  const startLevel = (lvl: number) => {
    const { size, targets } = updateGridConfig(lvl);
    setUserSelected([]);
    setWrongIndices([]);
    setShowFailureReview(false);
    
    // Choose unique target indices randomly
    const totalCells = size * size;
    const indices: number[] = [];
    while (indices.length < targets) {
      const randIdx = Math.floor(Math.random() * totalCells);
      if (!indices.includes(randIdx)) {
        indices.push(randIdx);
      }
    }
    
    setTargetIndices(indices);
    setGameState('showing');
    
    // Flash phase duration: e.g., 1400ms for user to memorize
    setTimeout(() => {
      setGameState('playing');
    }, 1400);
  };

  const startGame = () => {
    setLevel(1);
    setLives(3);
    setGameState('idle');
    sound.playSuccess();
    startLevel(1);
  };

  const handleTileClick = (idx: number) => {
    if (gameState !== 'playing' || showFailureReview) return;

    // Check if clicked already
    if (userSelected.includes(idx)) return;

    const isCorrect = targetIndices.includes(idx);

    if (isCorrect) {
      sound.playCorrect();
      const updatedSelection = [...userSelected, idx];
      setUserSelected(updatedSelection);

      // Check if level complete
      if (updatedSelection.length === targetIndices.length) {
        // level completed!
        sound.playSuccess();
        const nextLvl = level + 1;
        setLevel(nextLvl);
        
        // Update best level
        if (nextLvl > bestLevel) {
          localStorage.setItem('brain_spatial_best_level', nextLvl.toString());
          setBestLevel(nextLvl);
        }

        setTimeout(() => {
          startLevel(nextLvl);
        }, 800);
      }
    } else {
      // Incorrect click
      sound.playWrong();
      setWrongIndices(prev => [...prev, idx]);
      
      const newLives = lives - 1;
      setLives(newLives);
      setShowFailureReview(true);

      if (newLives <= 0) {
        // Game Over! Wait 1200ms to show correct answers, then switch to completed
        setTimeout(() => {
          endGame();
        }, 1200);
      } else {
        // Lose a life, wait 1200ms, then let the user retry this same level
        setTimeout(() => {
          startLevel(level);
        }, 1200);
      }
    }
  };

  const endGame = () => {
    setGameState('completed');
    sound.playSuccess();

    // Custom Score = (Level * 100) + visual index
    const finalScore = (level - 1) * 120;
    
    // Log results
    onRecordResult({
      gameId: GameId.SPATIAL,
      score: finalScore,
      levelReached: level,
      accuracy: Math.round(((level - 1) / level) * 100), // proxy accuracy
    });
  };

  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  const getGridColsClass = () => {
    switch (gridSize) {
      case 3: return 'grid-cols-3';
      case 4: return 'grid-cols-4';
      case 5: return 'grid-cols-5';
      case 6: return 'grid-cols-6';
      default: return 'grid-cols-4';
    }
  };

  return (
    <div id="spatial-game-container" className="w-full max-w-4xl mx-auto px-4 py-6">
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
            <Brain className="w-3.5 h-3.5" />
            科学依据: 空间工作记忆理论
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Stage */}
        <div className="lg:col-span-8 flex flex-col items-center">
          
          <AnimatePresence mode="wait">
            {gameState === 'idle' && (
              <motion.div
                key="spatial-idle"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-indigo-500/10 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/20">
                  <Brain className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2 font-display">{metadata.title}</h2>
                <p className="text-slate-400 text-sm max-w-lg mx-auto mb-6 leading-relaxed">
                  {metadata.description}
                </p>

                {/* Level parameters overview */}
                <div className="max-w-md mx-auto mb-8 bg-slate-950 p-4 rounded-xl border border-white/10">
                  <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    训练机制 (逐渐升级)
                  </span>
                  <div className="flex justify-around items-center text-slate-300 text-sm py-2">
                    <div>
                      <span className="block text-indigo-400 font-extrabold text-lg">3 × 3</span>
                      <span className="text-[10px] text-slate-500">初始网格</span>
                    </div>
                    <div className="h-6 w-[1px] bg-slate-800" />
                    <div>
                      <span className="block text-indigo-400 font-extrabold text-lg">3 个</span>
                      <span className="text-[10px] text-slate-500">初始记忆块</span>
                    </div>
                    <div className="h-6 w-[1px] bg-slate-800" />
                    <div>
                      <span className="block text-indigo-400 font-extrabold text-lg">3 次</span>
                      <span className="text-[10px] text-slate-500">免错生命值</span>
                    </div>
                  </div>
                </div>

                <button
                  id="btn-start-spatial"
                  onClick={startGame}
                  className="w-full max-w-sm mx-auto py-4 px-6 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 text-lg hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="w-5 h-5 fill-current" />
                  开始空间记忆训练
                </button>

                {bestLevel > 1 && (
                  <div className="mt-6 flex items-center justify-center gap-1 text-xs text-amber-400">
                    <Award className="w-4 h-4" />
                    <span>个人最佳纪录: 成功闯关至第 <strong className="text-sm font-mono">{bestLevel}</strong> 关</span>
                  </div>
                )}
              </motion.div>
            )}

            {(gameState === 'showing' || gameState === 'playing') && (
              <motion.div
                key="spatial-active"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full flex flex-col items-center"
              >
                {/* HUD */}
                <div className="w-full flex justify-between items-center bg-slate-900 border border-white/10 rounded-xl p-4 mb-4">
                  <div className="text-left">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">当前关卡</span>
                    <span className="text-2xl font-black text-indigo-400 font-mono">
                      第 {level} 关
                    </span>
                  </div>

                  {/* Instructions banner */}
                  <div className="text-center px-4 py-1 rounded-full border border-white/10 bg-slate-950 flex items-center gap-1.5">
                    {gameState === 'showing' ? (
                      <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5 animate-pulse">
                        <Lightbulb className="w-3.5 h-3.5 fill-current" />
                        仔细观察亮起的方格...
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                        <Brain className="w-3.5 h-3.5" />
                        请点亮你刚才记住的方格 ({userSelected.length}/{tileCount})
                      </span>
                    )}
                  </div>

                  {/* Hearts / Health bar */}
                  <div className="text-right">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">剩余生命</span>
                    <div className="flex items-center gap-1.5 justify-end mt-1">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <Heart 
                          key={idx}
                          id={`heart-${idx}`}
                          className={`w-5 h-5 transition-all duration-300 ${
                            idx < lives 
                              ? 'text-rose-500 fill-current scale-100' 
                              : 'text-slate-700 scale-90'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Grid container */}
                <div className="w-full bg-slate-950/50 p-4 rounded-2xl border border-white/10 shadow-inner flex justify-center items-center">
                  <div 
                    className={`grid ${getGridColsClass()} gap-2.5 w-full max-w-[420px] aspect-square`}
                  >
                    {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
                      const isTarget = targetIndices.includes(idx);
                      const isSelected = userSelected.includes(idx);
                      const isWrong = wrongIndices.includes(idx);
                      
                      let cellClass = 'bg-slate-900 border border-white/10 hover:bg-slate-800 hover:border-white/20';
                      
                      if (gameState === 'showing') {
                        if (isTarget) {
                          cellClass = 'bg-indigo-500 border-indigo-400 shadow-md shadow-indigo-500/50 scale-[0.98]';
                        }
                      } else {
                        // Playing phase
                        if (isSelected) {
                          cellClass = 'bg-emerald-500 border-emerald-400 shadow-sm shadow-emerald-500/25 pointer-events-none scale-[0.98]';
                        } else if (isWrong) {
                          cellClass = 'bg-rose-500 border-rose-400 shadow-sm shadow-rose-500/25 pointer-events-none scale-[0.98] animate-shake';
                        } else if (showFailureReview && isTarget) {
                          // Show correct tiles in orange after failure retry
                          cellClass = 'bg-amber-500 border-amber-400 shadow-sm shadow-amber-500/25 scale-[0.98]';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          id={`spatial-cell-${idx}`}
                          onClick={() => handleTileClick(idx)}
                          disabled={gameState !== 'playing' || showFailureReview}
                          className={`
                            rounded-xl transition-all duration-200 cursor-pointer aspect-square outline-none
                            ${cellClass}
                          `}
                        />
                      );
                    })}
                  </div>
                </div>

                <button
                  id="btn-abort-spatial"
                  onClick={() => {
                    setGameState('idle');
                  }}
                  className="mt-6 flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-lg transition-all border border-white/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  退出训练
                </button>
              </motion.div>
            )}

            {gameState === 'completed' && (
              <motion.div
                key="spatial-completed"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-xl shadow-black/30"
              >
                <div className="inline-flex p-4 bg-indigo-500/10 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/20">
                  <CheckCircle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-1 font-display">训练结束！</h2>
                <p className="text-slate-400 text-sm mb-6">
                  您成功在空间工作记忆中坚持通过了第 <span className="text-indigo-400 font-bold">{level - 1}</span> 关，非常出色的神经控制。
                </p>

                {/* Score Summary */}
                <div className="max-w-md mx-auto grid grid-cols-2 gap-3 mb-8">
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">成功通关数</span>
                    <span className="text-3xl font-black font-mono text-emerald-400">
                      {level - 1} <span className="text-xs font-normal">关</span>
                    </span>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-center">
                    <span className="block text-xs text-slate-500 font-bold mb-1">大脑记忆指数</span>
                    <span className="text-3xl font-black font-mono text-indigo-400">
                      {Math.min(100, Math.round(((level - 1) / 10) * 100))}
                    </span>
                  </div>
                  <div className="bg-slate-950 p-3 rounded-xl border border-white/10 text-center col-span-2">
                    <div className="flex justify-between px-3 items-center text-xs">
                      <span className="text-slate-400">极限记忆格数</span>
                      <span className="font-bold text-amber-400 font-mono">
                        {tileCount} 个方块
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
                  <button
                    id="btn-retry-spatial"
                    onClick={startGame}
                    className="flex-1 py-3 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-500/10 transition-all flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    再次挑战
                  </button>
                  <button
                    id="btn-go-home"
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

        {/* Sidebar Info */}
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
