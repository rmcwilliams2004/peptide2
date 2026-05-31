import React, { useState, useEffect } from 'react';
import { PeptideCandidate } from '../types';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { Activity, Settings2 } from 'lucide-react';

interface PatientSimulationProps {
  candidate: PeptideCandidate | null;
}

export const PatientSimulation: React.FC<PatientSimulationProps> = ({ candidate }) => {
  const [dose, setDose] = useState(15);
  const [frequency, setFrequency] = useState(24);
  const [cohortSize, setCohortSize] = useState(100);
  
  const [timeline, setTimeline] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({ cmax: 0, tmax: 0, bioavailability: 0, therapeuticIndex: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!candidate) return;
    setLoading(true);
    
    fetch('/api/simulation/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        length: candidate.sequence.length, 
        hydrophobicity: candidate.hydrophobicity, 
        mass: candidate.mass, 
        dose 
      })
    })
      .then(res => res.json())
      .then(data => {
        setTimeline(data.timeline);
        setMetrics(data.metrics);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [candidate, dose]);

  if (!candidate) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400 font-mono text-sm border-t border-slate-200">
        Select a valid candidate to view patient simulation.
      </div>
    );
  }

  return (
    <div className="flex h-full bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* Sidebar: Dosing Regimen Settings */}
      <div className="w-64 bg-white border-r border-slate-200 p-4 shrink-0 flex flex-col space-y-6 overflow-y-auto hidden sm:flex">
        <div className="flex items-center gap-2 mb-2 text-slate-800 pb-2 border-b border-slate-100">
          <Settings2 size={16} className="text-indigo-500" />
          <h3 className="font-semibold font-mono tracking-tight text-[11px] uppercase">Dosing Regimen Settings</h3>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <span>Admin Dose</span>
              <span className="text-slate-800">{dose} mg</span>
            </div>
            <input
              type="range" min={1} max={50} value={dose}
              onChange={(e) => setDose(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          <div className="flex flex-col space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <span>Frequency</span>
              <span className="text-slate-800">Q{frequency}H</span>
            </div>
            <input
              type="range" min={4} max={48} step={4} value={frequency}
              onChange={(e) => setFrequency(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          <div className="flex flex-col space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <span>Cohort Base</span>
              <span className="text-slate-800">N={cohortSize}</span>
            </div>
            <input
              type="range" min={10} max={500} step={10} value={cohortSize}
              onChange={(e) => setCohortSize(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>

        {/* Metric Grid */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold mb-2">Simulation Scorecard</h4>
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
            <span className="text-[10px] text-slate-500 font-mono">Cmax (µg/L)</span>
            <span className="text-xs font-bold text-slate-800 font-mono">{metrics.cmax}</span>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
            <span className="text-[10px] text-slate-500 font-mono">Tmax (hr)</span>
            <span className="text-xs font-bold text-slate-800 font-mono">{metrics.tmax}</span>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
            <span className="text-[10px] text-slate-500 font-mono">Bioavailability</span>
            <span className="text-xs font-bold text-emerald-600 font-mono">{metrics.bioavailability}%</span>
          </div>
          <div className="bg-slate-800 p-2.5 rounded-lg border border-slate-700 flex justify-between items-center shadow-inner">
            <span className="text-[10px] text-slate-400 font-mono">Target Index</span>
            <span className="text-xs font-bold text-sky-400 font-mono">{metrics.therapeuticIndex}</span>
          </div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="flex-1 p-5 flex flex-col min-w-0">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <div className="bg-indigo-100 p-2 rounded-lg text-indigo-700 border border-indigo-200">
            <Activity size={18} />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 font-mono tracking-tight text-sm uppercase">In Silico Pharmacokinetics (48h)</h3>
            <p className="text-[10px] text-slate-500 font-sans">Digital Twin Core: Multispatial compartment distribution</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex-1 flex flex-col shadow-sm min-h-[300px]">
          {loading ? (
             <div className="flex items-center justify-center h-full text-slate-500 font-mono text-sm">Simulating pharmacokinetics...</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeline} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis 
                  dataKey="hour" 
                  tick={{ fontSize: 10, fill: '#64748b' }} 
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  label={{ value: 'Time (Hours)', position: 'insideBottomRight', offset: -10, fill: '#64748b', fontSize: 10 }}
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: '#64748b' }} 
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  label={{ value: 'Concentration (µg/L)', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 10 }}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', shadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }}
                  labelStyle={{ fontSize: 10, color: '#64748b', marginBottom: 4 }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: '10px' }} />
                
                <Line type="monotone" dataKey="plasma" name="Central Plasma" stroke="#475569" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="liver" name="Liver Clearance" stroke="#d97706" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="cns" name="CNS Tissue" stroke="#0d9488" strokeWidth={2.5} strokeDasharray="5 5" dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

    </div>
  );
};
