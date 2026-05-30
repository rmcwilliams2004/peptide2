export interface ChatMessage {
  id: string;
  sender: 'user' | 'scholar';
  text: string;
  timestamp: string;
}

export interface TimelineEvent {
  id: string;
  type: 'run' | 'note' | 'chat';
  content: string;
  timestamp: string;
}

export interface AuraProject {
  project_id: string;
  project_name: string;
  date_created: string;
  date_modified: string;
  owner_id?: string;
  is_archived?: boolean;
  transcript_history: ChatMessage[];
  saved_pdb_structures: Record<string, string>;
  peptide_notes?: Record<string, string>;
  timeline_events?: TimelineEvent[];
  candidates?: PeptideCandidate[];
  params?: PipelineParams;
}

export interface PeptideCandidate {
  id: string;
  sequence: string;
  originalSequence: string;
  binding_affinity_kd: number | null;
  has_delivery_vehicle: boolean;
  delivery_vehicle_type: 'TAT' | 'RVG' | 'TfR' | 'ANG' | 'None';
  bbb_permeability_rate: number | null;
  status: 'raw' | 'sorted_out' | 'engineered' | 'passed_bbb' | 'failed_bbb';
  charge: number;         // Estimated net charge
  hydrophobicity: number; // Percent hydrophobic residues
  molWeight: number;      // Approximate molecular weight in Daltons
  in_vivo_efficacy?: number | null; // Simulated in vivo efficacy score (0-100)
  isCyclized?: boolean;   // Whether the peptide is cyclized (head-to-tail condensation)
}

export type PipelineStage = 'idle' | 'generating' | 'alphafold' | 'engineering' | 'microfluidics' | 'completed';

export interface PipelineParams {
  targetReceptor: string;
  initialCount: number;
  kdThreshold: number;       // cut-off for high affinity in nM (lower is better, e.g. < 50nM)
  vehicleType: 'TAT' | 'RVG' | 'TfR' | 'ANG' | 'None';
  bbbThreshold: number;      // cut-off for BBB translocation in % (higher is better, e.g. > 70%)
}

export interface SimulationLog {
  id: string;
  timestamp: string;
  stage: 'system' | 'generation' | 'alphafold' | 'engineering' | 'microfluidic';
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
