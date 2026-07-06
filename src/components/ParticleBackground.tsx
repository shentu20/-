import React, { useMemo } from 'react';
import Grainient from './Grainient';

interface Particle {
  id: number;
  top: string;
  left: string;
  size: number;
  driftClass: string;
  twinkleClass: string;
  opacity: number;
  color: string;
  glow: boolean;
}

interface ParticleBackgroundProps {
  theme?: string;
}

export default function ParticleBackground({ theme = 'cosmic' }: ParticleBackgroundProps) {
  const particles = useMemo<Particle[]>(() => {
    const driftClasses = ['animate-drift-1', 'animate-drift-2', 'animate-drift-3'];
    const twinkleClasses = ['animate-twinkle-slow', 'animate-twinkle-fast', ''];
    const colors = [
      'bg-indigo-500/30',
      'bg-violet-500/30',
      'bg-emerald-500/30',
      'bg-slate-400/30',
    ];

    return Array.from({ length: 18 }, (_, i) => {
      const size = Math.random() < 0.6 ? 1.5 : Math.random() < 0.8 ? 2.5 : 3.5;
      const glow = size > 2.5;
      return {
        id: i,
        top: `${Math.random() * 100}%`,
        left: `${Math.random() * 100}%`,
        size,
        driftClass: driftClasses[i % driftClasses.length],
        twinkleClass: twinkleClasses[i % twinkleClasses.length],
        opacity: Number((Math.random() * 0.4 + 0.2).toFixed(2)),
        color: colors[i % colors.length],
        glow,
      };
    });
  }, []);

  // Set colors based on active theme
  const colors = useMemo(() => {
    switch (theme) {
      case 'zen':
        return {
          color1: '#064e3b', // Emerald Green
          color2: '#065f46', // Emerald Medium
          color3: '#090d16'  // Deep zinc black base
        };
      case 'contrast':
        return {
          color1: '#ca8a04', // Bright yellow
          color2: '#18181b', // Zinc dark gray
          color3: '#09090b'  // Near black
        };
      case 'amber':
        return {
          color1: '#ea580c', // Cyber Orange
          color2: '#78350f', // Amber-900
          color3: '#0c0a09'  // Stone-950
        };
      case 'cosmic':
      default:
        return {
          color1: '#3b82f6', // Royal Blue
          color2: '#6366f1', // Indigo
          color3: '#030712'  // Deep midnight blue
        };
    }
  }, [theme]);

  // Set corresponding dark vignette color based on theme
  const vignetteColor = useMemo(() => {
    switch (theme) {
      case 'zen':
        return '#090d16'; // Deep Zinc
      case 'contrast':
        return '#09090b'; // Zinc Black
      case 'amber':
        return '#0c0a09'; // Stone Black
      case 'cosmic':
      default:
        return '#020617'; // Slate Black
    }
  }, [theme]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-slate-950">
      {/* Dynamic fluid Grainient background layer — blue/purple/black warp */}
      <div className="absolute inset-0 opacity-[0.38] transition-all duration-700">
        <Grainient
          color1={colors.color1}
          color2={colors.color2}
          color3={colors.color3}
          timeSpeed={2.85}
          colorBalance={0.0}
          warpStrength={1.0}
          warpFrequency={5.0}
          warpSpeed={2.0}
          warpAmplitude={50.0}
          blendAngle={0.0}
          blendSoftness={0.05}
          rotationAmount={500.0}
          noiseScale={2.0}
          grainAmount={0}
          grainScale={0.2}
          grainAnimated={false}
          contrast={1.5}
          gamma={1.0}
          saturation={1.0}
          centerX={0.0}
          centerY={0.0}
          zoom={0.9}
        />
      </div>

      {/* Dynamic vignette overlay that coordinates with the active theme background color */}
      <div 
        className="absolute inset-0 transition-all duration-700" 
        style={{
          background: `radial-gradient(circle at center, transparent 35%, ${vignetteColor} 100%)`
        }}
      />

      {/* Micro science-tech drifting particles */}
      {particles.map((p) => (
        <div
          key={p.id}
          className={`absolute rounded-full ${p.color} ${p.driftClass} ${p.twinkleClass} will-change-transform`}
          style={{
            top: p.top,
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            opacity: p.opacity,
            boxShadow: p.glow ? '0 0 8px currentColor' : undefined,
          }}
        />
      ))}

      {/* Subtle horizontal tech lines to break monotony */}
      <div className="absolute inset-x-0 top-1/4 h-[1px] bg-gradient-to-r from-transparent via-slate-800/15 to-transparent" />
      <div className="absolute inset-x-0 top-3/4 h-[1px] bg-gradient-to-r from-transparent via-slate-800/10 to-transparent" />
    </div>
  );
}
