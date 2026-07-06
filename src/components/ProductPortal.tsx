/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, Sparkles, Brain, CheckCircle, ChevronRight, ArrowRight,
  Shield, Activity, HelpCircle, AlertCircle, Compass, Smile, Info,
  Zap, Flame, Trophy, Award, History, Grid3X3, Trash2, RefreshCw, BarChart2,
  CheckCircle2, Timer
} from 'lucide-react';
import { GameId, GameRecord, BrainStats } from '../types';
import {
  playHeroReveal,
  revealSectionTitle,
  parallaxBgText,
  staggerReveal,
  slideInFrom,
  curtainReveal,
  scaleReveal,
  killScrollTriggers,
} from '../utils/gsap-animations';
import BorderGlow from './BorderGlow';

interface ProductPortalProps {
  onSelectGame: (gameId: GameId) => void;
  records: GameRecord[];
  activeTab: 'home' | 'stats' | 'science' | 'quiz';
  setActiveTab: (tab: 'home' | 'stats' | 'science' | 'quiz') => void;
}

// 5-Question Interactive Self-Assessment Quiz
interface Question {
  id: number;
  text: string;
  options: {
    text: string;
    score: number;
    recommendation: string;
    gameId: GameId;
  }[];
}

export default function ProductPortal({ onSelectGame, records, activeTab, setActiveTab }: ProductPortalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gsapInitialized = useRef(false);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    evaluation: string;
    recommendation: string;
    gameId: GameId;
    gameName: string;
  } | null>(null);

  const [stats, setStats] = useState<BrainStats>({
    focusIndex: 0,
    controlIndex: 0,
    memoryIndex: 0,
    reactionIndex: 0,
    overallIndex: 0,
    totalSessions: 0,
    streakDays: 0,
  });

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
    let focusScore = 0;
    if (schulteRecs.length > 0) {
      const bestSchulteTime = Math.min(...schulteRecs.map(r => r.timeTakenMs || 25000)) / 1000;
      focusScore = Math.max(30, Math.min(100, Math.round(110 - (bestSchulteTime * 2.2))));
    }

    let controlScore = 0;
    if (stroopRecs.length > 0) {
      const bestStroop = Math.max(...stroopRecs.map(r => r.score));
      controlScore = Math.max(30, Math.min(100, Math.round(30 + (bestStroop / 3.5))));
    }

    let memoryScore = 0;
    if (spatialRecs.length > 0) {
      const bestLevel = Math.max(...spatialRecs.map(r => r.levelReached || 1));
      memoryScore = Math.max(30, Math.min(100, Math.round(30 + (bestLevel * 7))));
    }

    let reactionScore = 0;
    if (reactionRecs.length > 0) {
      const bestReaction = Math.max(...reactionRecs.map(r => r.score));
      reactionScore = Math.max(30, Math.min(100, Math.round(30 + (bestReaction / 11))));
    }

    const focusVal = focusScore || 0;
    const controlVal = controlScore || 0;
    const memoryVal = memoryScore || 0;
    const reactionVal = reactionScore || 0;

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
    const reactionRecords = records.filter(r => r.gameId === GameId.REACTION && r.timeTakenMs !== undefined);
    const avgReactionTime = reactionRecords.length > 0
      ? Math.round(reactionRecords.reduce((sum, r) => sum + (r.timeTakenMs || 0), 0) / reactionRecords.length)
      : null;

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

  // Dynamically compute daily awakening missions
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

  const getIndexEvaluation = (score: number) => {
    if (score === 0) return '尚未启动大脑训练，开启你的第一次练习吧！';
    if (score < 50) return '大脑处于初级觉醒阶段，坚持规律练习即可显著提升。';
    if (score < 75) return '认知活力状态极佳！你的注意力和工作记忆均在稳步成长。';
    if (score < 90) return '神经传导极速！你已经属于顶尖的认知脑力达人。';
    return '不可思议！你的执行抑制力与搜索视野达到了专业极客水平。';
  };

  const quizQuestions: Question[] = useMemo(() => [
    {
      id: 1,
      text: "1. 您感觉今天大脑的状态如何？",
      options: [
        { text: "精力充沛，思路异常清晰", score: 20, recommendation: "进行空间记忆高级挑战来突破上限！", gameId: GameId.SPATIAL },
        { text: "平稳正常，有一些日常琐事打扰", score: 15, recommendation: "进行 5x5 舒尔特方格来稳固专注力。", gameId: GameId.SCHULTE },
        { text: "略感倦怠，注意力有点难以聚焦", score: 10, recommendation: "适合进行斯特鲁普冲突抑制练习，激活前额叶。", gameId: GameId.STROOP },
        { text: "极度疲惫，脑子转得慢，反应迟缓", score: 5, recommendation: "来 1 轮简单的反应力挑战唤醒感知神经！", gameId: GameId.REACTION },
      ]
    },
    {
      id: 2,
      text: "2. 近期阅读长文或集中做一件事时，您是否容易分神？",
      options: [
        { text: "完全不会，能沉浸式阅读 1 小时以上", score: 20, recommendation: "您的视觉视野极好，推荐舒尔特方格极客难度挑战！", gameId: GameId.SCHULTE },
        { text: "偶尔会看一下手机或走神", score: 15, recommendation: "推荐每天练习 2 轮舒尔特方格提升视野搜索效率。", gameId: GameId.SCHULTE },
        { text: "经常性走神，超过 10 分钟就容易烦躁", score: 10, recommendation: "前额叶执行控制偏弱，建议做斯特鲁普颜色抗干扰训练。", gameId: GameId.STROOP },
        { text: "极度难以集中，一两分钟就被外部声音吸引", score: 5, recommendation: "立即开启舒尔特方格新手模式，重建稳固的注意力中心点。", gameId: GameId.SCHULTE },
      ]
    },
    {
      id: 3,
      text: "3. 在处理繁杂信息或面对各种弹窗、手机推送时，您的抗干扰能力如何？",
      options: [
        { text: "能自动屏蔽干扰，锁定关键任务", score: 20, recommendation: "挑战空间记忆来考察高干扰下的工作记忆容量！", gameId: GameId.SPATIAL },
        { text: "需要稍微克制，但能重回工作正轨", score: 15, recommendation: "通过斯特鲁普反向模式训练认知灵活性。", gameId: GameId.STROOP },
        { text: "非常容易被推送吸引，习惯性点击干扰项", score: 10, recommendation: "多练习斯特鲁普经典模式以强化抑制机制。", gameId: GameId.STROOP },
        { text: "手忙脚乱，常常忘记原本要做的事", score: 5, recommendation: "您的前额叶筛滤功能有待激活，建议尝试舒尔特 3x3 纯净练习。", gameId: GameId.SCHULTE },
      ]
    },
    {
      id: 4,
      text: "4. 最近几天，您是否出现丢三落四、刚想到的事转眼就忘的情况？",
      options: [
        { text: "记忆力极佳，日程安排得井井有条", score: 20, recommendation: "您的海马体十分活跃，尝试空间记忆 6 关以上吧！", gameId: GameId.SPATIAL },
        { text: "极少发生，偶尔有些不重要的小事遗漏", score: 15, recommendation: "每天做 2 轮空间记忆挑战，保护工作记忆缓冲区。", gameId: GameId.SPATIAL },
        { text: "经常性在找钥匙/手机，或忘记临时计划", score: 10, recommendation: "急需锻炼空间暂存器，推荐使用空间记忆练习。", gameId: GameId.SPATIAL },
        { text: "非常频繁，感觉脑雾严重、短期记忆断片", score: 5, recommendation: "进行空间记忆基础关卡训练，减缓工作记忆的衰退速度。", gameId: GameId.SPATIAL },
      ]
    },
    {
      id: 5,
      text: "5. 当面临需要快速做出决断的场景时（例如突发交通状况），您的反应速度如何？",
      options: [
        { text: "闪电般做出反应，肌肉记忆敏捷", score: 20, recommendation: "您的神经反射顶尖，进行反应力极限挑战（力争 180ms 內）！", gameId: GameId.REACTION },
        { text: "正常判断，能在合理时间内应对", score: 15, recommendation: "通过反应力挑战，让您的手指和视皮层建立更快的映射。", gameId: GameId.REACTION },
        { text: "会有短暂的迟疑，慢半拍", score: 10, recommendation: "练习反应力挑战可以训练突触敏感度，改善迟疑期。", gameId: GameId.REACTION },
        { text: "容易手足无措，惊慌不知如何操作", score: 5, recommendation: "通过舒缓节奏的反应力训练逐步降低反应延迟，增强控制力。", gameId: GameId.REACTION },
      ]
    }
  ], []);

  const handleAnswerSelect = (optionIndex: number) => {
    const updated = { ...quizAnswers, [currentQuestionIndex]: optionIndex };
    setQuizAnswers(updated);

    if (currentQuestionIndex < quizQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      // Calculate quiz result
      let totalScore = 0;
      let bestGameId: GameId = GameId.SCHULTE;
      let bestGameName = '舒尔特方格';
      let bestRecommendation = '';

      quizQuestions.forEach((q, i) => {
        const selectedIdx = updated[i];
        if (selectedIdx !== undefined) {
          const option = q.options[selectedIdx];
          totalScore += option.score;
          if (!bestRecommendation) {
            bestGameId = option.gameId;
            bestRecommendation = option.recommendation;
          }
        }
      });

      const gameNames: Record<GameId, string> = {
        [GameId.SCHULTE]: '舒尔特方格',
        [GameId.REACTION]: '反应力挑战',
        [GameId.STROOP]: '斯特鲁普测验',
        [GameId.SPATIAL]: '空间记忆',
      };
      bestGameName = gameNames[bestGameId] || '舒尔特方格';

      setQuizResult({
        score: totalScore,
        evaluation: getIndexEvaluation(totalScore),
        recommendation: bestRecommendation,
        gameId: bestGameId,
        gameName: bestGameName,
      });
    }
  };

  const restartQuiz = () => {
    setQuizAnswers({});
    setCurrentQuestionIndex(0);
    setQuizResult(null);
  };

  // GSAP ScrollTrigger initialization for home tab
  useEffect(() => {
    if (activeTab !== 'home' || !containerRef.current) return;

    // Small delay to let AnimatePresence mount complete
    const timer = setTimeout(() => {
      const el = containerRef.current;
      if (!el) return;

      // Kill previous triggers
      killScrollTriggers(el);

      // Hero opening sequence
      const heroSection = el.querySelector('[data-gsap="hero-section"]');
      if (heroSection) {
        playHeroReveal(heroSection as HTMLElement);
      }

      // PILLARS section
      const pillarsBg = el.querySelector('[data-gsap="pillars-bg"]');
      if (pillarsBg) parallaxBgText(pillarsBg as HTMLElement, 'left');

      const pillarsTitle = el.querySelector('[data-gsap="pillars-title"]');
      if (pillarsTitle) revealSectionTitle(pillarsTitle as HTMLElement);

      const pillarsGrid = el.querySelector('[data-gsap="pillars-grid"]');
      if (pillarsGrid) staggerReveal(pillarsGrid as HTMLElement, '[data-gsap="pillar-card"]');

      // REGIMEN section
      const regimenBg = el.querySelector('[data-gsap="regimen-bg"]');
      if (regimenBg) parallaxBgText(regimenBg as HTMLElement, 'right');

      const regimenCard = el.querySelector('[data-gsap="regimen-card"]');
      if (regimenCard) revealSectionTitle(regimenCard as HTMLElement);

      // OFFLINE section
      const offlineBg = el.querySelector('[data-gsap="offline-bg"]');
      if (offlineBg) parallaxBgText(offlineBg as HTMLElement, 'left');

      const offlineLeft = el.querySelector('[data-gsap="offline-left"]');
      if (offlineLeft) slideInFrom(offlineLeft as HTMLElement, 'left');

      const offlineRight = el.querySelector('[data-gsap="offline-right"]');
      if (offlineRight) slideInFrom(offlineRight as HTMLElement, 'right', 0.15);

      const offlineCurtain = el.querySelector('[data-gsap="offline-curtain"]');
      if (offlineCurtain) curtainReveal(offlineCurtain as HTMLElement, 'right');

      const offlineMockupInner = el.querySelector('[data-gsap="offline-mockup-inner"]');
      if (offlineMockupInner) scaleReveal(offlineMockupInner as HTMLElement, 0.3);

      gsapInitialized.current = true;
    }, 100);

    return () => {
      clearTimeout(timer);
      if (containerRef.current) {
        killScrollTriggers(containerRef.current);
      }
    };
  }, [activeTab]);

  return (
    <div ref={containerRef} id="product-portal-container" className="w-full max-w-5xl mx-auto px-4 py-2 overflow-hidden">
      <AnimatePresence mode="wait">
        {activeTab === 'home' && (
          <motion.div
            key="home-tab"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-16 py-4"
          >
            {/* Hero Brand Section — GSAP mask-reveal + squeeze-restore */}
            <div data-gsap="hero-section" className="text-center space-y-6 max-w-3xl mx-auto py-8 relative">
              {/* Abstract decorative floating circles */}
              <div className="absolute -top-12 -left-12 w-48 h-48 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none select-none" />
              <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-sky-500/5 rounded-full blur-3xl pointer-events-none select-none" />

              <div
                data-gsap="hero-badge"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-300 relative z-10"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>神经科学验证的大脑机能重建工程</span>
              </div>

              {/* Masked squeeze-and-restore display heading */}
              <h2 className="text-3xl sm:text-5xl font-black text-white font-display tracking-tight leading-[1.1] flex flex-col items-center justify-center">
                <div data-gsap="hero-title-line" className="overflow-hidden py-1 relative">
                  <span
                    className="title-inner block text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-slate-300 pb-1"
                  >
                    激活脑力潜能
                  </span>
                </div>
                <div data-gsap="hero-title-line" className="overflow-hidden py-1 relative">
                  <span
                    className="title-inner block text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-indigo-400 to-sky-300 pb-1"
                  >
                    告别信息时代"电子脑雾"
                  </span>
                </div>
              </h2>

              <p
                data-gsap="hero-subtitle"
                className="text-slate-400 text-sm leading-relaxed max-w-2xl mx-auto"
              >
                在短视频与碎片化推送的信息洪流中，人类的"前额叶皮层"正遭受慢性侵蚀。头脑训练营旨在通过专业的四阶认知机制干预，帮您在 5 分钟内唤醒长效专注，训练抑制控制，重获高质量思维掌控力。
              </p>

              <div
                data-gsap="hero-cta"
                className="flex items-center justify-center gap-4 pt-3 relative z-10"
              >
                <button
                  onClick={() => setActiveTab('quiz')}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/15 cursor-pointer transition-all hover:scale-102 active:scale-98"
                >
                  <Activity className="w-4 h-4" />
                  开启大脑状态自测
                </button>
                <button
                  onClick={() => setActiveTab('science')}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-extrabold rounded-xl text-xs border border-slate-800 flex items-center gap-1.5 cursor-pointer transition-all hover:scale-102 active:scale-98"
                >
                  查看科学依据
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Core Scientific Pillars (Three Bento-Style columns) */}
            <div
              data-gsap="pillars-section"
              className="space-y-6 relative py-6"
            >
              <div data-gsap="pillars-title" className="relative z-10 text-center space-y-2">
                <span
                  className="text-[10px] font-black uppercase tracking-[0.25em] text-indigo-400 block"
                >
                  SYSTEM LAYOUT // 核心科学架构
                </span>
                <h3
                  className="text-lg font-bold text-white uppercase tracking-wider"
                >
                  三大科学训练主线
                </h3>
              </div>

              <div data-gsap="pillars-grid" className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {/* Pillar 1 */}
                <div data-gsap="pillar-card" className="h-full"
                >
                  <BorderGlow
                    glowColor="223 90% 60%"
                    colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                    backgroundColor="#0f172a"
                    borderRadius={16}
                    glowRadius={30}
                    glowIntensity={1.0}
                    className="w-full h-full"
                  >
                    <div className="p-6 relative overflow-hidden group min-h-[220px] backdrop-blur-xl bg-black/5">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/10 transition-all" />
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 mb-4 font-black">
                        Ⅰ
                      </div>
                      <h4 className="text-md font-bold text-white mb-2">选择性注意力与视觉广度</h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        通过经典的 <strong>舒尔特方格 (Schulte Grid)</strong>，训练眼球快速扫描与中央视觉捕捉能力，从而大幅度拓宽感知盲点，在海量冗余数据中瞬时过滤、锁定有价值核心。
                      </p>
                    </div>
                  </BorderGlow>
                </div>

                {/* Pillar 2 */}
                <div data-gsap="pillar-card" className="h-full"
                >
                  <BorderGlow
                    glowColor="142 70% 50%"
                    colors={['#10b981', '#059669', '#34d399']}
                    backgroundColor="#0f172a"
                    borderRadius={16}
                    glowRadius={30}
                    glowIntensity={1.0}
                    className="w-full h-full"
                  >
                    <div className="p-6 relative overflow-hidden group min-h-[220px] backdrop-blur-xl bg-black/5">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all" />
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 mb-4 font-black">
                        Ⅱ
                      </div>
                      <h4 className="text-md font-bold text-white mb-2">执行抑制力与抗干扰</h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        基于著名生理心理学 <strong>斯特鲁普效应 (Stroop Effect)</strong>。在字意和颜色存在强烈视觉冲突时，强制前额叶压制“本能反应”，调用高级抑制系统，让思维不受周遭诱惑左右。
                      </p>
                    </div>
                  </BorderGlow>
                </div>

                {/* Pillar 3 */}
                <div data-gsap="pillar-card" className="h-full"
                >
                  <BorderGlow
                    glowColor="262 80% 60%"
                    colors={['#8b5cf6', '#a78bfa', '#c084fc']}
                    backgroundColor="#0f172a"
                    borderRadius={16}
                    glowRadius={30}
                    glowIntensity={1.0}
                    className="w-full h-full"
                  >
                    <div className="p-6 relative overflow-hidden group min-h-[220px] backdrop-blur-xl bg-black/5">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/5 rounded-full blur-2xl group-hover:bg-violet-500/10 transition-all" />
                      <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center border border-violet-500/20 mb-4 font-black">
                        Ⅲ
                      </div>
                      <h4 className="text-md font-bold text-white mb-2">空间工作记忆与多核缓存</h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        通过 <strong>空间记忆格挑战</strong> 模拟工作记忆缓冲区。激活顶叶和海马体的神经元活性，就像给大脑外接高速运行内存，多任务处理从此井然有序，杜绝脑雾。
                      </p>
                    </div>
                  </BorderGlow>
                </div>
              </div>
            </div>

            {/* Neural Connection Visualization */}
            <div
              data-gsap="regimen-section"
              className="relative py-6"
            >
              <div data-gsap="regimen-card" className="relative z-10"
              >
                <BorderGlow
                  glowColor="223 90% 60%"
                  colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                  backgroundColor="#0f172a"
                  borderRadius={16}
                  glowRadius={30}
                  glowIntensity={1.0}
                  className="w-full"
                >
                  <div className="p-6 md:p-8 space-y-6 backdrop-blur-xl bg-black/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-indigo-500/20 flex items-center justify-center">
                        <Brain className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.25em] block">NEUROSCIENCE // 神经可塑性</span>
                        <h4 className="text-base font-extrabold text-white">大脑神经网络动态</h4>
                      </div>
                    </div>

                    {/* Neural Network Visualization */}
                    <div className="relative h-[200px] w-full overflow-hidden rounded-xl">
                      <svg viewBox="0 0 600 200" className="w-full h-full" fill="none">
                        {/* Background glow */}
                        <defs>
                          <radialGradient id="neuralGlow1" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="rgba(99,102,241,0.15)" />
                            <stop offset="100%" stopColor="transparent" />
                          </radialGradient>
                          <radialGradient id="neuralGlow2" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="rgba(56,189,248,0.12)" />
                            <stop offset="100%" stopColor="transparent" />
                          </radialGradient>
                          <linearGradient id="synapseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(99,102,241,0.6)" />
                            <stop offset="50%" stopColor="rgba(139,92,246,0.4)" />
                            <stop offset="100%" stopColor="rgba(56,189,248,0.6)" />
                          </linearGradient>
                        </defs>
                        <rect width="600" height="200" fill="url(#neuralGlow1)" />

                        {/* Neural pathways - synapse connections */}
                        <g className="animate-pulse" style={{ animationDuration: '4s' }}>
                          <path d="M80 60 Q150 30 220 70 Q290 110 360 65 Q430 20 520 55" stroke="url(#synapseGrad)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5">
                            <animate attributeName="stroke-dashoffset" from="0" to="-16" dur="2s" repeatCount="indefinite" />
                          </path>
                          <path d="M60 140 Q180 100 300 145 Q420 190 540 130" stroke="url(#synapseGrad)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.4">
                            <animate attributeName="stroke-dashoffset" from="0" to="-16" dur="2.5s" repeatCount="indefinite" />
                          </path>
                          <path d="M100 100 Q200 60 300 100 Q400 140 500 100" stroke="rgba(139,92,246,0.3)" strokeWidth="1" strokeDasharray="3 3" opacity="0.5">
                            <animate attributeName="stroke-dashoffset" from="0" to="-12" dur="3s" repeatCount="indefinite" />
                          </path>
                        </g>

                        {/* Cross connections */}
                        <g>
                          <line x1="80" y1="60" x2="300" y2="145" stroke="rgba(99,102,241,0.15)" strokeWidth="0.8" />
                          <line x1="220" y1="70" x2="540" y2="130" stroke="rgba(56,189,248,0.12)" strokeWidth="0.8" />
                          <line x1="360" y1="65" x2="60" y2="140" stroke="rgba(139,92,246,0.1)" strokeWidth="0.8" />
                        </g>

                        {/* Neurons - prefrontal cortex cluster */}
                        <g className="animate-pulse" style={{ animationDuration: '3s' }}>
                          <circle cx="80" cy="60" r="8" fill="rgba(99,102,241,0.2)" stroke="rgba(99,102,241,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="8;10;8" dur="3s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="80" cy="60" r="3" fill="rgba(99,102,241,0.8)" />

                          <circle cx="220" cy="70" r="9" fill="rgba(139,92,246,0.2)" stroke="rgba(139,92,246,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="9;11;9" dur="3.5s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="220" cy="70" r="3.5" fill="rgba(139,92,246,0.8)" />

                          <circle cx="360" cy="65" r="10" fill="rgba(56,189,248,0.2)" stroke="rgba(56,189,248,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="10;12;10" dur="4s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="360" cy="65" r="4" fill="rgba(56,189,248,0.8)" />

                          <circle cx="520" cy="55" r="8" fill="rgba(99,102,241,0.2)" stroke="rgba(99,102,241,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="8;10;8" dur="3.2s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="520" cy="55" r="3" fill="rgba(99,102,241,0.8)" />
                        </g>

                        {/* Neurons - hippocampus cluster */}
                        <g className="animate-pulse" style={{ animationDuration: '4s' }}>
                          <circle cx="60" cy="140" r="7" fill="rgba(56,189,248,0.2)" stroke="rgba(56,189,248,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="7;9;7" dur="3.8s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="60" cy="140" r="2.5" fill="rgba(56,189,248,0.8)" />

                          <circle cx="300" cy="145" r="10" fill="rgba(99,102,241,0.2)" stroke="rgba(99,102,241,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="10;12;10" dur="4.2s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="300" cy="145" r="4" fill="rgba(99,102,241,0.8)" />

                          <circle cx="540" cy="130" r="8" fill="rgba(139,92,246,0.2)" stroke="rgba(139,92,246,0.5)" strokeWidth="1">
                            <animate attributeName="r" values="8;10;8" dur="3.6s" repeatCount="indefinite" />
                          </circle>
                          <circle cx="540" cy="130" r="3" fill="rgba(139,92,246,0.8)" />
                        </g>

                        {/* Signal pulses traveling along pathways */}
                        <circle r="2" fill="rgba(139,92,246,0.9)">
                          <animateMotion dur="2s" repeatCount="indefinite" path="M80 60 Q150 30 220 70 Q290 110 360 65 Q430 20 520 55" />
                        </circle>
                        <circle r="2" fill="rgba(56,189,248,0.9)">
                          <animateMotion dur="2.5s" repeatCount="indefinite" path="M60 140 Q180 100 300 145 Q420 190 540 130" />
                        </circle>
                        <circle r="1.5" fill="rgba(99,102,241,0.8)">
                          <animateMotion dur="3s" repeatCount="indefinite" path="M100 100 Q200 60 300 100 Q400 140 500 100" />
                        </circle>

                        {/* Labels */}
                        <text x="80" y="38" textAnchor="middle" fill="rgba(99,102,241,0.6)" fontSize="8" fontFamily="monospace">前额叶</text>
                        <text x="300" y="168" textAnchor="middle" fill="rgba(99,102,241,0.6)" fontSize="8" fontFamily="monospace">海马体</text>
                        <text x="360" y="42" textAnchor="middle" fill="rgba(56,189,248,0.6)" fontSize="8" fontFamily="monospace">顶叶</text>
                        <text x="540" y="112" textAnchor="middle" fill="rgba(139,92,246,0.6)" fontSize="8" fontFamily="monospace">运动皮层</text>
                      </svg>
                    </div>

                    {/* Description */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-slate-950/30 border border-white/8 rounded-lg p-3 text-center">
                        <span className="block text-sm font-black text-indigo-400">突触重连</span>
                        <span className="block text-[9px] text-slate-500 mt-1">坚持训练 21 天，促进神经元新连接生成</span>
                      </div>
                      <div className="bg-slate-950/30 border border-white/8 rounded-lg p-3 text-center">
                        <span className="block text-sm font-black text-purple-400">髓鞘增厚</span>
                        <span className="block text-[9px] text-slate-500 mt-1">反复练习加速神经信号传导速度</span>
                      </div>
                      <div className="bg-slate-950/30 border border-white/8 rounded-lg p-3 text-center">
                        <span className="block text-sm font-black text-cyan-400">认知迁移</span>
                        <span className="block text-[9px] text-slate-500 mt-1">训练效果迁移到日常工作与学习中</span>
                      </div>
                    </div>
                  </div>
                </BorderGlow>
              </div>
            </div>


            {/* Training Data Visualization */}
            <div
              data-gsap="offline-section"
              className="relative py-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch relative z-10">
                {/* Left: Training Trend Chart */}
                <div data-gsap="offline-left"
                  className="h-full"
                >
                  <BorderGlow
                    glowColor="223 90% 60%"
                    colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                    backgroundColor="#0f172a"
                    borderRadius={16}
                    glowRadius={30}
                    glowIntensity={1.0}
                    className="w-full h-full"
                  >
                    <div className="p-6 space-y-4 backdrop-blur-xl bg-black/5 h-full flex flex-col">
                      <div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.25em] block">ANALYTICS // 训练数据</span>
                        <h4 className="text-lg font-black text-white tracking-wide mt-1">认知能力趋势</h4>
                      </div>

                      {/* SVG Line Chart */}
                      <div className="flex-1 min-h-[180px] relative">
                        <svg viewBox="0 0 400 160" className="w-full h-full" fill="none">
                          <defs>
                            <linearGradient id="lineGrad1" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#6366f1" />
                              <stop offset="100%" stopColor="#818cf8" />
                            </linearGradient>
                            <linearGradient id="lineGrad2" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#10b981" />
                              <stop offset="100%" stopColor="#34d399" />
                            </linearGradient>
                            <linearGradient id="lineGrad3" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#8b5cf6" />
                              <stop offset="100%" stopColor="#a78bfa" />
                            </linearGradient>
                            <linearGradient id="lineGrad4" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#f59e0b" />
                              <stop offset="100%" stopColor="#fbbf24" />
                            </linearGradient>
                            <linearGradient id="areaFill1" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="rgba(99,102,241,0.15)" />
                              <stop offset="100%" stopColor="transparent" />
                            </linearGradient>
                          </defs>

                          {/* Grid lines */}
                          {[40, 70, 100, 130].map(y => (
                            <line key={y} x1="40" y1={y} x2="380" y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
                          ))}
                          {[40, 120, 200, 280, 360].map(x => (
                            <line key={x} x1={x} y1="20" x2={x} y2="140" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
                          ))}

                          {/* Y axis labels */}
                          <text x="35" y="43" textAnchor="end" fill="rgba(148,163,184,0.5)" fontSize="8" fontFamily="monospace">100</text>
                          <text x="35" y="73" textAnchor="end" fill="rgba(148,163,184,0.5)" fontSize="8" fontFamily="monospace">75</text>
                          <text x="35" y="103" textAnchor="end" fill="rgba(148,163,184,0.5)" fontSize="8" fontFamily="monospace">50</text>
                          <text x="35" y="133" textAnchor="end" fill="rgba(148,163,184,0.5)" fontSize="8" fontFamily="monospace">25</text>

                          {/* X axis labels */}
                          <text x="40" y="155" textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize="7" fontFamily="monospace">Mon</text>
                          <text x="120" y="155" textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize="7" fontFamily="monospace">Tue</text>
                          <text x="200" y="155" textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize="7" fontFamily="monospace">Wed</text>
                          <text x="280" y="155" textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize="7" fontFamily="monospace">Thu</text>
                          <text x="360" y="155" textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize="7" fontFamily="monospace">Fri</text>

                          {/* Area fill under focus line */}
                          <path d="M40 110 L120 85 L200 70 L280 55 L360 42 L360 140 L40 140 Z" fill="url(#areaFill1)" />

                          {/* Focus (attention) line */}
                          <polyline points="40,110 120,85 200,70 280,55 360,42" stroke="url(#lineGrad1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

                          {/* Control line */}
                          <polyline points="40,120 120,100 200,90 280,78 360,65" stroke="url(#lineGrad2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 2" />

                          {/* Memory line */}
                          <polyline points="40,130 120,115 200,105 280,90 360,75" stroke="url(#lineGrad3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 3" />

                          {/* Reaction line */}
                          <polyline points="40,105 120,95 200,80 280,70 360,58" stroke="url(#lineGrad4)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2" />

                          {/* Data points on focus line */}
                          {[[40,110],[120,85],[200,70],[280,55],[360,42]].map(([cx,cy], i) => (
                            <circle key={i} cx={cx} cy={cy} r="3" fill="#0f172a" stroke="#6366f1" strokeWidth="1.5" />
                          ))}

                          {/* Current value indicator */}
                          <circle cx="360" cy="42" r="5" fill="rgba(99,102,241,0.3)" stroke="#6366f1" strokeWidth="1">
                            <animate attributeName="r" values="5;7;5" dur="2s" repeatCount="indefinite" />
                          </circle>
                        </svg>
                      </div>

                      {/* Legend */}
                      <div className="flex flex-wrap gap-3 justify-center">
                        <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-indigo-500 rounded" /><span className="text-[8px] text-slate-500">专注力</span></div>
                        <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-emerald-500 rounded" style={{ borderTop: '1px dashed #10b981' }} /><span className="text-[8px] text-slate-500">认知控制</span></div>
                        <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-purple-500 rounded" style={{ borderTop: '1px dashed #8b5cf6' }} /><span className="text-[8px] text-slate-500">工作记忆</span></div>
                        <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-500 rounded" style={{ borderTop: '1px dashed #f59e0b' }} /><span className="text-[8px] text-slate-500">反应力</span></div>
                      </div>
                    </div>
                  </BorderGlow>
                </div>

                {/* Right: Key Statistics */}
                <div data-gsap="offline-right"
                  className="h-full"
                >
                  <BorderGlow
                    glowColor="223 90% 60%"
                    colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                    backgroundColor="#0f172a"
                    borderRadius={16}
                    glowRadius={30}
                    glowIntensity={1.0}
                    className="w-full h-full"
                  >
                    <div className="p-6 space-y-4 backdrop-blur-xl bg-black/5 h-full flex flex-col">
                      <div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.25em] block">PERFORMANCE // 训练成果</span>
                        <h4 className="text-lg font-black text-white tracking-wide mt-1">核心指标概览</h4>
                      </div>

                      {/* Stat cards grid */}
                      <div className="grid grid-cols-2 gap-3 flex-1">
                        <div className="bg-slate-950/30 border border-white/8 rounded-xl p-4 flex flex-col justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                              <Activity className="w-4 h-4 text-indigo-400" />
                            </div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider font-mono">总训练</span>
                          </div>
                          <div>
                            <span className="block text-2xl font-black text-white tabular-nums">--</span>
                            <span className="block text-[8px] text-slate-600 font-mono">次训练</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/30 border border-white/8 rounded-xl p-4 flex flex-col justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                              <Flame className="w-4 h-4 text-emerald-400" />
                            </div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider font-mono">连续</span>
                          </div>
                          <div>
                            <span className="block text-2xl font-black text-emerald-400 tabular-nums">--</span>
                            <span className="block text-[8px] text-slate-600 font-mono">天打卡</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/30 border border-white/8 rounded-xl p-4 flex flex-col justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
                              <Trophy className="w-4 h-4 text-purple-400" />
                            </div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider font-mono">最佳</span>
                          </div>
                          <div>
                            <span className="block text-2xl font-black text-purple-400 tabular-nums">--</span>
                            <span className="block text-[8px] text-slate-600 font-mono">综合评分</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/30 border border-white/8 rounded-xl p-4 flex flex-col justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                              <Zap className="w-4 h-4 text-amber-400" />
                            </div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider font-mono">反应</span>
                          </div>
                          <div>
                            <span className="block text-2xl font-black text-amber-400 tabular-nums">--</span>
                            <span className="block text-[8px] text-slate-600 font-mono">ms 平均</span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom summary bar */}
                      <div className="flex items-center justify-between bg-indigo-500/8 border border-white/10 px-4 py-2.5 rounded-lg">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                          <span className="text-[9px] text-indigo-300 font-medium">训练数据实时追踪中</span>
                        </div>
                        <span className="text-[8px] text-slate-600 font-mono">100% LOCAL</span>
                      </div>
                    </div>
                  </BorderGlow>
                </div>
              </div>
            </div>

          </motion.div>
        )}

        {activeTab === 'stats' && (
          <motion.div
            key="stats-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {/* Bento Layout Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Side: Brain Vitality Stats Index */}
              <div className="lg:col-span-5 space-y-6">
                <BorderGlow
                  glowColor="223 90% 60%"
                  colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                  backgroundColor="#0f172a"
                  borderRadius={16}
                  glowRadius={30}
                  glowIntensity={1.0}
                  className="w-full"
                >
                  <div className="p-6 space-y-6">
                    <h3 className="text-sm font-extrabold text-slate-200 mb-6 flex items-center gap-2 border-b border-slate-800 pb-3">
                      <BarChart2 className="w-4 h-4 text-indigo-400" />
                      大脑智力评估
                    </h3>

                    {/* Glowing circular progress indicator for overall index */}
                    <div className="flex flex-col items-center justify-center py-4 relative">
                      <div className="relative w-40 h-40 flex items-center justify-center">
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
                    <div className="flex border-b border-slate-800/80 mb-5 p-1 bg-slate-950/40 rounded-xl border border-slate-800/40">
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
                                <circle cx={xFocus} cy={yFocus} r="3.5" fill="#818cf8" stroke="#312e81" strokeWidth="1.5" />
                                <circle cx={xControl} cy={yControl} r="3.5" fill="#34d399" stroke="#064e3b" strokeWidth="1.5" />
                                <circle cx={xMemory} cy={yMemory} r="3.5" fill="#c084fc" stroke="#581c87" strokeWidth="1.5" />
                                <circle cx={xReaction} cy={yReaction} r="3.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />

                                <text x={center} y={center - rMax - 8} textAnchor="middle" className="text-[10px] font-bold fill-indigo-300">专注度</text>
                                <text x={center + rMax + 8} y={center + 3} textAnchor="start" className="text-[10px] font-bold fill-emerald-300">抗干扰</text>
                                <text x={center} y={center + rMax + 14} textAnchor="middle" className="text-[10px] font-bold fill-purple-300">记忆力</text>
                                <text x={center - rMax - 8} y={center + 3} textAnchor="end" className="text-[10px] font-bold fill-amber-300">反应力</text>

                                <text x={xFocus} y={yFocus - 6} textAnchor="middle" className="text-[9px] font-black font-mono fill-indigo-400">{fIdx}%</text>
                                <text x={xControl + 6} y={yControl - 2} textAnchor="start" className="text-[9px] font-black font-mono fill-emerald-400">{cIdx}%</text>
                                <text x={xMemory} y={yMemory + 10} textAnchor="middle" className="text-[9px] font-black font-mono fill-purple-400">{mIdx}%</text>
                                <text x={xReaction - 6} y={yReaction - 2} textAnchor="end" className="text-[9px] font-black font-mono fill-amber-400">{rIdx}%</text>
                              </>
                            );
                          })()}
                        </svg>
                        <div className="mt-4 text-center">
                          <span className="text-[10px] bg-indigo-950/40 border border-indigo-900/15 text-indigo-400 px-2 py-0.5 rounded-full font-bold">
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
                          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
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
                          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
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
                          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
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
                          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                            <div 
                              className="bg-amber-500 h-full rounded-full transition-all duration-1000"
                              style={{ width: `${stats.reactionIndex || 0}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </BorderGlow>
              </div>

              {/* Right Side: Daily Awakening Missions & Career Training Summary */}
              <div className="lg:col-span-7 space-y-6">
                {/* Daily Awakening Missions */}
                <BorderGlow
                  glowColor="142 70% 50%"
                  colors={['#10b981', '#059669', '#34d399']}
                  backgroundColor="#0f172a"
                  borderRadius={16}
                  glowRadius={30}
                  glowIntensity={1.0}
                  className="w-full"
                >
                  <div className="p-6">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                      <h3 className="text-sm font-extrabold text-slate-200 flex items-center gap-2">
                        <Award className="w-4 h-4 text-emerald-400 animate-pulse" />
                        今日大脑激活计划
                      </h3>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                          连续第 <span className="font-mono text-xs font-black">{stats.streakDays || 0}</span> 天打卡
                        </span>
                      </div>
                    </div>

                    {/* Mission progress info */}
                    <div className="mb-5 bg-slate-950/40 rounded-xl p-3 border border-slate-800/40">
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="font-bold text-slate-300">
                          {dailyMissions.isAllCompleted ? '🎉 达成今日所有激活指标！' : '⚡ 激活进度'}
                        </span>
                        <span className="font-mono font-bold text-slate-400">
                          {dailyMissions.completedCount} / {dailyMissions.totalCount}
                        </span>
                      </div>
                      <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            dailyMissions.isAllCompleted ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${(dailyMissions.completedCount / dailyMissions.totalCount) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Missions list */}
                    <div className="space-y-3">
                      {dailyMissions.list.map((mission) => (
                        <div 
                          key={mission.id}
                          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                            mission.completed 
                              ? 'bg-emerald-950/10 border-emerald-500/20 text-slate-400' 
                              : 'bg-slate-950/40 border-slate-800/50 text-slate-200 hover:border-slate-700/60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {mission.completed ? (
                              <div className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </div>
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-slate-950 border border-slate-800 text-slate-500 flex items-center justify-center shrink-0" />
                            )}
                            <span className={`text-xs font-medium ${mission.completed ? 'line-through text-slate-500' : ''}`}>
                              {mission.label}
                            </span>
                          </div>
                          
                          {!mission.completed && (
                            <button
                              onClick={() => onSelectGame(mission.gameId)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/20 text-indigo-400 hover:text-indigo-300 text-[10px] font-black tracking-wider uppercase cursor-pointer transition-colors"
                            >
                              去挑战 →
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </BorderGlow>

                {/* Career Training Summary */}
                <BorderGlow
                  glowColor="223 90% 60%"
                  colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                  backgroundColor="#0f172a"
                  borderRadius={16}
                  glowRadius={30}
                  glowIntensity={1.0}
                  className="w-full"
                >
                  <div className="p-6 space-y-4">
                    <h3 className="text-sm font-extrabold text-slate-200 flex items-center gap-2 border-b border-slate-800 pb-3">
                      <Activity className="w-4 h-4 text-indigo-400" />
                      生涯训练汇总
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Average Reaction */}
                      <div className="bg-slate-950/50 rounded-xl p-3.5 border border-slate-800/60 flex items-center justify-between hover:border-slate-700/60 transition-colors">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/10">
                            <Zap className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="block text-xs text-slate-400 font-bold">平均反应时</span>
                            <span className="text-[10px] text-slate-500">仅计反应力测试</span>
                          </div>
                        </div>
                        <div className="text-right">
                          {summaryStats.avgReactionTime ? (
                            <span className="text-base font-black font-mono text-emerald-400">
                              {summaryStats.avgReactionTime} <span className="text-[10px] font-bold text-slate-500">ms</span>
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-500">暂无数据</span>
                          )}
                        </div>
                      </div>

                      {/* Total Training Duration */}
                      <div className="bg-slate-950/50 rounded-xl p-3.5 border border-slate-800/60 flex items-center justify-between hover:border-slate-700/60 transition-colors">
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
                    </div>

                    {/* Personal Best Scores */}
                    <div className="pt-2">
                      <span className="block text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-2.5 pl-1">
                        各游戏最高纪录
                      </span>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                        <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/40 hover:border-slate-700/50 transition-all">
                          <span className="block text-[10px] text-slate-500 font-bold mb-1">舒尔特方格</span>
                          <span className="text-xs font-black font-mono text-slate-200">
                            {summaryStats.bestRecords.schulte || '未测试'}
                          </span>
                        </div>
                        <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/40 hover:border-slate-700/50 transition-all">
                          <span className="block text-[10px] text-slate-500 font-bold mb-1">斯特鲁普</span>
                          <span className="text-xs font-black font-mono text-slate-200">
                            {summaryStats.bestRecords.stroop || '未测试'}
                          </span>
                        </div>
                        <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/40 hover:border-slate-700/50 transition-all">
                          <span className="block text-[10px] text-slate-500 font-bold mb-1">空间记忆</span>
                          <span className="text-xs font-black font-mono text-slate-200">
                            {summaryStats.bestRecords.spatial || '未测试'}
                          </span>
                        </div>
                        <div className="bg-slate-950/40 rounded-xl p-3 border border-slate-800/40 hover:border-slate-700/50 transition-all">
                          <span className="block text-[10px] text-slate-500 font-bold mb-1">反应力挑战</span>
                          <span className="text-xs font-black font-mono text-slate-200">
                            {summaryStats.bestRecords.reaction || '未测试'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </BorderGlow>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'science' && (
          <motion.div
            key="science-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-8"
          >
            {/* Scientific Explanation */}
            <BorderGlow
              glowColor="223 90% 60%"
              colors={['#6366f1', '#3b82f6', '#0ea5e9']}
              backgroundColor="#0f172a"
              borderRadius={16}
              glowRadius={30}
              glowIntensity={1.0}
              className="w-full"
            >
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">前额叶皮层与脑机能干预原理</h3>
                    <p className="text-xs text-slate-500">Prefrontal Cortex & Cognitive Intervention</p>
                  </div>
                </div>

                <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                  <p>
                    前额叶皮层 (Prefrontal Cortex) 是人类大脑中发育最晚、功能最复杂的脑区，被称为大脑的“总司令部”。它负责统筹管理理性思维、长远规划、冲动抑制、注意力调配、以及短期工作记忆等核心神经反射。
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800/60">
                      <span className="block font-bold text-slate-100 mb-1.5 flex items-center gap-1 text-xs">
                        <ChevronRight className="w-4 h-4 text-indigo-400" />
                        什么是“冲动抑制”(Inhibition Control)？
                      </span>
                      <span>
                        当你在看到标有“红色”字样的“绿色”单词时，你的大脑本能会倾向于立刻读出“红”，这种本能被心理学家称为强势反射。<strong>斯特鲁普训练</strong>就是通过不断的色彩-语义冲突，锻炼你强制抑制本能、执行高级理性选择的能力。
                      </span>
                    </div>
                    <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800/60">
                      <span className="block font-bold text-slate-100 mb-1.5 flex items-center gap-1 text-xs">
                        <ChevronRight className="w-4 h-4 text-emerald-400" />
                        什么是“工作记忆容量”(Working Memory Capacity)？
                      </span>
                      <span>
                        它好比起大脑运行时的“物理内存条”。当你正在运算数学或分析问题时，大脑需要一个地方暂存关键中间态。<strong>空间记忆挑战</strong>通过动态格子的轨迹重现，锻炼海马体与顶叶之间的视觉空间暂存器（Visuospatial Sketchpad）极限。
                      </span>
                    </div>
                  </div>

                  <div className="bg-indigo-950/20 border border-indigo-900/20 p-4 rounded-xl">
                    <span className="block font-bold text-indigo-300 mb-1.5 flex items-center gap-1 text-xs">
                      <Shield className="w-4 h-4" />
                      神经塑性 (Neuroplasticity) 的真实性
                    </span>
                    <span>
                      成人大脑并非一成不变。研究表明，规律且有一定难度的脑力负荷挑战，会刺激神经突触 (Synapse) 重新连接，建立更稠密的神经网络映射，并促进髓鞘质发育。坚持训练 21 天，大脑处理抗干扰和多任务的流畅度有明显改善。
                    </span>
                  </div>
                </div>
              </div>
            </BorderGlow>
          </motion.div>
        )}

        {activeTab === 'quiz' && (
          <motion.div
            key="quiz-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-xl mx-auto"
          >
            {!quizResult ? (
              <BorderGlow
                glowColor="223 90% 60%"
                colors={['#6366f1', '#3b82f6', '#0ea5e9']}
                backgroundColor="#0f172a"
                borderRadius={16}
                glowRadius={30}
                glowIntensity={1.0}
                className="w-full"
              >
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 mx-auto">
                      <HelpCircle className="w-6 h-6" />
                    </div>
                    <h3 className="text-md font-black text-white">每日大脑活性测评</h3>
                    <p className="text-xs text-slate-400">
                      回答 5 个日常场景问题，秒级 analysis 今日脑雾与前额叶疲劳程度
                    </p>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                      <span>进度</span>
                      <span>{currentQuestionIndex + 1} / {quizQuestions.length}</span>
                    </div>
                    <div className="h-1 bg-slate-950 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 transition-all duration-300"
                        style={{ width: `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Question & Options */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-slate-200">
                      {quizQuestions[currentQuestionIndex].text}
                    </h4>
                    <div className="space-y-2.5">
                      {quizQuestions[currentQuestionIndex].options.map((option, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleAnswerSelect(idx)}
                          className="w-full text-left p-3.5 bg-white/5 hover:bg-white/10 border border-slate-800/80 hover:border-indigo-500/40 text-xs text-slate-300 hover:text-white rounded-xl cursor-pointer transition-all active:scale-[0.99] flex items-center justify-between group"
                        >
                          <span>{option.text}</span>
                          <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition-colors shrink-0 ml-2" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </BorderGlow>
            ) : (
              <BorderGlow
                glowColor="142 70% 50%"
                colors={['#10b981', '#059669', '#34d399']}
                backgroundColor="#0f172a"
                borderRadius={16}
                glowRadius={30}
                glowIntensity={1.0}
                className="w-full"
              >
                <div className="p-6 sm:p-8 space-y-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 mx-auto animate-bounce">
                    <CheckCircle className="w-7 h-7" />
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">诊断报告生成成功</span>
                    <h3 className="text-xl font-extrabold text-white">大脑今日机能得分: <span className="text-2xl text-indigo-400 font-mono font-black">{quizResult.score}</span> / 100</h3>
                    <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800/80 text-xs text-left leading-relaxed text-slate-300">
                      <span className="block font-bold text-slate-100 mb-1">今日状态：</span>
                      {quizResult.evaluation}
                    </div>
                  </div>

                  <div className="bg-indigo-950/15 border border-indigo-900/20 p-4 rounded-xl text-xs text-left space-y-1.5">
                    <span className="font-extrabold text-indigo-300 flex items-center gap-1">
                      <Compass className="w-4 h-4" />
                      今日最佳定制脑力“处方”：
                    </span>
                    <p className="text-slate-300">
                      针对您今日状态：{quizResult.recommendation}
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      推荐科目：{quizResult.gameName}
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={restartQuiz}
                      className="flex-1 py-3 bg-slate-950 hover:bg-slate-900 text-slate-400 font-bold rounded-xl text-xs border border-slate-800 transition-all active:scale-95 cursor-pointer"
                    >
                      重新评测
                    </button>
                    <button
                      onClick={() => onSelectGame(quizResult.gameId)}
                      className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/15 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      直接开启推荐训练
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </BorderGlow>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
