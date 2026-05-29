import React, { useRef, useEffect, useState } from 'react';
import { PeptideCandidate } from '../types';

interface BBBSimulationProps {
  candidates: PeptideCandidate[];
  isActive: boolean;
  onSimulationStatsUpdate?: (crossed: number, blocked: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  sequence: string;
  hasVehicle: boolean;
  state: 'blood' | 'binding' | 'vesicle' | 'brain' | 'blocked';
  targetY: number;
  bindingTimer: number;
  pulseRadius: number;
  size: number;
}

export const BBBSimulation: React.FC<BBBSimulationProps> = ({ 
  candidates, 
  isActive,
  onSimulationStatsUpdate
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const statsRef = useRef({ crossed: 0, blocked: 0 });
  const [localStats, setLocalStats] = useState({ crossed: 0, blocked: 0 });

  // Stable callback ref to keep the stable loop from restarting when triggers are passed
  const onStatsUpdateRef = useRef(onSimulationStatsUpdate);
  useEffect(() => {
    onStatsUpdateRef.current = onSimulationStatsUpdate;
  }, [onSimulationStatsUpdate]);

  const lastSyncedRef = useRef({ crossed: 0, blocked: 0 });

  // Reset or run simulation
  useEffect(() => {
    if (!isActive) {
      particlesRef.current = [];
      statsRef.current = { crossed: 0, blocked: 0 };
      lastSyncedRef.current = { crossed: 0, blocked: 0 };
      setLocalStats(prev => {
        if (prev.crossed !== 0 || prev.blocked !== 0) {
          return { crossed: 0, blocked: 0 };
        }
        return prev;
      });
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    const w = canvas.width / (window.devicePixelRatio || 1);
    const h = canvas.height / (window.devicePixelRatio || 1);

    // Initializer function for particle positioning
    const createParticle = (cand: PeptideCandidate): Particle => {
      // Color from status or charge
      const color = cand.has_delivery_vehicle ? '#f59e0b' : '#3b82f6'; // Orange/Amber if TAT/RVG, Blue if normal candidate
      return {
        x: Math.random() * (w - 40) + 20,
        y: Math.random() * 50 + 20, // blood zone (upper)
        vx: (Math.random() - 0.5) * 1.5,
        vy: 0.5 + Math.random() * 0.8,
        color,
        sequence: cand.sequence,
        hasVehicle: cand.has_delivery_vehicle,
        state: 'blood',
        targetY: h * 0.44 + (Math.random() - 0.5) * 10, // Barrier contact line
        bindingTimer: 0,
        pulseRadius: 0,
        size: cand.has_delivery_vehicle ? 6 : 4,
      };
    };

    // Filter candidates relevant for physical simulation (limit to 40 max to keep canvas smooth)
    const renderPool = candidates.filter(c => c.status !== 'sorted_out').slice(0, 45);
    particlesRef.current = renderPool.map(createParticle);

    // Grid coordinates for cell visualizers
    // Barrier is at Y = 40% to 60% of canvas height
    const barrierYStart = h * 0.40;
    const barrierYEnd = h * 0.60;
    const cellCount = 5;
    const cellWidth = w / cellCount;

    const renderLoop = () => {
      ctx.clearRect(0, 0, w, h);

      // 1. Draw Background Zones
      // Blood Stream Zone (Luminal, Upper)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.03)'; // subtle crimson blood flow tint
      ctx.fillRect(0, 0, w, barrierYStart);
      
      // Brain Zone (Abluminal, Lower)
      ctx.fillStyle = 'rgba(16, 185, 129, 0.03)'; // subtle tranquil emerald neural tissue tint
      ctx.fillRect(0, barrierYEnd, w, h);

      // Dash indicators
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, barrierYStart); ctx.lineTo(w, barrierYStart);
      ctx.moveTo(0, barrierYEnd); ctx.lineTo(w, barrierYEnd);
      ctx.stroke();
      ctx.setLineDash([]);

      // Label texts
      ctx.font = '900 8px monospace';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.fillText('BLOOD CAPILLARY lumen [HIGH FLOW]', 16, 20);

      ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
      ctx.fillText('BRAIN PARACHYMA [THERAPEUTIC SITE]', 16, h - 16);

      // 2. Draw BBB tight endothelial cells and tight junctions
      ctx.fillStyle = 'rgba(20, 23, 28, 1)'; // Deep Elegant cell bodies
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.5;

      for (let i = 0; i < cellCount; i++) {
        const xStart = i * cellWidth + 4;
        const xEnd = (i + 1) * cellWidth - 4;
        const width = xEnd - xStart;
        const height = barrierYEnd - barrierYStart;

        // Draw endothelial cell capsule
        ctx.beginPath();
        ctx.roundRect(xStart, barrierYStart, width, height, 8);
        ctx.fill();
        ctx.stroke();

        // Draw Cell Nucleus
        ctx.fillStyle = 'rgba(51, 65, 85, 0.6)';
        ctx.beginPath();
        ctx.ellipse(xStart + width / 2, barrierYStart + height / 2, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw receptors on luminal side (yellow targets representing LRP1 / TfR)
        ctx.strokeStyle = '#f59e0b'; // amber receptors
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xStart + width / 4, barrierYStart);
        ctx.lineTo(xStart + width / 4, barrierYStart - 4);
        ctx.arc(xStart + width / 4, barrierYStart - 6, 2.5, 0, Math.PI * 2);
        
        ctx.moveTo(xStart + (width * 3) / 4, barrierYStart);
        ctx.lineTo(xStart + (width * 3) / 4, barrierYStart - 4);
        ctx.arc(xStart + (width * 3) / 4, barrierYStart - 6, 2.5, 0, Math.PI * 2);
        ctx.stroke();

        // Draw Tight junction gatekeepers in between cells
        if (i < cellCount - 1) {
          ctx.strokeStyle = '#ef4444'; // Red tight junction rivets
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(xEnd + 4, barrierYStart + 5);
          ctx.lineTo(xEnd + 4, barrierYEnd - 5);
          ctx.stroke();
          
          // Draw rivet links/dashes
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(xEnd + 4, barrierYStart + height * 0.3, 3, 0, Math.PI * 2);
          ctx.arc(xEnd + 4, barrierYStart + height * 0.5, 3, 0, Math.PI * 2);
          ctx.arc(xEnd + 4, barrierYStart + height * 0.7, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Label the barrier
      ctx.textAlign = 'center';
      ctx.font = 'bold 9px font-sans';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.fillText('BBB ENDOTHELIAL LAYER [TIGHT JUNCTIONS]', w / 2, barrierYStart + (barrierYEnd - barrierYStart) / 2 + 3);

      // 3. Move and Render Particles (Peptides)
      const currentParticles = particlesRef.current;

      currentParticles.forEach((p) => {
        // STATE: Blood flow - heading down to cell receptor or tight junctions
        if (p.state === 'blood') {
          p.x += p.vx;
          p.y += p.vy;

          // Gentle boundaries bounce
          if (p.x < 10 || p.x > w - 10) p.vx *= -1;

          // When reaching barrier contact line targetY
          if (p.y >= p.targetY) {
            if (p.hasVehicle) {
              p.state = 'binding';
              p.bindingTimer = 60; // 1 second binding phase animation
              p.vx = 0; p.vy = 0;
            } else {
              p.state = 'blocked';
              p.vx = (Math.random() - 0.5) * 3; // strong bounce sideways
              p.vy = -(0.5 + Math.random() * 1.5); // bounce up
              statsRef.current.blocked += 1;
            }
          }
        }

        // STATE: blocked / bouncing off tight junction back upwards
        else if (p.state === 'blocked') {
          p.x += p.vx;
          p.y += p.vy;
          // Apply gravity pulling particle back down or blood drag
          p.vy += 0.03;
          if (p.x < 10 || p.x > w - 10) p.vx *= -1;

          // Lower velocity boundaries
          if (p.y < 10) {
            // Reset particle at top to simulate incoming flow
            p.y = 10;
            p.vy = 0.5 + Math.random() * 0.8;
            p.vx = (Math.random() - 0.5) * 1.5;
            p.state = 'blood';
          }
        }

        // STATE: Binding to receptor, showing vesiculation/capsule growth
        else if (p.state === 'binding') {
          p.bindingTimer -= 1;
          p.pulseRadius = (60 - p.bindingTimer) * 0.25;

          // Draw vesicle forming circle around particle
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + p.pulseRadius, 0, Math.PI * 2);
          ctx.stroke();

          if (p.bindingTimer <= 0) {
            p.state = 'vesicle';
            p.vy = 0.4; // slow, protected passage inside cell
            p.vx = 0;
          }
        }

        // STATE: Transcellular vesicular transport inside cell body
        else if (p.state === 'vesicle') {
          p.y += p.vy;

          // Draw cargo membrane encapsulating the active peptide
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
          ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Released once out of abluminal Y boundary
          if (p.y >= barrierYEnd) {
            p.state = 'brain';
            p.vy = 0.8 + Math.random() * 0.6; // speed up inside brain tissue
            p.vx = (Math.random() - 0.5) * 1.0;
            statsRef.current.crossed += 1;
          }
        }

        // STATE: Brain Parenchyma (passed through)
        else if (p.state === 'brain') {
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 10 || p.x > w - 10) p.vx *= -1;

          // Pulse waves indicating therapeutic action / receptor engagement
          p.pulseRadius = (p.pulseRadius + 0.3) % 15;
          ctx.strokeStyle = `rgba(16, 185, 129, ${Math.max(0, 1 - p.pulseRadius / 15) * 0.4})`;
          ctx.lineWidth = 12;
          ctx.beginPath();
          // Draw wave ring around crossed peptide
          ctx.arc(p.x, p.y, p.pulseRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 1.5;

          // Drift off bottom of screen
          if (p.y > h + 15) {
            // Loop peptide back as fresh candidate from top
            p.y = 10;
            p.vy = 0.5 + Math.random() * 0.8;
            p.vx = (Math.random() - 0.5) * 1.5;
            p.state = 'blood';
          }
        }

        // Draw particle sphere
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        // Draw delivery vehicle glow
        if (p.hasVehicle) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.4)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Mini hovering labels for candidates
        if (w > 380 && p.state === 'blood' && p.y < 45) {
          ctx.font = '6px monospace';
          ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
          ctx.textAlign = 'center';
          ctx.fillText(p.sequence.slice(0, 7) + '...', p.x, p.y - 7);
        }
      });

      // Synchronize stats
      if (statsRef.current.crossed !== lastSyncedRef.current.crossed || statsRef.current.blocked !== lastSyncedRef.current.blocked) {
        const nc = statsRef.current.crossed;
        const nb = statsRef.current.blocked;
        lastSyncedRef.current = { crossed: nc, blocked: nb };
        setLocalStats({ crossed: nc, blocked: nb });
        if (onStatsUpdateRef.current) {
          onStatsUpdateRef.current(nc, nb);
        }
      }

      animationId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [candidates, isActive]);

  return (
    <div className="relative w-full h-[280px] bg-[#0A0B0E] rounded-xl border border-white/5 overflow-hidden">
      {/* Decorative frames */}
      <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_#ef4444]"></span>
        <span className="text-[10px] font-mono text-slate-400 tracking-wider">MICROFLUIDIC trans-endothelial CHIP MONITOR</span>
      </div>
      <div className="absolute top-3 right-3 z-10 pointer-events-none flex space-x-2">
        <span className="text-[9px] font-mono text-slate-500 bg-[#14171C]/75 border border-white/5 px-2 py-0.5 rounded">
          FLOW: 1.2 μL/min
        </span>
      </div>

      <canvas 
        ref={canvasRef} 
        width={480} 
        height={280}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />

      {/* Stats Counter Overlay */}
      <div className="absolute bottom-3 right-3 flex space-x-2 z-10 pointer-events-none bg-[#14171C]/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/5">
        <div className="flex flex-col text-right">
          <span className="text-[8px] font-mono text-slate-500">TRANSLOCATED</span>
          <span className="text-xs font-mono font-bold text-emerald-555">
            {localStats.crossed}
          </span>
        </div>
        <div className="h-6 w-[1px] bg-white/10"></div>
        <div className="flex flex-col text-right">
          <span className="text-[8px] font-mono text-slate-500">BLOCKED</span>
          <span className="text-xs font-mono font-bold text-red-400">
            {localStats.blocked}
          </span>
        </div>
      </div>
    </div>
  );
};
