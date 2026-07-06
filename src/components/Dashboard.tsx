/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  Zap, Flame, Award, History, Grid3X3, Sparkles, Brain, 
  Trash2, RefreshCw, BarChart2, CheckCircle2, ChevronRight, Timer
} from 'lucide-react';
import { GameId, GameRecord, BrainStats } from '../types';
import { GAMES_METADATA } from '../gameData';
import BorderGlow from './BorderGlow';

interface DashboardProps {
  onSelectGame: (gameId: GameId) => void;
  records: GameRecord[];
  onClearRecords: () => void;
}

export default function Dashboard({ onSelectGame, records, onClearRecords }: DashboardProps) {
  const [stats, setStats] = useState<BrainStats>({
    focusIndex: 0,
    controlIndex: 0,
    memoryIndex: 0,
    overallIndex: 0,
    totalSessions: 0,
    streakDays: 0,
  });

  const [activeTab, setActiveTab] = useState<'games' | 'history'>('games');
  const [chartView, setChartView] = useState<'radar' | 'list'>('radar');

  // Load and calculate stats dynamically on records update
  useEffect(() => {
    // 1. Calculate Daily Streak
    const lastDateStr = localStorage.getItem('brain_last_active_date');
    const streakStr = localStorage.getItem('brain_streak_days');
    const todayStr = new Date().toDateString();
    let computedStreak = 0;

    if (streakStr) {
      computedStreak = parseInt(streakStr, 10);
      if (lastDateStr) {
        const lastDate = new Date(lastDateStr);
        const today = new Date(todayStr);
        // Reset streak if last active day was more than 1 day ago
        const diffTime = Math.abs(today.getTime() - lastDate.getTime());
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 1) {
          computedStreak = 1; // broken, restart
          localStorage.setItem('brain_streak_days', '1');
          localStorage.setItem('brain_last_active_date', todayStr);
        }
      }
    } else {
      computedStreak = records.length > 0 ? 1 : 0;
    }

    // 2. Fetch specific records
    const schulteRecs = records.filter(r => r.gameId === GameId.SCHULTE);
    const stroopRecs = records.filter(r => r.gameId === GameId.STROOP);
    const spatialRecs = records.filter(r => r.gameId === GameId.SPATIAL);
    const reactionRecs = records.filter(r => r.gameId === GameId.REACTION);

    // 3. Compute skill metrics (0 - 100)
    // Focus Index (based on Schulte 5x5 speed): Under 20s is top tier. Let's compute a balanced index.
    let focusScore = 0;
    if (schulteRecs.length > 0) {
      const bestSchulteTime = Math.min(...schulteRecs.map(r => r.timeTakenMs || 25000)) / 1000;
      // Formula: 100 is best (10 seconds or less), scales down to 30 (60s or more)
      focusScore = Math.max(30, Math.min(100, Math.round(110 - (bestSchulteTime * 2.2))));
    }

    // Control Index (based on Stroop high score in 30 seconds): High score = better control
    let controlScore = 0;
    if (stroopRecs.length > 0) {
      const bestStroop = Math.max(...stroopRecs.map(r => r.score));
      // Formula: Score of 300 gives 100 index, scales linearly
      controlScore = Math.max(30, Math.min(100, Math.round(30 + (bestStroop / 3.5))));
    }

    // Memory Index (based on Spatial Grid level reached)
    let memoryScore = 0;
    if (spatialRecs.length > 0) {
      const bestLevel = Math.max(...spatialRecs.map(r => r.levelReached || 1));
      // Formula: Level 10 gives 100 index, scales linearly
      memoryScore = Math.max(30, Math.min(100, Math.round(30 + (bestLevel * 7))));
    }

    // Reaction Index (based on Reflex high score)
    let reactionScore = 0;
    if (reactionRecs.length > 0) {
      const bestReaction = Math.max(...reactionRecs.map(r => r.score));
      // Formula: Score of 800+ gives 100 index
      reactionScore = Math.max(30, Math.min(100, Math.round(30 + (bestReaction / 11))));
    }

    // Set default baseline values if there are no records
    const focusVal = focusScore || 0;
    const controlVal = controlScore || 0;
    const memoryVal = memoryScore || 0;
    const reactionVal = reactionScore || 0;

    // Calculate overall weighted score
    let activeIndices = 0;
    let sumIndices = 0;
    if (focusVal > 0) { activeIndices++; sumIndices += focusVal; }
    if (controlVal > 0) { activeIndices++; sumIndices += controlVal; }
    if (memoryVal > 0) { activeIndices++; sumIndices += memoryVal; }
    if (reactionVal > 0) { activeIndices++; sumIndices += reactionVal; }

    const overallVal = activeIndices > 0 ? Math.round(sumIndices / activeIndices) : 0;

    setStats({
      focusIndex: focusVal,
      controlIndex: controlVal,
      memoryIndex: memoryVal,
      reactionIndex: reactionVal,
      overallIndex: overallVal,
      totalSessions: records.length,
      streakDays: computedStreak,
    });
  }, [records]);

  // Dynamically calculate detailed summary stats from raw records
  const summaryStats = useMemo(() => {
    // 1. Calculate Average Reaction Time (from GameId.REACTION records where timeTakenMs is defined)
    const reactionRecords = records.filter(r => r.gameId === GameId.REACTION && r.timeTakenMs !== undefined);
    const avgReactionTime = reactionRecords.length > 0
      ? Math.round(reactionRecords.reduce((sum, r) => sum + (r.timeTakenMs || 0), 0) / reactionRecords.length)
      : null;

    // 2. Calculate Total Training Duration (in seconds)
    // - Schulte: r.timeTakenMs if defined, otherwise default 25s
    // - Stroop: 30s per record
    // - Spatial: 40s per record
    // - Reaction: 35s per record
    let totalSeconds = 0;
    records.forEach(r => {
      if (r.gameId === GameId.SCHULTE) {
        totalSeconds += (r.timeTakenMs ? r.timeTakenMs / 1000 : 25);
      } else if (r.gameId === GameId.STROOP) {
        totalSeconds += 30;
      } else if (r.gameId === GameId.SPATIAL) {
        totalSeconds += 40;
      } else if (r.gameId === GameId.REACTION) {
        totalSeconds += 35;
      }
    });

    const formatDuration = (seconds: number) => {
      if (seconds === 0) return '0 秒';
      const m = Math.floor(seconds / 60);
      const s = Math.round(seconds % 60);
      if (m > 0) {
        return `${m} 分 ${s} 秒`;
      }
      return `${s} 秒`;
    };

    // 3. Best Score/Performance for each game
    const bestSchulte = records.filter(r => r.gameId === GameId.SCHULTE);
    const bestStroop = records.filter(r => r.gameId === GameId.STROOP);
    const bestSpatial = records.filter(r => r.gameId === GameId.SPATIAL);
    const bestReaction = records.filter(r => r.gameId === GameId.REACTION);

    const bestRecords = {
      schulte: bestSchulte.length > 0 
        ? `${(Math.min(...bestSchulte.map(r => r.timeTakenMs || 99999)) / 1000).toFixed(2)} 秒`
        : null,
      stroop: bestStroop.length > 0
        ? `${Math.max(...bestStroop.map(r => r.score))} 分`
        : null,
      spatial: bestSpatial.length > 0
        ? `第 ${Math.max(...bestSpatial.map(r => r.levelReached || 1))} 关`
        : null,
      reaction: bestReaction.length > 0
        ? `${Math.min(...bestReaction.map(r => r.timeTakenMs || 99999))} ms`
        : null,
    };

    return {
      avgReactionTime,
      totalDurationStr: formatDuration(totalSeconds),
      bestRecords,
    };
  }, [records]);

  // Dynamically compute daily awakening missions (Plan B)
  const dailyMissions = useMemo(() => {
    const todayStr = new Date().toDateString();
    
    const completedSchulte = records.some(r => r.gameId === GameId.SCHULTE && new Date(r.date).toDateString() === todayStr);
    const completedStroop = records.some(r => r.gameId === GameId.STROOP && new Date(r.date).toDateString() === todayStr);
    const completedSpatial = records.some(r => r.gameId === GameId.SPATIAL && new Date(r.date).toDateString() === todayStr);
    const completedReaction = records.some(r => r.gameId === GameId.REACTION && new Date(r.date).toDateString() === todayStr);

    const missionsList = [
      { id: 'schulte', label: '专注力：完成舒尔特方格 1 次', completed: completedSchulte, gameId: GameId.SCHULTE },
      { id: 'stroop', label: '抗干扰：完成斯特鲁普测试 1 次', completed: completedStroop, gameId: GameId.STROOP },
      { id: 'spatial', label: '记忆力：完成空间记忆挑战 1 次', completed: completedSpatial, gameId: GameId.SPATIAL },
      { id: 'reaction', label: '反应力：完成反应速度训练 1 次', completed: completedReaction, gameId: GameId.REACTION },
    ];

    const completedCount = missionsList.filter(m => m.completed).length;

    return {
      list: missionsList,
      completedCount,
      totalCount: missionsList.length,
      isAllCompleted: completedCount === missionsList.length,
    };
  }, [records]);

  // Determine feedback evaluation text based on Overall Index
  const getIndexEvaluation = (score: number) => {
    if (score === 0) return '尚未启动大脑训练，开启你的第一次练习吧！';
    if (score < 50) return '大脑处于初级觉醒阶段，坚持规律练习即可显著提升。';
    if (score < 75) return '认知活力状态极佳！你的注意力和工作记忆均在稳步成长。';
    if (score < 90) return '神经传导极速！你已经属于顶尖的认知脑力达人。';
    return '不可思议！你的执行抑制力与搜索视野达到了专业极客水平。';
  };

  const getIcon = (name: string, className: string = 'w-5 h-5') => {
    switch (name) {
      case 'Grid3X3': return <Grid3X3 className={className} />;
      case 'Sparkles': return <Sparkles className={className} />;
      case 'Brain': return <Brain className={className} />;
      case 'Zap': return <Zap className={className} />;
      default: return <Brain className={className} />;
    }
  };

  return (
    <div id="dashboard-container" className="w-full max-w-6xl mx-auto px-4 py-6">
      
      {/* Dynamic Header Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/35 to-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 mb-8 relative overflow-hidden shadow-xl shadow-black/20 backdrop-blur-2xl bg-black/5">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-300">
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-current" />
              <span>神经科学定制脑力激活库</span>
            </div>
            <h1 className="text-3xl font-black text-white font-display tracking-tight sm:text-4xl">
              头脑训练中心
            </h1>
            <p className="text-slate-400 text-sm max-w-xl">
              每日只需5分钟！通过多维度的游戏化专注度、认知控制与空间记忆训练，有效打破信息碎片化带来的注意力分散，全面提升前额叶皮层活力。
            </p>
          </div>

          <div className="flex gap-4 flex-wrap">
            <div className="bg-slate-900/40 backdrop-blur border border-white/10 rounded-xl px-5 py-3 flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-lg flex items-center justify-center border border-amber-500/20 font-bold">
                <Flame className="w-5 h-5 fill-current" />
              </div>
              <div>
                <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">每日坚持</span>
                <span className="text-lg font-black font-mono text-amber-400">{stats.streakDays} 天</span>
              </div>
            </div>

            <div className="bg-slate-900/40 backdrop-blur border border-white/10 rounded-xl px-5 py-3 flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center border border-indigo-500/20 font-bold">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">训练总次数</span>
                <span className="text-lg font-black font-mono text-indigo-300">{stats.totalSessions} 次</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Left is index/stats, Right is games */}
      <div className="w-full space-y-6">
        
        {/* Left Side: Brain Vitality Stats Index (Hidden / Moved to Portal) */}
        <div className="hidden lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-md">
            <h3 className="text-md font-extrabold text-slate-200 mb-6 flex items-center gap-2 border-b border-white/10 pb-3">
              <BarChart2 className="w-4.5 h-4.5 text-indigo-400" />
              大脑智力评估
            </h3>

            {/* Glowing circular progress indicator for overall index */}
            <div className="flex flex-col items-center justify-center py-4 relative">
              <div className="relative w-40 h-40 flex items-center justify-center">
                {/* SVG Radial progress bar */}
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="80"
                    cy="80"
                    r="68"
                    className="stroke-slate-950"
                    strokeWidth="10"
                    fill="transparent"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="68"
                    className="stroke-indigo-500 transition-all duration-1000 ease-out"
                    strokeWidth="10"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 68}
                    strokeDashoffset={2 * Math.PI * 68 * (1 - (stats.overallIndex || 60) / 100)}
                    strokeLinecap="round"
                    style={{ filter: 'drop-shadow(0 0 4px rgba(99, 102, 241, 0.4))' }}
                  />
                </svg>
                {/* Center text */}
                <div className="absolute text-center">
                  <span className="block text-4xl font-black text-white font-mono tracking-tighter">
                    {stats.overallIndex || '--'}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    活力指数
                  </span>
                </div>
              </div>

              <div className="mt-5 text-center px-2">
                <p className="text-xs text-slate-300 leading-relaxed font-medium">
                  {getIndexEvaluation(stats.overallIndex)}
                </p>
              </div>
            </div>

            {/* View Toggle for Stats (List vs Radar Chart) */}
            <div className="flex border-b border-white/10 mb-5 p-1 bg-slate-950/40 rounded-xl border border-white/8">
              <button
                onClick={() => setChartView('radar')}
                className={`flex-1 text-center py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  chartView === 'radar'
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                雷达脑图
              </button>
              <button
                onClick={() => setChartView('list')}
                className={`flex-1 text-center py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  chartView === 'list'
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                条形列表
              </button>
            </div>

            {chartView === 'radar' ? (
              <div className="flex flex-col items-center py-2 relative">
                <svg width="220" height="220" className="overflow-visible select-none mx-auto">
                  {/* Concentric grid lines (25%, 50%, 75%, 100%) */}
                  {[25, 50, 75, 100].map((scale) => {
                    const rMax = 70;
                    const center = 110;
                    const r = rMax * (scale / 100);
                    return (
                      <polygon
                        key={scale}
                        points={`${center},${center - r} ${center + r},${center} ${center},${center + r} ${center - r},${center}`}
                        fill="none"
                        stroke="rgba(148, 163, 184, 0.15)"
                        strokeWidth="1"
                        strokeDasharray={scale === 100 ? undefined : '2 2'}
                      />
                    );
                  })}

                  {/* Core axis lines */}
                  {(() => {
                    const center = 110;
                    const rMax = 70;
                    return (
                      <>
                        <line x1={center - rMax} y1={center} x2={center + rMax} y2={center} stroke="rgba(148, 163, 184, 0.1)" strokeWidth="1" />
                        <line x1={center} y1={center - rMax} x2={center} y2={center + rMax} stroke="rgba(148, 163, 184, 0.1)" strokeWidth="1" />
                      </>
                    );
                  })()}

                  {/* Performance Filled Area */}
                  {(() => {
                    const fIdx = stats.focusIndex || 30;
                    const cIdx = stats.controlIndex || 30;
                    const mIdx = stats.memoryIndex || 30;
                    const rIdx = stats.reactionIndex || 30;

                    const center = 110;
                    const rMax = 70;

                    const xFocus = center;
                    const yFocus = center - rMax * (fIdx / 100);

                    const xControl = center + rMax * (cIdx / 100);
                    const yControl = center;

                    const xMemory = center;
                    const yMemory = center + rMax * (mIdx / 100);

                    const xReaction = center - rMax * (rIdx / 100);
                    const yReaction = center;

                    const polygonPoints = `${xFocus},${yFocus} ${xControl},${yControl} ${xMemory},${yMemory} ${xReaction},${yReaction}`;

                    return (
                      <>
                        <polygon
                          points={polygonPoints}
                          fill="rgba(99, 102, 241, 0.25)"
                          stroke="#6366f1"
                          strokeWidth="2"
                          className="transition-all duration-1000 ease-out"
                          style={{ filter: 'drop-shadow(0 0 6px rgba(99, 102, 241, 0.35))' }}
                        />
                        {/* Vertex dots */}
                        <circle cx={xFocus} cy={yFocus} r="3.5" fill="#818cf8" stroke="#312e81" strokeWidth="1.5" />
                        <circle cx={xControl} cy={yControl} r="3.5" fill="#34d399" stroke="#064e3b" strokeWidth="1.5" />
                        <circle cx={xMemory} cy={yMemory} r="3.5" fill="#c084fc" stroke="#581c87" strokeWidth="1.5" />
                        <circle cx={xReaction} cy={yReaction} r="3.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />

                        {/* Outer labels */}
                        <text x={center} y={center - rMax - 8} textAnchor="middle" className="text-[10px] font-bold fill-indigo-300">专注度</text>
                        <text x={center + rMax + 8} y={center + 3} textAnchor="start" className="text-[10px] font-bold fill-emerald-300">抗干扰</text>
                        <text x={center} y={center + rMax + 14} textAnchor="middle" className="text-[10px] font-bold fill-purple-300">记忆力</text>
                        <text x={center - rMax - 8} y={center + 3} textAnchor="end" className="text-[10px] font-bold fill-amber-300">反应力</text>

                        {/* Values on chart */}
                        <text x={xFocus} y={yFocus - 6} textAnchor="middle" className="text-[9px] font-black font-mono fill-indigo-400">{fIdx}%</text>
                        <text x={xControl + 6} y={yControl - 2} textAnchor="start" className="text-[9px] font-black font-mono fill-emerald-400">{cIdx}%</text>
                        <text x={xMemory} y={yMemory + 10} textAnchor="middle" className="text-[9px] font-black font-mono fill-purple-400">{mIdx}%</text>
                        <text x={xReaction - 6} y={yReaction - 2} textAnchor="end" className="text-[9px] font-black font-mono fill-amber-400">{rIdx}%</text>
                      </>
                    );
                  })()}
                </svg>
                <div className="mt-4 text-center">
                  <span className="text-[10px] bg-indigo-950/40 border border-white/10 text-indigo-400 px-2 py-0.5 rounded-full font-bold">
                    各维度潜能雷达分布 (由训练记录自动分析)
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-1.5 font-bold">
                    <span className="flex items-center gap-1.5"><Grid3X3 className="w-3.5 h-3.5 text-indigo-400" /> 专注力 (Schulte)</span>
                    <span className="font-mono text-slate-200">{stats.focusIndex || '--'}%</span>
                  </div>
                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-white/10">
                    <div 
                      className="bg-indigo-500 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${stats.focusIndex || 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-1.5 font-bold">
                    <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-emerald-400" /> 认知控制 (Stroop)</span>
                    <span className="font-mono text-slate-200">{stats.controlIndex || '--'}%</span>
                  </div>
                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-white/10">
                    <div 
                      className="bg-emerald-500 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${stats.controlIndex || 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-1.5 font-bold">
                    <span className="flex items-center gap-1.5"><Brain className="w-3.5 h-3.5 text-purple-400" /> 瞬间记忆 (Spatial)</span>
                    <span className="font-mono text-slate-200">{stats.memoryIndex || '--'}%</span>
                  </div>
                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-white/10">
                    <div 
                      className="bg-purple-500 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${stats.memoryIndex || 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-1.5 font-bold">
                    <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-amber-500" /> 反应能力 (Reflex)</span>
                    <span className="font-mono text-slate-200">{stats.reactionIndex || '--'}%</span>
                  </div>
                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-white/10">
                    <div 
                      className="bg-amber-500 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${stats.reactionIndex || 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Daily Awakening Missions (Plan B) */}
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-md mt-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
            <h3 className="text-md font-extrabold text-slate-200 mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
              今日大脑激活计划
            </h3>

            {/* Mission progress */}
            <div className="mb-4">
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase mb-1">
                <span>每日打卡进度</span>
                <span className="font-mono text-emerald-400 font-black">{dailyMissions.completedCount} / {dailyMissions.totalCount}</span>
              </div>
              <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-white/8">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${(dailyMissions.completedCount / dailyMissions.totalCount) * 100}%` }}
                />
              </div>
            </div>

            {/* Missions list */}
            <div className="space-y-2.5">
              {dailyMissions.list.map((mission) => (
                <div 
                  key={mission.id}
                  onClick={() => !mission.completed && onSelectGame(mission.gameId)}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all group ${
                    mission.completed 
                      ? 'bg-emerald-950/10 border-emerald-900/20 text-emerald-400/85' 
                      : 'bg-slate-950/40 border-white/8 text-slate-300 hover:border-white/15 cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-colors ${
                      mission.completed 
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                        : 'border-slate-700 group-hover:border-indigo-400 text-transparent'
                    }`}>
                      <CheckCircle2 className="w-3 h-3 fill-current" />
                    </div>
                    <span className={mission.completed ? 'line-through text-slate-500 font-medium' : 'font-semibold'}>
                      {mission.label}
                    </span>
                  </div>
                  {!mission.completed && (
                    <span className="text-[10px] text-indigo-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                      去挑战 →
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Congrats banner if completed */}
            {dailyMissions.isAllCompleted && (
              <motion.div 
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 bg-gradient-to-r from-emerald-950/20 to-teal-950/20 border border-emerald-500/20 rounded-xl text-center"
              >
                <span className="text-[10px] text-emerald-400 font-extrabold flex items-center justify-center gap-1">
                  ⚡ 今日激活完成！脑细胞突触已全面就绪！
                </span>
              </motion.div>
            )}
          </div>

          {/* Career Training Statistics Summary Panel */}
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-md mt-6">
            <h3 className="text-md font-extrabold text-slate-200 mb-5 flex items-center gap-2 border-b border-white/10 pb-3">
              <Award className="w-4.5 h-4.5 text-amber-400" />
              生涯训练汇总
            </h3>

            <div className="space-y-4">
              {/* Avg Reaction Time */}
              <div className="bg-slate-950/50 rounded-xl p-3.5 border border-white/10 flex items-center justify-between hover:border-white/15 transition-colors">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/10">
                    <Zap className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 font-bold">平均反应时</span>
                    <span className="text-[10px] text-slate-500">仅计反应力科目</span>
                  </div>
                </div>
                <div className="text-right">
                  {summaryStats.avgReactionTime ? (
                    <span className="text-base font-black font-mono text-amber-400">
                      {summaryStats.avgReactionTime} <span className="text-[10px] font-normal text-slate-400">ms</span>
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">暂无数据</span>
                  )}
                </div>
              </div>

              {/* Total Training Duration */}
              <div className="bg-slate-950/50 rounded-xl p-3.5 border border-white/10 flex items-center justify-between hover:border-white/15 transition-colors">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/10">
                    <Timer className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 font-bold">总训练时长</span>
                    <span className="text-[10px] text-slate-500">所有练习累计时间</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-base font-black font-mono text-indigo-400">
                    {summaryStats.totalDurationStr}
                  </span>
                </div>
              </div>

              {/* Personal Best Scores */}
              <div className="pt-2">
                <span className="block text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-2.5 pl-1">
                  各游戏最高纪录
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-950/40 rounded-xl p-3 border border-white/10 hover:border-white/15 transition-all">
                    <span className="block text-[10px] text-slate-500 font-bold mb-1">舒尔特方格</span>
                    <span className="text-xs font-black font-mono text-slate-200">
                      {summaryStats.bestRecords.schulte || '未测试'}
                    </span>
                  </div>
                  <div className="bg-slate-950/40 rounded-xl p-3 border border-white/10 hover:border-white/15 transition-all">
                    <span className="block text-[10px] text-slate-500 font-bold mb-1">斯特鲁普</span>
                    <span className="text-xs font-black font-mono text-slate-200">
                      {summaryStats.bestRecords.stroop || '未测试'}
                    </span>
                  </div>
                  <div className="bg-slate-950/40 rounded-xl p-3 border border-white/10 hover:border-white/15 transition-all">
                    <span className="block text-[10px] text-slate-500 font-bold mb-1">空间记忆</span>
                    <span className="text-xs font-black font-mono text-slate-200">
                      {summaryStats.bestRecords.spatial || '未测试'}
                    </span>
                  </div>
                  <div className="bg-slate-950/40 rounded-xl p-3 border border-white/10 hover:border-white/15 transition-all">
                    <span className="block text-[10px] text-slate-500 font-bold mb-1">反应力挑战</span>
                    <span className="text-xs font-black font-mono text-slate-200">
                      {summaryStats.bestRecords.reaction || '未测试'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Training selection cards OR History Logs */}
        <div className="space-y-6">
          
          {/* Navigation tabs */}
          <div className="flex border-b border-white/10 pb-px">
            <button
              id="tab-games"
              onClick={() => setActiveTab('games')}
              className={`pb-4 px-6 font-bold text-sm border-b-2 transition-all relative cursor-pointer ${
                activeTab === 'games'
                  ? 'border-indigo-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              科学训练库
            </button>
            <button
              id="tab-history"
              onClick={() => setActiveTab('history')}
              className={`pb-4 px-6 font-bold text-sm border-b-2 transition-all relative cursor-pointer ${
                activeTab === 'history'
                  ? 'border-indigo-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              训练数据历史 ({records.length})
            </button>
          </div>

          <motion.div
            layout
            className="space-y-4"
          >
            {activeTab === 'games' && (
              <div className="grid grid-cols-1 md:grid-cols-1 gap-5">
                {(Object.keys(GAMES_METADATA) as GameId[]).map((gameId) => {
                  const metadata = GAMES_METADATA[gameId];
                  const gameRecords = records.filter(r => r.gameId === gameId);
                  const hasRecord = gameRecords.length > 0;
                  
                  // Get nice custom styling for icons based on category
                  const getCategoryStyles = (category: string) => {
                    switch (category) {
                      case 'focus': return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
                      case 'control': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
                      case 'memory': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
                      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
                    }
                  };

                  const getGlowConfig = (category: string) => {
                    switch (category) {
                      case 'focus':
                        return {
                          glowColor: '223 90% 60%',
                          colors: ['#6366f1', '#3b82f6', '#0ea5e9']
                        };
                      case 'control':
                        return {
                          glowColor: '142 70% 50%',
                          colors: ['#10b981', '#059669', '#34d399']
                        };
                      case 'memory':
                        return {
                          glowColor: '283 90% 60%',
                          colors: ['#a855f7', '#c084fc', '#e9d5ff']
                        };
                      default:
                        return {
                          glowColor: '38 90% 60%',
                          colors: ['#f59e0b', '#d97706', '#fcd34d']
                        };
                    }
                  };

                  const glowConfig = getGlowConfig(metadata.category);

                  return (
                    <BorderGlow
                      key={gameId}
                      onClick={() => onSelectGame(gameId)}
                      glowColor={glowConfig.glowColor}
                      colors={glowConfig.colors}
                      backgroundColor="#0f172a"
                      borderRadius={16}
                      glowRadius={30}
                      glowIntensity={1.2}
                      className="w-full cursor-pointer hover:translate-y-[-2px] transition-all duration-200"
                    >
                      <div
                        id={`game-card-${gameId}`}
                        className="group w-full p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center bg-transparent backdrop-blur-2xl bg-black/5"
                      >
                        {/* Icon */}
                        <div className={`p-4 rounded-xl border flex-shrink-0 ${getCategoryStyles(metadata.category)} group-hover:scale-105 transition-transform duration-200`}>
                          {getIcon(metadata.iconName, 'w-8 h-8')}
                        </div>

                        {/* Details */}
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors">
                              {metadata.title}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getCategoryStyles(metadata.category)}`}>
                              {metadata.categoryLabel}
                            </span>
                          </div>
                          <p className="text-slate-400 text-xs leading-relaxed max-w-xl">
                            {metadata.subtitle}。{metadata.description}
                          </p>
                          
                          {/* High score indicator */}
                          {hasRecord && (
                            <div className="text-[11px] font-semibold text-slate-500 pt-1.5 flex items-center gap-1">
                              <Award className="w-3.5 h-3.5 text-amber-500" />
                              <span>历史最佳记录: </span>
                              <span className="text-slate-300 font-mono">
                                {gameId === GameId.SCHULTE 
                                  ? `${(Math.min(...gameRecords.map(r => r.timeTakenMs || 0)) / 1000).toFixed(2)} 秒`
                                  : gameId === GameId.STROOP
                                  ? `${Math.max(...gameRecords.map(r => r.score))} 分`
                                  : gameId === GameId.SPATIAL
                                  ? `成功闯关至第 ${Math.max(...gameRecords.map(r => r.levelReached || 1))} 关`
                                  : `最极速 ${Math.min(...gameRecords.filter(r => r.timeTakenMs !== undefined).map(r => r.timeTakenMs || 1000))} ms (${Math.max(...gameRecords.map(r => r.score))} 分)`
                                }
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Arrow indicator */}
                        <div className="w-10 h-10 rounded-full bg-slate-950 border border-white/10 flex items-center justify-center text-slate-500 group-hover:text-indigo-400 group-hover:border-white/20 transition-colors flex-shrink-0 self-end sm:self-auto">
                          <ChevronRight className="w-5 h-5" />
                        </div>
                      </div>
                    </BorderGlow>
                  );
                })}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="bg-slate-900/30 border border-white/10 rounded-2xl p-5 sm:p-6 shadow-md space-y-6 backdrop-blur-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-5 h-5 text-indigo-400" />
                    <h3 className="font-bold text-slate-200">训练进程详情</h3>
                  </div>
                  
                  {records.length > 0 && (
                    <button
                      id="btn-clear-records"
                      onClick={onClearRecords}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-950/30 rounded-lg border border-rose-500/10 hover:border-rose-500/30 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      清空数据
                    </button>
                  )}
                </div>

                {records.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <History className="w-10 h-10 mx-auto opacity-20" />
                    <p className="text-sm font-semibold">暂无任何训练记录</p>
                    <p className="text-xs max-w-xs mx-auto">选择上方任意一项脑力挑战完成一局，即可开始建立你专属的认知轨迹图！</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-slate-500 uppercase tracking-wider font-bold">
                          <th className="pb-3 pl-2">训练科目</th>
                          <th className="pb-3">时间</th>
                          <th className="pb-3">关卡 / 成绩</th>
                          <th className="pb-3">准确度</th>
                          <th className="pb-3 pr-2 text-right">结算分值</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {records.map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-950/20 transition-colors">
                            <td className="py-3 pl-2 font-bold text-slate-200 flex items-center gap-2">
                              {rec.gameId === GameId.SCHULTE ? (
                                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                              ) : rec.gameId === GameId.STROOP ? (
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              ) : rec.gameId === GameId.SPATIAL ? (
                                <span className="w-2 h-2 rounded-full bg-purple-500" />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-amber-500" />
                              )}
                              {GAMES_METADATA[rec.gameId].title.split(' ')[0]}
                            </td>
                            <td className="py-3 text-slate-400 font-mono">
                              {new Date(rec.date).toLocaleDateString('zh-CN', {
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </td>
                            <td className="py-3 text-slate-300">
                              {rec.gameId === GameId.SCHULTE && rec.timeTakenMs
                                ? `${(rec.timeTakenMs / 1000).toFixed(2)} 秒 (${rec.levelReached}×${rec.levelReached})`
                                : rec.gameId === GameId.STROOP
                                ? `答对 ${rec.score / 10} 题 (最高 ${rec.levelReached} 连击)`
                                : rec.gameId === GameId.SPATIAL
                                ? `成功闯过 ${rec.levelReached || 1} 关`
                                : `平均反应 ${rec.timeTakenMs || '--'} ms (${rec.levelReached} 成功)`
                              }
                            </td>
                            <td className="py-3 font-mono font-bold text-slate-300">
                              {rec.accuracy ? `${rec.accuracy}%` : '--'}
                            </td>
                            <td className="py-3 pr-2 text-right font-mono font-black text-indigo-400">
                              +{rec.score}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
