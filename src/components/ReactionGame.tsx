/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Play, RotateCcw, Award, CheckCircle, 
  XCircle, Zap, ShieldAlert, Volume2, VolumeX, Timer, Activity, Gauge
} from 'lucide-react';
import { GameId, GameRecord } from '../types';
import { GAMES_METADATA } from '../gameData';
import { sound } from '../utils/audio';

interface ReactionGameProps {
  onBack: () => void;
  onRecordResult: (record: Omit<GameRecord, 'id' | 'date'>) => void;
}

type TrialType = 'GO' | 'NOGO';
type GameSubState = 'idle' | 'preparing' | 'waiting' | 'go_active' | 'nogo_active' | 'foul' | 'hit' | 'miss' | 'nogo_success' | 'nogo_fail' | 'completed';

interface TrialResult {
  trialNum: number;
  type: TrialType;
  success: boolean;
  responseTimeMs?: number; // only relevant for GO hit
  errorType?: 'early' | 'miss' | 'nogo_click' | 'none';
}

export default function ReactionGame({ onBack, onRecordResult }: ReactionGameProps) {
  const metadata = GAMES_METADATA[GameId.REACTION];

  // Game flow states
  const [gameState, setGameState] = useState<GameSubState>('idle');
  const [currentTrial, setCurrentTrial] = useState<number>(0);
  const [trialType, setTrialType] = useState<TrialType>('GO');
  
  // Results tracker
  const [results, setResults] = useState<TrialResult[]>([]);
  const [bestReactionTime, setBestReactionTime] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());
  const [score, setScore] = useState<number>(0);

  // Refs for precise millisecond measurement and timeout clearing
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startStimulusTimeRef = useRef<number>(0);
  const totalTrials = 10;

  // Load personal best from Local Storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('brain_reaction_best_speed');
    if (saved) {
      setBestReactionTime(parseInt(saved, 10));
    }
  }, []);

  // Ensure timers are cleaned up on unmount
  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, []);

  const clearAllTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTraining = () => {
    setResults([]);
    setCurrentTrial(1);
    startTrial(1);
  };

  const startTrial = (trialNum: number) => {
    clearAllTimers();
    setGameState('preparing');
    
    // Stagger a small delay to build focus before entering "waiting" phase
    timerRef.current = setTimeout(() => {
      enterWaitingPhase(trialNum);
    }, 1200);
  };

  const enterWaitingPhase = (trialNum: number) => {
    setGameState('waiting');
    
    // Determine trial type: 70% GO trials, 30% NO-GO trials to keep inhibition challenging
    const isGo = Math.random() < 0.7;
    setTrialType(isGo ? 'GO' : 'NOGO');

    // Random delay between 1500ms and 3500ms for stimulus appearance
    const randomDelay = 1500 + Math.random() * 2000;
    
    timerRef.current = setTimeout(() => {
      triggerStimulus(isGo ? 'GO' : 'NOGO');
    }, randomDelay);
  };

  const triggerStimulus = (type: TrialType) => {
    startStimulusTimeRef.current = Date.now();
    if (type === 'GO') {
      setGameState('go_active');
      // Set an upper bound timeout (1000ms) for clicking
      timerRef.current = setTimeout(() => {
        handleGoMiss();
      }, 1000);
    } else {
      setGameState('nogo_active');
      // Set an inhibition window (1000ms) - if user holds back, it's a success
      timerRef.current = setTimeout(() => {
        handleNogoSuccess();
      }, 1000);
    }
  };

  // User clicked during waiting phase (Anticipation / Early click - FOUL)
  const handleEarlyClick = () => {
    if (gameState !== 'waiting') return;
    clearAllTimers();
    sound.playWrong();
    setGameState('foul');

    const newResult: TrialResult = {
      trialNum: currentTrial,
      type: trialType,
      success: false,
      errorType: 'early',
    };

    setResults(prev => [...prev, newResult]);
    advanceOrComplete([...results, newResult]);
  };

  // User clicked in reaction to stimulus
  const handleStageClick = () => {
    // If we're in the waiting phase and clicked -> early click foul
    if (gameState === 'waiting') {
      handleEarlyClick();
      return;
    }

    // Only process clicks during active stimulus periods
    if (gameState !== 'go_active' && gameState !== 'nogo_active') return;

    clearAllTimers();
    const reactionTime = Date.now() - startStimulusTimeRef.current;

    if (gameState === 'go_active') {
      // Successful GO Hit!
      sound.playCorrect();
      setGameState('hit');

      const newResult: TrialResult = {
        trialNum: currentTrial,
        type: 'GO',
        success: true,
        responseTimeMs: reactionTime,
      };

      setResults(prev => [...prev, newResult]);
      advanceOrComplete([...results, newResult]);
    } else if (gameState === 'nogo_active') {
      // Failed NO-GO - User was supposed to hold back but clicked!
      sound.playWrong();
      setGameState('nogo_fail');

      const newResult: TrialResult = {
        trialNum: currentTrial,
        type: 'NOGO',
        success: false,
        errorType: 'nogo_click',
      };

      setResults(prev => [...prev, newResult]);
      advanceOrComplete([...results, newResult]);
    }
  };

  // GO Stimulus timed out (User didn't click - MISS)
  const handleGoMiss = () => {
    clearAllTimers();
    sound.playWrong();
    setGameState('miss');

    const newResult: TrialResult = {
      trialNum: currentTrial,
      type: 'GO',
      success: false,
      errorType: 'miss',
    };

    setResults(prev => [...prev, newResult]);
    advanceOrComplete([...results, newResult]);
  };

  // NO-GO Stimulus timed out safely (User successfully withheld response)
  const handleNogoSuccess = () => {
    clearAllTimers();
    sound.playCorrect();
    setGameState('nogo_success');

    const newResult: TrialResult = {
      trialNum: currentTrial,
      type: 'NOGO',
      success: true,
    };

    setResults(prev => [...prev, newResult]);
    advanceOrComplete([...results, newResult]);
  };

  // Advance to next trial or trigger final game completion
  const advanceOrComplete = (currentResults: TrialResult[]) => {
    timerRef.current = setTimeout(() => {
      if (currentTrial < totalTrials) {
        setCurrentTrial(prev => prev + 1);
        startTrial(currentTrial + 1);
      } else {
        completeGame(currentResults);
      }
    }, 1500); // Wait 1.5s so user can read trial feedback clearly
  };

  const completeGame = (finalResults: TrialResult[]) => {
    setGameState('completed');
    sound.playSuccess();

    // 1. Calculate accuracy percentage
    const successfulTrials = finalResults.filter(r => r.success).length;
    const accuracy = Math.round((successfulTrials / totalTrials) * 100);

    // 2. Calculate average reaction time of successful GO trials
    const goHits = finalResults.filter(r => r.type === 'GO' && r.success && r.responseTimeMs !== undefined);
    const avgResponseTime = goHits.length > 0
      ? Math.round(goHits.reduce((sum, r) => sum + (r.responseTimeMs || 0), 0) / goHits.length)
      : 0;

    // 3. Find fastest correct reaction time
    const bestResponseTime = goHits.length > 0
      ? Math.min(...goHits.map(r => r.responseTimeMs || 1000))
      : 0;

    // 4. Custom score formula: 
    // Max baseline points is 1000. 
    // Reward lower response time (e.g., subtracting response penalty above 150ms).
    // Penalize incorrect responses heavily.
    let calculatedScore = 0;
    if (successfulTrials > 0) {
      const accuracyMultiplier = accuracy / 100; // 0.0 to 1.0
      // Ideal speed is 200ms or lower, penalty is 1.2 points per ms over 200ms
      const speedBonus = avgResponseTime > 0 ? Math.max(10, Math.round(1000 - (avgResponseTime - 150) * 2.2)) : 0;
      calculatedScore = Math.max(50, Math.round(speedBonus * accuracyMultiplier));
    }

    setScore(calculatedScore);

    // Update records in parent component
    onRecordResult({
      gameId: GameId.REACTION,
      score: calculatedScore,
      timeTakenMs: avgResponseTime || undefined, // represents average speed in ms
      accuracy,
      levelReached: successfulTrials, // save count of successful trials as level metric
    });

    // Save personal best if it's faster than previous
    if (bestResponseTime > 0 && (!bestReactionTime || bestResponseTime < bestReactionTime)) {
      localStorage.setItem('brain_reaction_best_speed', bestResponseTime.toString());
      setBestReactionTime(bestResponseTime);
    }
  };

  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  // Calculations for current results card
  const successfulCount = results.filter(r => r.success).length;
  const goHits = results.filter(r => r.type === 'GO' && r.success && r.responseTimeMs !== undefined);
  const runningAverage = goHits.length > 0 
    ? Math.round(goHits.reduce((sum, r) => sum + (r.responseTimeMs || 0), 0) / goHits.length)
    : null;

  return (
    <div id="reaction-game-stage" className="w-full max-w-4xl mx-auto px-4 py-2">
      
      {/* Upper Navigation Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-white/8 pb-4">
        <button
          id="btn-reaction-back"
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 px-3 py-2 rounded-lg border border-white/10 cursor-pointer transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          返回训练中心
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleMute}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-slate-950 transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          
          <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>认知抑制控制</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Game Stage (Left side, takes more space) */}
        <div className="lg:col-span-8 flex flex-col items-stretch w-full">
          <AnimatePresence mode="wait">
            
            {/* State 1: Game Welcome and Instructions */}
            {gameState === 'idle' && (
              <motion.div
                key="reaction-idle"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
                
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl flex items-center justify-center">
                      <Zap className="w-6 h-6 fill-current animate-pulse" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-white">{metadata.title}</h2>
                      <p className="text-indigo-400 text-xs font-bold">{metadata.subtitle}</p>
                    </div>
                  </div>

                  <p className="text-slate-300 text-sm leading-relaxed border-l-2 border-indigo-500/30 pl-4 py-1 bg-indigo-950/5">
                    {metadata.description}
                  </p>

                  {/* Personal best banner */}
                  {bestReactionTime && (
                    <div className="bg-amber-500/5 border border-amber-500/15 rounded-xl p-3 flex items-center gap-3">
                      <Award className="w-5 h-5 text-amber-500" />
                      <div className="text-xs">
                        <span className="text-slate-400 font-semibold block">历史最佳闪电反应速度:</span>
                        <span className="text-amber-400 font-mono font-black text-sm">{bestReactionTime} 毫秒 (ms)</span>
                      </div>
                    </div>
                  )}

                  <button
                    id="btn-start-reaction-game"
                    onClick={startTraining}
                    className="w-full max-w-sm mx-auto bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/15 cursor-pointer transition-all active:scale-98"
                  >
                    <Play className="w-5 h-5 fill-current animate-bounce" />
                    <span>开始反应力挑战 (10轮测试)</span>
                  </button>
                </div>
              </motion.div>
            )}

            {/* State 2: Active Testing Board */}
            {gameState !== 'idle' && gameState !== 'completed' && (
              <motion.div
                key="reaction-board"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col gap-6"
              >
                {/* Top Stats Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">测试轮次</span>
                    <span className="text-md font-black font-mono text-slate-200">{currentTrial} / {totalTrials}</span>
                  </div>
                  <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">成功抑制/触发</span>
                    <span className="text-md font-black font-mono text-indigo-400">{successfulCount} 次</span>
                  </div>
                  <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">平均GO耗时</span>
                    <span className="text-md font-black font-mono text-amber-400">
                      {runningAverage ? `${runningAverage} ms` : '--'}
                    </span>
                  </div>
                </div>

                {/* Main Interactive Interactive Screen */}
                <div 
                  id="reaction-active-screen"
                  onClick={handleStageClick}
                  className={`relative h-[340px] sm:h-[400px] border rounded-2xl flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all duration-300 select-none ${
                    gameState === 'waiting' ? 'bg-slate-950 border-white/10 hover:bg-slate-900/10' :
                    gameState === 'go_active' ? 'bg-emerald-950/40 border-emerald-500/40' :
                    gameState === 'nogo_active' ? 'bg-rose-950/40 border-rose-500/40' :
                    gameState === 'hit' ? 'bg-emerald-900/60 border-emerald-500' :
                    gameState === 'nogo_success' ? 'bg-indigo-900/50 border-indigo-500' :
                    gameState === 'nogo_fail' || gameState === 'foul' || gameState === 'miss' ? 'bg-rose-900/50 border-rose-500' :
                    'bg-slate-900 border-white/10' // preparing
                  }`}
                >
                  {/* Outer wave ripples for Active GO and NO-GO */}
                  {gameState === 'go_active' && (
                    <div className="absolute inset-0 bg-emerald-500/5 animate-pulse" />
                  )}
                  {gameState === 'nogo_active' && (
                    <div className="absolute inset-0 bg-rose-500/5 animate-pulse" />
                  )}

                  <AnimatePresence mode="wait">
                    
                    {/* 1. Preparing delay state */}
                    {gameState === 'preparing' && (
                      <motion.div
                        key="preparing-state"
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.1, opacity: 0 }}
                        className="text-center space-y-2 pointer-events-none"
                      >
                        <div className="w-12 h-12 rounded-full border-2 border-indigo-500/30 border-t-indigo-400 animate-spin mx-auto mb-3" />
                        <h3 className="text-lg font-black text-white font-mono uppercase tracking-widest">
                          准备第 {currentTrial} 轮...
                        </h3>
                        <p className="text-slate-500 text-xs">下一关即刻加载，请集中精神</p>
                      </motion.div>
                    )}

                    {/* 2. Waiting trigger state (Crucial Go/No-Go anticipation) */}
                    {gameState === 'waiting' && (
                      <motion.div
                        key="waiting-state"
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.05, opacity: 0 }}
                        className="text-center space-y-2 pointer-events-none"
                      >
                        <div className="w-20 h-20 rounded-full border border-white/10 flex items-center justify-center bg-slate-900/60 mx-auto relative">
                          <div className="w-4 h-4 rounded-full bg-indigo-500/50 animate-ping absolute" />
                          <div className="w-3.5 h-3.5 rounded-full bg-indigo-500" />
                        </div>
                        <h3 className="text-xl font-black text-slate-300 font-display tracking-tight">
                          屏息等待...
                        </h3>
                        <p className="text-xs text-indigo-400 font-bold">看到【绿色】迅速点击！【红色】千万别动！</p>
                      </motion.div>
                    )}

                    {/* 3. GO Signal Active (Tap fast!) */}
                    {gameState === 'go_active' && (
                      <motion.div
                        key="go-signal"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.2, opacity: 0 }}
                        transition={{ type: 'spring', damping: 12 }}
                        className="text-center space-y-4 pointer-events-none"
                      >
                        <div className="w-32 h-32 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center mx-auto shadow-2xl shadow-emerald-500/30">
                          <Zap className="w-16 h-16 fill-current animate-bounce" />
                        </div>
                        <div className="space-y-1">
                          <h2 className="text-3xl font-black text-emerald-400 font-display tracking-wider animate-pulse">
                            【 立即点击 ！】
                          </h2>
                          <p className="text-xs text-slate-300 font-semibold">GO ! GO ! GO !</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 4. NO-GO Signal Active (Inhibit motor reaction!) */}
                    {gameState === 'nogo_active' && (
                      <motion.div
                        key="nogo-signal"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.2, opacity: 0 }}
                        transition={{ type: 'spring', damping: 12 }}
                        className="text-center space-y-4 pointer-events-none"
                      >
                        <div className="w-32 h-32 rounded-full bg-rose-500 text-white flex items-center justify-center mx-auto shadow-2xl shadow-rose-500/30 border-4 border-white/20">
                          <ShieldAlert className="w-16 h-16" />
                        </div>
                        <div className="space-y-1">
                          <h2 className="text-3xl font-black text-rose-400 font-display tracking-wider">
                            【 绝对别动 ！】
                          </h2>
                          <p className="text-xs text-slate-300 font-semibold">NO-GO 信号，克制点击冲动！</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 5. Feedback State: GO HIT */}
                    {gameState === 'hit' && (
                      <motion.div
                        key="hit-state"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-center space-y-3 pointer-events-none"
                      >
                        <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
                          <CheckCircle className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-emerald-400 font-black uppercase tracking-widest block">回答正确 Correct</span>
                          <span className="text-3xl font-mono font-black text-white">
                            +{results[results.length - 1]?.responseTimeMs} ms
                          </span>
                          <p className="text-xs text-slate-400">反应极其敏捷！奖励积分入账</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 6. Feedback State: GO MISS (Overtime) */}
                    {gameState === 'miss' && (
                      <motion.div
                        key="miss-state"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-center space-y-3 pointer-events-none"
                      >
                        <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                          <XCircle className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-rose-400 font-black uppercase tracking-widest block">反应超时 Timeout</span>
                          <h2 className="text-2xl font-black text-white">超出 1.0 秒限制</h2>
                          <p className="text-xs text-slate-400">看到绿色GO时，请快速点击屏幕</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 7. Feedback State: NO-GO SUCCESS (Withheld successfully) */}
                    {gameState === 'nogo_success' && (
                      <motion.div
                        key="nogo-success-state"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-center space-y-3 pointer-events-none"
                      >
                        <div className="w-16 h-16 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto">
                          <CheckCircle className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-indigo-400 font-black uppercase tracking-widest block">完美控制 Inhibit Success</span>
                          <h2 className="text-2xl font-black text-white">成功克制点击！</h2>
                          <p className="text-xs text-indigo-300">成功完成自我运动控制踩刹车，奖励 +100分</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 8. Feedback State: NO-GO FAIL (False alarm / motor error) */}
                    {gameState === 'nogo_fail' && (
                      <motion.div
                        key="nogo-fail-state"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-center space-y-3 pointer-events-none"
                      >
                        <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                          <XCircle className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-rose-400 font-black uppercase tracking-widest block">误触警示 False Alarm</span>
                          <h2 className="text-2xl font-black text-rose-400">红灯状态点击失误！</h2>
                          <p className="text-xs text-slate-400">出现红色NO-GO时绝对不点。继续维持自控力！</p>
                        </div>
                      </motion.div>
                    )}

                    {/* 9. Feedback State: FOUL (Early start / Anticipation) */}
                    {gameState === 'foul' && (
                      <motion.div
                        key="foul-state"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-center space-y-3 pointer-events-none"
                      >
                        <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                          <ShieldAlert className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-rose-400 font-black uppercase tracking-widest block">抢跑失误 Early Click</span>
                          <h2 className="text-2xl font-black text-rose-400">在亮起前提前点击！</h2>
                          <p className="text-xs text-slate-400">请保持冷静，等到绿色闪电出现再点击</p>
                        </div>
                      </motion.div>
                    )}

                  </AnimatePresence>
                </div>

                {/* Trial Timeline Progress Dots */}
                <div className="flex gap-1.5 justify-center mt-2 flex-wrap">
                  {Array.from({ length: totalTrials }).map((_, idx) => {
                    const currentNum = idx + 1;
                    const result = results.find(r => r.trialNum === currentNum);
                    let dotClass = 'bg-slate-900 border border-white/10';

                    if (currentTrial === currentNum && gameState === 'waiting') {
                      dotClass = 'bg-indigo-500 border border-indigo-400 scale-125 ring-2 ring-indigo-500/30 animate-pulse';
                    } else if (result) {
                      if (result.success) {
                        dotClass = result.type === 'GO' ? 'bg-emerald-500' : 'bg-indigo-500';
                      } else {
                        dotClass = 'bg-rose-500';
                      }
                    }

                    return (
                      <div
                        key={idx}
                        className={`w-3.5 h-3.5 rounded-full transition-all duration-300 ${dotClass}`}
                        title={
                          result 
                            ? `${result.type} - ${result.success ? '成功' : '失败'}${result.responseTimeMs ? ` (${result.responseTimeMs}ms)` : ''}`
                            : `第 ${currentNum} 轮待测试`
                        }
                      />
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* State 3: Final Results Summary */}
            {gameState === 'completed' && (
              <motion.div
                key="reaction-completed"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 shadow-xl text-center space-y-8"
              >
                <div className="space-y-3">
                  <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto">
                    <CheckCircle className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-black text-white">反应力训练完成！</h2>
                  <p className="text-slate-400 text-xs max-w-sm mx-auto">
                    你成功完成了 10 次神经反射 Go/No-Go 测试，反应敏捷，大脑活跃度优秀。
                  </p>
                </div>

                {/* Core Scores and Statistics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  
                  <div className="bg-slate-950 border border-white/10 rounded-2xl p-4 flex flex-col justify-center items-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">训练总分</span>
                    <span className="text-2xl font-black font-mono text-indigo-400">
                      {score} 分
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-white/10 rounded-2xl p-4 flex flex-col justify-center items-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">整体准确率</span>
                    <span className="text-2xl font-black font-mono text-emerald-400">
                      {Math.round((results.filter(r => r.success).length / totalTrials) * 100)}%
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-white/10 rounded-2xl p-4 flex flex-col justify-center items-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">平均GO反应耗时</span>
                    <span className="text-2xl font-black font-mono text-amber-400">
                      {runningAverage ? `${runningAverage} ms` : '--'}
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-white/10 rounded-2xl p-4 flex flex-col justify-center items-center">
                    <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">本次最极速反应</span>
                    <span className="text-2xl font-black font-mono text-purple-400">
                      {goHits.length > 0 ? `${Math.min(...goHits.map(r => r.responseTimeMs || 1000))} ms` : '--'}
                    </span>
                  </div>

                </div>

                {/* Trial Breakdown Table for visual review */}
                <div className="bg-slate-950 border border-white/10 rounded-xl p-4 text-left max-w-xl mx-auto space-y-3">
                  <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5 text-indigo-400" /> 本轮测试细节解析 (10 Trials Grid)
                  </span>
                  <div className="grid grid-cols-5 gap-2 text-xs">
                    {results.map((r, i) => (
                      <div 
                        key={i}
                        className={`p-2 rounded border text-center ${
                          r.success 
                            ? r.type === 'GO' 
                              ? 'bg-emerald-950/20 border-emerald-900/60 text-emerald-400'
                              : 'bg-indigo-950/20 border-indigo-900/60 text-indigo-400'
                            : 'bg-rose-950/20 border-rose-900/60 text-rose-400'
                        }`}
                      >
                        <span className="block text-[9px] text-slate-500 font-bold"># {r.trialNum}</span>
                        <span className="font-bold text-[10px] block font-mono">{r.type}</span>
                        <span className="text-[10px] font-mono block font-medium mt-0.5">
                          {r.success 
                            ? r.type === 'GO' ? `${r.responseTimeMs}ms` : '成功'
                            : r.errorType === 'early' ? '抢跑' : r.errorType === 'nogo_click' ? '误触' : '漏点'
                          }
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Navigation buttons */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-md mx-auto pt-4 border-t border-white/10">
                  <button
                    id="btn-reaction-restart"
                    onClick={startTraining}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-5 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
                  >
                    <RotateCcw className="w-4.5 h-4.5" />
                    <span>重新训练一轮</span>
                  </button>
                  <button
                    id="btn-reaction-back-to-dash"
                    onClick={onBack}
                    className="flex-1 bg-slate-950 border border-white/10 text-slate-300 hover:bg-slate-900 font-bold py-3 px-5 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
                  >
                    返回大厅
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
                  <span className="flex-shrink-0 w-5 h-5 bg-slate-800 text-slate-400 font-bold rounded-full flex items-center justify-center font-mono text-[10px]">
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
