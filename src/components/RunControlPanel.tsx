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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col space-y-6" id="run-control-panel">
      
      {/* Target Receptor Selector */}
      <div className="flex flex-col space-y-2">
        <label className="text-[10px] font-sans tracking-wider text-slate-500 font-semibold uppercase">
          1. TARGET MOLECULAR PATHWAY
        </label>
        <select
          value={params.targetReceptor}
          onChange={(e) => onChangeParams({ targetReceptor: e.target.value })}
          disabled={stage !== 'idle'}
          className="bg-slate-50 text-slate-800 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-sky-500 disabled:opacity-50 transition-colors"
          id="receptor-select"
        >
          {RECEPTORS.map(r => (
            <option key={r.name} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="text-[10px] font-sans text-sky-700 bg-sky-50 px-2.5 py-1 rounded border border-sky-100 font-medium" id="mechanism-display">
          🧬 ACTION: {RECEPTORS.find(r => r.name === params.targetReceptor)?.mechanism || 'Broad computational binding modeling'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sliders panel */}
        <div className="flex flex-col space-y-4">
          <label className="text-[10px] font-sans tracking-wider text-slate-500 font-semibold uppercase">
            2. PIPELINE SELECTION METRICS
          </label>
          
          {/* Initial count */}
          <div className="flex flex-col space-y-1.5 bg-slate-50 px-3 py-2.5 rounded-lg border border-slate-100" id="slider-library-size">
            <div className="flex justify-between text-xs font-sans font-semibold text-slate-700">
              <span>Candidate Library Size</span>
              <span className="text-sky-600">{params.initialCount} chains</span>
            </div>
            <input
              type="range"
              min={20}
              max={250}
              step={10}
              value={params.initialCount}
              onChange={(e) => onChangeParams({ initialCount: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600 disabled:opacity-40"
            />
            <span className="text-[10px] font-sans text-slate-500">Number of generative sequences to design initially.</span>
          </div>

          {/* Kd threshold */}
          <div className="flex flex-col space-y-1.5 bg-slate-50 px-3 py-2.5 rounded-lg border border-slate-100" id="slider-kd-threshold">
            <div className="flex justify-between text-xs font-sans font-semibold text-slate-700">
              <span className="flex items-center space-x-1.5">
                <span>AlphaFold binding cutoff</span>
                <span className="group relative cursor-help text-slate-400 hover:text-slate-600">
                  <AlertCircle size={12} />
                  <span className="absolute bottom-4 left-0 w-48 bg-white text-slate-700 text-[10px] p-2 rounded-lg border border-slate-200 shadow-lg hidden group-hover:block z-25 pointer-events-none font-medium">
                    Kd (equilibrium dissociation constant): lower is better. Less than 50nM suggests high affinity binding.
                  </span>
                </span>
              </span>
              <span className="text-sky-600">&lt; {params.kdThreshold} nM</span>
            </div>
            <input
              type="range"
              min={10}
              max={150}
              step={5}
              value={params.kdThreshold}
              onChange={(e) => onChangeParams({ kdThreshold: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600 disabled:opacity-40"
            />
            <span className="text-[10px] font-sans text-slate-500">Only structural candidates exceeding this affinity pass to modification.</span>
          </div>

          {/* BBB translocation rate threshold */}
          <div className="flex flex-col space-y-1.5 bg-slate-50 px-3 py-2.5 rounded-lg border border-slate-100" id="slider-bbb-threshold">
            <div className="flex justify-between text-xs font-sans font-semibold text-slate-700">
              <span className="flex items-center space-x-1.5">
                <span>BBB Translocation threshold</span>
                <span className="group relative cursor-help text-slate-400 hover:text-slate-600">
                  <AlertCircle size={12} />
                  <span className="absolute bottom-4 left-0 w-48 bg-white text-slate-700 text-[10px] p-2 rounded-lg border border-slate-200 shadow-lg hidden group-hover:block z-25 pointer-events-none font-medium">
                    The required efficiency percentage of translocating the capillary tissue barrier on chip.
                  </span>
                </span>
              </span>
              <span className="text-amber-500">&gt; {params.bbbThreshold}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={params.bbbThreshold}
              onChange={(e) => onChangeParams({ bbbThreshold: parseInt(e.target.value) })}
              disabled={stage !== 'idle'}
              className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-40"
            />
            <span className="text-[10px] font-sans text-slate-500">Minimal translocation efficiency on the Microfluidics barrier.</span>
          </div>

        </div>

        {/* Vehicle Selection list */}
        <div className="flex flex-col space-y-3">
          <label className="text-[10px] font-sans tracking-wider text-slate-500 font-semibold uppercase">
            3. MOLECULAR MODIFICATION VECTOR
          </label>
          <div className="flex flex-col space-y-2 max-h-[196px] overflow-y-auto pr-1 custom-scrollbar">
            {VEHICLES.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={stage !== 'idle'}
                onClick={() => onChangeParams({ vehicleType: v.id })}
                className={`flex flex-col text-left p-2.5 rounded-lg border transition-all text-xs font-sans ${
                  params.vehicleType === v.id
                    ? 'bg-sky-50 border-sky-300 text-sky-800 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                } disabled:opacity-50 cursor-pointer`}
                id={`vector-btn-${v.id}`}
              >
                <div className="flex items-center space-x-2">
                  <span className={`w-2 h-2 rounded-full ${params.vehicleType === v.id ? 'bg-sky-500 shadow-[0_0_6px_rgba(2,132,199,0.4)]' : 'bg-slate-300'}`}></span>
                  <span className="font-semibold">{v.name}</span>
                </div>
                <span className="text-[10px] text-slate-500 leading-normal mt-1">{v.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Control Actions Panel */}
      <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        
        {/* Progress Tracker metrics */}
        <div className="flex items-center space-x-4 bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl" id="control-metrics-progress">
          <div className="flex flex-col">
            <span className="text-[9px] font-sans text-slate-500 font-semibold uppercase">Generative</span>
            <span className="text-slate-800 font-sans font-bold mt-1 text-sm">{stage === 'idle' ? '-' : totalInitial}</span>
          </div>
          <ChevronRight size={14} className="text-slate-300" />
          <div className="flex flex-col">
            <span className="text-[9px] font-sans text-slate-500 font-semibold uppercase">Fold Passed</span>
            <span className="text-emerald-600 font-sans font-bold mt-1 text-sm">{stage === 'idle' ? '-' : survivedAffinity}</span>
          </div>
          <ChevronRight size={14} className="text-slate-300" />
          <div className="flex flex-col">
            <span className="text-[9px] font-sans text-slate-500 font-semibold uppercase">BBB Passed</span>
            <span className="text-amber-500 font-sans font-bold mt-1 text-sm">{stage === 'idle' ? '-' : survivedBBB}</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center space-x-3 self-end sm:self-auto">
          {stage !== 'idle' && (
            <button
              onClick={onReset}
              className="bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 shadow-sm p-3 rounded-xl border border-slate-200 transition-colors cursor-pointer"
              title="Reset Lab"
              id="reset-lab-btn"
            >
              <RotateCcw size={16} />
            </button>
          )}

          {stage !== 'completed' && !isSimulating && (
            <button
              onClick={onRunStep}
              className="flex items-center space-x-2 bg-white hover:bg-slate-50 text-sky-700 border border-slate-200 px-5 py-3 rounded-xl text-xs font-sans font-bold uppercase transition-colors cursor-pointer shadow-sm"
              id="step-step-btn"
            >
              <LayoutList size={16} />
              <span>{stage === 'idle' ? 'START STEP-BY-STEP' : 'ADVANCE NEXT STEP'}</span>
            </button>
          )}

          {stage === 'idle' && (
            <button
              onClick={onRunPipeline}
              className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white shadow-md px-6 py-3 rounded-xl text-xs font-sans font-bold uppercase transition-all cursor-pointer border border-transparent"
              id="execute-pipeline-btn"
            >
              <Play size={14} fill="white" />
              <span>EXECUTE COMPLETE PIPELINE</span>
            </button>
          )}

          {isSimulating && (
            <div className="flex items-center space-x-2.5 bg-slate-100 px-4 py-2.5 rounded-xl border border-slate-200" id="simulating-indicator">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="text-xs font-sans text-emerald-600 uppercase animate-pulse font-bold">
                SIMULATING BIO_PATHS...
              </span>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
