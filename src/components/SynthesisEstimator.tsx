import React, { useMemo, useState } from 'react';
import { PeptideCandidate } from '../types';
import { Beaker, AlertTriangle, ShieldAlert } from 'lucide-react';

interface SynthesisEstimatorProps {
  candidate: PeptideCandidate | null;
}

export const SynthesisEstimator: React.FC<SynthesisEstimatorProps> = ({ candidate }) => {
  const [quantity, setQuantity] = useState<number>(10);
  const [purity, setPurity] = useState<number>(95);

  const evaluation = useMemo(() => {
    if (!candidate) return null;
    
    const seq = candidate.sequence;
    let sdsBase = 1.0;
    const hazards: { type: 'warning' | 'error', message: string }[] = [];

    // Length factor
    if (seq.length > 15) sdsBase += 0.5;
    if (seq.length > 30) sdsBase += 1.0;

    // Consecutive Beta-branched residues (V, I, T)
    if (/[VIT]{3,}/.test(seq)) {
      hazards.push({ type: 'warning', message: 'Steric Hindrance Alert: Consecutive β-branched residues detected' });
      sdsBase += 0.8;
    }

    // High Aggregation Risk (hydrophobic runs)
    if (/[AILMFVW]{5,}/.test(seq)) {
      hazards.push({ type: 'error', message: 'High Aggregation Risk: Prolonged hydrophobic sequence' });
      sdsBase += 1.2;
    }

    // Difficult residues
    const difficultCount = (seq.match(/[CMW]/g) || []).length;
    sdsBase += (difficultCount * 0.1);

    const sds = Math.min(5.0, Math.max(1.0, sdsBase));

    // Pricing Model
    const baseCouplingFee = seq.length * 15;
    
    let purityMultiplier = 1;
    if (purity >= 98) purityMultiplier = 2.5;
    else if (purity >= 95) purityMultiplier = 1.5;

    const purSurcharge = baseCouplingFee * (sds / 2) * purityMultiplier;
    
    // Scale by quantity (mg) logarithmically
    const yieldFactor = Math.max(1, Math.log10(quantity) + 0.5);
    
    const totalEstimatedCost = (baseCouplingFee + purSurcharge) * yieldFactor;
    
    let turnaround = 2; // weeks
    if (sds > 3.0) turnaround += 1;
    if (sds > 4.0) turnaround += 1.5;
    if (purity >= 98) turnaround += 1;

    return { sds, hazards, baseCouplingFee, purSurcharge, totalEstimatedCost, turnaround };
  }, [candidate, quantity, purity]);

  if (!candidate || !evaluation) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400 font-mono text-sm border-t border-slate-200">
        Select a valid candidate to estimate synthesis complexity.
      </div>
    );
  }

  const { sds, hazards, baseCouplingFee, purSurcharge, totalEstimatedCost, turnaround } = evaluation;

  return (
    <div className="flex flex-col h-full bg-slate-50 text-slate-800 p-5 font-sans overflow-y-auto">
      
      <div className="flex items-center gap-3 mb-6 shrink-0">
        <div className="bg-emerald-100 p-2 rounded-lg text-emerald-700 border border-emerald-200">
          <Beaker size={18} />
        </div>
        <div>
          <h3 className="font-semibold text-slate-800 font-mono tracking-tight text-sm uppercase">Synthesis Complexity Estimator</h3>
          <p className="text-[10px] text-slate-500 font-sans">Commercial scale SPPS feasibility and cost projection.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* SDS Score */}
        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm flex flex-col items-center justify-center">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold mb-2">Difficulty (SDS)</span>
          <div className="text-4xl font-black font-mono tracking-tighter" style={{ color: sds > 3.5 ? '#ef4444' : sds > 2.5 ? '#f59e0b' : '#10b981' }}>
            {sds.toFixed(1)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">Scale 1.0 - 5.0</span>
        </div>

        {/* Settings */}
        <div className="md:col-span-2 bg-white border border-slate-200 p-4 rounded-xl shadow-sm flex flex-col sm:flex-row gap-6 items-center">
          <div className="flex-1 w-full space-y-2">
            <span className="text-[10px] font-mono text-slate-500 uppercase font-bold">Target Quantity</span>
            <select 
              value={quantity} onChange={e => setQuantity(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-mono font-medium outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="1">1 mg (Research)</option>
              <option value="5">5 mg</option>
              <option value="10">10 mg</option>
              <option value="50">50 mg (Pre-Clinical)</option>
            </select>
          </div>
          <div className="flex-1 w-full space-y-2">
            <span className="text-[10px] font-mono text-slate-500 uppercase font-bold">Target Purity</span>
            <select 
              value={purity} onChange={e => setPurity(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-mono font-medium outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="85">&gt;85% (Crude Screening)</option>
              <option value="95">&gt;95% (In Vitro)</option>
              <option value="98">&gt;98% (In Vivo High-Pur)</option>
            </select>
          </div>
        </div>
      </div>

      {hazards.length > 0 && (
        <div className="mb-6 space-y-2">
          {hazards.map((h, i) => (
            <div key={i} className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-mono font-semibold ${h.type === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
              {h.type === 'error' ? <ShieldAlert size={14} /> : <AlertTriangle size={14} />}
              {h.message}
            </div>
          ))}
        </div>
      )}

      {/* Cost Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex-1">
        <div className="p-3 bg-slate-100 border-b border-slate-200">
           <span className="text-[10px] font-mono font-bold text-slate-600 uppercase tracking-widest">Commercial Cost Ledger</span>
        </div>
        <table className="w-full text-left font-mono text-xs">
          <tbody className="divide-y divide-slate-100">
            <tr className="flex">
              <td className="p-3 w-1/2 text-slate-500">Base Coupling Fee</td>
              <td className="p-3 w-1/2 text-right text-slate-700 font-bold">${baseCouplingFee.toFixed(2)}</td>
            </tr>
            <tr className="flex">
              <td className="p-3 w-1/2 text-slate-500">Purification Surcharge</td>
              <td className="p-3 w-1/2 text-right text-rose-500 font-bold">+ ${purSurcharge.toFixed(2)}</td>
            </tr>
            <tr className="flex bg-slate-50">
              <td className="p-3 w-1/2 font-bold text-slate-700 text-sm">Total Estimated USD</td>
              <td className="p-3 w-1/2 text-right font-black text-slate-900 text-sm">${totalEstimatedCost.toFixed(2)}</td>
            </tr>
            <tr className="flex border-t-2 border-slate-200">
              <td className="p-3 w-1/2 text-slate-500 text-[10px] uppercase font-bold tracking-wider">Estimated Turnaround</td>
              <td className="p-3 w-1/2 text-right text-indigo-600 font-bold text-sm">{turnaround.toFixed(1)} Weeks</td>
            </tr>
          </tbody>
        </table>
      </div>

    </div>
  );
};
