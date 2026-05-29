import express, { Request, Response } from "express";
import path from "path";
import fs from 'fs/promises';
import { randomUUID } from 'crypto';
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Resolve static files directory
const distPath = path.join(process.cwd(), "dist");

// Lazy initialization of Gemini API Client to prevent crashes when GEMINI_API_KEY is missing.
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      console.warn("Warning: GEMINI_API_KEY is not defined or is placeholder. Gemini features will run in mock mode.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// REST API Endpoints
app.get("/api/health", (req: Request, res: Response) => {
  res.json({ 
    status: "healthy", 
    apiActive: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  });
});

app.post("/api/research", async (req: Request, res: Response) => {
  const { seq, target, vehicle, affinity, bbbRate } = req.body;
  
  if (!seq || !target) {
    return res.status(400).json({ error: "Missing sequence or target receptor." });
  }

  const ai = getGeminiClient();
  if (!ai) {
    // Elegant fallback mock research brief if API key is missing
    const mockRefObj = getMockBrief(seq, target, vehicle, affinity, bbbRate);
    return res.json({ 
      output: mockRefObj, 
      isMock: true,
      message: "Showing simulated academic brief. Connect your Gemini API Key in the Secrets panel to activate full real-time model analysis."
    });
  }

  try {
    const prompt = `Analyze this therapeutic peptide candidate designated for brain targeting:
- Candidate Sequence: ${seq}
- Target Receptor: ${target}
- BBB Delivery Vehicle: ${vehicle || "None"}
- Binding Affinity (Kd): ${affinity || "Unknown"} nM
- BBB Permeability Rate: ${bbbRate || "Unknown"}%

Please provide a highly professional, structured preclinical research brief containing:
1. **Target Binding Interpretation**: Explain how a peptide sequence like this could theoretically bind to ${target}. Give potential amino acid key contacts or binding pocket alignments.
2. **BBB Transcytosis Mechanism**: Explain the biophysical mechanism by which the ${vehicle || "none"} vehicle enables blood-brain barrier translocation (e.g. receptor-mediated transcytosis vs cell-penetrating peptide mechanism). If no vehicle is present, detail why BBB crossing is so poor (<2.5%).
3. **Stability & Optimization Strategy**: Suggest specific lead-optimization steps (e.g., cyclization, N-methylation, D-isomer substitution) to improve serum stability, reduce renal clearance, and enhance selectivity.

Keep the response concise, strictly scientific, and formatted in clean markdown. Do not use conversational filler.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an elite neuropharmacologist and computational biophysicist specializing in brain-penetrating peptide therapeutics and structural biology.",
      }
    });

    res.json({ output: response.text, isMock: false });
  } catch (error: any) {
    console.error("Gemini API error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred with the Gemini AI service.",
      fallback: getMockBrief(seq, target, vehicle, affinity, bbbRate)
    });
  }
});

function getMockBrief(seq: string, target: string, vehicle: string, affinity: number, bbbRate: number) {
  return `### Preclinical Research Dossier: Lead Candidate ${seq}

#### 1. Target Binding Interpretation
- **Target receptor alignment**: ${target}
- **Affinity Metric**: $K_d = ${affinity} \\text{ nM}$
- **Conformational Analysis**: The peptide sequence \`${seq}\` possesses a charge distribution that is predicted to coordinate with the binding cleft of ${target}. High-affinity interactions are likely mediated by basic residues interacting with the receptor's acidic extracellular loops, stabilizing the active state conformation.

#### 2. BBB Transcytosis Mechanism
- **Conjugation Vector**: ${vehicle} (Translocation efficiency: ${bbbRate}%)
- **Pathway**: ${vehicle !== 'None' ? `Receptor-mediated endocytosis via transport motifs. The ${vehicle} moiety engages brain capillary endothelial cells, triggering vesicle formation. This enables efficient crossing across the trans-endothelial membrane barrier (tight junctions), escaping cellular degradation.` : "No delivery vehicle is conjugated. The peptide is restricted by tight junctions in the endothelium. Passive transcellular diffusion is inhibited by the molecular weight and polar surface area of the standard 12-mer structure."}

#### 3. Stability & Optimization Strategy
- **Serum Halflife**: Estimated at ~22 minutes due to susceptibility to blood peptidases.
- **Recommendations**:
  1. *Cyclization*: Head-to-tail cyclization is recommended to shield from exonuclease activity.
  2. *D-Amino Acid incorporation*: Substitute key non-critical sites with D-isomer configuration to bypass stereospecific protease cleavage.
  3. *PEGylation*: Shield with a small PEG chain to limit renal clearance without sacrificing BBB penetrability.`;
}

const PROJECTS_DIR = path.join(process.cwd(), 'projects');

async function ensureProjectsDir() {
  try {
    await fs.mkdir(PROJECTS_DIR, { recursive: true });
  } catch (err) {
    // ignore
  }
}

app.post("/api/projects/create", async (req: Request, res: Response) => {
  try {
    await ensureProjectsDir();
    const projectId = randomUUID();
    const newProject = {
      project_id: projectId,
      project_name: req.body.project_name || `Project ${projectId.substring(0, 8)}`,
      date_created: new Date().toISOString(),
      date_modified: new Date().toISOString(),
      transcript_history: [],
      saved_pdb_structures: {}
    };
    await fs.writeFile(path.join(PROJECTS_DIR, `${projectId}.aura`), JSON.stringify(newProject, null, 2));
    res.json(newProject);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/projects/save", async (req: Request, res: Response) => {
  try {
    await ensureProjectsDir();
    const project = req.body;
    if (!project || !project.project_id) {
      return res.status(400).json({ error: "Invalid project data" });
    }
    project.date_modified = new Date().toISOString();
    await fs.writeFile(path.join(PROJECTS_DIR, `${project.project_id}.aura`), JSON.stringify(project, null, 2));
    res.json({ success: true, project });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/projects/save_as", async (req: Request, res: Response) => {
  try {
    await ensureProjectsDir();
    const { project, new_name } = req.body;
    if (!project) {
      return res.status(400).json({ error: "Invalid project data" });
    }
    
    const newProjectId = randomUUID();
    const newProject = {
      ...project,
      project_id: newProjectId,
      project_name: new_name || `${project.project_name} (Copy)`,
      date_created: new Date().toISOString(),
      date_modified: new Date().toISOString()
    };
    
    await fs.writeFile(path.join(PROJECTS_DIR, `${newProjectId}.aura`), JSON.stringify(newProject, null, 2));
    res.json(newProject);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/projects/open/:id", async (req: Request, res: Response) => {
  try {
    const filePath = path.join(PROJECTS_DIR, `${req.params.id}.aura`);
    const data = await fs.readFile(filePath, 'utf-8');
    res.json(JSON.parse(data));
  } catch (err: any) {
    res.status(404).json({ error: "Project not found" });
  }
});

app.post("/api/projects/archive", async (req: Request, res: Response) => {
  try {
    await ensureProjectsDir();
    const archiveDir = path.join(PROJECTS_DIR, 'archive');
    await fs.mkdir(archiveDir, { recursive: true });
    
    const { project_id } = req.body;
    if (!project_id) {
      return res.status(400).json({ error: "Invalid project ID" });
    }
    
    const srcPath = path.join(PROJECTS_DIR, `${project_id}.aura`);
    const destPath = path.join(archiveDir, `${project_id}.aura`);
    
    await fs.rename(srcPath, destPath);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/projects/recent", async (req: Request, res: Response) => {
  try {
    await ensureProjectsDir();
    const files = await fs.readdir(PROJECTS_DIR);
    const auraFiles = files.filter(f => f.endsWith('.aura'));
    
    const projects = [];
    for (const file of auraFiles) {
      try {
        const data = await fs.readFile(path.join(PROJECTS_DIR, file), 'utf-8');
        projects.push(JSON.parse(data));
      } catch (e) {
        // Skip invalid files
      }
    }
    
    // Sort by date_modified desc, take top 5
    projects.sort((a, b) => new Date(b.date_modified).getTime() - new Date(a.date_modified).getTime());
    res.json(projects.slice(0, 5));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Express full-stack serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite Middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server fully operational on port ${PORT}`);
  });
}

startServer();
