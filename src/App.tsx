/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameId, GameRecord } from './types';
import Dashboard from './components/Dashboard';
import ProductPortal from './components/ProductPortal';
import ParticleBackground from './components/ParticleBackground';
import { Brain, Sparkles, Volume2, VolumeX, ShieldAlert, Palette, Check, Loader2 } from 'lucide-react';
import { sound } from './utils/audio';

// Code-split game components for faster first-screen load
const SchulteGame = lazy(() => import('./components/SchulteGame'));
const StroopGame = lazy(() => import('./components/StroopGame'));
const SpatialGame = lazy(() => import('./components/SpatialGame'));
const ReactionGame = lazy(() => import('./components/ReactionGame'));

export default function App() {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [currentTab, setCurrentTab] = useState<'console' | 'portal'>('portal');
  const [portalActiveTab, setPortalActiveTab] = useState<'home' | 'stats' | 'science' | 'quiz'>('home');
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('brain_training_theme') || 'cosmic');
  const [showThemeMenu, setShowThemeMenu] = useState<boolean>(false);

  // High-End opening animation preloader state
  const [isIntroComplete, setIsIntroComplete] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [loadingText, setLoadingText] = useState<string>('SYS_INIT: CONNECTING COGNITIVE NODES...');

  // Preloader progress driver
  useEffect(() => {
    let start = Date.now();
    const duration = 1000; // Fast preloader — content loads via React.lazy

    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.floor((elapsed / duration) * 100));
      setProgress(pct);

      if (pct < 15) {
        setLoadingText('SYS_BOOT: INITIALIZING SEED GRID...');
      } else if (pct < 38) {
        setLoadingText('FRONTOLOBAL_LINK: COUPLING SYNAPTIC STATIONS...');
      } else if (pct < 65) {
        setLoadingText('NEURAL_NET: ALIGNING COGNITIVE ANTENNAS...');
      } else if (pct < 88) {
        setLoadingText('CACHE_MEM: CALIBRATING VOLTAGE BUFFERS...');
      } else if (pct < 100) {
        setLoadingText('CORE_LOAD: OPTIMIZING PLASTICITY FLOW...');
      } else {
        setLoadingText('SYSTEM_ONLINE: ALL BRAIN CORES FULLY ACTIVE.');
        clearInterval(timer);
        setTimeout(() => {
          setIsIntroComplete(true);
        }, 350);
      }
    }, 30);

    return () => clearInterval(timer);
  }, []);

  // Load records from local storage on initial mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('brain_training_records');
      if (saved) {
        setRecords(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to parse brain training records:', e);
    }
  }, []);

  // Update streak when user finishes a training session
  const updateActiveStreak = () => {
    const lastDateStr = localStorage.getItem('brain_last_active_date');
    const streakStr = localStorage.getItem('brain_streak_days');
    const todayStr = new Date().toDateString();
    
    let newStreak = 1;
    if (lastDateStr) {
      const lastDate = new Date(lastDateStr);
      const today = new Date(todayStr);
      const diffTime = Math.abs(today.getTime() - lastDate.getTime());
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        // Active yesterday, increment streak!
        newStreak = parseInt(streakStr || '0', 10) + 1;
      } else if (diffDays === 0) {
        // Active today already, maintain streak
        newStreak = parseInt(streakStr || '1', 10);
      }
    }
    
    localStorage.setItem('brain_last_active_date', todayStr);
    localStorage.setItem('brain_streak_days', newStreak.toString());
  };

  const handleRecordResult = (newRecord: Omit<GameRecord, 'id' | 'date'>) => {
    const recordWithMeta: GameRecord = {
      ...newRecord,
      id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
      date: new Date().toISOString(),
    };

    const updated = [recordWithMeta, ...records];
    setRecords(updated);
    localStorage.setItem('brain_training_records', JSON.stringify(updated));

    // Update the daily activity streak
    updateActiveStreak();
  };

  const handleClearRecords = () => {
    if (window.confirm('您确定要清空所有的训练记录与最佳成绩吗？这将重置您的大脑智力指数。')) {
      setRecords([]);
      localStorage.removeItem('brain_training_records');
      
      // Clear game-specific personal bests
      localStorage.removeItem('brain_spatial_best_level');
      localStorage.removeItem('brain_stroop_best_classic');
      localStorage.removeItem('brain_stroop_best_inverse');
      localStorage.removeItem('brain_schulte_best_3');
      localStorage.removeItem('brain_schulte_best_4');
      localStorage.removeItem('brain_schulte_best_5');
      localStorage.removeItem('brain_schulte_best_6');
      localStorage.removeItem('brain_streak_days');
      localStorage.removeItem('brain_last_active_date');
    }
  };

  const toggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  const themesList = [
    { id: 'cosmic', name: '深邃星空 (默认)', desc: '经典高精尖科技深蓝', dotColor: 'bg-indigo-500' },
    { id: 'zen', name: '护眼灰绿 (舒适)', desc: '柔和锌灰降低眼疲劳', dotColor: 'bg-emerald-500' },
    { id: 'contrast', name: '高对比度 (极简)', desc: '极简黑黄强烈明暗比', dotColor: 'bg-yellow-400' },
    { id: 'amber', name: '复古极客 (黑客)', desc: '复古黑金极客荧光橙', dotColor: 'bg-orange-500' },
  ];

  const themeClass = `theme-${theme}`;

  return (
    <div className={`min-h-screen ${themeClass} bg-slate-950 text-slate-100 flex flex-col font-sans select-none antialiased relative transition-colors duration-300 overflow-x-hidden`}>
      {isIntroComplete && <ParticleBackground theme={theme} />}

      {/* Premium Opening Animation Curtain (Luxurious Brand Splash) */}
      <AnimatePresence mode="wait">
        {!isIntroComplete && (
          <motion.div
            key="preloader"
            initial={{ y: 0 }}
            exit={{ 
              y: '-100%',
              transition: { duration: 1.1, ease: [0.85, 0, 0.15, 1] }
            }}
            className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col justify-between p-8 sm:p-12 overflow-hidden"
          >
            {/* Top Row: System Status Indicators */}
            <div className="flex items-center justify-between text-slate-500 font-mono text-[9px] tracking-[0.15em] border-b border-slate-900 pb-4">
              <span>SYS_INIT: CORE_ACTIVE // SECURE_ESTABLISHED</span>
              <span>UTC_STAMP: 2026-07-05 14:38:50</span>
            </div>

            {/* Middle Row: Massive Typographical reveal with squeeze-restore and skew */}
            <div className="flex flex-col items-center justify-center space-y-6 my-auto">
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 12, ease: 'linear', repeat: Infinity }}
                className="w-20 h-20 opacity-30 relative"
              >
                <svg viewBox="0 0 100 100" className="w-full h-full stroke-indigo-500 fill-none" strokeWidth="0.75">
                  <circle cx="50" cy="50" r="45" strokeDasharray="4 4" />
                  <circle cx="50" cy="50" r="32" />
                  <circle cx="50" cy="50" r="18" strokeDasharray="1 4" />
                  <line x1="50" y1="5" x2="50" y2="95" strokeDasharray="2 2" />
                  <line x1="5" y1="50" x2="95" y2="50" strokeDasharray="2 2" />
                  <circle cx="50" cy="50" r="3.5" className="fill-indigo-400" />
                  <circle cx="50" cy="18" r="2.5" className="fill-indigo-500" />
                  <circle cx="50" cy="82" r="2.5" className="fill-indigo-500" />
                  <circle cx="18" cy="50" r="2.5" className="fill-indigo-500" />
                  <circle cx="82" cy="50" r="2.5" className="fill-indigo-500" />
                </svg>
              </motion.div>

              <div className="overflow-hidden py-3 select-none">
                <motion.h1 
                  initial={{ y: '100%', skewY: 12, scaleY: 1.5 }}
                  animate={{ y: 0, skewY: 0, scaleY: 1 }}
                  transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                  className="text-4xl sm:text-6xl font-black text-white tracking-[0.2em] uppercase font-display text-center flex items-center justify-center gap-4"
                >
                  <Brain className="w-10 h-10 sm:w-14 sm:h-14 text-indigo-500 fill-current shrink-0 animate-pulse" />
                  BRAIN CAMP
                </motion.h1>
              </div>

              <div className="overflow-hidden py-1">
                <motion.p 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 0.6, y: 0 }}
                  transition={{ delay: 0.6, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[10px] tracking-[0.3em] font-black text-slate-300 font-mono text-center"
                >
                  前额叶皮层机能干预中心 // INTELLECTUAL DYNAMICS
                </motion.p>
              </div>
            </div>

            {/* Bottom Row: Minimalist loading meter */}
            <div className="max-w-md w-full mx-auto space-y-4">
              <div className="flex items-end justify-between font-mono text-[10px]">
                <div className="text-left text-indigo-400 font-black tracking-widest animate-pulse shrink-0 w-3/4 truncate">
                  {loadingText}
                </div>
                <div className="text-right text-white font-black text-lg font-mono w-1/4">
                  {String(progress).padStart(2, '0')}%
                </div>
              </div>

              {/* Progress track */}
              <div className="h-[2px] w-full bg-slate-900 rounded-full relative overflow-hidden">
                <motion.div 
                  className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-indigo-500 to-sky-400 shadow-[0_0_12px_rgba(99,102,241,1)]"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-slate-600 font-mono text-[8px] uppercase tracking-wider">
                <span>EST_DELAY: 2200MS</span>
                <span>CREATIVE NEUROSCIENCE WORKSPACE v1.0</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Page: Lifts up from slightly below with heavy luxurious easing once curtain is complete */}
      <motion.div 
        animate={isIntroComplete ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 35, scale: 0.98 }}
        initial={{ opacity: 0, y: 35, scale: 0.98 }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        className="flex-1 flex flex-col min-h-screen"
      >
        {/* Brand Navbar Header */}
        <header className="border-b border-white/10 bg-slate-950/30 backdrop-blur-2xl sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
            <div 
              onClick={() => { setCurrentTab('portal'); setPortalActiveTab('home'); setActiveGame(null); }} 
              className="flex items-center gap-2 cursor-pointer group flex-shrink-0"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform duration-200">
                <Brain className="w-4.5 h-4.5 text-white fill-current" />
              </div>
              <div>
                <span className="font-extrabold text-sm tracking-tight text-white group-hover:text-indigo-400 transition-colors font-display">
                  头脑训练营
                </span>
                <span className="hidden sm:inline-block ml-1.5 text-[10px] bg-slate-900 border border-slate-800 text-slate-400 px-2 py-0.5 rounded-full font-medium">
                  V1.0.0 免费纯净版
                </span>
              </div>
            </div>

            {/* Core App Level Unified Navigation */}
            <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scrollbar-none max-w-full ml-auto">
              <button
                onClick={() => { setCurrentTab('portal'); setPortalActiveTab('home'); setActiveGame(null); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all border ${
                  currentTab === 'portal' && portalActiveTab === 'home'
                    ? 'bg-slate-900 text-indigo-400 border-slate-800 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border-transparent'
                }`}
              >
                产品首页
              </button>
              <button
                onClick={() => { setCurrentTab('portal'); setPortalActiveTab('stats'); setActiveGame(null); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all border ${
                  currentTab === 'portal' && portalActiveTab === 'stats'
                    ? 'bg-slate-900 text-indigo-400 border-slate-800 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border-transparent'
                }`}
              >
                脑力打卡
              </button>
              <button
                onClick={() => { setCurrentTab('portal'); setPortalActiveTab('quiz'); setActiveGame(null); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all border ${
                  currentTab === 'portal' && portalActiveTab === 'quiz'
                    ? 'bg-slate-900 text-indigo-400 border-slate-800 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border-transparent'
                }`}
              >
                今日自测
              </button>
              <button
                onClick={() => { setCurrentTab('portal'); setPortalActiveTab('science'); setActiveGame(null); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all border ${
                  currentTab === 'portal' && portalActiveTab === 'science'
                    ? 'bg-slate-900 text-indigo-400 border-slate-800 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border-transparent'
                }`}
              >
                科学原理
              </button>
              <button
                onClick={() => { setCurrentTab('console'); setActiveGame(null); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all border ${
                  currentTab === 'console'
                    ? 'bg-slate-900 text-indigo-400 border-slate-800 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border-transparent'
                }`}
              >
                脑力训练库
              </button>
            </nav>

            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowThemeMenu(!showThemeMenu)}
                  className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition-colors cursor-pointer flex items-center justify-center ${
                    showThemeMenu ? 'text-indigo-400 bg-slate-900' : ''
                  }`}
                  title="切换色彩主题"
                >
                  <Palette className="w-4.5 h-4.5" />
                </button>

                <AnimatePresence>
                  {showThemeMenu && (
                    <>
                      <div 
                        className="fixed inset-0 z-40 cursor-default" 
                        onClick={() => setShowThemeMenu(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-60 rounded-xl bg-slate-900 border border-slate-800 p-1.5 shadow-xl shadow-black/50 z-50 overflow-hidden"
                      >
                        <div className="px-2 py-1 border-b border-slate-800/80 mb-1">
                          <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 block">
                            切换界面色彩方案
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {themesList.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => {
                                setTheme(t.id);
                                localStorage.setItem('brain_training_theme', t.id);
                                setShowThemeMenu(false);
                              }}
                              className={`w-full text-left p-2 rounded-lg flex items-center justify-between transition-all cursor-pointer ${
                                theme === t.id 
                                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/10' 
                                  : 'hover:bg-slate-950/60 text-slate-300 hover:text-white border border-transparent'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${t.dotColor} shrink-0`} />
                                <div>
                                  <span className="block text-[11px] font-bold leading-none text-slate-200">{t.name}</span>
                                  <span className="block text-[8.5px] text-slate-500 mt-1 leading-tight">{t.desc}</span>
                                </div>
                              </div>
                              {theme === t.id && (
                                <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 ml-1" />
                              )}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={toggleMute}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition-colors"
                title={isMuted ? '取消静音' : '静音'}
              >
                {isMuted ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5" />}
              </button>
              <div className="hidden md:flex text-[11px] font-semibold text-slate-500 items-center gap-1 bg-slate-900/40 px-2.5 py-1 rounded-full border border-slate-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>神经科学验证</span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Container Stage */}
        <main className="flex-1 flex flex-col py-6 sm:py-10 relative z-10">
          <AnimatePresence mode="wait">
            {activeGame ? (
              <motion.div
                key="game-view"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="w-full"
              >
                <Suspense fallback={
                  <div className="flex items-center justify-center h-64">
                    <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  </div>
                }>
                {activeGame === GameId.SCHULTE && (
                  <SchulteGame 
                    onBack={() => setActiveGame(null)}
                    onRecordResult={handleRecordResult}
                  />
                )}
                {activeGame === GameId.STROOP && (
                  <StroopGame 
                    onBack={() => setActiveGame(null)}
                    onRecordResult={handleRecordResult}
                  />
                )}
                {activeGame === GameId.SPATIAL && (
                  <SpatialGame 
                    onBack={() => setActiveGame(null)}
                    onRecordResult={handleRecordResult}
                  />
                )}
                {activeGame === GameId.REACTION && (
                  <ReactionGame 
                    onBack={() => setActiveGame(null)}
                    onRecordResult={handleRecordResult}
                  />
                )}
                </Suspense>
              </motion.div>
            ) : currentTab === 'portal' ? (
              <motion.div
                key="portal-view"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="w-full"
              >
                <ProductPortal 
                  onSelectGame={(gameId) => {
                    setCurrentTab('console');
                    setActiveGame(gameId);
                  }}
                  records={records}
                  activeTab={portalActiveTab}
                  setActiveTab={setPortalActiveTab}
                />
              </motion.div>
            ) : (
              <motion.div
                key="dashboard-view"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="w-full"
              >
                <Dashboard 
                  onSelectGame={setActiveGame}
                  records={records}
                  onClearRecords={handleClearRecords}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer disclaimer */}
        <footer className="border-t border-white/8 py-6 text-center text-[10px] text-slate-600 font-medium relative z-10">
          <p>© 2026 头脑训练中心 | 专注力、抑制控制与工作记忆一站式科研训练工具</p>
          <p className="mt-1">绿色无广告 · 本地离线计算 · 科学重塑专注力</p>
        </footer>
      </motion.div>
    </div>
  );
}
