import React, { useState, useEffect } from 'react';
import { Download, Dna, Database, Terminal } from 'lucide-react';
import { PeptideCandidate } from '../types';

interface GenomicValidationProps {
  candidate: PeptideCandidate | null;
}

interface GuideRNA {
  id: string;
  spacer: string;
  pam: string;
  casperScore: number;
  offTargets: number;
  endonuclease: string;
  location: string;
}

export const GenomicValidation: React.FC<GenomicValidationProps> = ({ candidate }) => {
  const [guides, setGuides] = useState<GuideRNA[]>([]);
  const [loading, setLoading] = useState(false);
  const [algoInfo, setAlgoInfo] = useState("");

  useEffect(() => {
    if (!candidate) return;
    setLoading(true);
    fetch('/api/crispr/design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetGene: candidate.id || 'target' })
    })
      .then(res => res.json())
      .then(data => {
        setGuides(data.guides);
        setAlgoInfo(data.algorithm);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [candidate]);

  const handleExport = () => {
    if (guides.length === 0) return;
    const csvContent = "data:text/csv;charset=utf-8," + 
      "ID,Spacer Sequence,PAM,CASPER Score,Off-Targets,Endonuclease,Location\n" +
      guides.map(g => `${g.id},${g.spacer},${g.pam},${g.casperScore},${g.offTargets},${g.endonuclease},${g.location}`).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `casper_guides_${candidate?.id || 'export'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!candidate) {
    return (
      <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-[#0A0B0E]/20 font-sans text-left">
        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 font-mono text-sm border-t border-white/5 opacity-50">
          <Dna size={24} className="mb-2" />
          Select a valid candidate to view Genomic Targets
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-[#0A0B0E]/20 font-sans text-left">
      <div className="bg-[#121419] p-5 rounded-lg border border-sky-500/20 shadow-xl relative overflow-hidden shrink-0">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div className="flex items-center space-x-3">
            <div className="bg-sky-950/40 p-2 rounded-lg border border-sky-900/40 text-sky-400">
              <Dna size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-200 font-mono tracking-tight text-sm uppercase flex items-center gap-2">
                CASPER Engine
                <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.5 rounded text-[8px]">ACTIVE</span>
              </h3>
              <p className="text-[10px] text-slate-400 font-mono italic">
                {algoInfo || "Mendoza & Trinh (2018) Scoring Algorithm"}
              </p>
            </div>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 text-slate-300 rounded font-mono text-[9px] hover:bg-white/10 transition-colors uppercase tracking-wider"
          >
            <Download size={12} className="text-sky-400" />
            Export Targets
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
           <div className="bg-[#0A0B0E] rounded p-2.5 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] text-slate-500 font-mono uppercase">Targeting Node</span>
              <span className="text-sm font-bold text-slate-300 font-sans mt-0.5">{candidate.id}</span>
           </div>
           <div className="bg-[#0A0B0E] rounded p-2.5 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] text-slate-500 font-mono uppercase">Library Size</span>
              <span className="text-sm font-bold text-sky-400 font-sans mt-0.5">{guides.length} sgRNAs</span>
           </div>
           <div className="bg-[#0A0B0E] rounded p-2.5 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] text-slate-500 font-mono uppercase">Reference DB</span>
              <span className="text-sm font-bold text-slate-300 font-sans mt-0.5 flex items-center gap-1.5">
                <Database size={10} className="text-slate-500" /> Ensembl Release 110
              </span>
           </div>
        </div>
      </div>

      <div className="flex-1 bg-[#121419] border border-white/5 rounded-lg overflow-hidden flex flex-col">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 font-mono text-xs">
            <Terminal size={18} className="animate-pulse mb-3 opacity-50" />
            INITIALIZING CASPER ENGINE...
          </div>
        ) : (
          <div className="overflow-x-auto flex-1 h-full min-h-[300px]">
            <table className="w-full text-left text-xs font-mono whitespace-nowrap">
              <thead className="bg-[#0A0B0E] text-slate-500 border-b border-white/5 uppercase tracking-widest text-[9px] sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 font-semibold">Guide ID</th>
                  <th className="px-4 py-3 font-semibold">Spacer (5' → 3')</th>
                  <th className="px-4 py-3 font-semibold text-center">PAM</th>
                  <th className="px-4 py-3 font-semibold text-right">CASPER Score</th>
                  <th className="px-4 py-3 font-semibold text-center">Off-Target</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {guides.map(g => (
                  <tr key={g.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="px-4 py-3 font-bold text-slate-300">{g.id}</td>
                    <td className="px-4 py-3 text-sky-400 tracking-widest">
                       {g.spacer.substring(0, 5)}<span className="text-slate-600">-</span>
                       {g.spacer.substring(5, 10)}<span className="text-slate-600">-</span>
                       {g.spacer.substring(10, 15)}<span className="text-slate-600">-</span>
                       {g.spacer.substring(15, 20)}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-400 font-bold">{g.pam}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${g.casperScore > 80 ? 'bg-sky-500/20 text-sky-400' : 'bg-slate-800 text-slate-400'}`}>
                        {g.casperScore.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold">
                      {g.offTargets > 2 ? (
                        <span className="text-rose-400">{g.offTargets} alerts</span>
                      ) : (
                        <span className="text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">{g.offTargets}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-[10px]">{g.location} ({g.endonuclease})</td>
                  </tr>
                ))}
                {guides.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-600 italic font-sans text-sm">No valid sgRNA targets found in locus window.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

