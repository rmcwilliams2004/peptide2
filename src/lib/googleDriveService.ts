import { PeptideCandidate } from '../types';
import JSZip from 'jszip';

export interface DriveUploadResult {
  id: string;
  name: string;
  webViewLink?: string;
}

/**
 * Searches for a dedicated folder or creates it if it doesn't exist
 */
async function getOrCreateAppFolder(accessToken: string): Promise<string | null> {
  try {
    const query = encodeURIComponent("name = 'AURA Peptide Research' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (searchRes.ok) {
      const data = await searchRes.json();
      if (data.files && data.files.length > 0) {
        return data.files[0].id;
      }
    }

    const folderMetadata = {
      name: 'AURA Peptide Research',
      mimeType: 'application/vnd.google-apps.folder',
    };

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(folderMetadata),
    });

    if (createRes.ok) {
      const data = await createRes.json();
      return data.id;
    }
  } catch (error) {
    console.error('Error managing Google Drive folder:', error);
  }
  return null;
}

/**
 * Creates a file on Google Drive using multipart upload
 */
export async function createDriveFile(
  accessToken: string,
  filename: string,
  mimeType: string,
  content: string,
  isBase64: boolean = false
): Promise<DriveUploadResult> {
  const folderId = await getOrCreateAppFolder(accessToken);

  const metadata: any = {
    name: filename,
    mimeType: mimeType,
  };

  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = 'aura_bio_computer_boundary';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  let multipartBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter;

  if (isBase64) {
    multipartBody +=
      `Content-Type: ${mimeType}\r\n` +
      `Content-Transfer-Encoding: base64\r\n\r\n` +
      content +
      closeDelimiter;
  } else {
    multipartBody +=
      `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
      content +
      closeDelimiter;
  }

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive upload failed: ${response.statusText} (${errText})`);
  }

  return response.json();
}

/**
 * Creates and uploads a professional markdown report summarizing the pipeline simulation
 */
export async function exportPipelineReport(
  accessToken: string,
  candidates: PeptideCandidate[],
  targetReceptor: string
): Promise<DriveUploadResult> {
  const total = candidates.length;
  const affinityCount = candidates.filter(c => c.status !== 'sorted_out' && c.binding_affinity_kd !== null).length;
  const bbbCount = candidates.filter(c => c.status === 'passed_bbb').length;
  const activeLeads = candidates.filter(c => c.status === 'passed_bbb');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

  let markdown = `# BIOTECH CO-PILOT SIMULATION REPORT\n`;
  markdown += `*Generated: ${timestamp}*\n\n`;
  markdown += `## 🔬 Target Receptor: ${targetReceptor}\n\n`;
  markdown += `### 📊 Statistical Summary\n`;
  markdown += `- **Initial Candidate Library:** ${total} synthetic peptides\n`;
  markdown += `- **Survivors Docking Affinity Audit:** ${affinityCount} (${total > 0 ? Math.round((affinityCount / total) * 100) : 0}%)\n`;
  markdown += `- **Survivors Blood-Brain Barrier Translocation:** ${bbbCount} (${total > 0 ? Math.round((bbbCount / total) * 100) : 0}%)\n\n`;

  markdown += `### 🧬 Screened Lead Active Bio-Assets\n\n`;
  if (activeLeads.length === 0) {
    markdown += `*No candidates passed both the biophysical and blood-brain barrier constraints in this sequence simulation.*\n`;
  } else {
    markdown += `| Peptide ID | Sequence | MW (Da) | Net Charge | Hydrophobicity | BBB Permeability | Efficacy |\n`;
    markdown += `| --- | --- | --- | --- | --- | --- | --- |\n`;
    activeLeads.forEach(c => {
      const chargeStr = c.charge > 0 ? `+${c.charge}` : `${c.charge}`;
      markdown += `| **${c.id}** | \`${c.sequence}\` | ${c.molWeight} | ${chargeStr} | ${Math.round(c.hydrophobicity * 100)}% | ${c.bbb_permeability_rate}% | ${c.in_vivo_efficacy || 'N/A'}% |\n`;
    });
  }

  markdown += `\n\n---\n*Biotech Co-Pilot Terminal - Pre-clinical Computational Biology Pipeline*`;

  const filename = `Biotech_Simulation_Report_${Date.now()}.md`;
  return createDriveFile(accessToken, filename, 'text/markdown', markdown);
}

/**
 * Creates and uploads a markdown folder containing the selected candidate's full biophysical report
 */
export async function exportSinglePeptideDossier(
  accessToken: string,
  candidate: PeptideCandidate,
  targetReceptor: string,
  briefText: string
): Promise<DriveUploadResult> {
  const chargeStr = candidate.charge > 0 ? `+${candidate.charge}` : `${candidate.charge}`;
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

  let markdown = `# AURA SCHOLARLY DOSSIER: ${candidate.id}\n`;
  markdown += `*Generated: ${timestamp}*\n\n`;
  markdown += `### 🔍 Target Interaction: ${targetReceptor}\n`;
  markdown += `### 🧪 Candidate Primary Sequence: \`${candidate.sequence}\`\n\n`;

  markdown += `## 📊 Biophysical Parameters Matrix\n`;
  markdown += `- **Molecular Mass:** ${candidate.molWeight} Daltons\n`;
  markdown += `- **Estimated Net Charge:** ${chargeStr}\n`;
  markdown += `- **Conjugation Vector Scheme:** ${candidate.delivery_vehicle_type}\n`;
  markdown += `- **Residue Partition Hydrophobicity:** ${Math.round(candidate.hydrophobicity * 100)}%\n`;
  markdown += `- **Estimated Kd Binding Affinity:** ${candidate.binding_affinity_kd || 'N/A'} nM\n`;
  markdown += `- **On-Chip Blood-Brain Barrier Permeability:** ${candidate.bbb_permeability_rate || 'N/A'}%\n`;
  markdown += `- **Predicted Preclinical In-Vivo Efficacy:** ${candidate.in_vivo_efficacy || 'N/A'}%\n\n`;

  markdown += `## 🧠 Biotech Co-Pilot Synthesis & Pharmacology Summary\n`;
  markdown += `${briefText || '*AI Synthesis data pending simulation execution.*'}\n\n`;

  markdown += `\n\n---\n*Biotech Co-Pilot Terminal - Pre-clinical Computational Biology Pipeline*`;

  const filename = `Dossier_${candidate.id}_${Date.now()}.md`;
  return createDriveFile(accessToken, filename, 'text/markdown', markdown);
}

/**
 * Creates and uploads a ZIP file containing dossiers for all passed_bbb candidates
 */
export async function exportAllLeadsZip(
  accessToken: string,
  candidates: PeptideCandidate[],
  targetReceptor: string
): Promise<DriveUploadResult> {
  const activeLeads = candidates.filter(c => c.status === 'passed_bbb');
  
  if (activeLeads.length === 0) {
    throw new Error("No leads passed BBB permeability to export.");
  }

  const zip = new JSZip();
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

  for (const candidate of activeLeads) {
    const chargeStr = candidate.charge > 0 ? `+${candidate.charge}` : `${candidate.charge}`;
    
    let markdown = `# BIOTECH CO-PILOT DOSSIER: ${candidate.id}\n`;
    markdown += `*Generated: ${timestamp}*\n\n`;
    markdown += `### 🔍 Target Interaction: ${targetReceptor}\n`;
    markdown += `### 🧪 Candidate Primary Sequence: \`${candidate.sequence}\`\n\n`;

    markdown += `## 📊 Biophysical Parameters Matrix\n`;
    markdown += `- **Molecular Mass:** ${candidate.molWeight} Daltons\n`;
    markdown += `- **Estimated Net Charge:** ${chargeStr}\n`;
    markdown += `- **Conjugation Vector Scheme:** ${candidate.delivery_vehicle_type}\n`;
    markdown += `- **Residue Partition Hydrophobicity:** ${Math.round(candidate.hydrophobicity * 100)}%\n`;
    markdown += `- **Estimated Kd Binding Affinity:** ${candidate.binding_affinity_kd || 'N/A'} nM\n`;
    markdown += `- **On-Chip Blood-Brain Barrier Permeability:** ${candidate.bbb_permeability_rate || 'N/A'}%\n`;
    markdown += `- **Predicted Preclinical In-Vivo Efficacy:** ${candidate.in_vivo_efficacy || 'N/A'}%\n\n`;

    markdown += `## 🧠 Pharmacology Status\n`;
    markdown += `*Batch export mode: Biotech Co-Pilot Synthesis summary not included.*\n\n`;

    markdown += `\n\n---\n*Biotech Co-Pilot Terminal - Pre-clinical Computational Biology Pipeline*`;

    zip.file(`Dossier_${candidate.id}.md`, markdown);
  }

  const base64Data = await zip.generateAsync({ type: 'base64' });
  const filename = `Biotech_All_Leads_Export_${Date.now()}.zip`;
  
  return createDriveFile(accessToken, filename, 'application/zip', base64Data, true);
}
