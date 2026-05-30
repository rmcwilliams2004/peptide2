import { useState, useEffect, useRef } from 'react';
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
import { calculateMolecularMass, calculateNetCharge, calculateGravyHydrophobicity } from './lib/bioinformatics';

import { ethers, BrowserProvider } from 'ethers';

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

function App() {
  const [params, setParams] = useState<PipelineParams>({
    targetReceptor: 'TrkB Receptor (BDNF Pathway)',
    initialCount: 100,
    kdThreshold: 50,
    vehicleType: 'TAT',
    bbbThreshold: 70,
  });

  const [promptDialog, setPromptDialog] = useState<{isOpen: boolean; text: string; defaultVal: string; resolve: (val: string | null) => void} | null>(null);

  const askPrompt = (text: string, defaultVal: string): Promise<string | null> => {
    return new Promise((resolve) => {
      setPromptDialog({ isOpen: true, text, defaultVal, resolve });
    });
  };

  const handlePromptSubmit = (e: any) => {
    e.preventDefault();
    const val = new FormData(e.target).get('promptVal') as string;
    promptDialog?.resolve(val || null);
    setPromptDialog(null);
  };

  const handlePromptCancel = () => {
    promptDialog?.resolve(null);
    setPromptDialog(null);
  };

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

  // Web3 Wallet state
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isConnectingWallet, setIsConnectingWallet] = useState(false);

  // Aura Project Workspace state
  const [activeProject, setActiveProject] = useState<AuraProject | null>(null);
  const [recentProjects, setRecentProjects] = useState<AuraProject[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Auto-save control flag to prevent triggering auto-saves when a project is opened
  const isOpeningProjectRef = useRef(false);

  // Auto-save project Effect
  useEffect(() => {
    if (!activeProject) return;
    if (isOpeningProjectRef.current) return;

    const timer = setTimeout(async () => {
      try {
        const updatedProject: AuraProject = {
          ...activeProject,
          candidates,
          params,
          date_modified: new Date().toISOString()
        };

        const res = await fetch('/api/projects/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedProject)
        });

        if (res.ok) {
          // Quietly update activeProject state to keep date_modified synchronized
          setActiveProject(updatedProject);
          fetchRecentProjects();
        }
      } catch (err: any) {
        console.error("[AutoSave] Failed to save project metadata to workspace database:", err);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    activeProject?.project_id,
    JSON.stringify({ 
      candidates, 
      params, 
      transcript_history: activeProject?.transcript_history, 
      peptide_notes: activeProject?.peptide_notes 
    })
  ]);

  const fetchRecentProjects = async () => {
    try {
      const res = await fetch('/api/projects/recent');
      if (res.ok) setRecentProjects(await res.json());
    } catch (e) {
      console.error("Failed to fetch recent projects:", e);
    }
  };

  useEffect(() => {
    fetchRecentProjects();
  }, []);

  const handleNewProject = async () => {
    const name = await askPrompt("Enter new project name:", "New Research Protocol");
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
    } catch (e: any) {
      console.error("Error creating project:", e.message);
    }
  };

  const handleUpdateCandidateSequence = (id: string, newSeq: string) => {
    setCandidates(prev => prev.map(c => {
      if (c.id === id) {
        const newMass = calculateMolecularMass(newSeq);
        const newCharge = calculateNetCharge(newSeq);
        const newHydropathy = calculateGravyHydrophobicity(newSeq);
        return {
          ...c,
          sequence: newSeq,
          molWeight: newMass,
          charge: newCharge,
          hydrophobicity: newHydropathy
        };
      }
      return c;
    }));
  };

  const handleBatchAddCandidates = (newCandidates: PeptideCandidate[]) => {
    setCandidates(prev => {
      const existingIds = new Set(prev.map(c => c.id));
      const filteredNew = newCandidates.filter(c => !existingIds.has(c.id));
      return [...prev, ...filteredNew];
    });
  };

  const handleSaveProject = async () => {
    if (!activeProject) return;
    try {
      const updatedProject = {
        ...activeProject,
        candidates,
        params,
        date_modified: new Date().toISOString()
      };
      const res = await fetch('/api/projects/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProject)
      });
      if (res.ok) {
        setActiveProject(updatedProject);
        fetchRecentProjects();
      }
    } catch (e: any) {
      console.error("Error saving project:", e.message);
    }
  };

  const handleSaveAsProject = async () => {
    if (!activeProject) return;
    const name = await askPrompt("Enter new project name:", activeProject.project_name + " (Copy)");
    if (!name) return;
    try {
      const projectWithState = {
        ...activeProject,
        candidates,
        params,
        date_modified: new Date().toISOString()
      };
      const res = await fetch('/api/projects/save_as', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: projectWithState, new_name: name })
      });
      if (res.ok) {
        const prod = await res.json();
        setActiveProject(prod);
        fetchRecentProjects();
      }
    } catch (e: any) {
      console.error("Error saving as project:", e.message);
    }
  };

  const handleArchiveProject = async () => {
    if (!activeProject) return;
    // Archive directly without confirm since iframe blocks window.confirm
    try {
      const res = await fetch('/api/projects/archive', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: activeProject.project_id })
      });
      if (res.ok) {
        setActiveProject(null);
        fetchRecentProjects();
      }
    } catch (e: any) {
      console.error("Error archiving project:", e.message);
    }
  };

  const handleOpenProject = async (id: string) => {
    try {
      isOpeningProjectRef.current = true;
      const res = await fetch(`/api/projects/open/${id}`);
      if (res.ok) {
        const prod = await res.json();
        setActiveProject(prod);
        if (prod.candidates) {
          setCandidates(prod.candidates);
        } else {
          setCandidates([]);
        }
        if (prod.params) {
          setParams(prod.params);
        } else {
          // Reset to default system params if project has none saved
          setParams({
            targetReceptor: 'TrkB Receptor (BDNF Pathway)',
            initialCount: 100,
            kdThreshold: 50,
            vehicleType: 'TAT',
            bbbThreshold: 70,
          });
        }
        
        // Small delay to allow react states to flush and avoid auto-save trigger on opening
        setTimeout(() => {
          isOpeningProjectRef.current = false;
        }, 300);
      }
    } catch (e: any) {
      console.error("Error opening project:", e.message);
      isOpeningProjectRef.current = false;
    }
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

  // Early-stage wallet session restoration logic with explicit try-catch error suppression
  useEffect(() => {
    const restoreWalletSession = async () => {
      try {
        if (localStorage.getItem("walletconnect") === "connected") {
          if (typeof (window as any).ethereum !== 'undefined') {
            const provider = new BrowserProvider((window as any).ethereum);
            const accounts = await provider.send("eth_accounts", []);
            if (accounts && accounts.length > 0) {
              const signer = await provider.getSigner();
              const address = await signer.getAddress();
              setWalletAddress(address);
              addLog(`[Web3] Session restored for wallet: ${address.substring(0, 6)}...${address.substring(address.length - 4)}`, 'system', 'success');
            }
          }
        }
      } catch (error: any) {
        // Silently absorb the 'Failed to connect to MetaMask' rejection or other wallet failures
        console.warn("Silent recovery: MetaMask session restoration bypassed or rejected:", error.message || error);
        // Bypassing directly to allow the pipeline dashboard to load uninterrupted
      }
    };
    restoreWalletSession();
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

  const handleConnectWallet = async () => {
    setIsConnectingWallet(true);
    if (typeof (window as any).ethereum === 'undefined') {
      console.warn("MetaMask is not installed or window.ethereum is undefined.");
      addLog("[System Info] MetaMask browser extension not detected. Bootstrapping mock developer workspace credentials for simulated transaction validation.", "system", "info");
      
      await new Promise(resolve => setTimeout(resolve, 500));
      const demoAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
      setWalletAddress(demoAddress);
      addLog(`[Web3] Demo Wallet connected successfully: ${demoAddress.substring(0, 6)}...${demoAddress.substring(demoAddress.length - 4)}`, 'system', 'success');
      setIsConnectingWallet(false);
      return;
    }
    try {
      const provider = new BrowserProvider((window as any).ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      setWalletAddress(address);
      localStorage.setItem("walletconnect", "connected");
      addLog(`[Web3] Wallet connected successfully: ${address.substring(0, 6)}...${address.substring(address.length - 4)}`, 'system', 'success');
    } catch (error: any) {
      console.warn("MetaMask connection failed or was rejected. Falling back to mock developer workspace:", error);
      addLog("[System Info] Direct MetaMask provider interface rejected or restricted. Bootstrapping mock developer workspace credentials for simulated transaction validation.", "system", "info");
      
      await new Promise(resolve => setTimeout(resolve, 300));
      const demoAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
      setWalletAddress(demoAddress);
      addLog(`[Web3] Demo Wallet connected successfully: ${demoAddress.substring(0, 6)}...${demoAddress.substring(demoAddress.length - 4)}`, 'system', 'success');
    } finally {
      setIsConnectingWallet(false);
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
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col antialiased">
      
      {/* 1. Sleek Scientific Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 z-10 shrink-0 shadow-sm">
        <div className="flex items-center gap-4 text-left">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded hover:bg-slate-100 border border-transparent hover:border-slate-200 text-slate-500 transition-colors"
          >
            {isSidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
          <div className="w-8 h-8 bg-sky-600 rounded flex items-center justify-center text-white font-bold tracking-tighter italic shrink-0" id="header-logo-badge">
            BP
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-bold text-slate-800 tracking-widest uppercase" id="header-title-text">
              PEPTIDE DISCOVERY PIPELINE
            </h1>
            <p className="text-[10px] text-slate-500 font-sans tracking-wide" id="header-session-tracker">
              v4.2.0-STABLE | SESSION: TRKB_MODULATION_08
            </p>
          </div>
        </div>

        {/* System parameters tracker */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold tracking-wider uppercase font-sans text-slate-500" id="header-interactive-status">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isSimulating ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'}`}></span>
            <span className="text-slate-700">{isSimulating ? 'Active: Running Simulation' : 'Active: AlphaFold 3 Integration'}</span>
          </div>
          <div className="text-slate-300 hidden sm:block">|</div>
          <div className="text-slate-600">
            Target: <span className="text-sky-600 font-bold">{params.targetReceptor.split(' (')[0]}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-[10px] text-slate-600 flex items-center gap-1.5 font-bold">
            <Clock size={11} className="text-slate-400 animate-pulse" />
            <span>{timeStr || 'LIVE_CLOCK'}</span>
          </div>

          <div className="text-slate-300 hidden lg:block">|</div>

          {/* Web3 Wallet Auth widget */}
          <div className="flex items-center space-x-2">
            {walletAddress ? (
              <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-lg py-1 px-2.5 text-xs text-left">
                <div className="w-4.5 h-4.5 bg-orange-500 rounded-full flex items-center justify-center text-white font-sans text-[9px] uppercase font-bold">
                  🦊
                </div>
                <div className="flex flex-col">
                  <span className="text-[9px] font-sans font-bold text-slate-800 tracking-wide truncate max-w-[125px]">
                    {walletAddress.substring(0, 6)}...{walletAddress.substring(walletAddress.length - 4)}
                  </span>
                  <span className="text-[8px] font-sans text-orange-600 font-semibold tracking-wider uppercase leading-none">
                    Web3 Connected
                  </span>
                </div>
                <button
                  onClick={() => {
                    setWalletAddress(null);
                    localStorage.removeItem("walletconnect");
                  }}
                  className="hover:text-red-500 transition-colors font-sans text-[8px] px-1.5 py-0.5 rounded border border-slate-200 hover:border-red-300 bg-white cursor-pointer ml-1.5 text-slate-500 font-semibold uppercase shadow-sm"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleConnectWallet}
                disabled={isConnectingWallet}
                className="flex items-center space-x-1.5 hover:bg-orange-50 text-orange-600 font-sans text-[10px] px-2.5 py-1.5 rounded-lg border border-orange-200 bg-white cursor-pointer transition-all uppercase tracking-wider font-bold hover:border-orange-300 shadow-sm disabled:opacity-50"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21.56 10.37L12 1.34V.5h-.01v.84L2.44 10.37c-.32.3-.32.78 0 1.08.31.29.83.29 1.15 0l8.4-7.91 8.41 7.91c.32.29.83.29 1.15 0 .32-.3.32-.78 0-1.08zM12 21.5L4 14.5l8 3v4zM20 14.5l-8 7v-4l8-3z"/>
                </svg>
                <span>{isConnectingWallet ? 'Connecting...' : 'Connect Wallet'}</span>
              </button>
            )}
          </div>

          <div className="text-slate-300 hidden lg:block">|</div>

          {/* Google Drive Auth widget */}
          <div className="flex items-center" id="header-gdrive-auth">
            {user ? (
              <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-lg py-1 px-2.5 text-xs text-left">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User avatar" className="w-4.5 h-4.5 rounded-full border border-slate-200" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-4.5 h-4.5 bg-sky-600 rounded-full flex items-center justify-center text-white font-sans text-[9px] uppercase font-bold">
                    {user.email?.[0] || 'U'}
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="text-[9px] font-sans font-bold text-slate-800 tracking-wide truncate max-w-[125px]">
                    {user.displayName || user.email}
                  </span>
                  <span className="text-[8px] font-sans text-emerald-600 font-semibold tracking-wider uppercase leading-none">
                    Cloud Synced
                  </span>
                </div>
                <button
                  onClick={handleGoogleLogout}
                  className="hover:text-red-500 transition-colors font-sans text-[8px] px-1.5 py-0.5 rounded border border-slate-200 hover:border-red-300 bg-white cursor-pointer ml-1.5 text-slate-500 font-semibold uppercase shadow-sm"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                className="flex items-center space-x-1.5 hover:bg-sky-50 text-sky-600 font-sans text-[10px] px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white cursor-pointer transition-all uppercase tracking-wider font-bold hover:border-sky-300 shadow-sm"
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
      <div className="flex-1 flex overflow-hidden bg-slate-100">
        
        {/* PROJECT WORKSPACE SIDEBAR */}
        <div className={`bg-white border-r border-slate-200 shadow-[2px_0_8px_rgba(0,0,0,0.03)] flex flex-col shrink-0 transition-all duration-300 relative ${isSidebarOpen ? 'w-64' : 'w-0 border-r-0'}`}>
          <div className={`overflow-hidden flex flex-col h-full w-64 ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
            <div className="p-4 border-b border-slate-100">
              <h2 className="text-[10px] font-sans font-bold text-sky-600 uppercase tracking-widest flex items-center gap-2 mb-4">
                <FolderOpen size={12} />
                Project Workspace
              </h2>
            <div className="space-y-2">
              <button onClick={handleNewProject} className="w-full flex items-center justify-center gap-2 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-md py-1.5 text-[10px] font-sans font-bold uppercase transition-colors">
                <Plus size={12} /> New Project
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleSaveProject} disabled={!activeProject} className="flex items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 rounded-md py-1.5 text-[10px] font-sans font-semibold transition-colors">
                  <Save size={10} /> Save
                </button>
                <button onClick={handleSaveAsProject} disabled={!activeProject} className="flex items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 rounded-md py-1.5 text-[10px] font-sans font-semibold transition-colors">
                  <Save size={10} /> Save As
                </button>
              </div>
              <button onClick={handleArchiveProject} disabled={!activeProject} className="w-full flex items-center justify-center gap-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 text-rose-600 rounded-md py-1.5 text-[10px] font-sans transition-colors font-semibold">
                <Archive size={10} /> Archive Project
              </button>
            </div>
            
            {activeProject && (
              <div className="mt-4 p-2.5 bg-sky-50/50 rounded-lg border border-sky-100">
                <div className="text-[9px] text-sky-600 font-sans uppercase mb-1 font-semibold">Active Session</div>
                <div className="text-[11px] font-bold text-slate-800 truncate" title={activeProject.project_name}>
                  {activeProject.project_name}
                </div>
              </div>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            <h3 className="text-[9px] font-sans text-slate-500 uppercase tracking-widest mb-3 font-semibold">Session History</h3>
            {activeProject ? (
              <div className="space-y-3 mb-6 border-b border-slate-100 pb-4">
                {activeProject.transcript_history.length === 0 && (!activeProject.peptide_notes || Object.keys(activeProject.peptide_notes).length === 0) ? (
                  <div className="text-[10px] text-slate-400 font-sans italic">No events in this session.</div>
                ) : (
                  <div className="space-y-2 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:w-px before:bg-slate-200">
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
                        <div key={e.id} className="relative flex items-start justify-between md:justify-normal md:odd:flex-row-reverse group is-active py-1">
                          <div className="flex items-center justify-center w-2 h-2 rounded-full bg-sky-500 shrink-0 mx-auto z-10 box-content border-4 border-white mt-2"></div>
                          <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2.5 rounded-lg bg-white border border-slate-100 shadow-sm">
                            <div className="flex items-start justify-between space-x-2 mb-1">
                              <div className="font-bold text-slate-700 text-[10px] font-sans">{e.title}</div>
                              <time className="font-sans text-[8px] text-slate-400">{e.time.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</time>
                            </div>
                            <div className="text-[10px] text-slate-600 font-sans truncate">{e.content}</div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>
            ) : null}

            <h3 className="text-[9px] font-sans text-slate-500 uppercase tracking-widest mb-3 font-semibold">Recent Projects</h3>
            {recentProjects.length === 0 ? (
              <div className="text-[10px] text-slate-400 font-sans italic">No recent projects found.</div>
            ) : (
              <div className="space-y-2">
                {recentProjects.map(proj => (
                  <button 
                    key={proj.project_id}
                    onClick={() => handleOpenProject(proj.project_id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-2 ${
                      activeProject?.project_id === proj.project_id ? 'bg-sky-50 border-sky-200' : 'bg-white border-slate-100 hover:border-slate-300 shadow-sm'
                    }`}
                  >
                    <FileText size={12} className="text-sky-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-800 truncate">{proj.project_name}</div>
                      <div className="text-[9px] font-sans text-slate-400 mt-0.5">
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
        <main className="flex-1 overflow-y-auto max-w-7xl w-full mx-auto p-6 space-y-6 flex flex-col bg-slate-50">
        
        {!activeProject ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-10 h-full min-h-[600px] border border-dashed border-slate-300 rounded-2xl bg-white shadow-sm">
             <div className="w-16 h-16 rounded-2xl bg-sky-50 flex items-center justify-center text-sky-600 mb-6 drop-shadow-sm border border-sky-100">
                <Dna size={32} />
             </div>
             <h2 className="text-xl text-slate-800 font-semibold mb-2">No Active Workbench</h2>
             <p className="text-slate-500 font-sans text-sm max-w-md mb-8 leading-relaxed">
               Create a new project or open an existing session from the Project Workspace to initialize the simulation pipeline and access the engineering workbench.
             </p>
             <button onClick={handleNewProject} className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-6 py-3 rounded-xl font-sans text-xs font-bold transition-all shadow-md">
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
          <div className="lg:col-span-6 flex flex-col space-y-3 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            
            {/* Viewport tabs */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex space-x-2 bg-slate-50 p-1 rounded-lg border border-slate-100">
                <button
                  onClick={() => setActiveTab('visualizer')}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                    activeTab === 'visualizer' 
                      ? 'bg-white text-emerald-700 shadow-sm border border-slate-200' 
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  id="tab-visualizer"
                >
                  3D Ribbon Fold
                </button>
                <button
                  onClick={() => setActiveTab('bbb')}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                    activeTab === 'bbb' 
                      ? 'bg-white text-emerald-700 shadow-sm border border-slate-200' 
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  id="tab-bbb"
                >
                  BBB transcellular Chip
                </button>
              </div>
              <span className="text-[10px] font-sans font-semibold text-slate-400">DYNAMIC PHYSICAL PREVIEW</span>
            </div>

            {/* Viewport content */}
            <div className="flex-1 flex flex-col justify-center min-h-[294px]">
              {activeTab === 'visualizer' ? (
                <div className="flex flex-col space-y-3 justify-center">
                  <ThreeDModel
                    sequence={selectedId ? (candidates.find(c => c.id === selectedId)?.sequence || 'AVLFGGWWYYKK') : 'AVLFGGWWYYKK'}
                    isFolded={currentStage === 'alphafold' || currentStage === 'engineering' || currentStage === 'microfluidics' || currentStage === 'completed'}
                    targetReceptor={params?.targetReceptor}
                  />
                  <div className="text-left font-sans text-[11px] text-slate-500 leading-normal flex items-start space-x-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Info size={14} className="mt-0.5 text-emerald-600 shrink-0" />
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
                  <div className="text-left font-sans text-[11px] text-slate-500 leading-normal flex items-start space-x-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Info size={14} className="mt-0.5 text-amber-600 shrink-0" />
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
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-left flex flex-col">
          <div className="bg-slate-50 border-b border-slate-100 px-6 py-3 flex items-center justify-between">
            <span className="text-[11px] font-sans font-bold tracking-wider text-slate-600 flex items-center space-x-2 uppercase">
              <Terminal size={14} className="text-emerald-600 animate-pulse" />
              <span>Real-Time Analysis Progress Logs</span>
            </span>
            <span className="text-[9px] font-sans font-bold text-emerald-600/80">SIMULATION_TRACE_ONLINE</span>
          </div>

          <div className="p-5 bg-white font-mono text-[11px] leading-relaxed max-h-[140px] overflow-y-auto space-y-2 text-left custom-scrollbar h-[116px]" id="logs-container">
            {logs.length === 0 ? (
              <div className="text-slate-400 flex items-center space-x-1.5 select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300 animate-pulse block"></span>
                <span>Console trace dormant. Initiate parameters and click "Execute" or "Start Step-by-Step" above to activate biophysics logs.</span>
              </div>
            ) : (
              logs.map((log) => {
                let colorClass = 'text-slate-600';
                if (log.type === 'success') colorClass = 'text-emerald-600 font-semibold';
                else if (log.type === 'warning') colorClass = 'text-amber-500 text-amber-600';
                else if (log.type === 'error') colorClass = 'text-red-600 font-bold';

                let prefix = '⚙️ [SYSTEM]';
                if (log.stage === 'generation') prefix = '🧠 [GEN_AI]';
                else if (log.stage === 'alphafold') prefix = '🔬 [AF3_Prediction]';
                else if (log.stage === 'engineering') prefix = '🧪 [CONJULATION]';
                else if (log.stage === 'microfluidic') prefix = '🔬 [BBB_CHIP]';

                return (
                  <div key={log.id} className="flex select-text leading-relaxed">
                    <span className="text-slate-400 mr-2 shrink-0">[{log.timestamp}]</span>
                    <span className="mr-2 text-slate-700 shrink-0 font-bold">{prefix}</span>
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
          onUpdateCandidateSequence={handleUpdateCandidateSequence}
          onAddCandidates={handleBatchAddCandidates}
        />
        </>
        )}

      </main>
      </div>

      {/* Prompt Dialog */}
      {promptDialog?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 w-full max-w-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-4 font-sans">{promptDialog.text}</h3>
            <form onSubmit={handlePromptSubmit}>
              <input 
                type="text" 
                name="promptVal" 
                defaultValue={promptDialog.defaultVal} 
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 mb-5 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm font-sans" 
                autoFocus 
              />
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={handlePromptCancel} className="px-5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-sm transition-colors uppercase tracking-wide">Confirm</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sleek footer section */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 font-sans w-full mt-auto" id="app-footer">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center space-x-1.5"><ShieldCheck size={14} className="text-emerald-600" /> <span className="font-semibold text-slate-600">Peptide Pipeline Sandbox v4.2.0 • Pre-clinical Use Only</span></span>
          <span className="hidden md:inline text-slate-300">|</span>
          <span className="hidden md:inline text-slate-400 font-medium">PROCESSOR LOAD: 42% | GPU-CLUSTER-A ACTIVE</span>
        </div>
        <div className="flex items-center gap-4 mt-2 sm:mt-0 font-medium">
          <span>LATENCY: 12ms</span>
          <span className="text-emerald-600 font-bold uppercase flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            SYSTEM ONLINE
          </span>
          <span className="text-slate-300">|</span>
          <a
            href="https://ai.studio/build"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-emerald-600 transition-colors flex items-center space-x-1 font-semibold text-slate-500"
          >
            <span>Google AI Studio Build</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </footer>

    </div>
  );
}

export default App;
