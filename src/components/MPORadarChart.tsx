import React from 'react';
import { MPOResult, calculateMolecularMass, calculateNetCharge } from '../lib/bioinformatics';
import { Maximize2, X, Info, Award } from 'lucide-react';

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
  const [isModalOpen, setIsModalOpen] = React.useState(false);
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
  const getCoordinatesForSize = (scores: { kdScore: number; massScore: number; chargeScore: number; bbbScore: number }, currentSize: number, currentMaxR: number) => {
    const center = currentSize / 2;
    return [
      { x: center, y: center - currentMaxR * scores.kdScore }, // UP
      { x: center + currentMaxR * scores.massScore, y: center }, // RIGHT
      { x: center, y: center + currentMaxR * scores.chargeScore }, // DOWN
      { x: center - currentMaxR * scores.bbbScore, y: center }, // LEFT
    ];
  };

  const levels = [0.25, 0.5, 0.75, 1.0];

  // Inverse formula reconstructions
  const getRawAffinity = (score: number) => {
    if (score === 1.0) return "< 10.0 nM (Optimal)";
    if (score === 0.0) return "> 500.0 nM (Poor)";
    return `${(500 - score * (500 - 10)).toFixed(1)} nM`;
  };

  const getRawBBB = (score: number) => {
    if (score === 1.0) return "> 90.0% (Optimal)";
    if (score === 0.0) return "< 50.0% (Poor)";
    return `${(50 + score * (90 - 50)).toFixed(1)}%`;
  };

  const massA = calculateMolecularMass(leadA.sequence);
  const chargeA = calculateNetCharge(leadA.sequence);

  const massB = leadB ? calculateMolecularMass(leadB.sequence) : 0;
  const chargeB = leadB ? calculateNetCharge(leadB.sequence) : 0;

  const renderRadarSVG = (svgSize: number, svgMaxR: number) => {
    const center = svgSize / 2;
    const coordsA = getCoordinatesForSize(leadA.metrics, svgSize, svgMaxR);

    let coordsB: { x: number; y: number }[] = [];
    if (leadB) {
      coordsB = getCoordinatesForSize(leadB.metrics, svgSize, svgMaxR);
    }

    return (
      <div className="relative flex-shrink-0 flex items-center justify-center p-3 rounded-2xl bg-slate-900/60 border border-white/5 shadow-md">
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          className="overflow-visible"
        >
          {/* Radial Grid lines (crossbars) */}
          <line 
            x1={center - svgMaxR} 
            y1={center} 
            x2={center + svgMaxR} 
            y2={center} 
            stroke={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "rgba(129,140,248,0.5)" : "rgba(255,255,255,0.08)"} 
            strokeWidth={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "2" : "1"} 
            strokeDasharray={hoveredAxis?.key === 'massScore' || hoveredAxis?.key === 'bbbScore' ? "" : "3 3"} 
            className="transition-all duration-300"
          />
          <line 
            x1={center} 
            y1={center - svgMaxR} 
            x2={center} 
            y2={center + svgMaxR} 
            stroke={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "rgba(129,140,248,0.5)" : "rgba(255,255,255,0.08)"} 
            strokeWidth={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "2" : "1"} 
            strokeDasharray={hoveredAxis?.key === 'kdScore' || hoveredAxis?.key === 'chargeScore' ? "" : "3 3"} 
            className="transition-all duration-300"
          />

          {/* Guidelines / Concentric diamond outlines */}
          {levels.map((lvl) => {
            const r = svgMaxR * lvl;
            const points = `${center},${center - r} ${center + r},${center} ${center},${center + r} ${center - r},${center}`;
            return (
              <g key={lvl}>
                <polygon
                  points={points}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.04)"
                  strokeWidth="1"
                />
                <text
                  x={center + 3}
                  y={center - r + 3}
                  fill="rgba(255, 255, 255, 0.2)"
                  style={{ fontSize: svgSize > 300 ? '9px' : '7.5px' }}
                >
                  {(lvl * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}

          {/* Lead A Footprint Polygon */}
          <polygon
            points={coordsA.map((c) => `${c.x},${c.y}`).join(' ')}
            fill="rgba(99, 102, 241, 0.22)"
            stroke="#6366f1"
            strokeWidth={svgSize > 300 ? "3" : "2.2"}
            className="transition-all duration-500 ease-in-out"
          />
          {coordsA.map((c, i) => (
            <circle
              key={`a-dot-${i}`}
              cx={c.x}
              cy={c.y}
              r={svgSize > 300 ? "5" : "3.5"}
              fill="#818cf8"
              stroke="#6366f1"
              strokeWidth="1.2"
            />
          ))}

          {/* Lead B Footprint Polygon */}
          {leadB && coordsB.length > 0 && (
            <>
              <polygon
                points={coordsB.map((c) => `${c.x},${c.y}`).join(' ')}
                fill="rgba(16, 185, 129, 0.2)"
                stroke="#10b981"
                strokeWidth={svgSize > 300 ? "3" : "2.2"}
                className="transition-all duration-500 ease-in-out"
              />
              {coordsB.map((c, i) => (
                <circle
                  key={`b-dot-${i}`}
                  cx={c.x}
                  cy={c.y}
                  r={svgSize > 300 ? "5" : "3.5"}
                  fill="#34d399"
                  stroke="#10b981"
                  strokeWidth="1.2"
                />
              ))}
            </>
          )}

          {/* Outer Web Labels with Wide Interactive Hover Hitboxes */}
          {axes.map((axis, i) => {
            let labelX = center;
            let labelY = center;

            if (i === 0) labelY = center - svgMaxR - 10;
            else if (i === 1) labelX = center + svgMaxR + 10;
            else if (i === 2) labelY = center + svgMaxR + 10;
            else if (i === 3) labelX = center - svgMaxR - 10;

            const isHovered = hoveredAxis?.name === axis.name;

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
                <rect
                  x={rectX}
                  y={rectY}
                  width={rectWidth}
                  height={rectHeight}
                  fill="transparent"
                  className="cursor-help"
                />
                <text
                  x={labelX + axis.labelXOffset}
                  y={labelY + axis.labelYOffset}
                  fill={isHovered ? '#818cf8' : '#cbd5e1'}
                  textAnchor={axis.textAnchor}
                  className="select-none font-bold tracking-tight transition-all duration-150"
                  style={{ 
                    fontSize: svgSize > 300 ? '10px' : '9px',
                    textShadow: isHovered ? '0 0 6px rgba(99, 102, 241, 0.4)' : 'none',
                    transform: isHovered ? 'scale(1.03)' : 'scale(1.0)',
                    transformOrigin: `${labelX}px ${labelY}px`
                  }}
                >
                  {axis.name}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredAxis && (
          <div
            id={`mpo-axis-tooltip-${svgSize}`}
            className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-[270px] bg-slate-900/98 border border-indigo-500/40 p-2.5 rounded-lg text-[9.5px]/1.4 text-slate-350 shadow-xl pointer-events-none transition-all duration-200 z-50 backdrop-blur-md flex flex-col space-y-1 animate-fade-in"
          >
            <div className="flex items-center justify-between font-bold text-white border-b border-white/10 pb-1">
              <span className="text-indigo-400 font-mono tracking-tight">{hoveredAxis.name}</span>
              <span className="text-[8.5px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded font-mono font-black border border-indigo-500/40">
                Ideal: {hoveredAxis.range}
              </span>
            </div>
            <p className="leading-snug font-sans text-slate-400 pt-0.5">
              {hoveredAxis.desc}
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div id="mpo-analytical-radar" className="relative flex flex-col lg:flex-row items-center justify-around p-4 rounded-xl bg-slate-950/65 border border-white/5 shadow-inner gap-6 w-full animate-fade-in font-mono group/radar">
      {/* Absolute Expand Button */}
      <button 
        onClick={() => setIsModalOpen(true)}
        className="absolute top-2.5 right-2.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 p-1.5 rounded-lg transition-all cursor-pointer z-10 flex items-center space-x-1 border border-white/5 opacity-80 group-hover/radar:opacity-100 hover:scale-105"
        title="Click to expand diagnostics modal"
      >
        <Maximize2 size={12} />
        <span className="text-[8px] font-bold uppercase tracking-wider font-mono">Expand</span>
      </button>

      {/* Dynamic Render of Small Chart */}
      <div 
        onClick={() => setIsModalOpen(true)} 
        className="cursor-pointer hover:opacity-95 transition-opacity"
        title="Click to expand diagnostics modal"
      >
        {renderRadarSVG(size, maxR)}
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

      {/* Expanded Modal Layer */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0B0D12] border border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto flex flex-col shadow-2xl relative text-left" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-100 tracking-wider font-mono flex items-center space-x-2">
                  <Award size={16} className="text-indigo-400" />
                  <span>Advanced CNS MPO Footprint Diagnostics</span>
                </h3>
                <p className="text-[9.5px] text-slate-400 font-sans mt-0.5 leading-relaxed">
                  Deep multi-parameter evaluation mapped to human blood-brain barrier drug-likeness windows
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-white rounded-xl transition-all cursor-pointer border border-white/5"
              >
                <X size={16} />
              </button>
            </div>

            {/* Layout Grid */}
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              {/* Left Side: Large Interactive SVG Radar */}
              <div className="flex flex-col items-center space-y-4">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">
                  Comparative Footprint Envelope
                </span>
                {renderRadarSVG(380, 135)}
                <span className="text-[8px] text-slate-500 font-sans text-center leading-normal max-w-[320px]">
                  Hover over axis labels around the web to inspect CNS target optimization windows and evaluation criteria.
                </span>
              </div>

              {/* Right Side: Deep Parameter Breakdown Cards */}
              <div className="space-y-4">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none block">
                  CNS Parameter Metric Breakdown
                </span>

                {/* Grid for parameters */}
                <div className="grid grid-cols-1 gap-3 font-mono text-[9.5px]">
                  {/* Parameter 1: Kd Affinity */}
                  <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-white/[0.03] pb-1.5">
                      <span className="font-extrabold text-indigo-400 text-[10.5px]">Target Affinity (Kd)</span>
                      <span className="text-[8px] text-slate-500">Target Range: &lt; 10 nM</span>
                    </div>
                    <div className="space-y-1.5 z-10 relative">
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400">Lead A ({leadA.name}):</span>
                        <span className="font-bold">{getRawAffinity(leadA.metrics.kdScore)} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadA.metrics.kdScore.toFixed(2)}</span></span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadA.metrics.kdScore * 100}%` }} />
                      </div>

                      {leadB && (
                        <>
                          <div className="flex justify-between items-center text-slate-300 pt-1">
                            <span className="text-slate-400">Lead B ({leadB.name}):</span>
                            <span className="font-bold">{getRawAffinity(leadB.metrics.kdScore)} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadB.metrics.kdScore.toFixed(2)}</span></span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadB.metrics.kdScore * 100}%` }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Parameter 2: Molecular Mass */}
                  <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-white/[0.03] pb-1.5">
                      <span className="font-extrabold text-indigo-400 text-[10.5px]">Molecular Mass</span>
                      <span className="text-[8px] text-slate-500">Target Range: &lt; 1200 Da</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400">Lead A ({leadA.name}):</span>
                        <span className="font-bold">{massA.toFixed(1)} Da <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadA.metrics.massScore.toFixed(2)}</span></span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadA.metrics.massScore * 100}%` }} />
                      </div>

                      {leadB && (
                        <>
                          <div className="flex justify-between items-center text-slate-300 pt-1">
                            <span className="text-slate-400">Lead B ({leadB.name}):</span>
                            <span className="font-bold">{massB.toFixed(1)} Da <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadB.metrics.massScore.toFixed(2)}</span></span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadB.metrics.massScore * 100}%` }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Parameter 3: Net Charge */}
                  <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-white/[0.03] pb-1.5">
                      <span className="font-extrabold text-indigo-400 text-[10.5px]">Net Charge</span>
                      <span className="text-[8px] text-slate-500">Target Range: 0 to +2</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400">Lead A ({leadA.name}):</span>
                        <span className="font-bold">{chargeA > 0 ? `+${chargeA}` : chargeA} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadA.metrics.chargeScore.toFixed(2)}</span></span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadA.metrics.chargeScore * 100}%` }} />
                      </div>

                      {leadB && (
                        <>
                          <div className="flex justify-between items-center text-slate-300 pt-1">
                            <span className="text-slate-400">Lead B ({leadB.name}):</span>
                            <span className="font-bold">{chargeB > 0 ? `+${chargeB}` : chargeB} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadB.metrics.chargeScore.toFixed(2)}</span></span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadB.metrics.chargeScore * 100}%` }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Parameter 4: BBB Permeation */}
                  <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-white/[0.03] pb-1.5">
                      <span className="font-extrabold text-indigo-400 text-[10.5px]">BBB Permeation Rate</span>
                      <span className="text-[8px] text-slate-500">Target Range: &gt; 90%</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-slate-300">
                        <span className="text-slate-400">Lead A ({leadA.name}):</span>
                        <span className="font-bold">{getRawBBB(leadA.metrics.bbbScore)} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadA.metrics.bbbScore.toFixed(2)}</span></span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadA.metrics.bbbScore * 100}%` }} />
                      </div>

                      {leadB && (
                        <>
                          <div className="flex justify-between items-center text-slate-300 pt-1">
                            <span className="text-slate-400">Lead B ({leadB.name}):</span>
                            <span className="font-bold">{getRawBBB(leadB.metrics.bbbScore)} <span className="bg-white/5 px-1 rounded text-slate-500 text-[8px] ml-1">{leadB.metrics.bbbScore.toFixed(2)}</span></span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${leadB.metrics.bbbScore * 100}%` }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Analytical advice footer inside modal */}
                <div className="bg-slate-900/40 p-3 text-left border border-white/5 font-mono text-[9px] leading-relaxed text-slate-450 flex items-start space-x-2 rounded-xl">
                  <Info size={13} className="text-indigo-400 mt-0.5 shrink-0 animate-pulse" />
                  <span>
                    Composite scores summarize overall drug success chance. Lower molecular weight peptides that sustain near-neutral status are preferentially favored for central drug discovery pipelines, preventing prompt renal clearance or off-target trapping.
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-900/40 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 text-[10px]">
              <div className="flex items-center space-x-2 text-slate-400 font-sans">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping inline-block" />
                <span>Computed Model: AuraPeptide-Quantum MPO Inference v4.2</span>
              </div>
              <div className="flex space-x-3">
                {leadB && (
                  <div className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 rounded-lg text-[9px] font-bold">
                    WINNER: {leadA.metrics.cumulativeScore > leadB.metrics.cumulativeScore ? leadA.name : leadA.metrics.cumulativeScore < leadB.metrics.cumulativeScore ? leadB.name : 'Tie Session'} (Highest score)
                  </div>
                )}
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold transition-all cursor-pointer border border-white/5"
                >
                  Close Diagnostics
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

