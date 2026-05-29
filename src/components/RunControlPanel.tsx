import React from 'react';
import { PipelineParams, PipelineStage } from '../types';
import { Play, RotateCcw, AlertCircle, ChevronRight, LayoutList } from 'lucide-react';

interface RunControlPanelProps {
  params: PipelineParams;
  stage: PipelineStage;
  activeCount: number;
  totalInitial: number;
  survivedAffinity: number;
  survivedBBB: number;
  onChangeParams: (params: Partial<PipelineParams>) => void;
  onRunPipeline: () => void;
  onRunStep: () => void;
  onReset: () => void;
  isSimulating: boolean;
}

const RECEPTORS = [
  { name: 'TrkB Receptor (BDNF Pathway)', mechanism: 'Promotes Neuroplasticity, Synaptic Repair, & Antidepressant Effects' },
  { name: 'TrkA Receptor (NGF Pathway)', mechanism: 'Protects Sensory Neurons & Prevents Diabetic Neuropathies' },
  { name: 'Amyloid Beta (Aβ) Oligomer Inhibitor', mechanism: 'Inhibits Neurotoxic Aggregates in Alzheimer\'s Disease' },
  { name: 'α-Synuclein Mutation Site Blocker', mechanism: 'Suppresses Lewy Body Formation in Parkinson\'s Disease' },
  { name: 'Huntingtin (HTT) PolyG Binding site', mechanism: 'Halts Mutant HTT Accumulation in Huntington\'s Pathogenesis' },
  { name: 'ErbB4 Receptor (Neuregulin Cleft)', mechanism: 'Enhances Schizophrenia-associated Synaptic Plasticity' },
];

const VEHICLES = [
  { id: 'TAT' as const, name: 'TAT Cell-Penetrating Peptide', desc: 'Direct cell membrane translocation via adsorptive transcytosis.' },
  { id: 'RVG' as const, name: 'RVG Rabies Peptide Vector', desc: 'Acetylcholine receptor (nAChR) targeted retrograde transcytosis.' },
  { id: 'TfR' as const, name: 'TfR-B Transferrin Binder', desc: 'Receptor-mediated endocytosis hijacking transferrin paths.' },
  { id: 'ANG' as const, name: 'Angiopep-2 LRP1 Binder', desc: 'Receptor-mediated transcytosis targeting lipoprotein receptors.' },
  { id: 'None' as const, name: 'Unconjugated Peptide (Control)', desc: 'No targeting vector. Relies purely on passive translocation.' },
];

export const RunControlPanel: React.FC<RunControlPanelProps> = ({
  params,
  stage,
  activeCount,
  totalInitial,
  survivedAffinity,
  survivedBBB,
  onChangeParams,
  onRunPipeline,
  onRunStep,
  onReset,
  isSimulating,
}) => {
  return (
    <div className="bg-[#0D0F12] rounded-xl border border-white/5 p-6 flex flex-col space-y-6" id="run-control-panel">
      
      {/* Target Receptor Selector */}
      <div className="flex flex-col space-y-2">
        <label className="text-[10px] font-mono tracking-wider text-slate-400 font-semibold uppercase">
          1. TARGET MOLECULAR PATHWAY
        </label>
        <select
          value={params.targetReceptor}
          onChange={(e) => onChangeParams({ targetReceptor: e.target.value })}
          disabled={stage !== 'idle'}
          className="bg-[#0A0B0E] text-slate-100 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-50 transition-colors"
          id="receptor-select"
        >
          {RECEPTORS.map(r => (
            <option key={r.name} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="text-[10px] font-mono text-emerald-450 bg-emerald-950/20 px-2.5 py-1 rounded border border-emerald-900/30" id="mechanism-display">
          🧬 ACTION: {RECEPTORS.find(r => r.name === params.targetReceptor)?.mechanism || 'Broad computational binding modeling'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sliders panel */}
        <div className="flex flex-col space-y-4">
          <label className="text-[10px] font-mono tracking-wider text-slate-400 font-semibold uppercase">
            2. PIPELINE SELECTION METRICS
          </label>
          
          {/* Initial count */}
          <div className="flex flex-col space-y-1.5 bg-[#0A0B0E]/60 px-3 py-2.5 rounded-lg border border-white/5" id="slider-library-size">
            <div className="flex justify-between text-xs font-mono text-slate-300">
              <span>Candidate Library Size</span>
              <span className="text-emerald-400 font-semibold">{params.initialCount} chains</span>
            </div>
            <input
              type="range"
              min={20}
              max={250}
              step={10}
              value={params.initialCount}
              onChange={(e) => onChangeParams({ initialCount: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-white/5 rounded-lg appearance-none cursor-pointer accent-emerald-500 disabled:opacity-40"
            />
            <span className="text-[9px] font-mono text-slate-500 font-normal">Number of generative sequences to design initially.</span>
          </div>

          {/* Kd threshold */}
          <div className="flex flex-col space-y-1.5 bg-[#0A0B0E]/60 px-3 py-2.5 rounded-lg border border-white/5" id="slider-kd-threshold">
            <div className="flex justify-between text-xs font-mono text-slate-300">
              <span className="flex items-center space-x-1.5">
                <span>AlphaFold binding affinity cutoff</span>
                <span className="group relative cursor-help text-slate-500 hover:text-slate-300">
                  <AlertCircle size={12} />
                  <span className="absolute bottom-4 left-0 w-48 bg-[#0F1115] text-slate-300 text-[9px] p-2 rounded-lg border border-white/10 shadow-xl hidden group-hover:block z-25 font-sans leading-relaxed pointer-events-none">
                    Kd (equilibrium dissociation constant): lower is better. Less than 50nM suggests high affinity binding.
                  </span>
                </span>
              </span>
              <span className="text-emerald-400 font-semibold">&lt; {params.kdThreshold} nM</span>
            </div>
            <input
              type="range"
              min={10}
              max={150}
              step={5}
              value={params.kdThreshold}
              onChange={(e) => onChangeParams({ kdThreshold: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-white/5 rounded-lg appearance-none cursor-pointer accent-emerald-500 disabled:opacity-40"
            />
            <span className="text-[9px] font-mono text-slate-500 font-normal">Only structural candidates exceeding this affinity pass to modification.</span>
          </div>

          {/* BBB translocation rate threshold */}
          <div className="flex flex-col space-y-1.5 bg-[#0A0B0E]/60 px-3 py-2.5 rounded-lg border border-white/5" id="slider-bbb-threshold">
            <div className="flex justify-between text-xs font-mono text-slate-300">
              <span className="flex items-center space-x-1.5">
                <span>BBB Translocation threshold</span>
                <span className="group relative cursor-help text-slate-500 hover:text-slate-300">
                  <AlertCircle size={12} />
                  <span className="absolute bottom-4 left-0 w-48 bg-[#0F1115] text-slate-300 text-[9px] p-2 rounded-lg border border-white/10 shadow-xl hidden group-hover:block z-25 font-sans leading-relaxed pointer-events-none">
                    The required efficiency percentage of translocating the capillary tissue barrier on chip.
                  </span>
                </span>
              </span>
              <span className="text-amber-500 font-semibold">&gt; {params.bbbThreshold}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={params.bbbThreshold}
              onChange={(e) => onChangeParams({ bbbThreshold: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-white/5 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-40"
            />
            <span className="text-[9px] font-mono text-slate-500 font-normal font-normal">Minimal translocation efficiency on the Microfluidics barrier.</span>
          </div>

        </div>

        {/* Vehicle Selection list */}
        <div className="flex flex-col space-y-3">
          <label className="text-[10px] font-mono tracking-wider text-slate-400 font-semibold uppercase">
            3. MOLECULAR MODIFICATION VECTOR
          </label>
          <div className="flex flex-col space-y-2 max-h-[196px] overflow-y-auto pr-1">
            {VEHICLES.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={stage !== 'idle'}
                onClick={() => onChangeParams({ vehicleType: v.id })}
                className={`flex flex-col text-left p-2.5 rounded-lg border transition-all text-xs font-sans ${
                  params.vehicleType === v.id
                    ? 'bg-emerald-950/20 border-emerald-500/80 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.05)]'
                    : 'bg-[#0A0B0E]/60 border-white/5 hover:border-white/10 text-slate-305'
                } disabled:opacity-50 cursor-pointer`}
                id={`vector-btn-${v.id}`}
              >
                <div className="flex items-center space-x-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${params.vehicleType === v.id ? 'bg-emerald-500 animate-pulse shadow-[0_0_6px_#10b981]' : 'bg-slate-600'}`}></span>
                  <span className="font-semibold font-mono text-white">{v.name}</span>
                </div>
                <span className="text-[9px] font-mono text-slate-400 leading-normal mt-1">{v.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Control Actions Panel */}
      <div className="border-t border-white/5 pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        
        {/* Progress Tracker metrics */}
        <div className="flex items-center space-x-4 bg-[#0A0B0E] border border-white/10 px-4 py-2.5 rounded-lg" id="control-metrics-progress">
          <div className="flex flex-col">
            <span className="text-[8px] font-mono text-slate-500 leading-none uppercase">Generative</span>
            <span className="text-white font-mono font-bold mt-1 text-sm">{stage === 'idle' ? '-' : totalInitial}</span>
          </div>
          <ChevronRight size={14} className="text-slate-600 animate-pulse" />
          <div className="flex flex-col">
            <span className="text-[8px] font-mono text-slate-500 leading-none uppercase">Fold Passed</span>
            <span className="text-emerald-400 font-mono font-bold mt-1 text-sm">{stage === 'idle' ? '-' : survivedAffinity}</span>
          </div>
          <ChevronRight size={14} className="text-slate-600 animate-pulse" />
          <div className="flex flex-col">
            <span className="text-[8px] font-mono text-slate-500 leading-none uppercase">BBB Passed</span>
            <span className="text-amber-500 font-mono font-bold mt-1 text-sm">{stage === 'idle' ? '-' : survivedBBB}</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center space-x-3 self-end sm:self-auto">
          {stage !== 'idle' && (
            <button
              onClick={onReset}
              className="bg-white/5 hover:bg-white/10 text-slate-300 p-2.5 rounded-lg border border-white/15 transition-colors cursor-pointer"
              title="Reset Lab"
              id="reset-lab-btn"
            >
              <RotateCcw size={16} />
            </button>
          )}

          {stage !== 'completed' && !isSimulating && (
            <button
              onClick={onRunStep}
              className="flex items-center space-x-2 bg-emerald-900/10 hover:bg-emerald-900/20 text-emerald-400 border border-emerald-500/40 px-4 py-2.5 rounded-lg text-xs font-mono font-semibold tracking-wide transition-colors cursor-pointer"
              id="step-step-btn"
            >
              <LayoutList size={14} />
              <span>{stage === 'idle' ? 'START STEP-BY-STEP' : 'ADVANCE NEXT STEP'}</span>
            </button>
          )}

          {stage === 'idle' && (
            <button
              onClick={onRunPipeline}
              className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/10 px-5 py-2.5 rounded-lg text-xs font-mono font-semibold tracking-wide border border-emerald-500 transition-all cursor-pointer"
              id="execute-pipeline-btn"
            >
              <Play size={14} fill="white" />
              <span>EXECUTE COMPLETE PIPELINE</span>
            </button>
          )}

          {isSimulating && (
            <div className="flex items-center space-x-2.5 bg-[#0A0B0E]/80 px-4 py-2 rounded-lg border border-white/10" id="simulating-indicator">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shadow-[0_0_6px_#10b981]"></span>
              <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest animate-pulse font-bold">
                SIMULATING BIO_PATHS...
              </span>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
