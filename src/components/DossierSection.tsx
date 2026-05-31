import React, { useState, useEffect, useRef } from 'react';
import { PeptideCandidate, PipelineParams, AuraProject, ChatMessage } from '../types';
import { User } from 'firebase/auth';
import { exportPipelineReport, exportSinglePeptideDossier, exportAllLeadsZip } from '../lib/googleDriveService';
import { DiscoveryPipeline } from '../lib/DiscoveryPipeline';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  Search, 
  Brain, 
  FileText, 
  Cpu, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  Send, 
  Sparkles, 
  BarChart2, 
  TrendingUp, 
  Award, 
  Info,
  CloudUpload,
  Lock,
  Check,
  ClipboardList,
  Database,
  Mic,
  MicOff,
  Volume2,
  Download,
  Upload,
  Activity,
  MessageSquare,
  Bookmark,
  AlertTriangle
} from 'lucide-react';
import { 
  BarChart as RechartsBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Cell 
} from 'recharts';
import { motion } from 'motion/react';
import { ThreeDModel } from './ThreeDModel';
import { calculateMolecularMass, calculateNetCharge, calculateGravyHydrophobicity, calculateMPOScores } from '../lib/bioinformatics';
import { MPORadarChart } from './MPORadarChart';
import { GenomicValidation } from './GenomicValidation';
import { PatientSimulation } from './PatientSimulation';
import { SynthesisEstimator } from './SynthesisEstimator';
import { ToxicityProfile } from './ToxicityProfile';

const COLORS = [
  '#ef4444', // 0-20
  '#f59e0b', // 21-40
  '#3b82f6', // 41-60
  '#34d399', // 61-80
  '#10b981', // 81-100
];

const MotionBarShape = (props: any) => {
  const { fill, x, y, width, height, index } = props;
  
  if (
    typeof x !== 'number' || 
    typeof y !== 'number' || 
    typeof width !== 'number' || 
    typeof height !== 'number' || 
    width <= 0 || 
    height <= 0
  ) {
    return null;
  }

  const finalColor = fill || COLORS[index % COLORS.length] || '#10b981';

  return (
    <motion.rect
      x={x}
      y={y + height}
      width={width}
      height={0}
      fill={finalColor}
      rx={4}
      ry={4}
      initial={{ y: y + height, height: 0 }}
      animate={{ y: y, height: height }}
      transition={{
        type: 'spring',
        stiffness: 85,
        damping: 14,
        mass: 0.8,
        delay: (index || 0) * 0.08,
      }}
    />
  );
};

interface AminoAcidInfo {
  code: string;       // 1-letter code
  name: string;       // 3-letter code
  fullName: string;   // Full name
  group: 'Hydrophobic' | 'Basic' | 'Acidic' | 'Polar';
  color: string;      // Tailwind class codes
}

const AMINO_ACID_CLASSES: AminoAcidInfo[] = [
  { code: 'A', name: 'ALA', fullName: 'Alanine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'G', name: 'GLY', fullName: 'Glycine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'V', name: 'VAL', fullName: 'Valine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'L', name: 'LEU', fullName: 'Leucine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'I', name: 'ILE', fullName: 'Isoleucine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'P', name: 'PRO', fullName: 'Proline', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'F', name: 'PHE', fullName: 'Phenylalanine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'W', name: 'TRP', fullName: 'Tryptophan', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'M', name: 'MET', fullName: 'Methionine', group: 'Hydrophobic', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' },
  { code: 'K', name: 'LYS', fullName: 'Lysine', group: 'Basic', color: 'text-blue-400 border-blue-500/20 bg-blue-500/5' },
  { code: 'R', name: 'ARG', fullName: 'Arginine', group: 'Basic', color: 'text-blue-400 border-blue-500/20 bg-blue-500/5' },
  { code: 'H', name: 'HIS', fullName: 'Histidine', group: 'Basic', color: 'text-blue-400 border-blue-500/20 bg-blue-500/5' },
  { code: 'D', name: 'ASP', fullName: 'Aspartate', group: 'Acidic', color: 'text-red-405 border-red-500/20 bg-red-500/5' },
  { code: 'E', name: 'GLU', fullName: 'Glutamate', group: 'Acidic', color: 'text-red-405 border-red-500/20 bg-red-500/5' },
  { code: 'N', name: 'ASN', fullName: 'Asparagine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
  { code: 'Q', name: 'GLN', fullName: 'Glutamine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
  { code: 'S', name: 'SER', fullName: 'Serine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
  { code: 'T', name: 'THR', fullName: 'Threonine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
  { code: 'Y', name: 'TYR', fullName: 'Tyrosine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
  { code: 'C', name: 'CYS', fullName: 'Cysteine', group: 'Polar', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' }
];

export const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  if (typeof window === 'undefined' || !window.atob) {
    return new ArrayBuffer(0);
  }
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
};

export const decodePCMToAudioBuffer = (audioCtx: AudioContext, base64Data: string, sampleRate: number = 24000): AudioBuffer => {
  if (typeof window === 'undefined' || !window.atob) {
    return audioCtx.createBuffer(1, 1, sampleRate);
  }
  const binaryString = window.atob(base64Data);
  const len = binaryString.length;
  const numSamples = len / 2;
  const float32Data = new Float32Array(numSamples);
  
  for (let i = 0; i < numSamples; i++) {
    const byte0 = binaryString.charCodeAt(i * 2);
    const byte1 = binaryString.charCodeAt(i * 2 + 1);
    let val = byte0 | (byte1 << 8);
    if (val & 0x8000) {
      val |= ~0xFFFF;
    }
    float32Data[i] = val / 32768;
  }
  
  const buffer = audioCtx.createBuffer(1, numSamples, sampleRate);
  buffer.copyToChannel(float32Data, 0);
  return buffer;
};

export const downsampleAudio = (buffer: Float32Array, inputSampleRate: number, outputSampleRate: number): Float32Array => {
  if (inputSampleRate === outputSampleRate) {
    return buffer;
  }
  const sampleRateRatio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    let staticAccum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      staticAccum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? staticAccum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
};

export const float32ToInt16PCM = (float32Array: Float32Array): ArrayBuffer => {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  let offset = 0;
  for (let i = 0; i < float32Array.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return buffer;
};

export const base64EncodeBuffer = (buffer: ArrayBuffer): string => {
  if (typeof window === 'undefined' || !window.btoa) {
    return '';
  }
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

export interface DossierSectionProps {
  candidates: PeptideCandidate[];
  selectedId: string | null;
  onSelectCandidate: (id: string) => void;
  params: PipelineParams;
  user: User | null;
  token: string | null;
  onTriggerGoogleLogin: () => void;
  activeProject?: AuraProject | null;
  onProjectChatUpdate?: (chat: ChatMessage) => void;
  onProjectNoteUpdate?: (peptideId: string, note: string) => void;
  onUpdateCandidateSequence?: (id: string, sequence: string) => void;
  onToggleCyclization?: (id: string, isCyclized: boolean) => void;
  onAddCandidates?: (newCandidates: PeptideCandidate[]) => void;
  pinnedIds?: string[];
  onTogglePinCandidate?: (candidate: PeptideCandidate) => void;
  membershipTier?: 'Academic (Free)' | 'Biotech Pro' | 'Enterprise Lab';
  onUpgradePrompt?: () => void;
}

export const DossierSection: React.FC<DossierSectionProps> = ({
  candidates,
  selectedId,
  onSelectCandidate,
  params,
  user,
  token,
  onTriggerGoogleLogin,
  activeProject,
  onProjectChatUpdate,
  onProjectNoteUpdate,
  onUpdateCandidateSequence,
  onToggleCyclization,
  onAddCandidates,
  pinnedIds = [],
  onTogglePinCandidate,
  membershipTier = 'Academic (Free)',
  onUpgradePrompt
}) => {
  const [filter, setFilter] = useState<'all' | 'passed_bbb' | 'failed_bbb' | 'sorted_out'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'efficacy' | 'affinity' | 'bbb' | 'mass' | 'charge' | 'hydrophobicity'>('default');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [syncSort, setSyncSort] = useState(true);
  const [researchBrief, setResearchBrief] = useState<string | null>(null);
  const [isLoadingBrief, setIsLoadingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'dossier' | 'analytics' | 'comparison' | 'alphafold' | 'toxicity' | 'crispr' | 'simulation' | 'synthesis'>('analytics');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [hoveredCell, setHoveredCell] = useState<{ mw: string, eff: string, candidates: PeptideCandidate[] } | null>(null);
  const [heatmapFilter, setHeatmapFilter] = useState<'all' | 'lead'>('all');
  const [activeResidueIndex, setActiveResidueIndex] = useState<number | null>(null);

  // Private Candidate Comments & Manual Direct Sequence Inputs states
  const [privateComment, setPrivateComment] = useState('');
  const [privateAnalyticalNotes, setPrivateAnalyticalNotes] = useState('');
  const [analyticalNotesSavedStatus, setAnalyticalNotesSavedStatus] = useState('');
  const [manualInputSeq, setManualInputSeq] = useState('');
  const [manualInputError, setManualInputError] = useState('');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    if (selectedId) {
      const persisted = localStorage.getItem(`private_comment_${selectedId}`);
      setPrivateComment(persisted || '');
      
      const persistedAnalytical = localStorage.getItem(`private_analytical_notes_${selectedId}`);
      setPrivateAnalyticalNotes(persistedAnalytical || '');
      setAnalyticalNotesSavedStatus('');
      
      const cand = candidates.find(c => c.id === selectedId);
      if (cand) {
        setManualInputSeq(cand.sequence);
      }
      setManualInputError('');
    } else {
      setPrivateComment('');
      setPrivateAnalyticalNotes('');
      setAnalyticalNotesSavedStatus('');
      setManualInputSeq('');
      setManualInputError('');
    }
  }, [selectedId, candidates]);

  // High-throughput batch uploading states
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchProcessed, setBatchProcessed] = useState(0);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);
  
  // Batch AlphaFold States
  const [isBatchAf3Running, setIsBatchAf3Running] = useState(false);
  const [batchAf3Progress, setBatchAf3Progress] = useState({ total: 0, completed: 0 });
  const [batchAf3Message, setBatchAf3Message] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync sorting automatically whenever the pipeline completes a new run
  useEffect(() => {
    if (!syncSort) return;
    const hasCompletedEfficacy = candidates.some(c => c.in_vivo_efficacy !== null && c.in_vivo_efficacy !== undefined);
    if (hasCompletedEfficacy) {
      if (sortBy === 'default') {
        setSortBy('efficacy');
      }
    }
  }, [candidates, syncSort, sortBy]);

  // Sync tab choice with candidate selections
  useEffect(() => {
    if (selectedId) {
      setActiveRightTab('dossier');
    }
  }, [selectedId]);

  // Google Drive Saving State
  const [isSavingPoolDrive, setIsSavingPoolDrive] = useState(false);
  const [drivePoolSuccessUrl, setDrivePoolSuccessUrl] = useState<string | null>(null);
  const [drivePoolError, setDrivePoolError] = useState<string | null>(null);

  const [isCreatingForm, setIsCreatingForm] = useState(false);
  const [formSuccessUrl, setFormSuccessUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [isExportingAllLeads, setIsExportingAllLeads] = useState(false);
  const [exportAllSuccessUrl, setExportAllSuccessUrl] = useState<string | null>(null);
  const [exportAllError, setExportAllError] = useState<string | null>(null);

  const [isSavingDossierDrive, setIsSavingDossierDrive] = useState(false);
  const [driveDossierSuccessUrl, setDriveDossierSuccessUrl] = useState<string | null>(null);
  const [driveDossierError, setDriveDossierError] = useState<string | null>(null);
  
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  useEffect(() => {
    setDriveDossierSuccessUrl(null);
    setDriveDossierError(null);
  }, [selectedId]);

  const handleDownloadPdf = async () => {
    if (!selectedId || !selectedCandidate) return;
    try {
      setIsDownloadingPdf(true);
      const element = document.getElementById('candidate-dossier-content');
      if (!element) return;
      
      const canvas = await html2canvas(element, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`Peptide_Dossier_${selectedCandidate?.sequence || selectedId}.pdf`);
    } catch(err) {
      console.error(err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleSavePoolToDrive = async () => {
    if (!token) {
      onTriggerGoogleLogin();
      return;
    }
    try {
      setIsSavingPoolDrive(true);
      setDrivePoolError(null);
      setDrivePoolSuccessUrl(null);
      const res = await exportPipelineReport(token, candidates, params.targetReceptor);
      setDrivePoolSuccessUrl(res.webViewLink || '#');
    } catch (err: any) {
      setDrivePoolError(err.message || 'Unknown save error');
    } finally {
      setIsSavingPoolDrive(false);
    }
  };

  const handleSaveDossierToDrive = async () => {
    if (!token) {
      onTriggerGoogleLogin();
      return;
    }
    if (!selectedCandidate) return;
    try {
      setIsSavingDossierDrive(true);
      setDriveDossierError(null);
      setDriveDossierSuccessUrl(null);
      const res = await exportSinglePeptideDossier(
        token,
        selectedCandidate,
        params.targetReceptor,
        researchBrief || 'Simulation active'
      );
      setDriveDossierSuccessUrl(res.webViewLink || '#');
    } catch (err: any) {
      setDriveDossierError(err.message || 'Unknown save error');
    } finally {
      setIsSavingDossierDrive(false);
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds(prev => {
      let next;
      if (prev.includes(id)) {
        next = prev.filter(x => x !== id);
      } else {
        next = [...prev, id];
      }
      return next;
    });
  };

  const handleExportCSV = () => {
    if (processedCandidates.length === 0) return;
    const headers = ['Sequence', 'Original Sequence', 'Status', 'Binding Affinity (Kd nM)', 'BBB Permeability (%)', 'In Vivo Efficacy (%)', 'Charge', 'Hydrophobicity', 'Molecular Weight (Da)', 'Delivery Vehicle'];
    const rows = processedCandidates.map(c => [
      c.sequence,
      c.originalSequence,
      c.status,
      c.binding_affinity_kd !== null ? c.binding_affinity_kd.toFixed(1) : 'Pending',
      c.bbb_permeability_rate !== null ? c.bbb_permeability_rate.toFixed(1) : 'Pending',
      c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null ? c.in_vivo_efficacy : 'Pending',
      c.charge,
      c.hydrophobicity,
      c.molWeight,
      c.delivery_vehicle_type
    ]);
    
    // Construct properly structured CSV file output
    const metaHeader = `"Target Receptor","${params.targetReceptor.replace(/"/g, '""')}"`;
    const csvContent = [metaHeader, headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `peptide_candidates_filtered_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportFASTA = () => {
    if (processedCandidates.length === 0) return;
    
    // Normalize Project ID for headers - replace spaces with underscores, fallback if none
    const projId = activeProject?.project_id ? activeProject.project_id.replace(/\s+/g, '_') : 'AURA_PROJECT';
    
    // Construct structural biology formatted FASTA entries using strictly conformant biology syntax (LF endings)
    const fastaLines = processedCandidates.map(c => {
      const kdVal = c.binding_affinity_kd !== null ? `${c.binding_affinity_kd.toFixed(1)}nM` : 'Pending';
      const chargeVal = c.charge > 0 ? `+${c.charge}` : `${c.charge}`;
      return `>${projId}_${c.id} [Kd=${kdVal}, Charge=${chargeVal}]\n${c.sequence}`;
    });
    
    // Add critical trailing newline to prevent parse failures in standard modeling engines
    const fastaContent = fastaLines.join('\n') + '\n';
    
    const blob = new Blob([fastaContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `peptide_library_${projId}_${new Date().toISOString().split('T')[0]}.fasta`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBatchAf3Screen = async () => {
    if (compareIds.length === 0) return;
    
    setIsBatchAf3Running(true);
    setBatchAf3Message(null);
    setBatchAf3Progress({ total: compareIds.length, completed: 0 });
    
    // Process AF3 queries in parallel batches
    const BATCH_SIZE = 4;
    for (let i = 0; i < compareIds.length; i += BATCH_SIZE) {
      const batchIds = compareIds.slice(i, i + BATCH_SIZE);
      const batchPromises = batchIds.map(async (id) => {
        const candidate = candidates.find(c => c.id === id);
        if (!candidate) return;
        
        try {
          // Pre-warm the cache or submit the jobs
          await fetch('/api/predict/af3', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sequence: candidate.sequence, targetReceptor: params?.targetReceptor || 'TrkB Receptor' })
          });
        } catch (error) {
          console.error(`Error triggering AF3 for candidate ${id}:`, error);
        }
      });
      
      await Promise.all(batchPromises);
      setBatchAf3Progress(prev => ({ ...prev, completed: Math.min(prev.total, prev.completed + batchIds.length) }));
    }
    
    setBatchAf3Message(`Successfully dispatched ${compareIds.length} parallel AlphaFold jobs.`);
    setIsBatchAf3Running(false);
    
    setTimeout(() => {
      setBatchAf3Message(null);
    }, 5000);
  };

  // Batch Ingestion and high-throughput parsing logic
  const parseFASTA = (text: string): string[] => {
    const sequences: string[] = [];
    const lines = text.split(/\r?\n/);
    let currentSeq = '';
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('>')) {
        if (currentSeq) {
          sequences.push(currentSeq);
          currentSeq = '';
        }
      } else {
        const cleanLine = trimmed.replace(/[^A-Z]/gi, '').toUpperCase();
        currentSeq += cleanLine;
      }
    }
    if (currentSeq) {
      sequences.push(currentSeq);
    }
    return sequences.filter(s => s.length >= 4);
  };

  const parseCSV = (text: string): string[] => {
    const sequences: string[] = [];
    const lines = text.split(/\r?\n/);
    if (lines.length === 0) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"']/g, ''));
    let seqColIndex = headers.findIndex(h => h.includes('sequence') || h.includes('seq') || h === 'peptide');
    
    if (seqColIndex === -1) {
      const sampleRows = lines.slice(0, Math.min(5, lines.length)).map(l => l.split(','));
      let maxValidCount = -1;
      let fallbackColIdx = 0;
      
      const colCount = sampleRows[0]?.length || 0;
      for (let colIdx = 0; colIdx < colCount; colIdx++) {
        let validCount = 0;
        for (const row of sampleRows) {
          if (!row || row.length <= colIdx) continue;
          const val = row[colIdx]?.trim().replace(/['"']/g, '') || '';
          if (val && /^[ARNDCQEGHILKMFPSTWYV]+$/i.test(val)) {
            validCount++;
          }
        }
        if (validCount > maxValidCount) {
          maxValidCount = validCount;
          fallbackColIdx = colIdx;
        }
      }
      seqColIndex = fallbackColIdx;
    }
    
    const startsWithHeader = headers.some(h => h.includes('sequence') || h.includes('seq') || h === 'peptide' || h.includes('status') || h.includes('affinity') || h.includes('kd'));
    const startRow = startsWithHeader ? 1 : 0;
    
    for (let i = startRow; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(',');
      if (cols.length > seqColIndex) {
        const pSeq = cols[seqColIndex].trim().replace(/['"']/g, '').replace(/[^A-Z]/gi, '').toUpperCase();
        if (pSeq && pSeq.length >= 4) {
          sequences.push(pSeq);
        }
      }
    }
    
    return sequences;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isBatchProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isBatchProcessing) return;
    
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
    // reset selection for future triggering
    if (e.target) {
      e.target.value = '';
    }
  };

  const processFile = (file: File) => {
    const reader = new FileReader();
    setBatchError(null);
    setBatchSuccess(null);
    
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) {
        setBatchError("Could not retrieve file content stream.");
        return;
      }
      
      let parsedSequences: string[] = [];
      const fileName = file.name.toLowerCase();
      if (fileName.endsWith('.csv')) {
        parsedSequences = parseCSV(text);
      } else if (fileName.endsWith('.fasta') || fileName.endsWith('.fa')) {
        parsedSequences = parseFASTA(text);
      } else {
        if (text.includes('>')) {
          parsedSequences = parseFASTA(text);
        } else if (text.includes(',')) {
          parsedSequences = parseCSV(text);
        } else {
          parsedSequences = text
            .split(/\r?\n/)
            .map(l => l.trim().replace(/[^A-Z]/gi, '').toUpperCase())
            .filter(l => l.length >= 4);
        }
      }
      
      if (parsedSequences.length === 0) {
        setBatchError("Could not extract any standard peptide sequence residues (A-Z) >= 4mer length.");
        return;
      }

      if (membershipTier === 'Academic (Free)' && parsedSequences.length > 10) {
        setShowUpgradeModal(true);
        setBatchError(`Academic Tier Limiter: Cohort batches are capped at 10 rows. Your file contains ${parsedSequences.length} sequences.`);
        return;
      }
      
      startBatchProcessing(parsedSequences);
    };
    reader.readAsText(file);
  };

  const startBatchProcessing = async (sequences: string[]) => {
    setIsBatchProcessing(true);
    setBatchTotal(sequences.length);
    setBatchProcessed(0);
    setBatchError(null);
    setBatchSuccess(null);
    
    const newCandidates: PeptideCandidate[] = [];
    let index = 0;
    
    const processTick = () => {
      if (index >= sequences.length) {
        // Complete full batch insertion locally (just in case)
        if (onAddCandidates) {
          onAddCandidates(newCandidates);
        }
        
        // Screening cohort auto-sort: Descending order by efficacy
        setTimeout(() => {
          setSortBy('efficacy');
          setSortOrder('desc');
          setIsBatchProcessing(false);
          setBatchSuccess(`Successfully screened and indexed ${sequences.length} peptide trajectories.`);
        }, 150);
        return;
      }
      
      const seq = sequences[index];
      const cleanSeq = seq.replace(/[^A-Z]/gi, '').toUpperCase();
      
      const mass = calculateMolecularMass(cleanSeq);
      const charge = calculateNetCharge(cleanSeq);
      const hydrophobicity = calculateGravyHydrophobicity(cleanSeq);
      
      // Predict KD structural affinity binding (simulated standard range 10-500nM)
      const rawKd = parseFloat((Math.random() * 490 + 10).toFixed(2));
      const passedKd = rawKd < params.kdThreshold;
      
      // Microfluidic Conjugation Vehicle
      const hasVehicle = params.vehicleType !== 'None';
      const displaySequence = hasVehicle ? `${params.vehicleType}-${cleanSeq}` : cleanSeq;
      
      // BBB transcellular bypass rate
      let bbbRate = 0;
      if (hasVehicle) {
        bbbRate = parseFloat((Math.random() * 23.5 + 75.0).toFixed(1));
      } else {
        bbbRate = parseFloat((Math.random() * 2.4 + 0.1).toFixed(1));
      }
      const passedBbb = bbbRate > params.bbbThreshold;
      
      let status: PeptideCandidate['status'] = 'raw';
      if (!passedKd) {
        status = 'sorted_out';
      } else if (passedBbb) {
        status = 'passed_bbb';
      } else {
        status = 'failed_bbb';
      }
      
      // Calculate clinical-efficacy outcome weighting
      const affinityScore = Math.max(0, Math.min(100, 100 * (1 - (rawKd - 10) / 240)));
      const permeabilityScore = Math.max(0, Math.min(100, bbbRate));
      const weightedScore = (affinityScore * 0.4) + (permeabilityScore * 0.6);
      const inVivoEfficacy = Math.round(weightedScore);
      
      const item: PeptideCandidate = {
        id: `PEPTIDE-B${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        sequence: displaySequence,
        originalSequence: cleanSeq,
        binding_affinity_kd: rawKd,
        has_delivery_vehicle: hasVehicle,
        delivery_vehicle_type: params.vehicleType,
        bbb_permeability_rate: bbbRate,
        status: status,
        charge: charge,
        hydrophobicity: hydrophobicity,
        molWeight: mass,
        in_vivo_efficacy: inVivoEfficacy
      };
      
      newCandidates.push(item);
      
      // Incrementally update candidate list view
      if (onAddCandidates) {
        onAddCandidates([item]);
      }
      
      setBatchProcessed(prev => prev + 1);
      index++;
      
      setTimeout(processTick, 35); // 35ms per candidate sequence creates a highly-responsive live streaming viewport
    };
    
    processTick();
  };

  // Notes state for active candidate
  const [peptideNote, setPeptideNote] = useState('');
  
  useEffect(() => {
    if (activeProject && selectedId) {
      setPeptideNote(activeProject.peptide_notes?.[selectedId] || '');
    } else {
      setPeptideNote('');
    }
  }, [activeProject, selectedId]);

  const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setPeptideNote(val);
    if (selectedId && onProjectNoteUpdate) {
      onProjectNoteUpdate(selectedId, val);
    }
  };

  const [chatInput, setChatInput] = useState('');
  const fallbackChatLog = useState<{ sender: 'user' | 'scholar'; text: string; timestamp?: string }[]>([]);
  const chatLog = activeProject ? activeProject.transcript_history : fallbackChatLog[0];
  const setFallbackChatLog = fallbackChatLog[1];
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Gemini Multimodal Live API WebSocket state & references
  const [liveSyncState, setLiveSyncState] = useState<'Disconnected' | 'Connecting' | 'Live Sync Active'>('Disconnected');
  const liveWsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const micNodeRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef<number>(0);

  const cleanupLiveSync = () => {
    setLiveSyncState('Disconnected');
    
    if (liveWsRef.current) {
      try { liveWsRef.current.close(); } catch (_) {}
      liveWsRef.current = null;
    }
    if (micNodeRef.current) {
      try { micNodeRef.current.disconnect(); } catch (_) {}
      micNodeRef.current = null;
    }
    if (micStreamRef.current) {
      try {
        micStreamRef.current.getTracks().forEach(track => track.stop());
      } catch (_) {}
      micStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (_) {}
      audioContextRef.current = null;
    }
  };

  const startLiveSync = async () => {
    try {
      setLiveSyncState('Connecting');

      // 1. Guard check for missing Gemini API key credentials gracefully
      let geminiApiKey: string | undefined = undefined;
      try {
        geminiApiKey = ((import.meta as any).env && (import.meta as any).env.VITE_GEMINI_API_KEY) || (window as any).VITE_GEMINI_API_KEY;
      } catch (_) {}

      let isBackendKeyActive = false;
      try {
        const healthRes = await fetch('/api/health');
        if (healthRes.ok) {
          const healthData = await healthRes.json();
          isBackendKeyActive = !!healthData.apiActive;
        }
      } catch (err) {
        console.warn("[LiveSync] Failed to verify API key status from backend health check:", err);
      }

      if (!geminiApiKey && !isBackendKeyActive) {
        console.warn("[LiveSync] Missing Gemini API key variable. WebSocket initialization aborted to prevent exceptions.");
        setLiveSyncState('Disconnected');
        
        const keyWarning: ChatMessage = {
          id: Math.random().toString(),
          sender: 'scholar',
          text: "⚠️ **Live Sync Connection Aborted**: A valid `GEMINI_API_KEY` is not defined in the workspace environment or Server secrets. Please mount your key via the AI Studio Settings to activate the real-time Multimodal Live AI co-pilot.",
          timestamp: new Date().toISOString()
        };
        
        if (activeProject && onProjectChatUpdate) {
          onProjectChatUpdate(keyWarning);
        } else {
          setFallbackChatLog(prev => [...prev, keyWarning]);
        }
        return;
      }

      // 2. Safely initialize AudioContext
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        console.warn("[LiveSync] AudioContext API is unsupported or disabled in the current browser frame configuration.");
        setLiveSyncState('Disconnected');
        return;
      }

      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;
      nextPlayTimeRef.current = audioCtx.currentTime;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        }
      });
      micStreamRef.current = stream;

      const sourceNode = audioCtx.createMediaStreamSource(stream);
      const micNode = audioCtx.createScriptProcessor(4096, 1, 1);
      micNodeRef.current = micNode;

      sourceNode.connect(micNode);
      micNode.connect(audioCtx.destination);

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/live-ws`;
      const ws = new WebSocket(wsUrl);
      liveWsRef.current = ws;

      ws.onopen = () => {
        setLiveSyncState('Live Sync Active');
        const syncMsg: ChatMessage = {
          id: Math.random().toString(),
          sender: 'scholar',
          text: "🚀 **Live Sync Active**: Professional Biotech Computational Research Co-Pilot engaged. Audio channel synced. Speak naturally to Mutate, Screen, or ask questions.",
          timestamp: new Date().toISOString()
        };
        if (activeProject && onProjectChatUpdate) {
          onProjectChatUpdate(syncMsg);
        } else {
          setFallbackChatLog(prev => [...prev, syncMsg]);
        }
      };

      ws.onmessage = async (event) => {
        try {
          const message = JSON.parse(event.data);
          
          if (message.audio) {
            const base64pcm = message.audio;
            const audioBuffer = decodePCMToAudioBuffer(audioCtx, base64pcm, 24000);
            
            let playTime = nextPlayTimeRef.current;
            if (playTime < audioCtx.currentTime) {
              playTime = audioCtx.currentTime + 0.05;
            }
            
            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioCtx.destination);
            source.start(playTime);
            nextPlayTimeRef.current = playTime + audioBuffer.duration;
          }

          if (message.interrupted) {
            nextPlayTimeRef.current = audioCtx.currentTime;
          }

          if (message.toolCall) {
            const { functionCalls } = message.toolCall;
            if (functionCalls) {
              for (const call of functionCalls) {
                console.log("[LiveSync] Executing toolCall:", call);
                
                if (call.name === "mutate_position") {
                  const { position, residue } = call.args;
                  let singleLetter = String(residue).trim();
                  const aminoMap: Record<string, string> = {
                    'ala': 'A', 'arg': 'R', 'asn': 'N', 'asp': 'D', 'cys': 'C', 'gln': 'Q', 'glu': 'E', 'gly': 'G', 'his': 'H',
                    'ile': 'I', 'leu': 'L', 'lys': 'K', 'met': 'M', 'phe': 'F', 'pro': 'P', 'ser': 'S', 'thr': 'T', 'trp': 'W',
                    'tyr': 'Y', 'val': 'V',
                    'alanine': 'A', 'arginine': 'R', 'asparagine': 'N', 'aspartate': 'D', 'aspartic acid': 'D', 'cysteine': 'C',
                    'glutamine': 'Q', 'glutamate': 'E', 'glutamic acid': 'E', 'glycine': 'G', 'histidine': 'H', 'isoleucine': 'I',
                    'leucine': 'L', 'lysine': 'K', 'methionine': 'M', 'phenylalanine': 'F', 'proline': 'P', 'serine': 'S',
                    'threonine': 'T', 'tryptophan': 'W', 'tyrosine': 'Y', 'valine': 'V'
                  };
                  if (singleLetter.length > 1) {
                    singleLetter = aminoMap[singleLetter.toLowerCase()] || singleLetter[0].toUpperCase();
                  } else {
                    singleLetter = singleLetter.toUpperCase();
                  }

                  if (selectedCandidate && onUpdateCandidateSequence) {
                    const oldSeq = selectedCandidate.sequence;
                    const idx = Number(position) - 1;
                    const prefixIndex = oldSeq.indexOf('-');
                    let newSeq = "";
                    if (prefixIndex !== -1) {
                      const prefix = oldSeq.substring(0, prefixIndex + 1);
                      const peptidePart = oldSeq.substring(prefixIndex + 1);
                      if (idx >= 0 && idx < peptidePart.length) {
                        const newPeptidePart = peptidePart.substring(0, idx) + singleLetter + peptidePart.substring(idx + 1);
                        newSeq = prefix + newPeptidePart;
                      }
                    } else {
                      if (idx >= 0 && idx < oldSeq.length) {
                        newSeq = oldSeq.substring(0, idx) + singleLetter + oldSeq.substring(idx + 1);
                      }
                    }
                    if (newSeq) {
                      onUpdateCandidateSequence(selectedCandidate.id, newSeq);
                      const actMsg: ChatMessage = {
                        id: Math.random().toString(),
                        sender: 'scholar',
                        text: `🔄 **Comp-Bio Action**: Executed residue mutation command at position **${position}** to **${singleLetter}** (${residue}). Refactoring helical docking coordinate space...`,
                        timestamp: new Date().toISOString()
                      };
                      if (activeProject && onProjectChatUpdate) {
                        onProjectChatUpdate(actMsg);
                      } else {
                        setFallbackChatLog(prev => [...prev, actMsg]);
                      }
                    }
                  }
                } else if (call.name === "run_batch_screening") {
                  const { sequences } = call.args;
                  const testCandidates = (sequences && sequences.length > 0) ? sequences : [
                    "LDKAVDDFLNH", 
                    "YSEGKLDKAV", 
                    "VLASLYSEGKL"
                  ];
                  startBatchProcessing(testCandidates);
                  const actMsg: ChatMessage = {
                    id: Math.random().toString(),
                    sender: 'scholar',
                    text: `🔬 **Comp-Bio Action**: Activating high-throughput Layer 5 microfluidic screening over **${testCandidates.length}** peptide trials...`,
                    timestamp: new Date().toISOString()
                  };
                  if (activeProject && onProjectChatUpdate) {
                    onProjectChatUpdate(actMsg);
                  } else {
                    setFallbackChatLog(prev => [...prev, actMsg]);
                  }
                }

                ws.send(JSON.stringify({
                  toolResponse: {
                    functionResponses: [
                      {
                        response: { output: "Command completed successfully." },
                        id: call.id
                      }
                    ]
                  }
                }));

              }
            }
          }

        } catch (e) {
          console.error("[LiveSync] Error processing incoming WebSocket frame:", e);
        }
      };

      micNode.onaudioprocess = (e: any) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const floatData = e.inputBuffer.getChannelData(0);
        const downsampled = downsampleAudio(floatData, audioCtx.sampleRate, 16000);
        const pcmBuffer = float32ToInt16PCM(downsampled);
        const base64Data = base64EncodeBuffer(pcmBuffer);
        ws.send(JSON.stringify({ audio: base64Data }));
      };

      ws.onerror = (e) => {
        console.error("[LiveSync] WebSocket connection error:", e);
        cleanupLiveSync();
      };

      ws.onclose = () => {
        console.log("[LiveSync] WebSocket closed.");
        cleanupLiveSync();
      };

    } catch (err: any) {
      console.error("[LiveSync] Error activating live audio:", err);
      setLiveSyncState('Disconnected');
    }
  };

  const toggleVoiceListening = () => {
    if (liveSyncState !== 'Disconnected') {
      cleanupLiveSync();
    } else {
      startLiveSync();
    }
  };

  useEffect(() => {
    return () => {
      if (liveWsRef.current) {
        try { liveWsRef.current.close(); } catch (_) {}
      }
      if (micNodeRef.current) {
        try { micNodeRef.current.disconnect(); } catch (_) {}
      }
      if (micStreamRef.current) {
        try { micStreamRef.current.getTracks().forEach(track => track.stop()); } catch (_) {}
      }
      if (audioContextRef.current) {
        try { audioContextRef.current.close(); } catch (_) {}
      }
    };
  }, []);

  // Active candidate object lookup
  const selectedCandidate = candidates.find(c => c.id === selectedId) || null;

  // Evaluate dynamic bioinformatics properties for selected candidate vs its original sequence
  const currentMassVal = selectedCandidate ? calculateMolecularMass(selectedCandidate.sequence) : 0;
  const originalMassVal = selectedCandidate ? calculateMolecularMass(selectedCandidate.originalSequence) : 0;
  const deltaMassVal = selectedCandidate ? (currentMassVal - originalMassVal) : 0;

  const currentChargeVal = selectedCandidate ? calculateNetCharge(selectedCandidate.sequence) : 0;
  const originalChargeVal = selectedCandidate ? calculateNetCharge(selectedCandidate.originalSequence) : 0;
  const deltaChargeVal = selectedCandidate ? (currentChargeVal - originalChargeVal) : 0;

  const currentHydrophobicityVal = selectedCandidate ? calculateGravyHydrophobicity(selectedCandidate.sequence) : 0;
  const originalHydrophobicityVal = selectedCandidate ? calculateGravyHydrophobicity(selectedCandidate.originalSequence) : 0;
  const deltaHydrophobicityVal = selectedCandidate ? (currentHydrophobicityVal - originalHydrophobicityVal) : 0;

  const selectedCandidateMPO = selectedCandidate ? calculateMPOScores({
    kd: selectedCandidate.binding_affinity_kd,
    mass: currentMassVal,
    charge: currentChargeVal,
    bbb: selectedCandidate.bbb_permeability_rate
  }) : null;

  // Filter, Search & Sort Candidates
  const processedCandidates = candidates
    .filter(c => {
      // Stage filters
      if (filter === 'passed_bbb' && c.status !== 'passed_bbb') return false;
      if (filter === 'failed_bbb' && c.status !== 'failed_bbb') return false;
      if (filter === 'sorted_out' && c.status !== 'sorted_out') return false;

      // Search query sequence lookup
      if (search.trim() !== '') {
        const q = search.toLowerCase();
        return c.sequence.toLowerCase().includes(q) || c.originalSequence.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'default') return 0;
      
      let valA = 0;
      let valB = 0;
      
      if (sortBy === 'efficacy') {
        valA = a.in_vivo_efficacy ?? -1;
        valB = b.in_vivo_efficacy ?? -1;
      } else if (sortBy === 'affinity') {
        valA = a.binding_affinity_kd ?? 9999;
        valB = b.binding_affinity_kd ?? 9999;
      } else if (sortBy === 'bbb') {
        valA = a.bbb_permeability_rate ?? -1;
        valB = b.bbb_permeability_rate ?? -1;
      } else if (sortBy === 'mass') {
        valA = a.molWeight ?? 0;
        valB = b.molWeight ?? 0;
      } else if (sortBy === 'charge') {
        valA = a.charge ?? 0;
        valB = b.charge ?? 0;
      } else if (sortBy === 'hydrophobicity') {
        valA = a.hydrophobicity ?? 0;
        valB = b.hydrophobicity ?? 0;
      }
      
      if (valA === valB) return 0;
      
      if (sortOrder === 'asc') {
        return valA > valB ? 1 : -1;
      } else {
        return valA < valB ? 1 : -1;
      }
    });

  // Pre-calculations for lead comparison & structure-activity heatmap
  const compareCandA = candidates.find(c => c.id === compareIds[0]) || null;
  const compareCandB = candidates.find(c => c.id === compareIds[1]) || null;

  // Calculate dynamic bioinformatics properties for comparison leads
  const massA = compareCandA ? calculateMolecularMass(compareCandA.sequence) : 0;
  const chargeA = compareCandA ? calculateNetCharge(compareCandA.sequence) : 0;
  const gravyA = compareCandA ? calculateGravyHydrophobicity(compareCandA.sequence) : 0;

  const massB = compareCandB ? calculateMolecularMass(compareCandB.sequence) : 0;
  const chargeB = compareCandB ? calculateNetCharge(compareCandB.sequence) : 0;
  const gravyB = compareCandB ? calculateGravyHydrophobicity(compareCandB.sequence) : 0;

  const compMPOScoreA = compareCandA ? calculateMPOScores({
    kd: compareCandA.binding_affinity_kd,
    mass: massA,
    charge: chargeA,
    bbb: compareCandA.bbb_permeability_rate,
  }).cumulativeScore : 0;

  const compMPOScoreB = compareCandB ? calculateMPOScores({
    kd: compareCandB.binding_affinity_kd,
    mass: massB,
    charge: chargeB,
    bbb: compareCandB.bbb_permeability_rate,
  }).cumulativeScore : 0;

  const highestMPOIsLeadA = compareCandA && compareCandB && compMPOScoreA > compMPOScoreB;
  const highestMPOIsLeadB = compareCandA && compareCandB && compMPOScoreB > compMPOScoreA;

  const mwBins = [
    { label: '< 800', test: (mw: number) => mw < 800 },
    { label: '800-1k', test: (mw: number) => mw >= 800 && mw <= 1000 },
    { label: '1k-1.2k', test: (mw: number) => mw > 1000 && mw <= 1200 },
    { label: '1.2k-1.4k', test: (mw: number) => mw > 1200 && mw <= 1400 },
    { label: '> 1.4k', test: (mw: number) => mw > 1400 },
  ];

  const effBins = [
    { label: '81-100%', test: (eff: number) => eff > 80 },
    { label: '61-80%', test: (eff: number) => eff > 60 && eff <= 80 },
    { label: '41-60%', test: (eff: number) => eff > 40 && eff <= 60 },
    { label: '21-40%', test: (eff: number) => eff > 20 && eff <= 40 },
    { label: '0-20%', test: (eff: number) => eff <= 20 },
  ];

  const grid = effBins.map((effBin) => {
    return mwBins.map((mwBin) => {
      const matched = candidates.filter(c => {
        const effVal = c.in_vivo_efficacy;
        if (effVal === undefined || effVal === null) return false;
        if (heatmapFilter === 'lead' && c.status !== 'passed_bbb') return false;
        return mwBin.test(c.molWeight) && effBin.test(effVal);
      });
      return {
        count: matched.length,
        candidates: matched,
      };
    });
  });

  const allCounts = grid.flatMap(row => row.map(cell => cell.count));
  const maxCount = Math.max(...allCounts, 0);

  const generateBrief = async (cand: PeptideCandidate) => {
    setIsLoadingBrief(true);
    setBriefError(null);
    setResearchBrief(null);
    
    // Only clear fallback chat log when generating a new brief.
    // Project chat logs are preserved across candidate selections.
    setFallbackChatLog([]);

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          seq: cand.sequence,
          target: params.targetReceptor,
          vehicle: cand.delivery_vehicle_type !== 'None' ? cand.delivery_vehicle_type : 'None',
          affinity: cand.binding_affinity_kd,
          bbbRate: cand.bbb_permeability_rate,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to connect with computation core.');
      }

      setResearchBrief(data.output);
      
      // Initialize chat log with professional greeting introducing sequence analysis
      const welcomeMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: 'scholar',
        text: `Molecular analysis complete for Lead Candidate **${cand.sequence}**. I have verified interaction coordinates targeting the **${params.targetReceptor}** extracellular fold. Feel free to ask details about its hydrophobic binding pockets, residue specific charges, or safety profile optimization.`,
        timestamp: new Date().toISOString()
      };
      
      if (activeProject && onProjectChatUpdate) {
        onProjectChatUpdate(welcomeMsg);
      } else {
        setFallbackChatLog([welcomeMsg]);
      }
    } catch (err: any) {
      console.error(err);
      setBriefError(err.message || 'Server did not respond to synthesis request.');
    } finally {
      setIsLoadingBrief(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedCandidate || isSendingChat) return;

    const userMsg = chatInput;
    const userChat: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: userMsg,
      timestamp: new Date().toISOString()
    };
    
    if (activeProject && onProjectChatUpdate) {
      onProjectChatUpdate(userChat);
    } else {
      setFallbackChatLog(prev => [...prev, userChat]);
    }
    
    setChatInput('');
    setIsSendingChat(true);

    try {
      // Build previous conversation context
      const chatHistory = chatLog.map(msg => 
        `${msg.sender === 'user' ? 'Scientist' : 'Scholar'}: ${msg.text}`
      ).join('\n');

      // In server.ts, we have a route POST `/api/research` which accepts parameters. Let's make sure we query that same route with our question!
      // To work within existing server route limits perfectly without needing code rewrites, let's proxy our chat question through parameters!
      // We can send the question to `/api/research` inside the `target` parameter as a prompt that asks Gemini to answer scientific inquiries.
      const modifiedTarget = `${params.targetReceptor}. NOTE: The principal investigator has requested clarification on: "${userMsg}". Answer this specific question in the context of our candidate's properties.`;

      const response = await fetch('/api/research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          seq: selectedCandidate.sequence,
          target: modifiedTarget,
          vehicle: selectedCandidate.delivery_vehicle_type,
          affinity: selectedCandidate.binding_affinity_kd,
          bbbRate: selectedCandidate.bbb_permeability_rate,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
         throw new Error(data.error || 'Failed to obtain scientific feedback.');
      }

      const aiChat: ChatMessage = {
        id: Math.random().toString(),
        sender: 'scholar',
        text: data.output,
        timestamp: new Date().toISOString()
      };
      
      if (activeProject && onProjectChatUpdate) {
        onProjectChatUpdate(aiChat);
      } else {
        setFallbackChatLog(prev => [...prev, aiChat]);
      }
      

    } catch (err: any) {
      console.error(err);
      const errChat: ChatMessage = {
        id: Math.random().toString(),
        sender: 'scholar',
        text: `**System Connection Interrupted**: ${err.message || 'The research server might be busy. Review selected molecular scales inside the primary panel.'} `,
        timestamp: new Date().toISOString()
      };
      if (activeProject && onProjectChatUpdate) {
        onProjectChatUpdate(errChat);
      } else {
        setFallbackChatLog(prev => [...prev, errChat]);
      }
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleExportAllLeadsToDrive = async () => {
    if (!token) {
      onTriggerGoogleLogin();
      return;
    }
    try {
      setIsExportingAllLeads(true);
      setExportAllError(null);
      setExportAllSuccessUrl(null);
      const res = await exportAllLeadsZip(token, candidates, params.targetReceptor);
      setExportAllSuccessUrl(res.webViewLink || '#');
    } catch (err: any) {
      console.error(err);
      setExportAllError(err.message || 'Unknown network error generating ZIP package.');
    } finally {
      setIsExportingAllLeads(false);
    }
  };

  const handleCreateReviewForm = async () => {
    if (!token) {
      onTriggerGoogleLogin();
      return;
    }
    
    setIsCreatingForm(true);
    setFormError(null);
    setFormSuccessUrl(null);
    try {
      const activeLeads = candidates.filter(c => c.status === 'passed_bbb').slice(0, 5); // top 5 leads
      
      const res = await fetch('https://forms.googleapis.com/v1/forms', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          info: {
            title: `Review: ${params.targetReceptor} Candidates`,
            documentTitle: `Review: ${params.targetReceptor} Candidates`
          }
        })
      });

      if (!res.ok) {
        const errorData = await res.text();
        throw new Error(`Forms API HTTP error ${res.status}: ${errorData}`);
      }
      
      const formData = await res.json();
      const formId = formData.formId;
      const responderUri = formData.responderUri;
      
      // Attempt to batchUpdate the form with questions for the top 5 leads
      if (activeLeads.length > 0) {
        const requests = activeLeads.map((c, index) => ({
          createItem: {
             item: {
                title: `Rate Peptide ${c.id}: ${c.sequence}`,
                questionItem: {
                   question: {
                      required: false,
                      scaleQuestion: {
                         low: 1,
                         high: 5,
                         lowLabel: "Poor candidate",
                         highLabel: "Excellent candidate"
                      }
                   }
                }
             },
             location: {
                index: index
             }
          }
        }));

        await fetch(`https://forms.googleapis.com/v1/forms/${formId}:batchUpdate`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              requests: requests
            })
        });
      }
      
      setFormSuccessUrl(responderUri);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message);
    } finally {
      setIsCreatingForm(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      
      {/* LEFT: Library List Registry (5 cols) */}
      <div className="bg-[#0D0F12] rounded-xl border border-white/5 p-5 lg:col-span-5 h-auto min-h-[580px] lg:h-[720px] flex flex-col space-y-3.5" id="peptide-candidate-registry">
        
        <div className="flex items-start justify-between">
          <div className="flex flex-col space-y-1.5 text-left">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <Cpu size={15} className="text-emerald-400" />
              <span>Peptide Candidate Registry</span>
            </h3>
            <p className="text-[10px] font-mono text-slate-500 leading-normal">
              Computational library size: {candidates.length} candidate trajectories designed.
            </p>
          </div>
          
          <div className="flex flex-col space-y-1.5 flex-wrap items-end relative group">
            <div className="flex items-center space-x-1.5">
              <button
                onClick={handleExportCSV}
                disabled={processedCandidates.length === 0}
                className="flex items-center space-x-1.5 bg-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40 disabled:cursor-not-allowed font-mono text-[9px] px-2.5 py-1.5 rounded-lg border border-white/10 cursor-pointer transition-colors"
                title="Export filtered records to CSV"
                id="export-csv-btn"
              >
                <FileText size={11} className="text-emerald-400" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>

              <button
                onClick={handleExportFASTA}
                disabled={processedCandidates.length === 0}
                className="flex items-center space-x-1.5 bg-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40 disabled:cursor-not-allowed font-mono text-[9px] px-2.5 py-1.5 rounded-lg border border-white/10 cursor-pointer transition-colors"
                title="Export filtered sequences directly to structural biology FASTA format"
                id="export-fasta-btn"
              >
                <Download size={11} className="text-emerald-400" />
                <span className="hidden sm:inline">Export FASTA</span>
              </button>

              <button
                onClick={handleSavePoolToDrive}
                disabled={candidates.length === 0 || isSavingPoolDrive}
                className={`flex items-center space-x-1.5 ${
                  token 
                    ? 'bg-emerald-950/30 hover:bg-emerald-900/20 text-emerald-400 border border-emerald-500/30' 
                    : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10'
                } disabled:opacity-40 disabled:cursor-not-allowed font-mono text-[9px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all`}
                title={token ? 'Save simulation report directly to Google Drive folder "AURA Peptide Research"' : 'Connect Google Drive to activate cloud savings'}
                id="export-drive-pool-btn"
              >
                {isSavingPoolDrive ? (
                  <RefreshCw size={11} className="animate-spin text-emerald-400" />
                ) : drivePoolSuccessUrl ? (
                  <Check size={11} className="text-emerald-400 font-bold" />
                ) : (
                  <CloudUpload size={11} className="text-emerald-450" />
                )}
                <span>
                  {isSavingPoolDrive ? 'Saving...' : drivePoolSuccessUrl ? 'Saved!' : 'Save Drive'}
                </span>
              </button>

              <button
                onClick={handleCreateReviewForm}
                disabled={candidates.length === 0 || isCreatingForm}
                className={`flex items-center space-x-1.5 ${
                  token 
                    ? 'bg-emerald-950/30 hover:bg-emerald-900/20 text-emerald-400 border border-emerald-500/30' 
                    : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10'
                } disabled:opacity-40 disabled:cursor-not-allowed font-mono text-[9px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all`}
                title={token ? 'Generate a Google Form to have clinical reviewers evaluate the top active leads from this simulation array' : 'Connect Google Workspace to utilize Forms API'}
                id="export-form-btn"
              >
                {isCreatingForm ? (
                  <RefreshCw size={11} className="animate-spin text-emerald-400" />
                ) : formSuccessUrl ? (
                  <Check size={11} className="text-emerald-400 font-bold" />
                ) : (
                  <ClipboardList size={11} className="text-emerald-450" />
                )}
                <span>
                  {isCreatingForm ? 'Syncing...' : formSuccessUrl ? 'Form Ready' : 'Sync to Google Form'}
                </span>
              </button>
              
              <button
                onClick={handleExportAllLeadsToDrive}
                disabled={candidates.filter(c => c.status === 'passed_bbb').length === 0 || isExportingAllLeads}
                className={`flex items-center space-x-1.5 ${
                  token 
                    ? 'bg-emerald-950/30 hover:bg-emerald-900/20 text-emerald-400 border border-emerald-500/30' 
                    : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10'
                } disabled:opacity-40 disabled:cursor-not-allowed font-mono text-[9px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all`}
                title={token ? 'Export all active leads as a ZIP package to Google Drive' : 'Connect Google Drive to enable batch exporting'}
                id="export-zip-btn"
              >
                {isExportingAllLeads ? (
                  <RefreshCw size={11} className="animate-spin text-emerald-400" />
                ) : exportAllSuccessUrl ? (
                  <Check size={11} className="text-emerald-400 font-bold" />
                ) : (
                  <CloudUpload size={11} className="text-emerald-450" />
                )}
                <span>
                  {isExportingAllLeads ? 'Zipping...' : exportAllSuccessUrl ? 'Exported' : 'Export Leads (ZIP)'}
                </span>
              </button>
            </div>
            
            <div className="absolute top-full right-0 mt-2 hidden group-hover:block w-56 p-2 bg-[#0A0B0E] border border-white/10 rounded overflow-hidden shadow-2xl text-[9px] text-slate-400 font-mono z-50 pointer-events-none text-right">
              Generated CSVs or ZIP files will be saved directly into a newly created folder named 'AURA Peptide Research' within the user's Google Drive.
            </div>
          </div>
        </div>

        {exportAllSuccessUrl && (
          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 flex items-center justify-between text-[10px] font-mono text-left shrink-0 animate-fade-in select-text mt-2">
            <span className="text-emerald-400 font-semibold truncate max-w-[240px]">
              📦 Active Leads ZIP package saved to Drive!
            </span>
            <a 
              href={exportAllSuccessUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="text-[#34d399] hover:underline font-bold uppercase shrink-0 hover:text-emerald-300 ml-1.5"
            >
              Open ZIP ↗
            </a>
          </div>
        )}

        {exportAllError && (
          <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2.5 text-[9px] font-mono text-left text-red-400 shrink-0 select-text mt-2">
            ⚠️ ZIP Export Error: {exportAllError}
          </div>
        )}

        {drivePoolSuccessUrl && (
          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 flex items-center justify-between text-[10px] font-mono text-left shrink-0 animate-fade-in select-text">
            <span className="text-emerald-400 font-semibold truncate max-w-[240px]">
              🎉 Simulation Report saved in "AURA Peptide Research" folder!
            </span>
            <a 
              href={drivePoolSuccessUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="text-[#34d399] hover:underline font-bold uppercase shrink-0 hover:text-emerald-300 ml-1.5"
            >
              Open Link ↗
            </a>
          </div>
        )}

        {drivePoolError && (
          <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2.5 text-[9px] font-mono text-left text-red-400 shrink-0 select-text">
            ⚠️ Drive Error: {drivePoolError} (Click "Connect Drive" above to authenticate)
          </div>
        )}

        {formSuccessUrl && (
          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 flex items-center justify-between text-[10px] font-mono text-left shrink-0 animate-fade-in select-text">
            <span className="text-emerald-400 font-semibold truncate max-w-[240px]">
              📋 Clinical Review Google Form created!
            </span>
            <a 
              href={formSuccessUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="text-[#34d399] hover:underline font-bold uppercase shrink-0 hover:text-emerald-300 ml-1.5"
            >
              Fill Form ↗
            </a>
          </div>
        )}

        {formError && (
          <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2.5 text-[9px] font-mono text-left text-red-400 shrink-0 select-text">
            ⚠️ Forms API Error: {formError}
          </div>
        )}

        {compareIds.length > 0 && (
          <div className="bg-[#0A0B0E] p-2 rounded-lg border border-emerald-500/20 flex flex-col space-y-2 font-mono text-[9px] text-left shrink-0 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-emerald-400 font-semibold">⚖️ {compareIds.length} Selected</span>
                <span className="text-slate-500 hidden xl:inline text-[8px]">
                  Batch actions ready
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleBatchAf3Screen}
                  disabled={isBatchAf3Running}
                  className={`px-2 py-1 flex items-center space-x-1 rounded text-[8px] font-bold uppercase tracking-wider transition-colors border ${
                    isBatchAf3Running
                      ? 'bg-blue-900/50 text-blue-300 border-blue-500/30 cursor-wait'
                      : 'bg-[#4285F4]/20 hover:bg-[#4285F4]/40 text-blue-400 border-blue-500/30 cursor-pointer'
                  }`}
                  title="Trigger parallel AlphaFold structural inferences for all selected candidates"
                >
                  <Database size={10} className={isBatchAf3Running ? "text-blue-400 animate-pulse" : "text-blue-400"} />
                  <span>{isBatchAf3Running ? `Inferring (${batchAf3Progress.completed}/${batchAf3Progress.total})` : 'Batch AF3'}</span>
                </button>
                <button
                  onClick={() => {
                    if (compareIds.length >= 2) {
                      setActiveRightTab('comparison');
                    }
                  }}
                  disabled={compareIds.length < 2}
                  className={`px-2 py-1 rounded text-[8px] font-bold uppercase tracking-wider transition-colors border ${
                    compareIds.length >= 2 
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 cursor-pointer' 
                      : 'bg-white/5 text-slate-600 border-white/5 cursor-not-allowed'
                  }`}
                  title="Requires at least 2 candidates"
                >
                  Compare
                </button>
              </div>
            </div>
            
            {batchAf3Message && (
              <div className="bg-blue-950/30 text-blue-400 border border-blue-900/40 rounded px-2 py-1 text-[8px] animate-fade-in flex items-center space-x-1.5">
                <Check size={10} />
                <span>{batchAf3Message}</span>
              </div>
            )}
          </div>
        )}

        {/* BATCH FILE INGESTION Drag-and-Drop Zone */}
        <div 
          className={`relative border-2 border-dashed rounded-xl p-3 px-4 transition-all flex flex-col items-center justify-center space-y-1 cursor-pointer max-h-[140px] text-center shrink-0 select-none ${
            isDragging 
              ? 'border-emerald-500 bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.1)]' 
              : 'border-white/10 bg-[#0A0B0E]/50 hover:border-white/20 hover:bg-[#0A0B0E]/70'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          id="fasta-csv-dropzone"
          title="Drop molecular design formats (FASTA library or annotated CSV) directly to ingest"
        >
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".fasta,.fa,.csv,.txt"
            className="hidden"
          />

          {!isBatchProcessing ? (
            <>
              <div className="flex items-center justify-center p-1.5 rounded-lg bg-white/5 border border-white/5 text-slate-400 group-hover:text-white">
                <Upload size={14} className="text-emerald-400" />
              </div>
              <div className="text-center">
                <p className="text-[10px] font-sans font-semibold text-slate-200">
                  Drop FASTA or CSV Library Here
                </p>
                <p className="text-[8px] font-mono text-slate-500 mt-0.5 leading-tight">
                  or click to select local assets (.fasta, .fa, .csv, .txt)
                </p>
              </div>
            </>
          ) : (
            <div className="w-full flex flex-col space-y-2 py-0.5 select-text">
              <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
                <span className="flex items-center text-emerald-400 font-bold truncate">
                  <RefreshCw size={10} className="animate-spin mr-1.5 text-emerald-400" />
                  Screening {batchProcessed}/{batchTotal} Candidates...
                </span>
                <span className="font-bold text-slate-350">{Math.round((batchProcessed / batchTotal) * 100)}%</span>
              </div>
              
              {/* Progress Bar Container */}
              <div className="w-full h-1.5 bg-[#14171C] rounded-full overflow-hidden border border-white/5">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-150 rounded-full"
                  style={{ width: `${(batchProcessed / batchTotal) * 100}%` }}
                />
              </div>

              <div className="text-[8px] font-mono text-slate-500 text-left truncate leading-tight">
                Evaluating bio-bypass characteristics, KD docking alignment & mass index modeling.
              </div>
            </div>
          )}
        </div>

        {/* Batch Parsing Notification Feedback */}
        {batchSuccess && (
          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2 flex items-center space-x-1.5 text-[9px] font-mono text-left text-emerald-400 shrink-0 select-text animate-fade-in">
            <span className="text-xs">🎉</span>
            <span className="font-semibold leading-normal">{batchSuccess}</span>
          </div>
        )}

        {batchError && (
          <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2 flex items-center space-x-1.5 text-[8.5px] font-mono text-left text-red-400 shrink-0 select-text animate-fade-in">
            <span className="text-xs">⚠️</span>
            <span className="leading-normal">{batchError}</span>
          </div>
        )}

        {/* Filter controls & Search */}
        <div className="flex flex-col space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            {/* Search bar */}
            <div className="relative sm:col-span-4">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search sequence motifs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#0A0B0E] text-xs text-slate-200 pl-8 pr-3 py-2 border border-white/10 rounded-lg focus:outline-none focus:border-emerald-500 placeholder-slate-600 font-mono"
                id="registry-search-input"
              />
            </div>

            {/* Sort dropdown & Toggle */}
            <div className="relative sm:col-span-5 flex items-center space-x-1.5">
              <div className="relative flex-1">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full bg-[#0A0B0E] text-xs text-slate-300 pl-3 pr-8 py-2 border border-white/10 rounded-lg focus:outline-none focus:border-emerald-500 font-mono cursor-pointer appearance-none animate-none"
                  id="registry-sort-dropdown"
                >
                  <option value="default" className="font-sans">Default Order</option>
                  <option value="efficacy" className="font-sans">In Vivo Efficacy</option>
                  <option value="affinity" className="font-sans">Binding Affinity (Kd)</option>
                  <option value="bbb" className="font-sans">BBB Permeability</option>
                  <option value="mass" className="font-sans">Molecular Weight (Mass)</option>
                  <option value="charge" className="font-sans">Net Charge</option>
                  <option value="hydrophobicity" className="font-sans">Hydrophobicity (GRAVY)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                  </svg>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                className="bg-[#0A0B0E] hover:bg-white/[0.04] border border-white/10 text-slate-300 hover:text-white px-2.5 py-2 rounded-lg text-[9.5px] font-mono font-bold flex items-center space-x-1 transition-all cursor-pointer shrink-0 h-[32px] sm:h-auto"
                title={`Toggle Sort Direction: Currently ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
                id="registry-sort-order-toggle"
              >
                <span className={sortOrder === 'asc' ? 'text-emerald-400' : 'text-blue-400'}>
                  {sortOrder === 'asc' ? '▲ ASC' : '▼ DESC'}
                </span>
              </button>
            </div>

            {/* Sync Sort switch */}
            <div className="sm:col-span-3 flex items-center justify-end">
              <label 
                className="flex items-center space-x-2 cursor-pointer bg-[#0A0B0E] border border-white/10 px-2.5 py-1.5 rounded-lg select-none w-full h-[34px] md:h-auto justify-between" 
                id="sync-sort-container"
                title="Automatically sort by top efficacy scores on run completion"
              >
                <span className="text-[9px] font-mono font-bold text-slate-400 tracking-wider">SYNC SORT</span>
                <div className="relative w-7 h-4 shrink-0 font-sans">
                  <input
                    type="checkbox"
                    checked={syncSort}
                    onChange={(e) => setSyncSort(e.target.checked)}
                    className="sr-only peer"
                    id="sync-sort-toggle"
                  />
                  <div className="w-7 h-4 bg-[#14171C] rounded-full peer peer-checked:bg-emerald-950/80 border border-white/10 transition-colors duration-250"></div>
                  <div className={`absolute top-[3px] left-[3px] w-2.5 h-2.5 rounded-full transition-all duration-250 ${syncSort ? 'translate-x-3' : ''}`} style={{ backgroundColor: syncSort ? '#10b981' : '#64748b' }}></div>
                </div>
              </label>
            </div>
          </div>

          {/* Filtering tabs */}
          <div className="flex bg-[#0A0B0E] p-1.5 rounded-lg border border-white/5 text-[9px] font-mono text-slate-400" id="filter-tabs-wrapper">
            <button
              onClick={() => setFilter('all')}
              className={`flex-1 text-center py-1 rounded transition-colors cursor-pointer ${filter === 'all' ? 'bg-[#14171C] text-slate-100 border border-white/5 shadow-sm font-semibold' : 'hover:text-slate-200'}`}
            >
              ALL
            </button>
            <button
              onClick={() => setFilter('passed_bbb')}
              className={`flex-1 text-center py-1 rounded transition-colors cursor-pointer ${filter === 'passed_bbb' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-990/40 font-semibold' : 'hover:text-slate-200'}`}
            >
              BBB LEAD
            </button>
            <button
              onClick={() => setFilter('failed_bbb')}
              className={`flex-1 text-center py-1 rounded transition-colors cursor-pointer ${filter === 'failed_bbb' ? 'bg-red-950/40 text-red-00' : 'hover:text-slate-200'}`}
            >
              FAIL BBB
            </button>
            <button
              onClick={() => setFilter('sorted_out')}
              className={`flex-1 text-center py-1 rounded transition-colors cursor-pointer ${filter === 'sorted_out' ? 'bg-[#14171C] text-slate-500 hover:text-slate-250' : 'hover:text-slate-200'}`}
            >
              AFF FLT
            </button>
          </div>
        </div>

        {/* Registry List Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-2 min-h-0 bg-[#0A0B0E]/40 p-2 rounded-lg border border-white/5">
          {processedCandidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center text-slate-600">
              <Search size={22} strokeWidth={1.5} className="mb-2" />
              <span className="text-xs font-mono font-semibold">No matching records found.</span>
              <span className="text-[10px] font-mono text-slate-550 mt-1">Execute pipeline or check filters.</span>
            </div>
          ) : (
            processedCandidates.map((c) => {
              const isSelected = c.id === selectedId;
              const isComparing = compareIds.includes(c.id);
              let badgeColor = 'bg-white/5 text-slate-400 border border-white/5';
              let badgeLabel = 'designed';

              if (c.status === 'sorted_out') {
                badgeColor = 'bg-red-950/20 text-red-400 border border-red-900/30';
                badgeLabel = 'AF3 filter OUT';
              } else if (c.status === 'engineered') {
                badgeColor = 'bg-amber-950/20 text-amber-500 border border-amber-900/30';
                badgeLabel = 'conjugated';
              } else if (c.status === 'passed_bbb') {
                badgeColor = 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40';
                badgeLabel = 'lead candidate';
              } else if (c.status === 'failed_bbb') {
                badgeColor = 'bg-rose-950/20 text-rose-450 border border-rose-900/20';
                badgeLabel = 'BBB bypass fail';
              }

              return (
                <div
                  key={c.id}
                  onClick={() => onSelectCandidate(c.id)}
                  className={`w-full text-left p-3 rounded-lg border flex flex-col space-y-2 cursor-pointer transition-all ${
                    isSelected 
                      ? 'bg-emerald-950/15 border-emerald-500/80 text-white shadow-[0_0_12px_rgba(16,185,129,0.06)]' 
                      : 'bg-[#0A0B0E] border-white/5 hover:border-white/10 hover:bg-white/[0.02] text-slate-350'
                  }`}
                  id={`candidate-btn-${c.id}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span className="font-mono text-xs font-semibold tracking-wider flex items-center flex-wrap gap-0">
                        {c.originalSequence && c.originalSequence.length === c.sequence.length ? (
                          c.sequence.split('').map((char, index) => {
                            const isMutated = c.originalSequence[index] !== char;
                            return (
                              <span
                                key={index}
                                className={isMutated ? 'text-indigo-400 font-extrabold border-b border-indigo-400/50' : 'text-slate-350'}
                                title={isMutated ? `Mutated: ${c.originalSequence[index]} ➔ ${char}` : 'Conserved residue'}
                              >
                                {char}
                              </span>
                            );
                          })
                        ) : (
                          c.sequence
                        )}
                      </span>
                      {c.isCyclized && (
                        <span className="text-[7px] font-black bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 px-1 py-0.2 rounded font-mono uppercase tracking-tight shrink-0 animate-pulse" title="Cyclized Peptide">
                          CYC
                        </span>
                      )}
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                        {onTogglePinCandidate && (
                          <button
                            onClick={() => onTogglePinCandidate(c)}
                            className="p-0.5 hover:scale-110 transition-transform cursor-pointer"
                            title={pinnedIds.includes(c.id) ? "Unpin sequence from profile vault" : "Pin sequence to profile vault"}
                          >
                            <Bookmark 
                              size={11} 
                              className={pinnedIds.includes(c.id) ? "text-indigo-400 fill-indigo-400" : "text-slate-500 hover:text-slate-400"} 
                            />
                          </button>
                        )}
                        <div className="flex items-center space-x-1">
                          <input
                            type="checkbox"
                            id={`compare-check-${c.id}`}
                            checked={isComparing}
                            onChange={(e) => {
                              toggleCompare(c.id);
                            }}
                            className="w-3 h-3 rounded text-emerald-500 bg-black/40 border-white/10 accent-emerald-500 focus:ring-0 cursor-pointer"
                          />
                          <label 
                            htmlFor={`compare-check-${c.id}`} 
                            className={`text-[8px] font-mono select-none cursor-pointer ${isComparing ? 'text-emerald-400 font-bold' : 'text-slate-500 hover:text-slate-350'}`}
                          >
                            Comp
                          </label>
                        </div>
                      </div>
                      <span className={`text-[8px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded ${badgeColor}`}>
                        {badgeLabel}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1 font-mono text-[8px] text-slate-500 text-left pt-1 border-t border-white/5">
                    <div className="flex flex-col">
                      <span className="leading-none text-slate-400 font-medium">Kd (AF3)</span>
                      <span className="text-white font-bold mt-1">
                        {c.binding_affinity_kd !== null ? `${c.binding_affinity_kd.toFixed(0)} nM` : 'Pending'}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="leading-none text-slate-400 font-medium">BBB Perm</span>
                      <span className="text-amber-500 font-bold mt-1">
                        {c.bbb_permeability_rate !== null ? `${c.bbb_permeability_rate.toFixed(0)}%` : 'Pending'}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="leading-none text-emerald-450 font-semibold">Efficacy</span>
                      <span className="text-emerald-400 font-bold mt-1">
                        {c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null ? `${c.in_vivo_efficacy}%` : 'Pending'}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="leading-none text-slate-400 font-medium">Charge</span>
                      <span className={`font-bold mt-1 ${c.charge > 0 ? 'text-emerald-400' : c.charge < 0 ? 'text-red-400' : 'text-slate-400'}`}>
                        {c.charge > 0 ? `+${c.charge}` : c.charge}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT: Selected Candidate Dossier & Gemini Scholar Chat (7 cols) */}
      <div className="lg:col-span-7 h-[580px] flex flex-col bg-[#0D0F12] rounded-xl border border-white/5 overflow-hidden">
        {/* Toggleable Tabs Header */}
        <div className="bg-[#0F1115] px-6 py-3 border-b border-white/10 flex items-center justify-between gap-4 font-mono shrink-0">
          <div className="flex space-x-2 bg-[#0A0B0E] p-1 rounded-lg border border-white/5">
            <button
              onClick={() => setActiveRightTab('dossier')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                activeRightTab === 'dossier' && selectedCandidate
                  ? 'bg-emerald-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              Dossier
            </button>
            <button
              onClick={() => setActiveRightTab('analytics')}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer ${
                activeRightTab === 'analytics'
                  ? 'bg-emerald-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              Analytics
            </button>
            <button
              onClick={() => setActiveRightTab('comparison')}
              disabled={compareIds.length < 2}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'comparison'
                  ? 'bg-emerald-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              Compare Leads ({compareIds.length})
            </button>
            <button
              onClick={() => setActiveRightTab('alphafold')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors flex items-center space-x-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'alphafold'
                  ? 'bg-[#4285F4] text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Database size={10} className={activeRightTab === 'alphafold' ? "text-white" : "text-blue-400 opacity-70"} />
              <span>AlphaFold</span>
            </button>
            <button
              onClick={() => setActiveRightTab('toxicity')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors flex items-center space-x-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'toxicity'
                  ? 'bg-rose-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <AlertTriangle size={10} className={activeRightTab === 'toxicity' ? "text-white" : "text-rose-400 opacity-70"} />
              <span>Toxicity</span>
            </button>
            <button
              onClick={() => setActiveRightTab('crispr')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'crispr'
                  ? 'bg-sky-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              sgRNA
            </button>
            <button
              onClick={() => setActiveRightTab('simulation')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'simulation'
                  ? 'bg-indigo-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              In Silico PK
            </button>
            <button
              onClick={() => setActiveRightTab('synthesis')}
              disabled={!selectedCandidate}
              className={`px-3 py-1.5 rounded text-[10px] tracking-wider font-semibold uppercase transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                activeRightTab === 'synthesis'
                  ? 'bg-amber-600 text-white shadow-sm font-bold' 
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              Synthesis Cost
            </button>
          </div>
          <span className="text-[9px] text-slate-500 leading-none uppercase">
            {activeRightTab === 'dossier' && selectedCandidate 
              ? 'PRECLINICAL BIO-DOSSIER' 
              : activeRightTab === 'comparison'
                ? 'Lead Parameter Contrast Matrix'
                : activeRightTab === 'crispr'
                  ? 'CRISPR Validation'
                  : activeRightTab === 'simulation'
                    ? 'In Silico Digital Twin'
                    : activeRightTab === 'synthesis'
                      ? 'Synthesis Economics'
                      : 'COHORT METRICS & DISTRIBUTION'}
          </span>
        </div>

        {activeRightTab === 'dossier' && selectedCandidate ? (
          <div className="flex flex-col h-full min-h-0">
            {/* Dossier Header */}
            <div className="bg-[#121419] px-6 py-3 border-b border-white/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-3 text-left">
                <div className="bg-emerald-950/30 p-2 rounded-lg border border-emerald-900/20 text-emerald-400 text-left">
                  <Brain size={16} />
                </div>
                <div className="flex flex-col text-left space-y-1">
                  <span className="text-[8px] font-mono text-slate-500 tracking-widest uppercase block mb-0.5">Lead Sequence Target</span>
                  <div className="flex items-center space-x-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-400 font-mono font-bold shrink-0">Seq ID:</span>
                    <div className="flex flex-wrap gap-0.5">
                      {selectedCandidate.sequence.split('').map((char, index) => (
                        <button
                          key={index}
                          onClick={() => {
                            setActiveResidueIndex(index);
                            const el = document.getElementById('interactive-mutation-panel');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className={`px-1 py-0.5 rounded text-[9px] font-bold font-mono transition-colors border cursor-pointer hover:bg-emerald-500/10 hover:border-emerald-500/30 ${
                            activeResidueIndex === index
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.35)] font-extrabold'
                              : 'bg-white/5 border-white/10 text-slate-350'
                          }`}
                          title={`Residue ${index + 1}: ${char}. Click to edit.`}
                        >
                          {char}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action columns group */}
              <div className="flex items-center space-x-2 shrink-0">
                {onTogglePinCandidate && (
                  <button
                    onClick={() => onTogglePinCandidate(selectedCandidate)}
                    className={`flex items-center space-x-1.5 ${
                      pinnedIds.includes(selectedCandidate.id)
                        ? 'bg-indigo-950 text-indigo-400 border border-indigo-800'
                        : 'bg-[#1E293B] hover:bg-[#334155] border border-transparent text-slate-350'
                    } font-mono text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all uppercase tracking-wider font-semibold`}
                    title={pinnedIds.includes(selectedCandidate.id) ? "Sequence pinned to research vault" : "Pin sequence to personal profile vault"}
                  >
                    <Bookmark size={11} className={pinnedIds.includes(selectedCandidate.id) ? "fill-indigo-450 text-indigo-400" : "text-slate-400"} />
                    <span>{pinnedIds.includes(selectedCandidate.id) ? 'PINNED' : 'PIN TO VAULT'}</span>
                  </button>
                )}

                <button
                  onClick={() => generateBrief(selectedCandidate)}
                  disabled={isLoadingBrief}
                  className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1.5 rounded-lg border border-emerald-500 shadow-[0_4px_12px_rgba(16,185,129,0.15)] transition-all cursor-pointer"
                  id="analyze-scholar-button"
                >
                  {isLoadingBrief ? (
                    <RefreshCw size={11} className="animate-spin" />
                  ) : (
                    <Sparkles size={11} fill="white" />
                  )}
                  <span>ANALYZE WITH SCHOLAR</span>
                </button>

                <button
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="flex items-center space-x-1.5 bg-[#1E293B] hover:bg-[#334155] text-slate-300 font-mono text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all uppercase tracking-wider font-semibold"
                  title="Download Dossier as PDF"
                >
                  {isDownloadingPdf ? (
                    <RefreshCw size={11} className="animate-spin text-slate-400" />
                  ) : (
                    <Download size={11} className="text-slate-400" />
                  )}
                  <span>{isDownloadingPdf ? 'Downloading...' : 'PDF'}</span>
                </button>

                <button
                  onClick={handleSaveDossierToDrive}
                  disabled={isSavingDossierDrive}
                  className={`flex items-center space-x-1.5 ${
                    token 
                      ? 'bg-emerald-950/30 hover:bg-emerald-900/20 text-emerald-400 border border-emerald-500/30' 
                      : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10'
                  } font-mono text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all uppercase tracking-wider font-semibold`}
                  title={token ? 'Save this candidate peptide dossier to Google Drive folder "AURA Peptide Research"' : 'Connect Google Drive account to activate Cloud backups'}
                  id="save-dossier-drive-btn"
                >
                  {isSavingDossierDrive ? (
                    <RefreshCw size={11} className="animate-spin text-emerald-400" />
                  ) : driveDossierSuccessUrl ? (
                    <Check size={11} className="text-[#34d399]" />
                  ) : (
                    <CloudUpload size={11} className="text-emerald-450" />
                  )}
                  <span>{isSavingDossierDrive ? 'Saving...' : driveDossierSuccessUrl ? 'Saved!' : 'Save Drive'}</span>
                </button>
              </div>
            </div>

            {/* Dossier Content - divided into detailed stats & interactive brief */}
            <div id="candidate-dossier-content" className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0 bg-[#0A0B0E]/20">
              
              {driveDossierSuccessUrl && (
                <div className="bg-emerald-950/25 border border-emerald-900/30 rounded-lg p-2.5 flex items-center justify-between text-[10px] font-mono text-left animate-fade-in select-text">
                  <span className="text-emerald-400 font-semibold truncate max-w-[340px]">
                    🎉 Academical Dossier saved successfully in Google Drive "AURA Peptide Research" folder!
                  </span>
                  <a 
                    href={driveDossierSuccessUrl} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-[#34d399] hover:underline font-bold uppercase shrink-0 hover:text-emerald-300 ml-1.5"
                  >
                    Open Brief ↗
                  </a>
                </div>
              )}

              {driveDossierError && (
                <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2.5 text-[9px] font-mono text-left text-red-400 select-text">
                  ⚠️ Drive Handshake Refused: {driveDossierError} (Ensure "Connect Drive" is authorized in the upper control bar)
                </div>
              )}

              {/* Cyclization Toggle Banner */}
              <div className="bg-[#111318] border border-white/5 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left font-mono">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <Activity size={14} className="text-indigo-400" />
                    <span className="text-[10px] font-bold text-slate-200 uppercase tracking-wider">Peptide Structural Constraints configuration</span>
                    {selectedCandidate.isCyclized ? (
                      <span className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest animate-pulse" id="cyclized-status-badge">
                        Cyclized
                      </span>
                    ) : (
                      <span className="bg-slate-800 text-slate-400 border border-white/5 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider">
                        Linear Structure
                      </span>
                    )}
                  </div>
                  <p className="text-[8.5px] text-slate-500 font-sans leading-relaxed">
                    Head-to-tail peptide cyclization forms an additional amide bond, reducing final molecular weight by <b className="text-emerald-450">-18.015 Da</b> (H₂O cleavage).
                  </p>
                </div>
                
                <div className="flex items-center space-x-2.5 bg-slate-900/60 p-1.5 px-3 rounded-lg border border-white/5 shrink-0">
                  <span className="text-[9.5px] font-bold text-slate-400">Head-to-Tail Cyclization</span>
                  <button
                    onClick={() => {
                      if (onToggleCyclization) {
                        onToggleCyclization(selectedCandidate.id, !selectedCandidate.isCyclized);
                      }
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      selectedCandidate.isCyclized ? 'bg-indigo-500' : 'bg-slate-900'
                    }`}
                    id="cyclization-toggle-button"
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        selectedCandidate.isCyclized ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
              
              {/* Chemical specs dashboard */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-left">
                  <span className="text-[8px] font-mono text-slate-500 uppercase block">Affinity Metric</span>
                  <span className="text-xs font-mono font-bold text-slate-200 block mt-1">
                    {selectedCandidate.binding_affinity_kd ? `${selectedCandidate.binding_affinity_kd} nM` : 'Pending audit'}
                  </span>
                  <span className="text-[8px] font-sans text-slate-500 leading-none">AF3 dissociation (Kd)</span>
                </div>

                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-left">
                  <span className="text-[8px] font-mono text-slate-500 uppercase block">BBB Permeability</span>
                  <span className="text-xs font-mono font-bold text-slate-250 block mt-1 text-amber-500">
                    {selectedCandidate.bbb_permeability_rate ? `${selectedCandidate.bbb_permeability_rate}%` : 'Unconjugated'}
                  </span>
                  <span className="text-[8px] font-sans text-slate-500 leading-none">Chamber translocation</span>
                </div>

                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-emerald-500/10 text-left relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-8 h-8 -mr-4 -mt-4 bg-emerald-500/5 rounded-full blur-sm group-hover:bg-emerald-500/10 transition-colors pointer-events-none"></div>
                  <span className="text-[8px] font-mono text-emerald-450 font-semibold uppercase block">In Vivo Efficacy</span>
                  <span className="text-xs font-mono font-bold text-emerald-400 block mt-1">
                    {selectedCandidate.in_vivo_efficacy !== undefined && selectedCandidate.in_vivo_efficacy !== null 
                      ? `${selectedCandidate.in_vivo_efficacy}/100` 
                      : 'Pending prediction'}
                  </span>
                  <span className="text-[8px] font-sans text-slate-500 leading-none block truncate">Brain therapeutic factor</span>
                </div>

                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-left flex flex-col justify-between">
                  <div>
                    <span className="text-[8px] font-mono text-slate-500 uppercase block">Hydrophobicity</span>
                    <div className="flex flex-wrap items-center mt-1 gap-1">
                      <span className="text-xs font-mono font-bold text-slate-200">
                        {currentHydrophobicityVal.toFixed(3)}
                      </span>
                      {deltaHydrophobicityVal !== 0 && (
                        <span className={`px-1 py-0.5 rounded text-[7.5px] font-bold font-mono ${
                          deltaHydrophobicityVal > 0 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' 
                            : 'bg-red-500/10 text-red-400 border border-red-500/10'
                        }`}>
                          {deltaHydrophobicityVal > 0 ? `+${deltaHydrophobicityVal.toFixed(3)}` : deltaHydrophobicityVal.toFixed(3)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[8px] font-sans text-slate-500 leading-none mt-1">GRAVY partition stat</span>
                </div>

                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-left flex flex-col justify-between">
                  <div>
                    <span className="text-[8px] font-mono text-slate-500 uppercase block">Molecular Weight</span>
                    <div className="flex flex-wrap items-center mt-1 gap-1">
                      <span className="text-xs font-mono font-bold text-emerald-450">
                        {currentMassVal.toFixed(3)} Da
                      </span>
                      {deltaMassVal !== 0 && (
                        <span className={`px-1 py-0.5 rounded text-[7.5px] font-bold font-mono ${
                          deltaMassVal < 0 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' 
                            : 'bg-red-500/10 text-red-140/80 border border-red-500/10'
                        }`}>
                          {deltaMassVal > 0 ? `+${deltaMassVal.toFixed(3)}` : deltaMassVal.toFixed(3)} Da
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[8px] font-sans text-slate-500 leading-none mt-1">Subtracted bond mass</span>
                </div>

                <div className="bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-left flex flex-col justify-between">
                  <div>
                    <span className="text-[8px] font-mono text-slate-500 uppercase block">Estimated Charge</span>
                    <div className="flex flex-wrap items-center mt-1 gap-1">
                      <span className="text-xs font-mono font-bold text-blue-400">
                        {currentChargeVal > 0 ? `+${currentChargeVal}` : currentChargeVal}
                      </span>
                      {deltaChargeVal !== 0 && (
                        <span className={`px-1 py-0.5 rounded text-[7.5px] font-bold font-mono ${
                          deltaChargeVal > 0 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' 
                            : 'bg-red-500/10 text-red-140/80 border border-red-500/10'
                        }`}>
                          {deltaChargeVal > 0 ? `+${deltaChargeVal}` : deltaChargeVal}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[8px] font-sans text-slate-500 leading-none mt-1">Net basic/acidic count</span>
                </div>
              </div>

              {/* Sequence Alignment View Card */}
              <div className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 text-left flex flex-col space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono font-semibold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                    Mutation Sequence Alignment Analyzer
                  </span>
                  <span className="text-[8px] font-mono text-indigo-400 uppercase bg-indigo-500/10 px-1.5 py-0.5 rounded">
                    Generation vs. Engineered Output
                  </span>
                </div>
                
                <p className="text-[9.5px] text-slate-400 font-sans leading-relaxed">
                  Comparing original template sequence of the candidate versus its current engineered mutations. Red-orange residues mark updated codons.
                </p>

                <div className="bg-[#12141C] p-3 rounded-lg border border-white/5 font-mono space-y-4">
                  {/* Sequence Comparison Alignment Row */}
                  <div className="grid grid-cols-12 gap-2 text-xs items-center">
                    <div className="col-span-3 text-slate-500 text-[9.5px] uppercase font-bold text-left tracking-wider">
                      Original Sequence
                    </div>
                    <div className="col-span-9 flex flex-wrap gap-1">
                      {selectedCandidate.originalSequence ? (
                        selectedCandidate.originalSequence.split('').map((char, index) => {
                          const isMutated = selectedCandidate.sequence[index] !== char;
                          return (
                            <span
                              key={`orig-${index}`}
                              className={`px-1.5 py-1 text-[10px] font-bold font-mono rounded border ${
                                isMutated
                                  ? 'bg-amber-950/20 border-amber-600/40 text-amber-500/70 line-through'
                                  : 'bg-white/5 border-white/5 text-slate-500'
                              }`}
                              title={`Original position ${index + 1}: ${char}`}
                            >
                              {char}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-slate-500 text-[9.5px]">No base templates preserved</span>
                      )}
                    </div>
                  </div>

                  {/* Alignment Matches row */}
                  <div className="grid grid-cols-12 gap-2 text-xs items-center">
                    <div className="col-span-3 text-slate-550 text-[9px] uppercase font-bold text-left tracking-wider">
                      Alignment Match Path
                    </div>
                    <div className="col-span-9 flex flex-wrap gap-1 px-1">
                      {selectedCandidate.sequence.split('').map((char, index) => {
                        const originalChar = selectedCandidate.originalSequence?.[index];
                        const isMutated = originalChar && originalChar !== char;
                        return (
                          <div
                            key={`match-${index}`}
                            className="w-[19px] flex justify-center text-[10px] text-slate-600 font-bold"
                          >
                            {isMutated ? '≠' : '|'}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mutated/Engineered Output Row */}
                  <div className="grid grid-cols-12 gap-2 text-xs items-center">
                    <div className="col-span-3 text-slate-300 text-[9.5px] uppercase font-bold text-left tracking-wider">
                      Optimized Lead
                    </div>
                    <div className="col-span-9 flex flex-wrap gap-1">
                      {selectedCandidate.sequence.split('').map((char, index) => {
                        const originalChar = selectedCandidate.originalSequence?.[index];
                        const isMutated = originalChar && originalChar !== char;
                        return (
                          <span
                            key={`curr-${index}`}
                            className={`px-1.5 py-1 text-[10px] font-black font-mono rounded border ${
                              isMutated
                                ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300 animate-pulse'
                                : 'bg-emerald-950/20 border-emerald-800/45 text-emerald-400'
                            }`}
                            title={isMutated ? `Mutated codon ${originalChar} ➔ ${char} at position ${index+1}` : `Conserved codon ${char} at position ${index+1}`}
                          >
                            {char}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Specific Mutation Badges */}
                {(() => {
                  const mutations: { pos: number; from: string; to: string }[] = [];
                  if (selectedCandidate.originalSequence) {
                    selectedCandidate.sequence.split('').forEach((char, idx) => {
                      const originalChar = selectedCandidate.originalSequence?.[idx];
                      if (originalChar && originalChar !== char) {
                        mutations.push({ pos: idx + 1, from: originalChar, to: char });
                      }
                    });
                  }
                  
                  return mutations.length > 0 ? (
                    <div className="flex flex-col space-y-1.5 bg-[#12141C]/30 p-2.5 rounded-lg border border-white/5">
                      <span className="text-[8.5px] font-mono text-slate-400 font-bold uppercase tracking-wider">
                        Identified Mutation Variances ({mutations.length}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {mutations.map((m, idx) => (
                          <span
                            key={idx}
                            className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 rounded px-2 py-0.5 text-[9px] font-mono font-bold tracking-tight shadow-sm flex items-center space-x-1"
                          >
                            <span className="text-[8px] text-indigo-450 font-black uppercase mr-1">Pos {m.pos}:</span>
                            <span className="text-amber-500 line-through font-extrabold mr-0.5">{m.from}</span>
                            <span className="text-slate-500 font-normal">➔</span>
                            <span className="text-emerald-405 font-black">{m.to}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2 bg-emerald-500/5 border border-emerald-500/10 rounded px-2.5 py-1.5 w-fit">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[8.5px] font-mono text-emerald-400 font-bold uppercase tracking-wide">
                        Pure Wildtype (No Sequence Variations)
                      </span>
                    </div>
                  );
                })()}

                {/* Direct Sequence Mutation Editor with IUPAC validation */}
                <div className="bg-[#12141C] p-3 rounded-lg border border-white/5 space-y-2 mt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-extrabold text-slate-400 uppercase tracking-wider">
                      Direct Sequence Mutation Editor (IUPAC Validation)
                    </span>
                    <span className="text-[8px] font-mono text-slate-500 select-none">
                      Standard Peptide codes only
                    </span>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-grow min-w-0">
                      <input
                        type="text"
                        value={manualInputSeq}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setManualInputSeq(val);
                          // live validate strictly enforcing IUPAC amino acid codes
                          const validPattern = /^[ARNDCQEGHILKMFPSTWYV]+$/;
                          if (val && !validPattern.test(val)) {
                            setManualInputError("Non-standard IUPAC characters detected. Only A, R, N, D, C, Q, E, G, H, I, L, K, M, F, P, S, T, W, Y, V codes are allowed.");
                          } else {
                            setManualInputError("");
                          }
                        }}
                        placeholder="Enter full sequence string..."
                        className={`w-full bg-[#0a0b0e] border rounded-lg p-2 text-xs text-slate-200 font-mono focus:outline-none transition-colors uppercase tracking-widest ${
                          manualInputError ? 'border-red-500/50 focus:border-red-500' : 'border-white/10 focus:border-indigo-500/60'
                        }`}
                      />
                      {manualInputError && (
                        <div className="absolute z-[70] bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-red-650 border border-red-550 text-white text-[10px] font-semibold rounded-lg shadow-xl flex items-center gap-1.5 animate-bounce select-none pointer-events-none w-64 max-w-xs whitespace-normal line-clamp-2">
                          <span className="text-xs shrink-0 select-none">⚠️</span>
                          <span className="leading-tight shrink">{manualInputError}</span>
                          <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-red-650" />
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        const val = manualInputSeq.trim().toUpperCase();
                        const validPattern = /^[ARNDCQEGHILKMFPSTWYV]+$/;
                        if (!val) return;
                        if (!validPattern.test(val)) {
                          setManualInputError("Cannot Apply: sequence contains incorrect amino acid codes.");
                          return;
                        }
                        if (onUpdateCandidateSequence) {
                          onUpdateCandidateSequence(selectedCandidate.id, val);
                        }
                      }}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 border border-indigo-500 text-white rounded-lg font-mono text-[9px] font-extrabold uppercase transition-colors shrink-0 cursor-pointer"
                    >
                      Apply Mutation
                    </button>
                  </div>
                  
                  {manualInputError ? (
                    <p className="text-[8.5px] text-red-400 font-mono leading-relaxed bg-red-950/25 px-2 py-1 rounded border border-red-900/30">
                      ⚠️ {manualInputError}
                    </p>
                  ) : (
                    <p className="text-[7.5px] text-slate-500 font-sans leading-none pl-1 select-none">
                      💡 Directly modify your peptide sequence above. Net charge, GRAVY coefficient, and mass metrics re-calculate automatically.
                    </p>
                  )}
                </div>

                {/* Legend indicator */}
                <div className="flex items-center space-x-4 text-[8px] font-medium font-mono text-slate-500 border-t border-white/5 pt-2">
                  <div className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded bg-emerald-950/20 border border-emerald-800/45 inline-block" />
                    <span>Conserved Code</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded bg-indigo-500/20 border border-indigo-500 inline-block animate-pulse" />
                    <span>Engineered Mutation</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-2.5 h-1 border-t border-dashed border-amber-600/60 line-through text-amber-500 inline-block text-center text-[7px]" style={{lineHeight: 0}}>A</span>
                    <span>Target template</span>
                  </div>
                </div>
              </div>

              {/* Multi-Parameter Optimization (MPO) Section */}
              {selectedCandidate && selectedCandidateMPO && (
                <div className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 text-left flex flex-col space-y-3" id="mpo-dossier-card">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-semibold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                      Multi-Parameter Optimization (MPO) Diagnostic Radar
                    </span>
                    <span className="text-[8px] font-mono text-indigo-400 uppercase bg-indigo-500/10 px-1.5 py-0.5 rounded">
                      Layer 7 Core Footprint
                    </span>
                  </div>
                  <MPORadarChart
                    leadA={{
                      name: `Lead: ${selectedCandidate.sequence}`,
                      metrics: selectedCandidateMPO,
                      sequence: selectedCandidate.sequence,
                    }}
                  />
                </div>
              )}

              {/* Residue Charge Map & Mutation Engine */}
              <div id="interactive-mutation-panel" className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 text-left flex flex-col space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono font-semibold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                    Interactive Residue Selector & Mutation Engine
                  </span>
                  <span className="text-[8px] font-mono text-emerald-400 uppercase bg-emerald-500/10 px-1.5 py-0.5 rounded animate-pulse">
                    Layer 3 Mutation Workbench Active
                  </span>
                </div>
                
                <p className="text-[9.5px] text-slate-400 font-sans leading-relaxed">
                  Click any peptide residue chip below to initiate site-directed substitution. Biophysical properties, structural folds, and receptor coordinates re-calculate instantly on mutation.
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedCandidate.sequence.split('').map((char, index) => {
                    const isPositive = ['R', 'H', 'K'].includes(char.toUpperCase());
                    const isNegative = ['D', 'E'].includes(char.toUpperCase());
                    const isSelected = activeResidueIndex === index;
                    
                    return (
                      <button 
                        key={index}
                        onClick={() => setActiveResidueIndex(isSelected ? null : index)}
                        className={`flex flex-col items-center justify-center w-9 h-12 rounded border transition-all cursor-pointer relative hover:scale-105 active:scale-95 ${
                          isSelected ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-[#0A0B0E] bg-emerald-950/45 border-emerald-500 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)]' :
                          isPositive ? 'bg-blue-950/40 border-blue-500/30 text-blue-400 hover:bg-blue-900/20' :
                          isNegative ? 'bg-red-950/40 border-red-500/30 text-red-500 hover:bg-red-900/20' :
                          'bg-white/5 border-white/10 text-slate-350 hover:bg-white/10'
                        }`}
                        title={`Pos: ${index + 1} | ${char.toUpperCase()} - ${isPositive ? 'Basic (+)' : isNegative ? 'Acidic (-)' : 'Neutral'}. Click to mutate.`}
                      >
                        <span className="text-[11px] font-mono font-bold leading-none">{char.toUpperCase()}</span>
                        <span className="text-[8px] font-mono font-bold mt-0.5 leading-none">
                          {isPositive ? '+' : isNegative ? '-' : '0'}
                        </span>
                        <span className="text-[6.5px] text-slate-500 font-mono absolute bottom-0.5 leading-none">{index + 1}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Substitution dropdown/overlay catalog */}
                {activeResidueIndex !== null && (
                  <div className="mt-3 p-3 bg-[#111318]/90 rounded-lg border border-slate-700/60 animate-fade-in text-left">
                    <div className="flex justify-between items-center pb-2 border-b border-white/5 mb-3">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-mono text-emerald-450 font-bold uppercase tracking-wider">
                          MUTATION OVERLAY WORKSPACE
                        </span>
                        <span className="text-[8px] text-slate-400 font-sans">
                          Sustituting Residue {activeResidueIndex + 1} (currently: <strong className="text-white bg-slate-800 px-1 rounded-sm">{selectedCandidate.sequence[activeResidueIndex]}</strong>)
                        </span>
                      </div>
                      <button 
                        onClick={() => setActiveResidueIndex(null)}
                        className="text-[8px] font-mono text-slate-350 hover:text-white px-2 py-1 rounded bg-white/5 hover:bg-white/10 cursor-pointer"
                      >
                        CANCEL
                      </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {(['Hydrophobic', 'Polar', 'Basic', 'Acidic'] as const).map(group => {
                        const aminos = AMINO_ACID_CLASSES.filter(aa => aa.group === group);
                        const groupColors = {
                          'Hydrophobic': { text: 'text-amber-400' },
                          'Polar': { text: 'text-emerald-450' },
                          'Basic': { text: 'text-blue-450' },
                          'Acidic': { text: 'text-red-405' }
                        };
                        const gc = groupColors[group];
                        
                        return (
                          <div key={group} className="flex flex-col space-y-1.5 p-2 bg-white/[0.01] rounded border border-white/5">
                            <span className={`text-[7.5px] font-mono font-bold uppercase tracking-wider ${gc.text}`}>
                              {group} Group
                            </span>
                            <div className="grid grid-cols-2 gap-1">
                              {aminos.map(aa => (
                                <button
                                  key={aa.code}
                                  onClick={() => {
                                    if (onUpdateCandidateSequence) {
                                      const oldSeq = selectedCandidate.sequence;
                                      const newSeq = oldSeq.substring(0, activeResidueIndex) + aa.code + oldSeq.substring(activeResidueIndex + 1);
                                      onUpdateCandidateSequence(selectedCandidate.id, newSeq);
                                    }
                                    setActiveResidueIndex(null);
                                  }}
                                  className={`flex items-center space-x-1 p-1 rounded border text-left hover:scale-105 transition-all text-[8px] font-mono cursor-pointer ${aa.color} hover:brightness-125`}
                                  title={`${aa.fullName} (${aa.name}) - Click to substitute`}
                                >
                                  <span className="font-extrabold text-[9px] w-3 text-center">{aa.code}</span>
                                  <span className="opacity-60 text-[7px]">{aa.name}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Research Agent Body */}
              <div className="border border-white/5 bg-[#08090C] rounded-xl overflow-hidden shadow-md" id="ai-scholar-container">
                <div className="bg-[#14171C]/80 px-4 py-2 border-b border-white/10 flex items-center justify-between text-left">
                  <span className="text-[9px] font-mono font-semibold text-emerald-400 tracking-wider flex items-center space-x-1.5">
                    <Sparkles size={11} className="animate-pulse" />
                    <span>AI ACADEMIC SCHOLAR BRIEF</span>
                  </span>
                  <span className="text-[8px] font-mono text-slate-500">POWERED BY GEMINI-3.5-FLASH</span>
                </div>

                <div className="p-4 overflow-y-auto max-h-[200px] text-left">
                  {isLoadingBrief ? (
                    <div className="flex flex-col items-center justify-center py-10 text-slate-505 space-y-3">
                      <RefreshCw size={24} className="animate-spin text-emerald-500" />
                      <div className="flex flex-col text-center space-y-1">
                        <span className="text-xs font-mono font-semibold text-white">Simulating Peptide Dynamics...</span>
                        <span className="text-[9px] font-mono text-slate-500 font-normal">Reconstructing atomic coordinate grids from structural database</span>
                      </div>
                    </div>
                  ) : briefError ? (
                    <div className="flex flex-col items-center justify-center py-6 text-red-450 text-center">
                      <XCircle size={22} className="mb-2 text-red-500" />
                      <span className="text-xs font-mono text-red-400">{briefError}</span>
                      <button 
                        onClick={() => generateBrief(selectedCandidate)}
                        className="text-[10px] font-mono text-emerald-400 hover:underline mt-2 flex items-center space-x-1 cursor-pointer"
                      >
                        <RefreshCw size={10} />
                        <span>Retry Synthesis</span>
                      </button>
                    </div>
                  ) : researchBrief ? (
                    <div className="text-slate-350 font-sans text-xs leading-relaxed space-y-3 whitespace-pre-wrap select-text markdown-body">
                      {researchBrief}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-10 text-center text-slate-600">
                      <FileText size={28} strokeWidth={1.5} className="mb-2 text-slate-500" />
                      <span className="text-xs font-mono font-semibold text-slate-400">Dossier Brief Unsynthesized.</span>
                      <span className="text-[10px] font-mono text-slate-550 mt-1 leading-normal">Click the button above to generate a professional preclinical academic brief explaining folding binds, crossing coefficients, and stabilization metrics.</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes sub-panel */}
              <div className="border border-[#1E293B] bg-slate-900/50 rounded-xl overflow-hidden shadow-[0_0_10px_rgba(56,189,248,0.05)]">
                <div className="bg-[#0F172A] px-4 py-2 border-b border-[#1E293B] text-left text-[9px] font-mono text-sky-500 uppercase tracking-widest flex items-center gap-2 drop-shadow-[0_0_2px_rgba(56,189,248,0.5)]">
                  <FileText size={10} /> Manual Observations
                </div>
                <div className="p-3">
                  <textarea 
                    value={peptideNote}
                    onChange={handleNoteChange}
                    placeholder="Document your observations, folding theories, or rationale here..."
                    className="w-full bg-slate-900 border border-[#1E293B] rounded-lg p-2.5 text-[11px] text-slate-300 font-mono resize-y min-h-[80px] focus:outline-none focus:border-sky-500/50 transition-colors placeholder:text-slate-600 custom-scrollbar"
                  />
                </div>
              </div>

              {/* Private Candidate Comments sub-panel */}
              <div className="border border-indigo-500/20 bg-slate-900/40 rounded-xl overflow-hidden shadow-[0_0_10px_rgba(99,102,241,0.05)]">
                <div className="bg-[#0b0c10] px-4 py-2 border-b border-indigo-500/20 text-left text-[9px] font-mono text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                  <MessageSquare size={10} /> Private Investigator Comments
                </div>
                <div className="p-3 space-y-2">
                  <textarea 
                    value={privateComment}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPrivateComment(val);
                      if (selectedCandidate?.id) {
                        localStorage.setItem(`private_comment_${selectedCandidate.id}`, val);
                      }
                    }}
                    placeholder="Add secure browser-cached investigator comments for this peptide. These remarks persist independently across pipeline iterations..."
                    className="w-full bg-[#0a0b0e] border border-white/5 rounded-lg p-2.5 text-[11px] text-slate-300 font-mono resize-y min-h-[60px] focus:outline-none focus:border-indigo-500/50 transition-colors placeholder:text-slate-600 custom-scrollbar"
                  />
                  <div className="flex items-center justify-between text-[8px] font-mono text-slate-500">
                    <span className="flex items-center gap-1 text-indigo-450">
                      🔒 Secured locally in Client Browser Space
                    </span>
                    <span>{privateComment ? 'Changes saved locally' : 'No comments added'}</span>
                  </div>
                </div>
              </div>

              {/* Private Analytical Notes sub-panel */}
              <div className="border border-emerald-500/20 bg-slate-900/40 rounded-xl overflow-hidden shadow-[0_0_10px_rgba(16,185,129,0.05)]">
                <div className="bg-[#0b0c10] px-4 py-2 border-b border-emerald-500/20 text-left text-[9px] font-mono text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                  <FileText size={10} /> Private Analytical Notes
                </div>
                <div className="p-3 space-y-2">
                  <textarea 
                    value={privateAnalyticalNotes}
                    onChange={(e) => setPrivateAnalyticalNotes(e.target.value)}
                    onBlur={() => {
                      if (selectedCandidate?.id) {
                        localStorage.setItem(`private_analytical_notes_${selectedCandidate.id}`, privateAnalyticalNotes);
                        setAnalyticalNotesSavedStatus('Autosaved on blur');
                        setTimeout(() => setAnalyticalNotesSavedStatus(''), 2500);
                      }
                    }}
                    placeholder="Attach confidential, local-only analytical notes for this candidate. Preserves details across browser sessions and saves automatically on blur..."
                    className="w-full bg-[#0a0b0e] border border-white/5 rounded-lg p-2.5 text-[11px] text-slate-300 font-mono resize-y min-h-[65px] focus:outline-none focus:border-emerald-500/50 transition-colors placeholder:text-slate-600 custom-scrollbar"
                  />
                  <div className="flex items-center justify-between text-[8px] font-mono text-slate-500">
                    <span className="flex items-center gap-1 text-emerald-450">
                      💾 Local Storage Cached (Private Notes)
                    </span>
                    <span className="text-emerald-400 font-medium">
                      {analyticalNotesSavedStatus || (privateAnalyticalNotes ? 'Changes cached local-only' : 'No analytical notes attached')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chat sub-panel */}
              {researchBrief && (
                <div className="border border-slate-200 bg-white rounded-xl overflow-hidden flex flex-col min-h-[140px] shadow-sm" id="chat-assistance-panel">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-left text-[9px] font-sans font-semibold text-slate-500">
                    🧑‍🔬 INTERACTIVE Q&A HELPER (ASK ABOUT THIS PEPTIDE)
                  </div>
                  
                  {/* Chat messages */}
                  <div className="p-3 flex-1 overflow-y-auto max-h-[170px] space-y-3 text-left text-[11px] font-sans leading-relaxed custom-scrollbar">
                    {chatLog.map((chat, idx) => (
                      <div 
                        key={idx} 
                        className={`p-3 rounded-xl border leading-relaxed flex flex-col shadow-sm ${
                          chat.sender === 'user' 
                            ? 'bg-slate-50 border-slate-200 text-slate-700 self-end ml-8 rounded-tr-sm' 
                            : 'bg-sky-50 border-sky-100 text-sky-900 mr-8 whitespace-pre-wrap select-text rounded-tl-sm'
                        }`}
                      >
                        <strong className="block text-[8px] tracking-wide text-slate-400 font-bold uppercase mb-1.5 leading-none">
                          {chat.sender === 'user' ? 'PRINCIPAL SCIENTIST' : 'AI NEURO-SCHOLAR'}
                        </strong>
                        <span className="font-sans text-[11px] font-normal leading-relaxed">{chat.text}</span>
                      </div>
                    ))}
                    {isSendingChat && (
                      <div className="flex items-center space-x-1.5 text-slate-400 italic px-2 animate-pulse mt-1" id="typing-loader">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 block animate-bounce"></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 block animate-bounce delay-100"></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 block animate-bounce delay-200"></span>
                        <span className="text-[10px] text-slate-500 font-sans">Scholar synthesizing molecular parameters...</span>
                      </div>
                    )}
                  </div>

                  {/* Input form */}
                  <form onSubmit={handleSendChat} className="border-t border-slate-200 p-2 flex bg-slate-50 items-center" id="chat-input-form2">
                    <div className="relative mr-2 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={toggleVoiceListening}
                        className={`p-2 rounded-xl flex items-center justify-center transition-all shadow-sm cursor-pointer z-10 relative ${
                          liveSyncState === 'Live Sync Active'
                            ? 'bg-indigo-600 border border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.3)]'
                            : liveSyncState === 'Connecting'
                            ? 'bg-amber-500 border border-amber-400 text-white animate-pulse'
                            : 'bg-white border border-slate-200 text-slate-550 hover:text-indigo-600 hover:border-indigo-200'
                        }`}
                        title={`Voice Interface | Status: ${liveSyncState}`}
                      >
                        {liveSyncState === 'Live Sync Active' ? (
                          <Mic size={14} />
                        ) : liveSyncState === 'Connecting' ? (
                          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        ) : (
                          <MicOff size={14} />
                        )}
                      </button>
                      
                      {liveSyncState === 'Live Sync Active' && (
                        <div className="absolute inset-x-0 pointer-events-none z-0 flex items-center justify-center" style={{ width: '28px', height: '28px' }}>
                          <svg className="absolute w-12 h-12 text-indigo-400 opacity-60 pointer-events-none scale-150 animate-pulse" viewBox="0 0 100 100" fill="none" stroke="currentColor">
                            <circle cx="50" cy="50" r="42" strokeWidth="1" strokeDasharray="4 8" className="animate-spin" style={{ animationDuration: '8s' }} />
                            <circle cx="50" cy="50" r="35" strokeWidth="0.75" className="animate-ping" style={{ animationDuration: '3s' }} />
                          </svg>
                        </div>
                      )}
                    </div>
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={isSendingChat}
                      placeholder="Ask about serum stability, selective targets, or cyclization..."
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-sans text-slate-800 placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-shadow shadow-inner"
                      id="scholar-chat-input2"
                    />
                    <button
                      type="submit"
                      disabled={isSendingChat || !chatInput.trim()}
                      className="ml-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl p-2.5 border border-transparent disabled:opacity-50 transition-colors flex items-center justify-center cursor-pointer shadow-sm"
                      id="scholar-send-btn2"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

            </div>
          </div>
        ) : activeRightTab === 'comparison' ? (
          /* COMPARISON VIEW PANEL */
          <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-[#0A0B0E]/20 font-sans">
            {/* Candidates selector cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* Candidate A Card */}
              <div className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 relative overflow-hidden text-left shadow-sm">
                <div className="absolute top-0 right-0 flex items-center">
                  {highestMPOIsLeadA && (
                    <span className="bg-indigo-500 text-white font-sans font-black text-[7px] px-1.5 py-0.5 uppercase tracking-wider animate-pulse flex items-center space-x-0.5">
                      ★ Best MPO (Alpha)
                    </span>
                  )}
                  <div className="p-1.5 text-[8px] bg-white/5 text-slate-500 font-mono font-bold uppercase">Lead Alpha</div>
                </div>
                <div className="text-[9px] font-mono text-slate-505 uppercase font-semibold flex items-center space-x-1">
                  <span>Sequence A</span>
                  {highestMPOIsLeadA && (
                    <span className="text-[7.5px] text-indigo-400 font-bold px-1 py-0.2 bg-indigo-500/10 rounded border border-indigo-500/20 uppercase">
                      Alpha Winner
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold font-mono text-slate-200 tracking-wider mt-1 truncate hover:text-clip">
                  {compareCandA ? compareCandA.sequence : 'Not Selected'}
                </div>
                <button
                  onClick={() => setCompareIds(prev => prev.filter(x => compareCandA && x !== compareCandA.id))}
                  disabled={!compareCandA}
                  className="mt-2 text-[9px] text-red-400 hover:text-red-300 disabled:opacity-30 font-mono flex items-center space-x-1 cursor-pointer"
                >
                  <span>✕ Remove</span>
                </button>
              </div>

              {/* Candidate B Card */}
              <div className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 relative overflow-hidden text-left shadow-sm">
                <div className="absolute top-0 right-0 flex items-center">
                  {highestMPOIsLeadB && (
                    <span className="bg-emerald-500 text-white font-sans font-black text-[7px] px-1.5 py-0.5 uppercase tracking-wider animate-pulse flex items-center space-x-0.5">
                      ★ Best MPO (Beta)
                    </span>
                  )}
                  <div className="p-1.5 text-[8px] bg-white/5 text-slate-500 font-mono font-bold uppercase">Lead Beta</div>
                </div>
                <div className="text-[9px] font-mono text-slate-555 uppercase font-semibold flex items-center space-x-1">
                  <span>Sequence B</span>
                  {highestMPOIsLeadB && (
                    <span className="text-[7.5px] text-emerald-400 font-bold px-1 py-0.2 bg-emerald-500/10 rounded border border-emerald-500/20 uppercase">
                      Beta Winner
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold font-mono text-slate-200 tracking-wider mt-1 truncate hover:text-clip">
                  {compareCandB ? compareCandB.sequence : 'Not Selected'}
                </div>
                <button
                  onClick={() => setCompareIds(prev => prev.filter(x => compareCandB && x !== compareCandB.id))}
                  disabled={!compareCandB}
                  className="mt-2 text-[9px] text-red-400 hover:text-red-300 disabled:opacity-30 font-mono flex items-center space-x-1 cursor-pointer"
                >
                  <span>✕ Remove</span>
                </button>
              </div>
            </div>

            {(!compareCandA || !compareCandB) ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-white/5 rounded-xl bg-[#0A0B0E]/60">
                <Cpu size={32} className="text-emerald-500 mb-2 animate-pulse" />
                <span className="text-xs font-mono font-semibold text-slate-400">Alignment Matrix Incomplete</span>
                <p className="text-[10px] font-mono text-slate-500 max-w-[320px] leading-normal mt-1.5">
                  Select two peptide candidates using the chessboard controls inside the registry catalog to trigger biophysical parameter comparisons.
                </p>
                <button
                  onClick={() => {
                    if (selectedCandidate) {
                      setActiveRightTab('dossier');
                    } else {
                      setActiveRightTab('analytics');
                    }
                  }}
                  className="mt-4 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[9px] font-bold rounded-lg border border-emerald-500 cursor-pointer transition-colors"
                >
                  Back to Dashboard
                </button>
              </div>
            ) : (
              <>
                {/* Layer 7 Multi-Parameter Optimization Comparative Radar Chart Overlay */}
                {compareCandA && compareCandB && (
                  <div className="bg-[#0A0B0E] p-4 rounded-xl border border-white/5 text-left flex flex-col space-y-3 shrink-0" id="mpo-comparison-radar">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono font-semibold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                        CNS Multi-Parameter Optimization (MPO) Footprint Comparison
                      </span>
                      <span className="text-[8px] font-mono text-emerald-400 uppercase bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        Layer 7 Multi-Lead Contrast Overlay
                      </span>
                    </div>
                    <MPORadarChart
                      leadA={{
                        name: `Lead Alpha: ${compareCandA.sequence.substring(0, 10)}${compareCandA.sequence.length > 10 ? '...' : ''}`,
                        metrics: calculateMPOScores({
                          kd: compareCandA.binding_affinity_kd,
                          mass: calculateMolecularMass(compareCandA.sequence),
                          charge: calculateNetCharge(compareCandA.sequence),
                          bbb: compareCandA.bbb_permeability_rate,
                        }),
                        sequence: compareCandA.sequence,
                      }}
                      leadB={{
                        name: `Lead Beta: ${compareCandB.sequence.substring(0, 10)}${compareCandB.sequence.length > 10 ? '...' : ''}`,
                        metrics: calculateMPOScores({
                          kd: compareCandB.binding_affinity_kd,
                          mass: calculateMolecularMass(compareCandB.sequence),
                          charge: calculateNetCharge(compareCandB.sequence),
                          bbb: compareCandB.bbb_permeability_rate,
                        }),
                        sequence: compareCandB.sequence,
                      }}
                    />
                  </div>
                )}

                {/* Comparisons Table */}
                <div className="flex-1 bg-[#0A0B0E] border border-white/5 rounded-xl overflow-hidden flex flex-col min-h-0 font-mono">
                <div className="bg-[#121419] px-4 py-3 border-b border-white/5 flex items-center justify-between text-left shrink-0">
                  <span className="text-[9px] font-mono font-bold text-slate-350 tracking-wider uppercase">Lead Parameter Contrast Matrix</span>
                  <span className="text-[8px] text-emerald-400 font-semibold flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                    <span>Target Target Preferred</span>
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-white/5 text-xs text-left">
                  {/* Row 1: Kd Binding Affinity */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">Kd (Affinity)</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Lower dissociation improves dock</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.binding_affinity_kd !== null && compareCandB.binding_affinity_kd !== null && compareCandA.binding_affinity_kd < compareCandB.binding_affinity_kd ? 'text-emerald-400' : 'text-slate-400'}>
                        {compareCandA.binding_affinity_kd ? `${compareCandA.binding_affinity_kd.toFixed(1)} nM` : 'Pending'}
                      </span>
                      {compareCandA.binding_affinity_kd !== null && compareCandB.binding_affinity_kd !== null && compareCandA.binding_affinity_kd < compareCandB.binding_affinity_kd && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.binding_affinity_kd !== null && compareCandB.binding_affinity_kd !== null && compareCandB.binding_affinity_kd < compareCandA.binding_affinity_kd ? 'text-emerald-400' : 'text-slate-400'}>
                        {compareCandB.binding_affinity_kd ? `${compareCandB.binding_affinity_kd.toFixed(1)} nM` : 'Pending'}
                      </span>
                      {compareCandA.binding_affinity_kd !== null && compareCandB.binding_affinity_kd !== null && compareCandB.binding_affinity_kd < compareCandA.binding_affinity_kd && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 2: BBB Permeability */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">BBB Permeability</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Chamber translocation percentage</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate !== null && compareCandA.bbb_permeability_rate > compareCandB.bbb_permeability_rate ? 'text-emerald-400' : 'text-slate-400'}>
                        {compareCandA.bbb_permeability_rate ? `${compareCandA.bbb_permeability_rate.toFixed(1)}%` : '0%'}
                      </span>
                      {compareCandA.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate !== null && compareCandA.bbb_permeability_rate > compareCandB.bbb_permeability_rate && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate > compareCandA.bbb_permeability_rate ? 'text-emerald-400' : 'text-slate-400'}>
                        {compareCandB.bbb_permeability_rate ? `${compareCandB.bbb_permeability_rate.toFixed(1)}%` : '0%'}
                      </span>
                      {compareCandA.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate !== null && compareCandB.bbb_permeability_rate > compareCandA.bbb_permeability_rate && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 3: In Vivo Efficacy */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">In Vivo Efficacy</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Simulated tissue therapeutic potential</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.in_vivo_efficacy !== undefined && compareCandA.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy !== undefined && compareCandB.in_vivo_efficacy !== null && compareCandA.in_vivo_efficacy > compareCandB.in_vivo_efficacy ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {compareCandA.in_vivo_efficacy !== undefined && compareCandA.in_vivo_efficacy !== null ? `${compareCandA.in_vivo_efficacy}%` : 'Pending'}
                      </span>
                      {compareCandA.in_vivo_efficacy !== undefined && compareCandA.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy !== undefined && compareCandB.in_vivo_efficacy !== null && compareCandA.in_vivo_efficacy > compareCandB.in_vivo_efficacy && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={compareCandA.in_vivo_efficacy !== undefined && compareCandA.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy !== undefined && compareCandB.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy > compareCandA.in_vivo_efficacy ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {compareCandB.in_vivo_efficacy !== undefined && compareCandB.in_vivo_efficacy !== null ? `${compareCandB.in_vivo_efficacy}%` : 'Pending'}
                      </span>
                      {compareCandA.in_vivo_efficacy !== undefined && compareCandA.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy !== undefined && compareCandB.in_vivo_efficacy !== null && compareCandB.in_vivo_efficacy > compareCandA.in_vivo_efficacy && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 4: Net Charge */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">Estimated Net Charge</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Electrostatic cellular property (pH 7.4)</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={chargeA > chargeB ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {chargeA > 0 ? `+${chargeA}` : chargeA}
                      </span>
                      {chargeA > chargeB && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={chargeB > chargeA ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {chargeB > 0 ? `+${chargeB}` : chargeB}
                      </span>
                      {chargeB > chargeA && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 5: Molecular Weight */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">Molecular Mass</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Sum of monoisotopic weights (Da)</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={massA < massB ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {massA.toFixed(3)} Da
                      </span>
                      {massA < massB && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={massB < massA ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {massB.toFixed(3)} Da
                      </span>
                      {massB < massA && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 6: Hydrophobicity */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">Hydrophobicity</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Grand Average of Hydropathy (GRAVY)</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={gravyA > gravyB ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {gravyA.toFixed(3)} (GRAVY)
                      </span>
                      {gravyA > gravyB && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-1.5 font-bold">
                      <span className={gravyB > gravyA ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {gravyB.toFixed(3)} (GRAVY)
                      </span>
                      {gravyB > gravyA && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {/* Row 7: Delivery Vehicle */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center hover:bg-white/[0.01] transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-bold text-slate-300 text-[10px]">Conjugated Vehicle</span>
                      <span className="text-[8px] text-slate-500 font-sans leading-none">Crossing mechanism details</span>
                    </div>
                    <div className="col-span-4 font-mono font-medium text-slate-350 text-[10px]">
                      {compareCandA.delivery_vehicle_type}
                    </div>
                    <div className="col-span-4 font-mono font-medium text-slate-350 text-[10px]">
                      {compareCandB.delivery_vehicle_type}
                    </div>
                  </div>

                  {/* Row 8: Cumulative MPO Score & Badge */}
                  <div className="p-3 grid grid-cols-12 gap-2 items-center bg-indigo-500/5 hover:bg-indigo-500/10 border-t border-indigo-500/20 transition-colors">
                    <div className="col-span-4 flex flex-col pr-1">
                      <span className="font-extrabold text-slate-200 text-[10px]">Cumulative MPO Score</span>
                      <span className="text-[8px] text-slate-400 font-sans leading-none">Overall CNS drug-likeness (Max: 4.00)</span>
                    </div>
                    <div className="col-span-4 flex items-center space-x-2 font-mono font-bold text-[11px]">
                      <span className={highestMPOIsLeadA ? 'text-indigo-400 font-extrabold' : 'text-slate-400'}>
                        {compMPOScoreA.toFixed(2)} / 4.00
                      </span>
                      {highestMPOIsLeadA && (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-black tracking-widest bg-indigo-500 text-white uppercase animate-pulse shrink-0">
                          Alpha Badge
                        </span>
                      )}
                    </div>
                    <div className="col-span-4 flex items-center space-x-2 font-mono font-bold text-[11px]">
                      <span className={highestMPOIsLeadB ? 'text-emerald-400 font-extrabold' : 'text-slate-400'}>
                        {compMPOScoreB.toFixed(2)} / 4.00
                      </span>
                      {highestMPOIsLeadB && (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-black tracking-widest bg-emerald-500 text-white uppercase animate-pulse shrink-0">
                          Beta Badge
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Analytical advice footer inside comparative box */}
                <div className="bg-[#0A0B0E] p-3 text-left border-t border-white/5 font-mono text-[8.5px] leading-relaxed text-slate-500 flex items-start space-x-2 shrink-0">
                  <Info size={11} className="text-emerald-400 mt-0.5 shrink-0" />
                  <span>
                    Alignment comparison isolates folding affinity differentials. Selected sequences show different charge gradients which dictate crossing rates of brain tight junctions during translocation.
                  </span>
                </div>
              </div>
            </>
          )}
          </div>
        ) : activeRightTab === 'alphafold' ? (
          /* ALPHAFOLD PREDICTION VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-[#0A0B0E]/20 font-sans text-left">
            <div className="bg-[#121419] p-5 rounded-lg border border-blue-500/20 shadow-xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col space-y-4">
                <div className="flex items-center space-x-3">
                  <Database size={24} className="text-blue-400" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 tracking-tight">AlphaFold-3 Structural Inference</h3>
                    <p className="text-[10px] text-slate-400 font-mono mt-1 leading-relaxed">
                      Connects virtual sequences to highly accurate 3D protein structure predictions.
                      <br/>Powered by Google DeepMind's AlphaFold.
                    </p>
                  </div>
                </div>
                
                <div className="bg-[#0A0B0E] p-4 rounded border border-white/5 font-mono text-[9px] text-slate-350 leading-relaxed max-w-2xl">
                  {selectedCandidate ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <strong className="text-slate-500 tracking-wider">SEQUENCE PREPARATION</strong>
                          <div className="mt-1 font-bold text-emerald-450 tracking-wider bg-emerald-500/5 px-2 py-1 border border-emerald-500/10 rounded inline-block">
                            {selectedCandidate.sequence}
                          </div>
                        </div>
                        <div>
                          <strong className="text-slate-500 tracking-wider">TARGET</strong>
                          <div className="mt-1 text-slate-300">{params.targetReceptor}</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2 pt-2">
                        <button 
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-mono text-[10px] font-bold rounded cursor-pointer transition-colors border border-blue-400 inline-flex items-center space-x-2"
                        >
                          <CloudUpload size={12} className="text-blue-200" />
                          <span>DISPATCH TO ALPHAFOLD CLUSTER</span>
                        </button>
                        <span className="text-[8px] text-slate-500 px-2">
                          EST. TIME: 4-6 SECONDS
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-500 italic">
                      Please select a peptide candidate from the registry to initiate structural folding.
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {selectedCandidate && (
              <div className="bg-[#121419] p-4 rounded-lg border border-white/5 shadow-xl relative mt-2">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[9px] font-mono font-bold text-slate-500 tracking-wider">PRELIMINARY CONFORMATION MODEL</span>
                  <div className="flex space-x-2 items-center">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_5px_#22c55e]"></span>
                    <span className="text-[8px] font-mono text-green-400">pLDDT &gt; 90 (High Confidence)</span>
                  </div>
                </div>
                <ThreeDModel sequence={selectedCandidate.sequence} isFolded={true} targetReceptor={params?.targetReceptor} />
              </div>
            )}
          </div>
        ) : activeRightTab === 'toxicity' && selectedCandidate ? (
          <ToxicityProfile candidates={candidates} />
        ) : activeRightTab === 'crispr' ? (
          <GenomicValidation candidate={selectedCandidate} />
        ) : activeRightTab === 'simulation' ? (
          <PatientSimulation candidate={selectedCandidate} />
        ) : activeRightTab === 'synthesis' ? (
          <SynthesisEstimator candidate={selectedCandidate} />
        ) : (
          /* COHORT ANALYTICS & DISTRIBUTION CHART VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-[#0A0B0E]/20">
            
            {/* Quick Summary Cards (Success rates, etc.) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0 font-sans">
              <div className="bg-[#0A0B0E] p-3 rounded-lg border border-white/5 text-left">
                <span className="text-[8px] font-mono text-slate-500 uppercase block">Total Library Size</span>
                <span className="text-base font-mono font-bold text-slate-200 block mt-1 tracking-tight">
                  {candidates.length}
                </span>
                <span className="text-[8px] font-sans text-slate-500 leading-none">Sequence trajectories</span>
              </div>

              <div className="bg-[#0A0B0E] p-3 rounded-lg border border-white/5 text-left">
                <span className="text-[8px] font-mono text-slate-500 uppercase block">Average Efficacy</span>
                <span className="text-base font-mono font-bold text-emerald-400 block mt-1 tracking-tight">
                  {candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length > 0
                    ? `${Math.round(candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).reduce((sum, c) => sum + (c.in_vivo_efficacy ?? 0), 0) / candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length)}%`
                    : 'Pending'
                  }
                </span>
                <span className="text-[8px] font-sans text-slate-500 leading-none">In vivo therapeutic average</span>
              </div>

              <div className="bg-[#0A0B0E] p-3 rounded-lg border border-white/5 text-left">
                <span className="text-[8px] font-mono text-slate-500 uppercase block">Max Efficacy</span>
                <span className="text-base font-mono font-bold text-emerald-350 block mt-1 tracking-tight">
                  {candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length > 0
                    ? `${Math.max(...candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).map(c => c.in_vivo_efficacy ?? 0))}%`
                    : 'Pending'
                  }
                </span>
                <span className="text-[8px] font-sans text-slate-500 leading-none">Top performing asset</span>
              </div>

              <div className="bg-[#0A0B0E] p-3 rounded-lg border border-emerald-500/15 text-left relative overflow-hidden">
                <span className="text-[8px] font-mono text-emerald-400 font-semibold uppercase block">Lead Success Rate</span>
                <span className="text-base font-mono font-bold text-emerald-450 block mt-1 tracking-tight">
                  {candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length > 0
                    ? `${Math.round((candidates.filter(c => (c.in_vivo_efficacy ?? 0) >= 60).length / candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length) * 100)}%`
                    : '0%'
                  }
                </span>
                <span className="text-[8px] font-sans text-slate-500 leading-none">Efficacy score &ge; 60%</span>
              </div>
            </div>

            {/* Main Bar Chart Container */}
            <div className="bg-[#0A0B0E] border border-white/5 rounded-xl p-4 flex flex-col justify-between min-h-0 text-left">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <div className="flex items-center space-x-2">
                  <BarChart2 size={15} className="text-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono">Therapeutic Efficacy Distribution (In Vivo)</span>
                </div>
                <div className="flex items-center space-x-1 bg-white/5 px-2 py-0.5 rounded text-[8px] font-mono text-slate-400">
                  <Award size={10} className="text-emerald-400" />
                  <span>PREDICTIVE COHORT LEVEL</span>
                </div>
              </div>

              {candidates.filter(c => c.in_vivo_efficacy !== undefined).length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-500 border border-dashed border-white/5 rounded-lg">
                  <BarChart2 size={36} className="text-slate-600 mb-2 animate-bounce" />
                  <span className="text-xs font-mono font-semibold text-slate-400">Distribution Chart Dormant</span>
                  <p className="text-[10px] font-mono text-slate-500 max-w-[280px] leading-normal mt-1">
                    No active preclinical analysis data. Launch the generator and bio-bypass simulation controls to populate predictive efficacy scores.
                  </p>
                </div>
              ) : (
                <div className="flex-1 w-full min-h-0 flex flex-col justify-end">
                  <div className="w-full h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBarChart
                        data={(() => {
                          const activeBins = [
                            { name: '0-20%', rangeText: 'Negative / Poor (0-20%)', count: 0 },
                            { name: '21-40%', rangeText: 'Weak / Marginal (21-40%)', count: 0 },
                            { name: '41-60%', rangeText: 'Moderate (41-60%)', count: 0 },
                            { name: '61-80%', rangeText: 'High Efficacy (61-80%)', count: 0 },
                            { name: '81-100%', rangeText: 'Lead Optimize (81-100%)', count: 0 },
                          ];
                          candidates.forEach(c => {
                            if (c.in_vivo_efficacy === undefined || c.in_vivo_efficacy === null) {
                              activeBins[0].count++;
                            } else {
                              const v = c.in_vivo_efficacy as number;
                              if (v <= 20) activeBins[0].count++;
                              else if (v <= 40) activeBins[1].count++;
                              else if (v <= 60) activeBins[2].count++;
                              else if (v <= 80) activeBins[3].count++;
                              else activeBins[4].count++;
                            }
                          });
                          return activeBins;
                        })()}
                        margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          stroke="#6B7280" 
                          fontSize={9} 
                          tickLine={false}
                          axisLine={false}
                          fontFamily="monospace"
                        />
                        <YAxis 
                          stroke="#6B7280" 
                          fontSize={9} 
                          tickLine={false}
                          axisLine={false}
                          fontFamily="monospace"
                          allowDecimals={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(255, 255, 255, 0.05)', radius: 4 }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-[#0D0F12] border border-white/10 px-3 py-2 rounded shadow-xl text-left font-mono text-[10px]">
                                  <div className="font-bold text-white mb-1 uppercase tracking-wide">{data.rangeText}</div>
                                  <div className="text-emerald-400">
                                    Peptides Found: <span className="font-bold text-white text-xs">{data.count}</span> ({Math.round((data.count / candidates.length) * 100)}%)
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar dataKey="count" shape={<MotionBarShape />}>
                          {
                            [
                              '#ef4444', // 0-20
                              '#f59e0b', // 21-40
                              '#3b82f6', // 41-60
                              '#34d399', // 61-80
                              '#10b981', // 81-100
                            ].map((col, index) => (
                              <Cell key={`cell-${index}`} fill={col} opacity={0.88} />
                            ))
                          }
                        </Bar>
                      </RechartsBarChart>
                    </ResponsiveContainer>
                  </div>
                  
                  {/* Explanatory subtitle */}
                  <div className="border-t border-white/5 pt-2.5 mt-2 text-left font-mono text-[8px] text-slate-500 flex items-start gap-1.5 leading-normal shrink-0 font-sans">
                    <Info size={11} className="text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      The efficacy partition maps affinity scores to biological permeability profiles. Scores above <b>60%</b> signify successful brain concentration and high target engagement ideal for lead progression.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Structure-Activity Heatmap Container */}
            <div className="bg-[#0A0B0E] border border-white/5 rounded-xl p-4 flex flex-col space-y-3 text-left">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-white/5">
                <div className="flex items-center space-x-2">
                  <TrendingUp size={15} className="text-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono">
                    Structure-Activity Distribution Heatmap
                  </span>
                </div>
                
                <div className="flex items-center space-x-3">
                  {/* Interactive Filtering Controls */}
                  <div className="flex items-center space-x-1 bg-[#12141C] border border-white/5 p-0.5 rounded-lg">
                    <button
                      onClick={() => setHeatmapFilter('all')}
                      className={`px-2 py-1 rounded-md text-[9px] font-mono font-bold tracking-tight uppercase cursor-pointer transition-all ${
                        heatmapFilter === 'all'
                          ? 'bg-emerald-500 text-slate-950 font-extrabold shadow'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      All ({candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length})
                    </button>
                    <button
                      onClick={() => setHeatmapFilter('lead')}
                      className={`px-2 py-1 rounded-md text-[9px] font-mono font-bold tracking-tight uppercase cursor-pointer transition-all ${
                        heatmapFilter === 'lead'
                          ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-extrabold shadow'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      Leads ({candidates.filter(c => c.status === 'passed_bbb' && c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length})
                    </button>
                  </div>

                  <span className="text-[8px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-1 rounded shrink-0">
                    EFFICACY vs MOLECULAR MASS
                  </span>
                </div>
              </div>

              {candidates.filter(c => c.in_vivo_efficacy !== undefined && c.in_vivo_efficacy !== null).length === 0 ? (
                <div className="flex flex-col items-center justify-center p-6 text-slate-500 border border-dashed border-white/5 rounded-lg text-center font-mono">
                  <TrendingUp size={28} className="text-slate-600 mb-1" />
                  <span className="text-xs font-medium text-slate-400">Heatmap Offline</span>
                  <p className="text-[10px] text-slate-500 max-w-[280px] leading-normal mt-1">
                    Launch the computational simulation tool to model bio-bypass characteristics and compute candidates' efficacy parameters.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 font-mono">
                  {/* Heatmap Grid Layout */}
                  <div className="grid grid-cols-6 gap-1.5 text-center text-[9px]">
                    {/* Top Left corner empty label */}
                    <div className="flex items-center justify-end pr-1 text-slate-500 font-bold leading-none text-right">
                      Eff \ MW
                    </div>
                    {/* MW Headers */}
                    {mwBins.map((bin, idx) => (
                      <div key={idx} className="py-1 text-slate-450 font-bold border-b border-white/5">
                        {bin.label}
                      </div>
                    ))}

                    {/* Matrix Rows */}
                    {effBins.map((effBin, effIdx) => {
                      return (
                        <React.Fragment key={effIdx}>
                          {/* Y-axis Label */}
                          <div className="flex items-center justify-end pr-1 font-bold text-slate-450 text-right leading-none">
                            {effBin.label}
                          </div>

                          {/* 5 matrix cells */}
                          {mwBins.map((mwBin, mwIdx) => {
                            const cell = grid[effIdx][mwIdx];
                            const isOptimal = (mwIdx >= 0 && mwIdx <= 2) && (effIdx >= 0 && effIdx <= 1);
                            const count = cell.count;
                            const opacity = maxCount > 0 ? count / maxCount : 0;
                            
                            // cells color
                            const cellBg = count > 0 
                              ? `rgba(16, 185, 129, ${0.15 + 0.75 * opacity})` 
                              : 'rgba(255, 255, 255, 0.02)';
                            const cellText = count > 0 ? 'text-white' : 'text-slate-650';
                            
                            return (
                              <div
                                key={mwIdx}
                                onMouseEnter={() => setHoveredCell({
                                  mw: mwBin.label,
                                  eff: effBin.label,
                                  candidates: cell.candidates
                                })}
                                onMouseLeave={() => setHoveredCell(null)}
                                className={`h-9 flex flex-col items-center justify-center rounded transition-all cursor-pointer relative ${cellText} ${
                                  isOptimal 
                                    ? 'border border-dashed border-emerald-450/40 shadow-[inset_0_0_4px_rgba(52,211,153,0.12)] hover:border-emerald-400' 
                                    : 'border border-transparent hover:border-white/10'
                                }`}
                                style={{ backgroundColor: cellBg }}
                              >
                                <span className="font-bold text-[11px] leading-none">{count}</span>
                                {isOptimal && count > 0 && (
                                  <div className="absolute top-0.5 right-0.5 w-1 h-1 bg-amber-400 rounded-full" title="Target Sweet Spot" />
                                )}
                              </div>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Interactive details section */}
                  <div className="min-h-[46px] bg-[#0A0B0E] p-2.5 rounded-lg border border-white/5 text-[9px] flex flex-col justify-center">
                    {hoveredCell ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300 font-bold">
                            Region: <span className="text-emerald-400">{hoveredCell.mw} Da</span> MW \ <span className="text-emerald-400">{hoveredCell.eff}</span> Efficacy
                          </span>
                          <span className="text-slate-500 font-semibold uppercase text-[8px]">Freq: {hoveredCell.candidates.length} peptides</span>
                        </div>
                        <div className="text-slate-450 text-[8px] truncate leading-normal">
                          {hoveredCell.candidates.length > 0 
                            ? `Peptides: ${hoveredCell.candidates.map(c => c.sequence).join(', ')}` 
                            : 'No candidates modeled in this physical bracket.'}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-slate-500 text-[8px]">
                        <div className="flex items-center space-x-1">
                          <div className="w-2.5 h-2.5 rounded bg-amber-400/10 border border-dashed border-emerald-400/50 relative flex items-center justify-center shrink-0">
                            <div className="w-1 h-1 bg-amber-400 rounded-full" />
                          </div>
                          <span>Dashed frame tracks the <b>Therapeutic Sweet Spot</b> (Low Mass &gt;60% Simulated Efficacy)</span>
                        </div>
                        <span className="text-[7.5px] uppercase">Hover cells for detail</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Tips about virtual target */}
            <div className="bg-[#0A0B0E] border border-white/5 rounded-xl p-3 flex items-center justify-between gap-4 font-mono text-[9px] text-left shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="p-1.5 bg-emerald-950/25 rounded border border-emerald-900/20 text-emerald-400 animate-pulse">
                  <TrendingUp size={11} />
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-slate-250 font-semibold uppercase">DESIGN PARAMETERS SUMMARY</span>
                  <span className="text-slate-500">Therapeutic goal: Penetrate blood-brain barrier and dock onto {params.targetReceptor.split(' (')[0]}.</span>
                </div>
              </div>
              <div className="text-right text-slate-500 hidden sm:block">
                <span>ACTIVE EXPERIMENT PROTOCOL</span>
              </div>
            </div>

          </div>
        )}
      </div>

      {/* 4. UPGRADE ENHANCEMENT MODAL OVERLAY */}
      {showUpgradeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md w-full shadow-2xl text-left space-y-6 relative overflow-hidden transform scale-100 transition-all">
            {/* Subtle banner decoration */}
            <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-sky-500 via-indigo-500 to-indigo-750" />
            
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-indigo-550/10 rounded-2xl flex items-center justify-center border border-indigo-100 text-indigo-600 shrink-0">
                <Sparkles size={24} className="animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-slate-800 font-sans uppercase tracking-tight">Biotech Pro Upgrade Required</h3>
                <span className="p-0.5 px-2 bg-indigo-50 text-indigo-700 border border-indigo-200 text-[8px] font-mono leading-none tracking-tight font-extrabold uppercase rounded">Quota Restricted</span>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-600 font-sans leading-relaxed">
                You have requested a high-throughput sequence ingestion cohort. Under our standard <strong className="text-slate-800">Academic (Free)</strong> workspace, batch uploads are capped at a maximum of <strong className="text-slate-800">10 candidate sequences</strong>.
              </p>
              
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h4 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Pro Tier Capabilities</h4>
                <ul className="text-xs text-slate-650 font-sans space-y-1.5">
                  <li className="flex items-center gap-1.5">
                    <span className="text-indigo-600 font-bold">✓</span> Unlimited High-Throughput Batch Uploads
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="text-indigo-600 font-bold">✓</span> High-Affinity Molecular Docking Computes ({'>'}10,000 queries)
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="text-indigo-600 font-bold">✓</span> Custom AI Scholar Preclinical Dossier Generation
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (onUpgradePrompt) {
                    onUpgradePrompt();
                  }
                  setShowUpgradeModal(false);
                }}
                className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-center font-sans text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer shadow-md"
              >
                Upgrade Account Instantly
              </button>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="py-3 px-4 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-500 rounded-xl text-center font-sans text-xs font-bold uppercase transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
