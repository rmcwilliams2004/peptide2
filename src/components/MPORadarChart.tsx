import React from 'react';
import { MPOResult } from '../lib/bioinformatics';

interface MPORadarChartProps {
  leadA: {
    name: string;
    metrics: MPOResult;
    sequence: string;
  };
  leadB?: {
    name: string;
    metrics: MPOResult;
    sequence: string;
  } | null;
  height?: number;
}

export const MPORadarChart: React.FC<MPORadarChartProps> = ({
  leadA,
  leadB,
  height = 240,
}) => {
  const size = 260;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 90;

  // Axis definitions with detailed descriptions of CNS target ranges
  const axes = [
    {
      name: 'Target Affinity (Kd)',
      key: 'kdScore',
      labelYOffset: -12,
      labelXOffset: 0,
      textAnchor: 'middle',
      range: '< 10 nM',
      desc: 'Ideal: < 10 nM (normalized to 1.0), Poor: > 500 nM (0.0). High affinity ensures full saturation of receptor pockets at safe concentrations.'
    },
    {
      name: 'Molecular Mass',
      key: 'massScore',
      labelYOffset: 4,
      labelXOffset: 12,
      textAnchor: 'start',
      range: '< 1200 Da',
      desc: 'Ideal: < 1200 Da (1.0), Poor: > 2000 Da (0.0). Lower molecular mass facilitates blood-brain barrier passage & limits off-target traps.'
    },
    {
      name: 'Net Charge',
      key: 'chargeScore',
      labelYOffset: 18,
      labelXOffset: 0,
      textAnchor: 'middle',
      range: '0 to +2',
      desc: 'Ideal: 0 to +2 (1.0), Acidic (<0) or basic (>+2) drops to 0.0. Neutral or slightly basic status safeguards against renal excretion and P-gp efflux.'
    },
    {
      name: 'BBB Permeability',
      key: 'bbbScore',
      labelYOffset: 4,
      labelXOffset: -12,
      textAnchor: 'end',
      range: '> 90%',
      desc: 'Ideal: > 90% (1.0), Poor: < 50% (0.0). Transcellular permeability percentage modeled via transcytosis rates at the tight junctions.'
    },
  ];

  const [hoveredAxis, setHoveredAxis] = React.useState<typeof axes[0] | null>(null);

  // Helper to calculate coordinates
  const getCoordinates = (scores: { kdScore: number; massScore: number; chargeScore: number; bbbScore: number }) => {
    return [
      { x: cx, y: cy - maxR * scores.kdScore }, // UP
      { x: cx + maxR * scores.massScore, y: cy }, // RIGHT
      { x: cx, y: cy + maxR * scores.chargeScore }, // DOWN
      { x: cx - maxR * scores.bbbScore, y: cy }, // LEFT
    ];
  };

  const coordsA = getCoordinates(leadA.metrics);
  const pathAStr = coordsA.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') + ' Z';

  let pathBStr = '';
  if (leadB) {
    const coordsB = getCoordinates(leadB.metrics);
    pathBStr = coordsB.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') + ' Z';
  }

  // Ring/level background diamonds
  const levels = [0.25, 0.5, 0.75, 1.0];

  return (
    <div id="mpo-analytical-radar" className="flex flex-col lg:flex-row items-center justify-around p-4 rounded-xl bg-slate-950/65 border border-white/5 shadow-inner gap-6 w-full animate-fade-in font-mono">
      {/* Chart Canvas */}
      <div className="relative flex-shrink-0" std-id="radar-svg-container">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
        >
          {/* Radial Grid lines (crossbars) */}
          <line 
            x1={cx - maxR} 
            y1={cy} 
            x2={cx + maxR} 
            y2={cy} 
            stroke={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "rgba(129,140,248,0.4)" : "rgba(255,255,255,0.08)"} 
            strokeWidth={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "1.5" : "1"} 
            strokeDasharray={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "" : "3 3"} 
            className="transition-all duration-300"
          />
          <line 
            x1={cx} 
            y1={cy - maxR} 
            x2={cx} 
            y2={cy + maxR} 
            stroke={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "rgba(129,140,248,0.4)" : "rgba(255,255,255,0.08)"} 
            strokeWidth={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "1.5" : "1"} 
            strokeDasharray={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "" : "3 3"} 
            className="transition-all duration-300"
          />

          {/* Guidelines / Concentric diamond outlines */}
          {levels.map((lvl) => {
            const r = maxR * lvl;
            const points = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
            return (
              <g key={lvl}>
                <polygon
                  points={points}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.05)"
                  strokeWidth="1"
                />
                {/* Level Percentage markers */}
                <text
                  x={cx + 3}
                  y={cy - r + 3}
                  fill="rgba(255, 255, 255, 0.25)"
                  style={{ fontSize: '7.5px' }}
                >
                  {(lvl * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}

          {/* Lead A Footprint Polygon (Slate Blue / Cyan Indigo) */}
          <polygon
            points={coordsA.map((c) => `${c.x},${c.y}`).join(' ')}
            fill="rgba(99, 102, 241, 0.25)"
            stroke="#6366f1"
            strokeWidth="2.2"
            className="transition-all duration-500 ease-in-out"
            id="radar-poly-leada"
          />
          {coordsA.map((c, i) => (
            <circle
              key={`a-dot-${i}`}
              cx={c.x}
              cy={c.y}
              r="3.5"
              fill="#818cf8"
              stroke="#6366f1"
              strokeWidth="1"
            />
          ))}

          {/* Lead B Footprint Polygon (Emerald Green) */}
          {leadB && (
            <>
              <polygon
                points={getCoordinates(leadB.metrics).map((c) => `${c.x},${c.y}`).join(' ')}
                fill="rgba(16, 185, 129, 0.22)"
                stroke="#10b981"
                strokeWidth="2.2"
                className="transition-all duration-500 ease-in-out"
                id="radar-poly-leadb"
              />
              {getCoordinates(leadB.metrics).map((c, i) => (
                <circle
                  key={`b-dot-${i}`}
                  cx={c.x}
                  cy={c.y}
                  r="3.5"
                  fill="#34d399"
                  stroke="#10b981"
                  strokeWidth="1"
                />
              ))}
            </>
          )}

          {/* Outer Web Labels with Wide Interactive Hover Hitboxes */}
          {axes.map((axis, i) => {
            let labelX = cx;
            let labelY = cy;

            if (i === 0) labelY = cy - maxR - 10;
            else if (i === 1) labelX = cx + maxR + 10;
            else if (i === 2) labelY = cy + maxR + 10;
            else if (i === 3) labelX = cx - maxR - 10;

            const isHovered = hoveredAxis?.name === axis.name;

            // Generate hitbox dimensions based on alignment to make hover extremely forgiving
            let rectX = labelX + axis.labelXOffset - 60;
            let rectY = labelY + axis.labelYOffset - 11;
            let rectWidth = 120;
            let rectHeight = 20;

            if (axis.textAnchor === 'start') {
              rectX = labelX + axis.labelXOffset - 10;
              rectWidth = 130;
            } else if (axis.textAnchor === 'end') {
              rectX = labelX + axis.labelXOffset - 120;
              rectWidth = 130;
            }

            return (
              <g 
                key={axis.name}
                onMouseEnter={() => setHoveredAxis(axis)}
                onMouseLeave={() => setHoveredAxis(null)}
                className="cursor-help"
              >
                {/* Invisible forgiving hover hitbox */}
                <rect
                  x={rectX}
                  y={rectY}
                  width={rectWidth}
                  height={rectHeight}
                  fill="transparent"
                  className="cursor-help"
                />
                
                {/* Display Label text */}
                <text
                  x={labelX + axis.labelXOffset}
                  y={labelY + axis.labelYOffset}
                  fill={isHovered ? '#818cf8' : '#cbd5e1'}
                  textAnchor={axis.textAnchor}
                  className="select-none font-bold tracking-tight transition-all duration-150 text-[9px]"
                  style={{ 
                    fontSize: '9.2px',
                    textShadow: isHovered ? '0 0 6px rgba(99, 102, 241, 0.4)' : 'none',
                    transform: isHovered ? 'scale(1.02)' : 'scale(1.0)',
                    transformOrigin: `${labelX}px ${labelY}px`
                  }}
                >
                  {axis.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* CSS/HTML Interactive Tooltip Overlay */}
        {hoveredAxis && (
          <div
            id="mpo-axis-tooltip"
            className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-[270px] bg-slate-900/95 border border-indigo-500/40 p-2.5 rounded-lg text-[9px] text-slate-300 shadow-xl pointer-events-none transition-all duration-200 z-15 backdrop-blur-md flex flex-col space-y-1 animate-fade-in"
          >
            <div className="flex items-center justify-between font-bold text-white border-b border-white/10 pb-1">
              <span className="text-indigo-400 font-mono tracking-tight">{hoveredAxis.name}</span>
              <span className="text-[8.5px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded font-mono font-black border border-indigo-500/10">
                Ideal Range: {hoveredAxis.range}
              </span>
            </div>
            <p className="leading-snug font-sans text-slate-350 pt-0.5">
              {hoveredAxis.desc}
            </p>
          </div>
        )}
      </div>

      {/* Legend & Breakdown Panel */}
      <div className="flex-1 w-full text-left space-y-3.5">
        <div className="flex items-center justify-between border-b border-white/5 pb-2">
          <span className="text-[10px] font-mono font-extrabold uppercase text-slate-350 tracking-wider">
            CNS OPTIMIZATION COMPARISON
          </span>
          <span className="px-2 py-0.5 rounded text-[8px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/10">
            MPO Matrix
          </span>
        </div>

        {/* Lead A stats */}
        <div id="radar-legend-leada" className="bg-slate-900/40 p-2.5 rounded border border-white/5">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6366f1] inline-block shrink-0" />
            <span className="text-[10px] font-bold text-slate-200 truncate" title={leadA.sequence}>
              {leadA.name}
            </span>
            <span className="text-[10px] font-sans font-bold text-indigo-400 ml-auto bg-indigo-500/10 px-1.5 py-0.5 rounded">
              Score: {leadA.metrics.cumulativeScore.toFixed(2)}/4.0
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mt-2 pt-1 border-t border-white/[0.03] text-[8.5px] text-slate-400">
            <div>
              <span className="block text-[7.5px] text-slate-500">Affinity</span>
              <span className="font-bold font-mono">{leadA.metrics.kdScore.toFixed(2)}</span>
            </div>
            <div>
              <span className="block text-[7.5px] text-slate-500">Mass</span>
              <span className="font-bold font-mono">{leadA.metrics.massScore.toFixed(2)}</span>
            </div>
            <div>
              <span className="block text-[7.5px] text-slate-500">Charge</span>
              <span className="font-bold font-mono">{leadA.metrics.chargeScore.toFixed(2)}</span>
            </div>
            <div>
              <span className="block text-[7.5px] text-slate-500">BBB Pass</span>
              <span className="font-bold font-mono">{leadA.metrics.bbbScore.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Lead B stats */}
        {leadB ? (
          <div id="radar-legend-leadb" className="bg-slate-900/40 p-2.5 rounded border border-white/5 animate-fade-in">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] inline-block shrink-0" />
              <span className="text-[10px] font-bold text-slate-200 truncate" title={leadB.sequence}>
                {leadB.name}
              </span>
              <span className="text-[10px] font-sans font-bold text-emerald-400 ml-auto bg-emerald-500/10 px-1.5 py-0.5 rounded">
                Score: {leadB.metrics.cumulativeScore.toFixed(2)}/4.0
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 mt-2 pt-1 border-t border-white/[0.03] text-[8.5px] text-slate-400">
              <div>
                <span className="block text-[7.5px] text-slate-500">Affinity</span>
                <span className="font-bold font-mono">{leadB.metrics.kdScore.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[7.5px] text-slate-500">Mass</span>
                <span className="font-bold font-mono">{leadB.metrics.massScore.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[7.5px] text-slate-500">Charge</span>
                <span className="font-bold font-mono">{leadB.metrics.chargeScore.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[7.5px] text-slate-500">BBB Pass</span>
                <span className="font-bold font-mono">{leadB.metrics.bbbScore.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-[8.5px] text-slate-500 font-sans leading-relaxed p-1 flex items-start space-x-1.5 border border-white/[0.02] bg-white/[0.01] rounded">
            <span>ℹ️</span>
            <span>
              <strong>Tip:</strong> Toggle a second lead asset inside the catalog registry sidebar to overlay parameter footprints and evaluate comparative pharmaceutical value.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
