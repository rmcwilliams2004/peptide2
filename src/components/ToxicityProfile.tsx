import React, { useState, useMemo } from 'react';
import { PeptideCandidate } from '../types';
import { 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  ReferenceLine,
  Cell
} from 'recharts';
import { Activity, ShieldCheck } from 'lucide-react';

interface ToxicityProfileProps {
  candidates: PeptideCandidate[];
}

export const ToxicityProfile: React.FC<ToxicityProfileProps> = ({ candidates }) => {
  const [minEfficacy, setMinEfficacy] = useState(70);
  const [minLd50, setMinLd50] = useState(500);

  // Compute the scatter data, including a pseudo-LD50 based on biophysics
  const data = useMemo(() => {
    return candidates
      .filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null && c.in_vivo_efficacy > 0)
      .map(c => {
        // Highly charged and highly hydrophobic peptides are generally more toxic (lower LD50)
        // Baseline 1000 mg/kg, subtract penalties for extreme charge and GRAVY scores
        const chargePenalty = Math.abs(c.charge) * 85;
        const hydrophobicityPenalty = Math.max(0, c.hydrophobicity) * 400;
        const simulatedLd50 = Math.max(20, Math.round(1000 - chargePenalty - hydrophobicityPenalty));
        
        const efficacy = c.in_vivo_efficacy as number;
        const isSafe = efficacy >= minEfficacy && simulatedLd50 >= minLd50;

        return {
          id: c.id,
          name: c.sequence,
          charge: c.charge,
          hydrophobicity: c.hydrophobicity.toFixed(2),
          efficacy,
          ld50: simulatedLd50,
          isSafe
        };
      });
  }, [candidates, minEfficacy, minLd50]);

  const safeCandidates = data.filter(d => d.isSafe);

  return (
    <div className="flex flex-col space-y-4 font-sans h-full min-h-0 bg-[#0A0B0E]/20 p-5 overflow-y-auto">
      
      {/* Controls Header */}
      <div className="bg-[#121419] p-4 rounded-xl border border-white/5 shadow-sm flex flex-col xl:flex-row items-center justify-between gap-4 shrink-0">
        <div className="flex items-center space-x-3 text-left w-full xl:w-auto">
          <div className="bg-rose-500/10 p-2 rounded-lg border border-rose-500/20 text-rose-400">
            <Activity size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200 tracking-tight font-mono">Therapeutic Window Matrix</h3>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5 leading-relaxed">
              Filter candidates balancing in vivo efficacy against membrane-disruptive toxicity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 w-full xl:w-auto bg-[#0A0B0E] p-3 rounded-lg border border-white/5">
          <div className="flex flex-col w-32 space-y-1">
            <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Min Efficacy</span>
              <span className="text-emerald-400">{minEfficacy}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={minEfficacy}
              onChange={(e) => setMinEfficacy(parseInt(e.target.value))}
              className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
          </div>
          <div className="w-px h-8 bg-white/10 hidden sm:block"></div>
          <div className="flex flex-col w-32 space-y-1">
            <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Safe LD50 limit</span>
              <span className="text-sky-400">{minLd50} mg/kg</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              step={50}
              value={minLd50}
              onChange={(e) => setMinLd50(parseInt(e.target.value))}
              className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Scatter Chart */}
      <div className="bg-[#0A0B0E] border border-white/5 rounded-xl p-4 flex-1 min-h-[300px] flex flex-col text-left">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
            Efficacy vs. Toxicity Projection
          </span>
          <span className="text-[9px] font-mono bg-white/5 text-slate-500 px-2 py-0.5 rounded">
            Optimal Quadrant: Top Right
          </span>
        </div>
        
        {data.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-[11px] font-mono text-slate-500 border border-dashed border-white/5 rounded-lg">
            Run the microfluidics simulation to generate efficacy data to populate the toxicity matrix.
          </div>
        ) : (
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  type="number" 
                  dataKey="ld50" 
                  name="LD50" 
                  domain={[0, 1000]} 
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                  label={{ value: 'Predicted LD50 (mg/kg) → Safer', position: 'insideBottom', offset: -10, fill: '#64748b', fontSize: 10 }}
                />
                <YAxis 
                  type="number" 
                  dataKey="efficacy" 
                  name="Efficacy" 
                  domain={[0, 100]} 
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                  label={{ value: 'In Vivo Efficacy (%)', angle: -90, position: 'insideLeft', offset: 15, fill: '#64748b', fontSize: 10 }}
                />
                <RechartsTooltip 
                  cursor={{ strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.1)' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#121419] border border-white/10 p-3 rounded-lg shadow-xl text-left font-mono z-50 relative">
                          <p className="text-xs font-bold text-white mb-1 border-b border-white/10 pb-1">{d.name}</p>
                          <p className="text-[10px] text-emerald-400 mt-1">Efficacy: {d.efficacy.toFixed(1)}%</p>
                          <p className="text-[10px] text-rose-400">LD50: {d.ld50} mg/kg</p>
                          <p className="text-[10px] text-slate-400 mt-1">Charge: {d.charge > 0 ? `+${d.charge}` : d.charge}</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                
                {/* Safety Threshold Lines */}
                <ReferenceLine x={minLd50} stroke="#38bdf8" strokeDasharray="3 3" opacity={0.5} />
                <ReferenceLine y={minEfficacy} stroke="#10b981" strokeDasharray="3 3" opacity={0.5} />
                
                <Scatter name="Candidates" data={data}>
                  {data.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.isSafe ? '#10b981' : '#ef4444'} 
                      opacity={entry.isSafe ? 0.9 : 0.4}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Safe Candidates Table */}
      <div className="bg-[#0A0B0E] border border-white/5 rounded-xl p-4 overflow-hidden flex flex-col shrink-0 min-h-[200px]">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <span className="text-[10px] font-mono font-bold text-slate-300 uppercase tracking-widest flex items-center gap-1.5 hover:text-white transition-colors cursor-default">
            <ShieldCheck size={14} className="text-emerald-500" />
            Cleared Optimal Leads ({safeCandidates.length})
          </span>
        </div>
        <div className="overflow-y-auto custom-scrollbar pr-2 h-full flex-1">
          <table className="w-full text-left font-mono text-[9px]">
            <thead className="text-slate-500 sticky top-0 bg-[#0A0B0E] shadow-[0_4px_4px_-4px_rgba(0,0,0,0.5)] z-10">
              <tr>
                <th className="pb-2 font-semibold border-b border-white/5 text-slate-400">Sequence</th>
                <th className="pb-2 font-semibold text-center border-b border-white/5 text-slate-400">Charge</th>
                <th className="pb-2 font-semibold text-center border-b border-white/5 text-slate-400">Gravy Score</th>
                <th className="pb-2 font-semibold text-right text-emerald-400 border-b border-white/5">Efficacy</th>
                <th className="pb-2 font-semibold text-right text-sky-400 border-b border-white/5">LD50 (mg/kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {safeCandidates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-600 italic font-sans text-xs">No candidate matches current high-throughput screening safety profile limits.</td>
                </tr>
              ) : (
                safeCandidates.map((c, i) => (
                  <tr key={i} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-2 font-bold text-slate-200">{c.name}</td>
                    <td className="py-2 text-center text-slate-400">{c.charge > 0 ? `+${c.charge}` : c.charge}</td>
                    <td className="py-2 text-center text-slate-400">{c.hydrophobicity}</td>
                    <td className="py-2 text-right text-emerald-400 font-bold group-hover:text-emerald-300">{c.efficacy.toFixed(1)}%</td>
                    <td className="py-2 text-right text-sky-400 font-bold">{c.ld50}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
