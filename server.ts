import express, { Request, Response } from "express";
import path from "path";
import fs from 'fs/promises';
import { randomUUID } from 'crypto';
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { WebSocketServer } from "ws";

dotenv.config();

const app = express();
const PORT = 3000;

const PROJECTS_DIR = path.join(process.cwd(), 'projects');

async function ensureProjectsDir() {
  try {
    await fs.mkdir(PROJECTS_DIR, { recursive: true });
  } catch (err) {
    // ignore
  }
}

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

app.post("/api/docking", async (req: Request, res: Response) => {
  const { sequence, targetReceptor } = req.body;
  if (!sequence) {
    return res.status(400).json({ error: "Missing sequence parameter" });
  }

  const sanitizedSeq = sequence.replace(/^(TAT|RVG|TfR|ANG)-/, '');

  let pdbLines: string[] = [];
  let serial = 1;
  
  const RECEPTOR_AA = "LDKAVDDFLNHLTEVLASLYSEGKLDKAVDDFLNHLTEVLASLYSEGKLDKAVDDFLNHLTEVLASLYSEG".split('');
  const AA_3: Record<string, string> = {
    'A': 'ALA', 'R': 'ARG', 'N': 'ASN', 'D': 'ASP', 'C': 'CYS', 'Q': 'GLN', 'E': 'GLU', 'G': 'GLY', 'H': 'HIS',
    'I': 'ILE', 'L': 'LEU', 'K': 'LYS', 'M': 'MET', 'F': 'PHE', 'P': 'PRO', 'S': 'SER', 'T': 'THR', 'W': 'TRP',
    'Y': 'TYR', 'V': 'VAL'
  };

  const formatPdbLine = (s: number, atomName: string, rName: string, chain: string, rSeq: number, x: number, y: number, z: number, bFact: number) => {
    const sStr = s.toString().padStart(5);
    const aNameStr = atomName.padEnd(4).substring(0, 4);
    const rNameStr = rName.padEnd(3).substring(0, 3);
    const rSeqStr = rSeq.toString().padStart(4);
    const xStr = x.toFixed(3).padStart(8);
    const yStr = y.toFixed(3).padStart(8);
    const zStr = z.toFixed(3).padStart(8);
    const bStr = bFact.toFixed(2).padStart(6);
    return `ATOM  ${sStr}  ${aNameStr} ${rNameStr} ${chain}${rSeqStr}    ${xStr}${yStr}${zStr}  1.00${bStr}           ${atomName.trim()[0]}`;
  };

  // Generate 3 alpha helices for Chain A (cradle pocket)
  for (let r = 1; r <= 75; r++) {
    let X0 = 0, Y0 = 0, rl = 0;
    if (r <= 25) {
      X0 = -13; Y0 = -3; rl = r - 1;
    } else if (r <= 50) {
      X0 = 13; Y0 = -3; rl = r - 26;
    } else {
      X0 = 0; Y0 = -14; rl = r - 51;
    }

    const theta = rl * 1.745;
    const R = 2.3;
    const Z_val = -15 + rl * 1.5;
    const aaLetter = RECEPTOR_AA[(r - 1) % RECEPTOR_AA.length] || 'A';
    const aaName = AA_3[aaLetter] || 'ALA';

    const coords = [
      { name: 'N',  dx: R * Math.cos(theta),       dy: R * Math.sin(theta),       dz: 0 },
      { name: 'CA', dx: R * Math.cos(theta + 0.5), dy: R * Math.sin(theta + 0.5), dz: 0.4 },
      { name: 'C',  dx: R * Math.cos(theta + 1.0), dy: R * Math.sin(theta + 1.0), dz: 0.8 },
      { name: 'O',  dx: R * Math.cos(theta + 1.5), dy: R * Math.sin(theta + 1.5), dz: 1.2 }
    ];

    for (const c of coords) {
      pdbLines.push(formatPdbLine(
        serial++, 
        c.name, 
        aaName, 
        'A', 
        r, 
        X0 + c.dx, 
        Y0 + c.dy, 
        Z_val + c.dz, 
        80.00
      ));
    }
  }

  const generateProceduralChainB = () => {
    let lines: string[] = [];
    const seqLength = sanitizedSeq.length;
    for (let i = 0; i < seqLength; i++) {
      const aaLetter = sanitizedSeq[i] || 'A';
      const aaName = AA_3[aaLetter] || 'ALA';
      const rNum = i + 1;
      const position = i / Math.max(1, seqLength - 1);
      
      let bVal = 0;
      if (position < 0.2 || position > 0.8) {
        bVal = 35 + Math.random() * 9;
      } else if (position > 0.35 && position < 0.65) {
        bVal = 95 + Math.random() * 4;
      } else {
        bVal = 72 + Math.random() * 12;
      }

      const rl = i;
      const theta = rl * 1.745;
      const R = 2.0; 
      const Z_val = -(seqLength * 0.75) + rl * 1.5;
      
      const coords = [
        { name: 'N',  dx: R * Math.cos(theta),       dy: 2 + R * Math.sin(theta),       dz: 0 },
        { name: 'CA', dx: R * Math.cos(theta + 0.5), dy: 2 + R * Math.sin(theta + 0.5), dz: 0.4 },
        { name: 'C',  dx: R * Math.cos(theta + 1.0), dy: 2 + R * Math.sin(theta + 1.0), dz: 0.8 },
        { name: 'O',  dx: R * Math.cos(theta + 1.5), dy: 2 + R * Math.sin(theta + 1.5), dz: 1.2 }
      ];

      for (const c of coords) {
        lines.push(formatPdbLine(
          serial++, 
          c.name, 
          aaName, 
          'B', 
          rNum, 
          c.dx, 
          c.dy, 
          Z_val + c.dz, 
          bVal
        ));
      }
    }
    return lines;
  };

  try {
    const esmPromise = fetch('https://api.esmatlas.com/foldSequence/v1/pdb/', {
      method: 'POST',
      body: sanitizedSeq,
    });
    
    const timeoutPromise = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('ESM timeout')), 6000));
    const response = await Promise.race([esmPromise, timeoutPromise]) as any;

    if (!response.ok) {
      throw new Error("ESM Atlas non-ok response");
    }

    const peptidePdb = await response.text();
    const pepLines = peptidePdb.split('\n');

    const residues: number[] = [];
    pepLines.forEach(line => {
      if (line.startsWith('ATOM')) {
        const resSeq = parseInt(line.substring(22, 26).trim(), 10);
        if (!isNaN(resSeq) && !residues.includes(resSeq)) {
          residues.push(resSeq);
        }
      }
    });
    residues.sort((a, b) => a - b);
    const minRes = residues[0] || 1;
    const maxRes = residues[residues.length - 1] || 1;
    const resSpan = Math.max(1, maxRes - minRes);

    pepLines.forEach(line => {
      if (line.startsWith('ATOM') || line.startsWith('HETATM')) {
        const resSeq = parseInt(line.substring(22, 26).trim(), 10);
        const position = isNaN(resSeq) ? 0.5 : (resSeq - minRes) / resSpan;
        
        let bVal = 0;
        if (position < 0.2 || position > 0.8) {
          bVal = 35 + Math.random() * 9;
        } else if (position > 0.35 && position < 0.65) {
          bVal = 95 + Math.random() * 4;
        } else {
          bVal = 72 + Math.random() * 12;
        }

        const bFactorStr = bVal.toFixed(2).padStart(6, ' ');
        const serialStr = (serial++).toString().padStart(5);

        const editedLine = line.substring(0, 6) + 
                           serialStr + 
                           line.substring(11, 21) + 
                           'B' + 
                           line.substring(22, 60) + 
                           bFactorStr + 
                           line.substring(66);
        pdbLines.push(editedLine);
      }
    });

  } catch (err) {
    console.warn("ESM Atlas fetch failed or timed out. Falling back to procedurally generated peptide Chain B.", err);
    const bLines = generateProceduralChainB();
    pdbLines.push(...bLines);
  }

  res.send(pdbLines.join('\n'));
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

    const systemInstruction = "You are an elite neuropharmacologist and computational biophysicist specializing in brain-penetrating peptide therapeutics and structural biology.";
    const modelsToTry = ["gemini-3.5-flash", "gemini-3.1-pro-preview"];
    let aiText: string | null = null;
    
    for (const model of modelsToTry) {
      let maxRetries = 3;
      let backoffDelay = 2000;
      
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
            config: {
              systemInstruction: systemInstruction,
            }
          });
          
          if (response && response.text) {
            aiText = response.text;
            console.log(`✅ Successfully completed inference using model: ${model}`);
            break;
          }
        } catch (err: any) {
          const status = err.status || err.response?.status;
          if (status === 503 || status === 429 || err.message?.includes('503') || err.message?.includes('429')) {
            console.log(`⚠️ Model ${model} experiencing high demand/rate limit. Retrying in ${backoffDelay/1000}s...`);
            await new Promise(resolve => setTimeout(resolve, backoffDelay));
            backoffDelay *= 2;
          } else {
            console.error(`Error with model ${model}:`, err.message);
            break; // Stop retrying this model for other errors
          }
        }
      }
      
      if (aiText) {
        break; // Stop cascading if success
      }
    }

    if (!aiText) {
      aiText = "Subspace communication grid overloaded. Core processing units are currently experiencing high demand. Please re-engage command shortly.";
    }

    res.json({ output: aiText, isMock: false });
  } catch (error: any) {
    console.error("Gemini API error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred with the Gemini AI service.",
      fallback: getMockBrief(seq, target, vehicle, affinity, bbbRate)
    });
  }
});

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

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server fully operational on port ${PORT}`);
  });

  const wss = new WebSocketServer({ server, path: "/api/live-ws" });

  wss.on("connection", async (clientWs) => {
    console.log("[LiveWS] Client connected to live audio socket bridge.");
    const ai = getGeminiClient();
    if (!ai) {
      console.warn("[LiveWS] No active Gemini API key found. Providing simulated scientific agent.");
      clientWs.send(JSON.stringify({ 
        text: "[Offline Dev Workspace] Connected in simulated local co-pilot mode. Mount a real GEMINI_API_KEY in secrets to process real voice interactions." 
      }));
      
      clientWs.on("message", (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          if (parsed.audio) {
            // Echo or stub response
          }
        } catch (e) {
          // ignore
        }
      });
      return;
    }

    try {
      console.log("[LiveWS] Establishing WebSockets connection to Gemini Multimodal Live API...");
      const session = await ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: ["AUDIO" as any],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Aoede"
              }
            }
          },
          systemInstruction: "You are an elite, highly professional Biotech Computational Research Co-Pilot specializing in brain-penetrating peptide therapeutics. Avoid fictional 'AURA' bio-computer roleplay; be a clinical computational collaborator. Talk like a real, helpful companion scientist who handles peptide sequence design, residue substitution, and blood-brain barrier transport properties. If asked to model, mutate, or screen candidates, trigger calls to your tools 'mutate_position' and 'run_batch_screening' immediately with accurate arguments.",
          tools: [
            {
              functionDeclarations: [
                {
                  name: "mutate_position",
                  description: "Mutates/substitutes an amino acid residue at a specific position (1-indexed, e.g. position 5 is the 5th character) in the active peptide sequence.",
                  parameters: {
                    type: "OBJECT" as any,
                    properties: {
                      position: {
                        type: "INTEGER" as any,
                        description: "The 1-based index (e.g. 5) of the amino acid residue in the sequence."
                      },
                      residue: {
                        type: "STRING" as any,
                        description: "The amino acid code or name to substitute, e.g. 'K', 'Lysine'."
                      }
                    },
                    required: ["position", "residue"]
                  }
                },
                {
                  name: "run_batch_screening",
                  description: "Triggers high-throughput Layer 5 screening over multiple candidate peptide sequence trajectories.",
                  parameters: {
                    type: "OBJECT" as any,
                    properties: {
                      sequences: {
                        type: "ARRAY" as any,
                        items: {
                          type: "STRING" as any
                        },
                        description: "Explicit list of candidate peptide sequences to screen. If empty, the system generates random trajectories."
                      }
                    }
                  }
                }
              ]
            }
          ]
        },
        callbacks: {
          onmessage: (message: any) => {
            if (message.toolCall) {
              console.log("[LiveWS] Forwarding toolCall from Gemini to client:", message.toolCall);
              clientWs.send(JSON.stringify({ toolCall: message.toolCall }));
            }
            
            const parts = message.serverContent?.modelTurn?.parts;
            if (parts) {
              for (const part of parts) {
                if (part.inlineData) {
                  clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                }
                if (part.text) {
                  clientWs.send(JSON.stringify({ text: part.text }));
                }
              }
            }

            if (message.serverContent?.interrupted) {
              console.log("[LiveWS] Session interrupted.");
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          }
        }
      });

      console.log("[LiveWS] Gemini Multimodal Live API session connected successfully.");

      clientWs.on("message", async (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          if (parsed.audio) {
            await session.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: "audio/pcm;rate=16000" }
            });
          } else if (parsed.toolResponse) {
            console.log("[LiveWS] Sending functionResponse back to Gemini:", parsed.toolResponse);
            await session.sendToolResponse(parsed.toolResponse);
          }
        } catch (err) {
          console.error("[LiveWS] Error sending client stream packet to Gemini:", err);
        }
      });

      clientWs.on("close", () => {
        console.log("[LiveWS] Client close signal. Disconnecting Gemini Live session.");
        try {
          session.close();
        } catch (e) {
          // ignore
        }
      });

    } catch (err) {
      console.error("[LiveWS] Failed to connect stream to Gemini Live API:", err);
      clientWs.send(JSON.stringify({ error: "Failed to establish live session connection" }));
    }
  });
}

startServer();
