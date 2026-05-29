import { useState, useEffect } from 'react';
import { PeptideCandidate, PipelineStage, PipelineParams, SimulationLog, AuraProject, ChatMessage } from './types';
import { ThreeDModel } from './components/ThreeDModel';
import { BBBSimulation } from './components/BBBSimulation';
import { RunControlPanel } from './components/RunControlPanel';
import { DossierSection } from './components/DossierSection';
import { DiscoveryPipeline } from './lib/DiscoveryPipeline';
import { 
  Dna, 
  Settings, 
  Terminal, 
  Database, 
  ArrowRight, 
  Check, 
  Info, 
  ShieldCheck, 
  Clock, 
  ExternalLink,
  FolderOpen,
  Save,
  Plus,
  FileText,
  ChevronLeft,
  ChevronRight,
  Archive
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, googleSignOut } from './lib/firebaseAuth';

// Peptide modeling constraints (similar to Python logic)
const AMINO_ACIDS = ['A', 'R', 'N', 'D', 'C', 'Q', 'G', 'H', 'I', 'L', 'K', 'M', 'F', 'P', 'S', 'T', 'W', 'Y', 'V'];

const AMINO_ACID_CHARGES: Record<string, number> = {
  'K': 1, 'R': 1, 'H': 1,
  'D': -1, 'E': -1,
};

const AMINO_ACID_HYDROPHOBIC: Record<string, boolean> = {
  'A': true, 'V': true, 'L': true, 'I': true, 'P': true, 'F': true, 'W': true, 'M': true
};

const AMINO_ACID_WEIGHTS: Record<string, number> = {
  'A': 89, 'R': 174, 'N': 132, 'D': 133, 'C': 121, 'Q': 146, 'E': 147, 'G': 75, 'H': 155,
  'I': 131, 'L': 131, 'K': 146, 'M': 149, 'F': 165, 'P': 115, 'S': 105, 'T': 119, 'W': 204, 'Y': 181, 'V': 117
};

function generateRandomPeptide(length: number = 12): { seq: string; charge: number; hydrophobicity: number; molWeight: number } {
  let seq = '';
  let charge = 0;
  let hydrophobicCount = 0;
  let molWeight = 0;
  const maxAttempts = 1000;
  let attempts = 0;

  while (attempts < maxAttempts) {
    seq = '';
    charge = 0;
    hydrophobicCount = 0;
    molWeight = 0;

    for (let i = 0; i < length; i++) {
      const aa = AMINO_ACIDS[Math.floor(Math.random() * AMINO_ACIDS.length)];
      seq += aa;
      charge += AMINO_ACID_CHARGES[aa] || 0;
      if (AMINO_ACID_HYDROPHOBIC[aa]) hydrophobicCount++;
      molWeight += AMINO_ACID_WEIGHTS[aa] || 110;
    }

    // Validation checks
    // 1. Premature stop codons check (any occurrence of '*', '_', 'STOP', or other standard representations)
    const hasStopCodon = /[*_]|STOP/.test(seq);

    // 2. Overly repetitive motifs (consecutive identical residues exceeding three in a row, e.g. AAAA)
    const hasRepetitiveMotif = /(.)\1{3,}/.test(seq);

    // 3. Molecular weight range check (drug-like range of 500-2500 Da including terminal H2O mass of 18)
    const finalMolWeight = molWeight + 18;
    const isWeightValid = finalMolWeight >= 500 && finalMolWeight <= 2500;

    if (!hasStopCodon && !hasRepetitiveMotif && isWeightValid) {
      break;
    }
    attempts++;
  }

  return {
    seq,
    charge,
    hydrophobicity: hydrophobicCount / length,
    molWeight: molWeight + 18 // add terminal H2O mass
  };
}

export default function App() {
  const [params, setParams] = useState<PipelineParams>({
    targetReceptor: 'TrkB Receptor (BDNF Pathway)',
    initialCount: 100,
    kdThreshold: 50,
    vehicleType: 'TAT',
    bbbThreshold: 70,
  });

  const [currentStage, setCurrentStage] = useState<PipelineStage>('idle');
  const [candidates, setCandidates] = useState<PeptideCandidate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [logs, setLogs] = useState<SimulationLog[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeTab, setActiveTab] = useState<'visualizer' | 'bbb'>('visualizer');
  
  // Simulation live counters (for physical BBBSimulation synchronization)
  const [simCrossed, setSimCrossed] = useState(0);
  const [simBlocked, setSimBlocked] = useState(0);

  // Google Workspace / Google Drive Integration state
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);

  // Aura Project Workspace state
  const [activeProject, setActiveProject] = useState<AuraProject | null>(null);
  const [recentProjects, setRecentProjects] = useState<AuraProject[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const fetchRecentProjects = async () => {
    try {
      const res = await fetch('/api/projects/recent');
      if (res.ok) setRecentProjects(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchRecentProjects();
  }, []);

  const handleNewProject = async () => {
    const name = window.prompt("Enter new project name:", "New Research Protocol");
    if (!name) return;
    try {
      const res = await fetch('/api/projects/create', { 
        method: 'POST', headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ project_name: name }) 
      });
      if (res.ok) {
        const prod = await res.json();
        setActiveProject(prod);
        fetchRecentProjects();
      }
    } catch (e) {}
  };

  const handleSaveProject = async () => {
    if (!activeProject) return;
    try {
      const res = await fetch('/api/projects/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activeProject)
      });
      if (res.ok) fetchRecentProjects();
    } catch (e) {}
  };

  const handleSaveAsProject = async () => {
    if (!activeProject) return;
    const name = window.prompt("Enter new project name:", activeProject.project_name + " (Copy)");
    if (!name) return;
    try {
      const res = await fetch('/api/projects/save_as', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: activeProject, new_name: name })
      });
      if (res.ok) {
        const prod = await res.json();
        setActiveProject(prod);
        fetchRecentProjects();
      }
    } catch (e) {}
  };

  const handleArchiveProject = async () => {
    if (!activeProject) return;
    if (!window.confirm("Archive this project?")) return;
    try {
      const res = await fetch('/api/projects/archive', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: activeProject.project_id })
      });
      if (res.ok) {
        setActiveProject(null);
        fetchRecentProjects();
      }
    } catch (e) {}
  };

  const handleOpenProject = async (id: string) => {
    try {
      const res = await fetch(`/api/projects/open/${id}`);
      if (res.ok) {
        setActiveProject(await res.json());
      }
    } catch (e) {}
  };

  const handleProjectChatUpdate = (newMessage: ChatMessage) => {
    if (!activeProject) return;
    const updated = {
      ...activeProject,
      transcript_history: [...activeProject.transcript_history, newMessage]
    };
    setActiveProject(updated);
  };

  const handleProjectNoteUpdate = (peptideId: string, note: string) => {
    if (!activeProject) return;
    const updated = {
      ...activeProject,
      peptide_notes: {
        ...(activeProject.peptide_notes || {}),
        [peptideId]: note
      }
    };
    setActiveProject(updated);
  };


  useEffect(() => {
    const unsubscribe = initAuth(
      (userInstance, accessToken) => {
        setUser(userInstance);
        setToken(accessToken);
        setNeedsAuth(false);
        addLog(`[Google Drive] Drive Session verified for: ${userInstance.email}`, 'system', 'success');
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      addLog('[Google Workspace] Initializing secure OAuth handshake with Google Authentication...', 'system', 'info');
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
        setNeedsAuth(false);
        addLog(`[Google Drive] Connect established successfully. Target user: ${res.user.email}`, 'system', 'success');
        addLog('[Google Drive] Root directory linked: "AURA Peptide Research" is connected.', 'system', 'info');
      }
    } catch (err: any) {
      addLog(`[Auth Error] OAuth handshake failed: ${err.message}`, 'system', 'error');
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await googleSignOut();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      addLog('[Google Workspace] Connected session terminated. Cloud backups disabled.', 'system', 'warning');
    } catch (err: any) {
      addLog(`[Auth Error] Failed to end session: ${err.message}`, 'system', 'error');
    }
  };

  // Stats calculation
  const totalRaw = candidates.length;
  const survivedAffinity = candidates.filter(c => c.status !== 'sorted_out' && c.binding_affinity_kd !== null).length;
  const survivedBBB = candidates.filter(c => c.status === 'passed_bbb').length;

  // Clock state
  const [timeStr, setTimeStr] = useState('');
  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setTimeStr(d.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const addLog = (message: string, stage: SimulationLog['stage'] = 'system', type: SimulationLog['type'] = 'info') => {
    const newLog: SimulationLog = {
      id: Math.random().toString(),
      timestamp: new Date().toLocaleTimeString(),
      stage,
      message,
      type
    };
    setLogs(prev => [...prev, newLog]);
  };

  const handleParamChange = (newParams: Partial<PipelineParams>) => {
    setParams(prev => ({ ...prev, ...newParams }));
  };

  const handleReset = () => {
    setCurrentStage('idle');
    setCandidates([]);
    setSelectedId(null);
    setLogs([]);
    setIsSimulating(false);
    setSimCrossed(0);
    setSimBlocked(0);
    addLog('Workspace reset complete. Configuration modules unlocked.', 'system', 'info');
  };

  // Pipeline phases helper definitions
  const runGenerationPhase = (): PeptideCandidate[] => {
    addLog(`Initiating Generative Peptide library algorithm for: ${params.targetReceptor}`, 'generation', 'info');
    
    const pool: PeptideCandidate[] = [];
    for (let i = 0; i < params.initialCount; i++) {
      const data = generateRandomPeptide(12);
      pool.push({
        id: `PEPTIDE-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
        sequence: data.seq,
        originalSequence: data.seq,
        binding_affinity_kd: null,
        has_delivery_vehicle: false,
        delivery_vehicle_type: 'None',
        bbb_permeability_rate: null,
        status: 'raw',
        charge: data.charge,
        hydrophobicity: data.hydrophobicity,
        molWeight: data.molWeight
      });
    }
    
    addLog(`[Generative AI] Synthesized ${params.initialCount} novel 12-mer binding sequences inside simulated vault.`, 'generation', 'success');
    return pool;
  };

  const runSortingPhase = (pool: PeptideCandidate[]): PeptideCandidate[] => {
    addLog('[AlphaFold 3] Performing structural prediction audit & molecular docking energy alignment calculations...', 'alphafold', 'info');
    
    let passedCount = 0;
    const sorted = pool.map(c => {
      // Predict Kd affinity binding (Lower is stronger)
      // Generative simulation favors ~10% high affinity
      const rawKd = Math.random() * 490 + 10;
      const affinity = parseFloat(rawKd.toFixed(2));
      const passed = affinity < params.kdThreshold;

      if (passed) passedCount++;

      return {
        ...c,
        binding_affinity_kd: affinity,
        status: passed ? ('raw' as const) : ('sorted_out' as const)
      };
    });

    addLog(`[AlphaFold 3] Prediction audit completed. ${passedCount} candidates verified with binding affinity Kd < ${params.kdThreshold}nM.`, 'alphafold', 'success');
    return sorted;
  };

  const runEngineeringPhase = (pool: PeptideCandidate[]): PeptideCandidate[] => {
    addLog(`[Material Engineering] Preparing conjugation sequence using target vector: ${params.vehicleType}`, 'engineering', 'info');
    
    if (params.vehicleType === 'None') {
      addLog('[Material Engineering] Conjugation vector bypassed (running unconjugated control).', 'engineering', 'warning');
      return pool;
    }

    const modified = pool.map(c => {
      if (c.status === 'sorted_out') return c;

      return {
        ...c,
        sequence: `${params.vehicleType}-${c.originalSequence}`,
        has_delivery_vehicle: true,
        delivery_vehicle_type: params.vehicleType,
        status: 'engineered' as const
      };
    });

    addLog(`[Material Engineering] Target vector '${params.vehicleType}' successfully conjugated to survivors.`, 'engineering', 'success');
    return modified;
  };

  const runMicrofluidicsPhase = (pool: PeptideCandidate[]): PeptideCandidate[] => {
    addLog('[Microfluidics] Flowing library candidates across simulated Trans-Endothelial Human Blood-Brain Barrier (BBB) Chip...', 'microfluidic', 'info');
    
    let leadCount = 0;
    let blockedCount = 0;

    const screened = pool.map(c => {
      if (c.status === 'sorted_out') return c;

      let bbbPermeable = 0;
      if (c.has_delivery_vehicle) {
        // High rate due to transcytosis vector
        bbbPermeable = parseFloat((Math.random() * 23.5 + 75.0).toFixed(1));
      } else {
        // Low threshold random passive transcellular diffusion
        bbbPermeable = parseFloat((Math.random() * 2.4 + 0.1).toFixed(1));
      }

      const passed = bbbPermeable > params.bbbThreshold;
      if (passed) leadCount++;
      else blockedCount++;

      return {
        ...c,
        bbb_permeability_rate: bbbPermeable,
        status: passed ? ('passed_bbb' as const) : ('failed_bbb' as const)
      };
    });

    addLog(`[Microfluidics] Chip translocation screen complete. Detected ${leadCount} preclinical brain-penetrated lead bio-assets.`, 'microfluidic', 'success');
    
    // Simulate active DiscoveryPipeline preclinical in vivo efficacy calculations
    addLog('[Discovery Pipeline] Assessing simulated in vivo efficacy derived from structural docking affinities and microfluidic translocation profiles...', 'system', 'info');
    const pipelineInst = new DiscoveryPipeline(params.targetReceptor);
    const finalPool = pipelineInst.simulate_in_vivo_efficacy(screened);

    // Log the maximum calculated efficacy among positive leads
    const activeLeads = finalPool.filter(c => c.status === 'passed_bbb' && c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null);
    if (activeLeads.length > 0) {
      const maxEff = Math.max(...activeLeads.map(c => c.in_vivo_efficacy as number));
      addLog(`[In Vivo Efficacy] Predictive therapeutic profiling complete. Maximum in vivo efficacy score computed: ${maxEff}/100.`, 'system', 'success');
    } else {
      addLog('[In Vivo Efficacy] Calculations complete. Note: No candidates met the primary blood-brain barrier translocation criteria.', 'system', 'warning');
    }

    return finalPool;
  };

  // Automated trigger logic
  const handleRunFullPipeline = async () => {
    if (currentStage !== 'idle') return;
    setIsSimulating(true);

    try {
      // Step 1: Generation
      setCurrentStage('generating');
      const genPool = runGenerationPhase();
      setCandidates(genPool);
      await new Promise(r => setTimeout(r, 1200));

      // Step 2: Prediction sorting
      setCurrentStage('alphafold');
      const sortPool = runSortingPhase(genPool);
      setCandidates(sortPool);
      await new Promise(r => setTimeout(r, 1200));

      // Step 3: Material conjugation
      setCurrentStage('engineering');
      const engPool = runEngineeringPhase(sortPool);
      setCandidates(engPool);
      await new Promise(r => setTimeout(r, 1200));

      // Step 4: Microfluidic bypass test
      setCurrentStage('microfluidics');
      setActiveTab('bbb'); // Automatically snap to BBB tab during screening simulation
      const finalPool = runMicrofluidicsPhase(engPool);
      setCandidates(finalPool);
      await new Promise(r => setTimeout(r, 1200));

      // Done
      setCurrentStage('completed');
      addLog(`[Success] Pipeline execution full cycle complete. ${finalPool.filter(c => c.status === 'passed_bbb').length} leads selected.`, 'system', 'success');
      
      // Select the highest performing lead candidate automatically!
      const leadsOnly = finalPool.filter(c => c.status === 'passed_bbb');
      if (leadsOnly.length > 0) {
        // sort by high permeability rate and set as active selection
        const best = [...leadsOnly].sort((a, b) => (b.bbb_permeability_rate || 0) - (a.bbb_permeability_rate || 0))[0];
        if (best) setSelectedId(best.id);
      } else {
        // fall back to any survivor
        const survivors = finalPool.filter(c => c.status !== 'sorted_out');
        if (survivors.length > 0) setSelectedId(survivors[0].id);
      }
    } catch (e) {
      addLog(`Pipeline error: ${(e as Error).message}`, 'system', 'error');
    } finally {
      setIsSimulating(false);
    }
  };

  // Step-by-Step execution handler
  const handleRunNextStep = async () => {
    if (isSimulating) return;
    setIsSimulating(true);

    try {
      if (currentStage === 'idle') {
        setCurrentStage('generating');
        const genPool = runGenerationPhase();
        setCandidates(genPool);
      } else if (currentStage === 'generating') {
        setCurrentStage('alphafold');
        const sortPool = runSortingPhase(candidates);
        setCandidates(sortPool);
      } else if (currentStage === 'alphafold') {
        setCurrentStage('engineering');
        const engPool = runEngineeringPhase(candidates);
        setCandidates(engPool);
      } else if (currentStage === 'engineering') {
        setCurrentStage('microfluidics');
        setActiveTab('bbb'); // Snap viewport to BBB
        const finalPool = runMicrofluidicsPhase(candidates);
        setCandidates(finalPool);
      } else if (currentStage === 'microfluidics') {
        setCurrentStage('completed');
        addLog(`[Success] Completed biophysics pipeline sequence. Active candidates logged below!`, 'system', 'success');
        
        const leadsOnly = candidates.filter(c => c.status === 'passed_bbb');
        if (leadsOnly.length > 0) {
          const best = [...leadsOnly].sort((a, b) => (b.bbb_permeability_rate || 0) - (a.bbb_permeability_rate || 0))[0];
          if (best) setSelectedId(best.id);
        } else {
          const survivors = candidates.filter(c => c.status !== 'sorted_out');
          if (survivors.length > 0) setSelectedId(survivors[0].id);
        }
      }
    } catch (e) {
      addLog(`Workflow error: ${(e as Error).message}`, 'system', 'error');
    } finally {
      setIsSimulating(false);
    }
  };

  // Setup sample simulation on start automatically so user sees something beautiful right off the bat!
  useEffect(() => {
    addLog('NeuroPeptide Discovery Lab platform initialized.', 'system', 'info');
    addLog(`Default criteria loaded: Target = TrkB Receptor, Initial pool = 100, AF3 Kd Target < 50nM, Vector = TAT.`, 'system', 'info');
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-slate-300 font-sans flex flex-col antialiased">
      
      {/* 1. Sleek Scientific Header */}
      <header className="bg-[#0F1115] border-b border-white/10 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 z-10 shrink-0">
        <div className="flex items-center gap-4 text-left">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded hover:bg-white/5 border border-transparent hover:border-white/10 text-slate-400 transition-colors"
          >
            {isSidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
          <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center text-[#0A0B0E] font-bold tracking-tighter italic shrink-0" id="header-logo-badge">
            BP
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-bold text-white tracking-widest uppercase" id="header-title-text">
              PEPTIDE DISCOVERY PIPELINE
            </h1>
            <p className="text-[10px] text-slate-500 font-mono tracking-wide" id="header-session-tracker">
              v4.2.0-STABLE | SESSION: TRKB_MODULATION_08
            </p>
          </div>
        </div>

        {/* System parameters tracker */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold tracking-wider uppercase font-mono text-slate-400" id="header-interactive-status">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isSimulating ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'}`}></span>
            <span>{isSimulating ? 'Active: Running Simulation' : 'Active: AlphaFold 3 Integration'}</span>
          </div>
          <div className="text-slate-700 hidden sm:block">|</div>
          <div className="text-slate-505">
            Target: <span className="text-emerald-400 font-bold">{params.targetReceptor.split(' (')[0]}</span>
          </div>
          <div className="bg-[#14171C] border border-white/5 px-2.5 py-1 rounded text-[10px] text-emerald-400 flex items-center gap-1.5 font-bold">
            <Clock size={11} className="text-slate-500 animate-pulse" />
            <span>{timeStr || 'LIVE_CLOCK'}</span>
          </div>

          <div className="text-slate-700 hidden lg:block">|</div>

          {/* Google Drive Auth widget */}
          <div className="flex items-center" id="header-gdrive-auth">
            {user ? (
              <div className="flex items-center space-x-2 bg-[#14171C] border border-white/10 rounded-lg py-1 px-2.5 text-xs text-left">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User avatar" className="w-4.5 h-4.5 rounded-full border border-white/20" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-4.5 h-4.5 bg-emerald-650 rounded-full flex items-center justify-center text-white font-mono text-[9px] uppercase font-bold">
                    {user.email?.[0] || 'U'}
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="text-[9px] font-mono font-bold text-white tracking-wide truncate max-w-[125px]">
                    {user.displayName || user.email}
                  </span>
                  <span className="text-[8px] font-mono text-emerald-400 font-semibold tracking-wider uppercase leading-none">
                    Cloud Synced
                  </span>
                </div>
                <button
                  onClick={handleGoogleLogout}
                  className="hover:text-red-400 transition-colors font-mono text-[8px] px-1.5 py-0.5 rounded border border-white/10 hover:border-red-900/40 bg-white/5 cursor-pointer ml-1.5 text-slate-400 font-semibold uppercase"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                className="flex items-center space-x-1.5 hover:bg-[#10b981]/15 text-emerald-400 font-mono text-[10px] px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-950/20 cursor-pointer transition-all uppercase tracking-wider font-bold hover:border-emerald-450"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM19 18H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3zm-5.55-8h-2.9v3H8v2h2.55v3h2.9v-3H16v-2h-2.55z"/>
                </svg>
                <span>Connect Drive</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Layout with Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* PROJECT WORKSPACE SIDEBAR */}
        <div className={`bg-gradient-to-b from-[#0B0D12] to-[#111620] border-r border-[#1E293B] shadow-[0_0_20px_rgba(56,189,248,0.05)] flex flex-col shrink-0 transition-all duration-300 relative ${isSidebarOpen ? 'w-64' : 'w-0 border-r-0'}`}>
          <div className={`overflow-hidden flex flex-col h-full w-64 ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
            <div className="p-4 border-b border-[#1E293B]">
              <h2 className="text-[10px] font-mono font-bold text-sky-400 uppercase tracking-widest flex items-center gap-2 mb-4 drop-shadow-[0_0_5px_rgba(56,189,248,0.4)]">
                <FolderOpen size={12} />
                Project Workspace
              </h2>
            <div className="space-y-2">
              <button onClick={handleNewProject} className="w-full flex items-center justify-center gap-2 bg-sky-900/20 hover:bg-sky-900/40 text-sky-400 border border-sky-500/30 rounded py-1.5 text-[10px] font-mono font-bold uppercase transition-colors shadow-[0_0_10px_rgba(56,189,248,0.1)]">
                <Plus size={12} /> New Project
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleSaveProject} disabled={!activeProject} className="flex items-center justify-center gap-1.5 bg-[#1E293B] hover:bg-[#334155] disabled:opacity-50 text-slate-300 rounded py-1.5 text-[10px] font-mono transition-colors">
                  <Save size={10} /> Save
                </button>
                <button onClick={handleSaveAsProject} disabled={!activeProject} className="flex items-center justify-center gap-1.5 bg-[#1E293B] hover:bg-[#334155] disabled:opacity-50 text-slate-300 rounded py-1.5 text-[10px] font-mono transition-colors">
                  <Save size={10} /> Save As
                </button>
              </div>
              <button onClick={handleArchiveProject} disabled={!activeProject} className="w-full flex items-center justify-center gap-1.5 bg-rose-900/20 hover:bg-rose-900/40 border border-rose-500/30 disabled:opacity-50 text-rose-400 rounded py-1.5 text-[10px] font-mono transition-colors">
                <Archive size={10} /> Archive Project
              </button>
            </div>
            
            {activeProject && (
              <div className="mt-4 p-2 bg-[#0F172A] rounded border border-sky-500/20 shadow-[0_0_10px_rgba(56,189,248,0.05)]">
                <div className="text-[9px] text-sky-500 font-mono uppercase mb-1 drop-shadow-[0_0_2px_rgba(56,189,248,0.5)]">Active Session</div>
                <div className="text-[11px] font-bold text-slate-200 truncate" title={activeProject.project_name}>
                  {activeProject.project_name}
                </div>
              </div>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            <h3 className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-3">Session History</h3>
            {activeProject ? (
              <div className="space-y-3 mb-6 border-b border-[#1E293B] pb-4">
                {activeProject.transcript_history.length === 0 && (!activeProject.peptide_notes || Object.keys(activeProject.peptide_notes).length === 0) ? (
                  <div className="text-[10px] text-slate-600 font-mono italic">No events in this session.</div>
                ) : (
                  <div className="space-y-2 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:w-0.5 before:bg-gradient-to-b before:from-sky-500/0 before:via-sky-500/30 before:to-sky-500/0">
                    {/* Combine and sort transcript history and notes to display timeline */}
                    {(() => {
                      const events: {id: string, type: 'note'|'chat', title: string, content: string, time: Date}[] = [];
                      activeProject.transcript_history.forEach(t => events.push({
                        id: t.id, type: 'chat', title: t.sender === 'user' ? 'Scientist Query' : 'Scholar Response', content: t.text, time: new Date(t.timestamp || activeProject.date_modified)
                      }));
                      if (activeProject.peptide_notes) {
                        Object.entries(activeProject.peptide_notes).forEach(([k, v]) => events.push({
                          id: k, type: 'note', title: `Peptide Note (${k.substring(0,6)})`, content: v as string, time: new Date(activeProject.date_modified)
                        }));
                      }
                      return events.sort((a,b) => b.time.getTime() - a.time.getTime()).map(e => (
                        <div key={e.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                          <div className="flex items-center justify-center w-4 h-4 rounded-full border border-sky-500 bg-slate-900 text-sky-500 shrink-0 mx-auto z-10 shadow-[0_0_8px_rgba(56,189,248,0.6)]"></div>
                          <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded bg-slate-800/50 border border-[#1E293B] shadow">
                            <div className="flex items-center justify-between space-x-2 mb-1">
                              <div className="font-bold text-slate-300 text-[9px] font-mono">{e.title}</div>
                              <time className="font-mono text-[8px] text-sky-400">{e.time.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</time>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono truncate">{e.content}</div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>
            ) : null}

            <h3 className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-3">Recent Projects</h3>
            {recentProjects.length === 0 ? (
              <div className="text-[10px] text-slate-600 font-mono italic">No recent projects found.</div>
            ) : (
              <div className="space-y-2">
                {recentProjects.map(proj => (
                  <button 
                    key={proj.project_id}
                    onClick={() => handleOpenProject(proj.project_id)}
                    className={`w-full text-left p-2 rounded border transition-colors flex items-start gap-2 ${
                      activeProject?.project_id === proj.project_id ? 'bg-sky-900/20 border-sky-500/50 shadow-[0_0_10px_rgba(56,189,248,0.1)]' : 'bg-transparent border-[#1E293B] hover:border-slate-600'
                    }`}
                  >
                    <FileText size={12} className="text-slate-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-300 truncate">{proj.project_name}</div>
                      <div className="text-[8px] font-mono text-slate-500 mt-0.5">
                        {new Date(proj.date_modified).toLocaleString()}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Main deck area */}
        <main className="flex-1 overflow-y-auto max-w-7xl w-full mx-auto p-5 space-y-6 flex flex-col">
        
        {!activeProject ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-10 h-full min-h-[600px] border border-dashed border-[#1E293B] rounded-xl bg-[#0B0D12]/50">
             <div className="w-16 h-16 rounded-full bg-sky-900/20 flex items-center justify-center text-sky-400 mb-6 drop-shadow-[0_0_15px_rgba(56,189,248,0.2)]">
                <Dna size={32} />
             </div>
             <h2 className="text-xl font-mono text-slate-200 mb-2">No Active Workbench</h2>
             <p className="text-slate-500 font-mono text-sm max-w-md mb-8 leading-relaxed">
               Create a new project or open an existing session from the Project Workspace to initialize the simulation pipeline and access the engineering workbench.
             </p>
             <button onClick={handleNewProject} className="flex items-center gap-2 bg-sky-600 hover:bg-sky-500 text-white px-6 py-3 rounded-lg font-mono text-xs font-bold uppercase transition-all shadow-[0_0_20px_rgba(56,189,248,0.3)] hover:shadow-[0_0_30px_rgba(56,189,248,0.5)]">
               <Plus size={16} /> Initialize New Workbench
             </button>
          </div>
        ) : (
          <>
          {/* UPPER ROW: Control center (Left) & Dynamic Visual Viewports (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Controls Panel (6 cols) */}
          <div className="lg:col-span-6 flex flex-col">
            <RunControlPanel
              params={params}
              stage={currentStage}
              activeCount={candidates.length}
              totalInitial={params.initialCount}
              survivedAffinity={survivedAffinity}
              survivedBBB={survivedBBB}
              onChangeParams={handleParamChange}
              onRunPipeline={handleRunFullPipeline}
              onRunStep={handleRunNextStep}
              onReset={handleReset}
              isSimulating={isSimulating}
            />
          </div>

          {/* Dynamic Viewports (6 cols) */}
          <div className="lg:col-span-6 flex flex-col space-y-3 bg-[#0D0F12] rounded-xl border border-white/5 p-5">
            
            {/* Viewport tabs */}
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div className="flex space-x-2 bg-[#0A0B0E] p-1 rounded-lg border border-white/5">
                <button
                  onClick={() => setActiveTab('visualizer')}
                  className={`px-3 py-1 rounded text-[10px] font-mono tracking-wider font-semibold uppercase transition-colors cursor-pointer ${
                    activeTab === 'visualizer' 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'text-slate-500 hover:text-slate-200'
                  }`}
                  id="tab-visualizer"
                >
                  3D Ribbon Fold
                </button>
                <button
                  onClick={() => setActiveTab('bbb')}
                  className={`px-3 py-1 rounded text-[10px] font-mono tracking-wider font-semibold uppercase transition-colors cursor-pointer ${
                    activeTab === 'bbb' 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'text-slate-500 hover:text-slate-200'
                  }`}
                  id="tab-bbb"
                >
                  BBB transcellular Chip
                </button>
              </div>
              <span className="text-[9px] font-mono text-slate-500">DYNAMIC PHYSICAL PREVIEW</span>
            </div>

            {/* Viewport content */}
            <div className="flex-1 flex flex-col justify-center min-h-[294px]">
              {activeTab === 'visualizer' ? (
                <div className="flex flex-col space-y-3 justify-center">
                  <ThreeDModel
                    sequence={selectedId ? (candidates.find(c => c.id === selectedId)?.sequence || 'AVLFGGWWYYKK') : 'AVLFGGWWYYKK'}
                    isFolded={currentStage === 'alphafold' || currentStage === 'engineering' || currentStage === 'microfluidics' || currentStage === 'completed'}
                  />
                  <div className="text-left font-mono text-[9px] text-slate-500 leading-normal flex items-start space-x-1.5 p-2 bg-[#14171C]/50 rounded border border-white/5">
                    <Info size={11} className="mt-0.5 text-emerald-400 shrink-0" />
                    <span>
                      Amino acid color codes show positive, negative, polar, and hydrophobic groups. Rotate the ribbon representation above by clicking and dragging with the mouse.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col space-y-3">
                  <BBBSimulation
                    candidates={candidates}
                    isActive={currentStage === 'microfluidics' || currentStage === 'completed'}
                    onSimulationStatsUpdate={(crossed, blocked) => {
                      setSimCrossed(crossed);
                      setSimBlocked(blocked);
                    }}
                  />
                  <div className="text-left font-mono text-[9px] text-slate-500 leading-normal flex items-start space-x-1.5 p-2 bg-[#14171C]/50 rounded border border-white/5">
                    <Info size={11} className="mt-0.5 text-amber-500 shrink-0" />
                    <span>
                      Dynamic tracking on-chip. Prerugged with active kinetics loops: unconjugated peptides bounce off tight structural junctions, while modified carrier vectors undergo active transcytosis.
                    </span>
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>

        {/* LOG TERMINAL DRAWER */}
        <div className="bg-[#0D0F12] rounded-xl border border-white/5 overflow-hidden text-left flex flex-col">
          <div className="bg-[#14171C] border-b border-white/5 px-5 py-2.5 flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 flex items-center space-x-2">
              <Terminal size={14} className="text-emerald-500 animate-pulse" />
              <span>REAL-TIME ANALYSIS PROGRESS TRACE LOGS</span>
            </span>
            <span className="text-[8px] font-mono text-emerald-500/80">SIMULATION_TRACE_ONLINE</span>
          </div>

          <div className="p-4 bg-[#08090C] font-mono text-[10px] leading-relaxed max-h-[140px] overflow-y-auto space-y-1.5 text-left custom-scrollbar h-[116px]" id="logs-container">
            {logs.length === 0 ? (
              <div className="text-slate-600 flex items-center space-x-1.5 select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-800 animate-pulse block"></span>
                <span>Console trace dormant. Initiate parameters and click "Execute" or "Start Step-by-Step" above to activate biophysics logs.</span>
              </div>
            ) : (
              logs.map((log) => {
                let colorClass = 'text-slate-400';
                if (log.type === 'success') colorClass = 'text-emerald-400 font-semibold';
                else if (log.type === 'warning') colorClass = 'text-amber-400';
                else if (log.type === 'error') colorClass = 'text-red-400 font-bold';

                let prefix = '⚙️ [SYSTEM]';
                if (log.stage === 'generation') prefix = '🧠 [GEN_AI]';
                else if (log.stage === 'alphafold') prefix = '🔬 [AF3_Prediction]';
                else if (log.stage === 'engineering') prefix = '🧪 [CONJULATION]';
                else if (log.stage === 'microfluidic') prefix = '🔬 [BBB_CHIP]';

                return (
                  <div key={log.id} className="flex select-text leading-relaxed">
                    <span className="text-slate-650 mr-2 shrink-0">[{log.timestamp}]</span>
                    <span className="mr-2 text-emerald-500 shrink-0 font-bold">{prefix}</span>
                    <span className={colorClass}>{log.message}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* BOTTOM SECTION: Full Library Table Directory & Scholar briefing card */}
        <DossierSection
          candidates={candidates}
          selectedId={selectedId}
          onSelectCandidate={setSelectedId}
          params={params}
          user={user}
          token={token}
          onTriggerGoogleLogin={handleGoogleLogin}
          activeProject={activeProject}
          onProjectChatUpdate={handleProjectChatUpdate}
          onProjectNoteUpdate={handleProjectNoteUpdate}
        />
        </>
        )}

      </main>
      </div>

      {/* Sleek footer section */}
      <footer className="bg-[#0A0B0E] border-t border-white/10 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between text-[10px] text-slate-650 font-mono w-full mt-auto" id="app-footer">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center space-x-1.5"><ShieldCheck size={12} className="text-emerald-500" /> <span className="text-slate-400">Peptide Pipeline Sandbox v4.2.0 • Pre-clinical Use Only</span></span>
          <span className="hidden md:inline text-slate-800">|</span>
          <span className="hidden md:inline text-slate-500">PROCESSOR LOAD: 42% | GPU-CLUSTER-A ACTIVE</span>
        </div>
        <div className="flex items-center gap-4 mt-2 sm:mt-0">
          <span>LATENCY: 12ms</span>
          <span className="text-emerald-500 font-bold uppercase flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            SYSTEM ONLINE
          </span>
          <span className="text-slate-800">|</span>
          <a
            href="https://ai.studio/build"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-emerald-400 transition-colors flex items-center space-x-1 text-slate-550"
          >
            <span>Google AI Studio Build</span>
            <ExternalLink size={10} />
          </a>
        </div>
      </footer>

    </div>
  );
}
