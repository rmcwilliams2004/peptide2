import React, { useRef, useEffect, useState } from 'react';
import * as $3Dmol from '3dmol';
import { Download } from 'lucide-react';

interface ThreeDModelProps {
  sequence: string;
  isFolded: boolean;
  targetReceptor?: string;
}

type ViewMode = 'cartoon' | 'wireframe' | 'ball-and-stick' | 'surface';

const AMINO_ACID_MAP: Record<string, string> = {
  'A': '#10b981', 'V': '#10b981', 'L': '#10b981', 'I': '#10b981',
  'P': '#059669', 'F': '#059669', 'W': '#047857', 'M': '#10b981',
  'G': '#3b82f6', 'S': '#3b82f6', 'T': '#3b82f6', 'C': '#06b6d4', 'Y': '#3b82f6',
  'N': '#6366f1', 'Q': '#6366f1',
  'D': '#ef4444', 'E': '#ef4444',
  'K': '#8b5cf6', 'R': '#8b5cf6', 'H': '#a78bfa',
};

const addDashedCylinder = (
  v: any,
  start: { x: number; y: number; z: number },
  end: { x: number; y: number; z: number },
  radius: number,
  color: string,
  dashLength = 0.4,
  gapLength = 0.3
) => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;

  const step = dashLength + gapLength;
  const count = Math.floor(dist / step);

  for (let i = 0; i < count; i++) {
    const sDist = i * step;
    const eDist = sDist + dashLength;
    if (eDist > dist) break;

    v.addCylinder({
      start: { x: start.x + nx * sDist, y: start.y + ny * sDist, z: start.z + nz * sDist },
      end: { x: start.x + nx * eDist, y: start.y + ny * eDist, z: start.z + nz * eDist },
      radius,
      color
    });
  }
};

export const ThreeDModel: React.FC<ThreeDModelProps> = ({ sequence, isFolded, targetReceptor }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cartoon');
  const [colorMode, setColorMode] = useState<'plddt' | 'default'>('plddt');
  const [isMeasuring, setIsMeasuring] = useState(false);
  const isMeasuringRef = useRef(false);
  const measureAtomsRef = useRef<any[]>([]);
  const [pdbString, setPdbString] = useState<string | null>(null);
  const [userMeasurements, setUserMeasurements] = useState<{
    p1: { x: number; y: number; z: number };
    p2: { x: number; y: number; z: number };
    distance: string;
  }[]>([]);

  // Keep ref synced
  useEffect(() => {
    isMeasuringRef.current = isMeasuring;
    if (!isMeasuring && viewerRef.current) {
      measureAtomsRef.current = [];
    }
  }, [isMeasuring]);

  const handleDownloadPDB = () => {
    if (!pdbString) return;
    
    // Normalize line endings to solid standard \n for strict bio-platform conformances
    const normalizedPdb = pdbString.replace(/\r\n/g, '\n');
    const blob = new Blob([normalizedPdb], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sequence}_docked.pdb`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const sanitizedSeq = sequence.replace(/^(TAT|RVG|TfR|ANG)-/, '');

  // 1. Fetching Effect (Triggers only when sequence/receptor/isFolded changes)
  useEffect(() => {
    setUserMeasurements([]);
    setPdbString(null);
    if (!isFolded) return;

    let isCancelled = false;

    const fetchFoldPdb = async () => {
      try {
        const response = await fetch('/api/docking', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            sequence: sanitizedSeq,
            targetReceptor: targetReceptor || 'TrkB Receptor'
          }),
        });
        
        if (!response.ok) {
          console.error('Failed to retrieve docking docking coordinates');
          return;
        }

        const pdbData = await response.text();
        if (!isCancelled) {
          setPdbString(pdbData);
        }
      } catch (err) {
        console.error("Error folding/docking sequence:", err);
      }
    };

    fetchFoldPdb();

    return () => {
      isCancelled = true;
    };
  }, [sanitizedSeq, targetReceptor, isFolded]);

  // 2. Rendering Effect
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    
    let viewer = viewerRef.current;
    
    if (!viewer) {
      try {
        viewer = $3Dmol.createViewer(container, {
          backgroundColor: '#0A0B0E',
          antialias: true
        });
        viewerRef.current = viewer;
      } catch (err) {
        console.error("3Dmol initialization failed", err);
        return;
      }
    } else {
      viewer.removeAllModels();
      viewer.removeAllShapes();
      viewer.removeAllSurfaces();
      viewer.removeAllLabels?.();
    }

    if (isFolded) {
      if (!pdbString) {
        // Wait for PDB string fetch load completion
        return;
      }

      viewer.addModel(pdbString, "pdb");
      viewer.setStyle({}, { hidden: true });

      const alphaFoldBands = function(atom: any) {
         if (atom.b >= 90) return '#0053D6'; // Very High Confidence (Dark Blue)
         if (atom.b >= 70) return '#65C5F3'; // High Confidence (Light Blue)
         if (atom.b >= 50) return '#FFF000'; // Medium/Low Confidence (Yellow)
         return '#FF7D00';                   // Very Low Confidence (Orange/Red)
      };

      const peptideColoring = colorMode === 'plddt' 
        ? { colorfunc: alphaFoldBands } 
        : { colorscheme: 'amino' };

      if (viewMode === 'cartoon') {
        // Target Receptor (Chain A): Slate neutral semi-transparent framework
        viewer.setStyle({ chain: 'A' }, { 
          cartoon: { color: '#cbd5e1', opacity: 0.5, thickness: 1.0 } 
        });
        // Peptide Lead (Chain B): Vivid AlphaFold bands with thickness
        viewer.setStyle({ chain: 'B' }, { 
          cartoon: { 
            ...peptideColoring,
            ribbon: true, 
            thickness: 1.0 
          } 
        });
        // Add custom transparent layout for binding cleft on Chain A
        viewer.addSurface($3Dmol.SurfaceType.VDW, {
          opacity: 0.15,
          color: '#cbd5e1',
        }, { chain: 'A' });
      } else if (viewMode === 'wireframe') {
        viewer.setStyle({ chain: 'A' }, { line: { color: '#cbd5e1', opacity: 0.5 } });
        viewer.setStyle({ chain: 'B' }, { line: { ...peptideColoring } });
      } else if (viewMode === 'ball-and-stick') {
        viewer.setStyle({ chain: 'A' }, { 
          stick: { radius: 0.1, color: '#cbd5e1', opacity: 0.4 },
          sphere: { radius: 0.25, color: '#cbd5e1', opacity: 0.4 }
        });
        viewer.setStyle({ chain: 'B' }, { 
          stick: { radius: 0.15, ...peptideColoring }, 
          sphere: { radius: 0.4, ...peptideColoring } 
        });
      } else if (viewMode === 'surface') {
        viewer.setStyle({}, { hidden: true });
        viewer.addSurface($3Dmol.SurfaceType.VDW, {
          opacity: 0.4,
          color: '#cbd5e1'
        }, { chain: 'A' });
        viewer.addSurface($3Dmol.SurfaceType.VDW, {
          opacity: 1.0,
          ...peptideColoring
        }, { chain: 'B' });
      }

      // Auto-center directly onto the peptide ligand within the receptor pocket
      viewer.zoomTo({ chain: 'B' });
      
      // Setup subtle auto-rotation
      viewer.spin('y', 0.5);

      // Automated hydrogen bond detection between Chain A and Chain B
      const modelObj = viewer.getModel() || viewer.getModel(0);
      if (modelObj) {
        const atoms = modelObj.getAtoms() || [];
        
        const isDonorAcceptor = (atom: any) => {
          const el = (atom.elem || '').toUpperCase();
          const name = (atom.atom || '').toUpperCase();
          return el === 'O' || el === 'N' || name.startsWith('O') || name.startsWith('N');
        };

        const chainAAtoms = atoms.filter((a: any) => a.chain === 'A' && isDonorAcceptor(a));
        const chainBAtoms = atoms.filter((a: any) => a.chain === 'B' && isDonorAcceptor(a));

        chainAAtoms.forEach((aAtom: any) => {
          chainBAtoms.forEach((bAtom: any) => {
            const dx = aAtom.x - bAtom.x;
            const dy = aAtom.y - bAtom.y;
            const dz = aAtom.z - bAtom.z;
            const distSq = dx*dx + dy*dy + dz*dz;
            // Standard hydrogen bonds distance: 2.4 - 3.6 A
            if (distSq >= 2.4 * 2.4 && distSq <= 3.6 * 3.6) {
              addDashedCylinder(
                viewer,
                { x: aAtom.x, y: aAtom.y, z: aAtom.z },
                { x: bAtom.x, y: bAtom.y, z: bAtom.z },
                0.05, // subtle radius
                '#22d3ee', // bright cyan
                0.3,
                0.2
              );
            }
          });
        });
      }

      // Draw user measurements
      userMeasurements.forEach(m => {
        viewer.addSphere({ center: m.p1, radius: 0.35, color: '#eab308' });
        viewer.addSphere({ center: m.p2, radius: 0.35, color: '#eab308' });

        addDashedCylinder(
          viewer,
          m.p1,
          m.p2,
          0.08, // dashed line thickness
          '#eab308', // yellow
          0.4,
          0.3
        );

        const mid = {
          x: (m.p1.x + m.p2.x) / 2,
          y: (m.p1.y + m.p2.y) / 2,
          z: (m.p1.z + m.p2.z) / 2
        };

        if (viewer.addLabel) {
          viewer.addLabel(`${m.distance} Å`, {
            position: mid,
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            backgroundOpacity: 0.9,
            fontColor: '#eab308',
            borderThickness: 1,
            borderColor: '#eab308',
            fontSize: 11,
            showBackground: true,
            alignment: 'center'
          });
        }
      });
      
      // Setup measurement click handler
      viewer.setClickable({}, true, function(atom: any, v: any) {
        if (!isMeasuringRef.current) return;
        
        const selectedAtoms = measureAtomsRef.current;
        selectedAtoms.push(atom);
        
        v.addSphere({ center: {x: atom.x, y: atom.y, z: atom.z}, radius: 0.4, color: '#eab308' });
        v.render();
        
        if (selectedAtoms.length === 2) {
          const a1 = selectedAtoms[0];
          const a2 = selectedAtoms[1];
          
          const dx = a1.x - a2.x;
          const dy = a1.y - a2.y;
          const dz = a1.z - a2.z;
          const distance = Math.sqrt(dx*dx + dy*dy + dz*dz).toFixed(2);
          
          setUserMeasurements(prev => [
            ...prev,
            {
              p1: { x: a1.x, y: a1.y, z: a1.z },
              p2: { x: a2.x, y: a2.y, z: a2.z },
              distance
            }
          ]);
          
          measureAtomsRef.current = []; // allow new measurements
        }
      });
      
      viewer.render();
    } else {
      // Draw a linear unfolded chain for raw sequences using custom spheres and cylinders
      const count = sanitizedSeq.length;
      const sphereRadius = 1.2;
      const xSpacing = 3.5;

      for (let i = 0; i < count; i++) {
        const char = sanitizedSeq[i] || 'A';
        const color = AMINO_ACID_MAP[char] || '#94a3b8';
        
        // Wavy string coordinates
        const x = (i - count / 2) * xSpacing;
        const y = Math.sin(i * 1.5) * 1.8;
        const z = Math.cos(i * 1.5) * 1.8;
        
        viewer.addSphere({ center: {x, y, z}, radius: sphereRadius, color });
        
        if (i > 0) {
          const px = (i - 1 - count / 2) * xSpacing;
          const py = Math.sin((i - 1) * 1.5) * 1.8;
          const pz = Math.cos((i - 1) * 1.5) * 1.8;
          viewer.addCylinder({ 
            start: {x: px, y: py, z: pz}, 
            end: {x, y, z}, 
            radius: 0.4, 
            color: '#334155' 
          });
        }
      }
      
      viewer.zoomTo();
      
      // Setup subtle auto-rotation
      viewer.spin('x', 0.5);
      viewer.render();
    }

    return () => {
      // Clean up rotation etc if needed
    };
  }, [pdbString, isFolded, viewMode, colorMode, targetReceptor, userMeasurements, sanitizedSeq]);

  return (
    <div className="ThreeDModel bg-white rounded-2xl border border-slate-200 shadow-sm p-4 w-full group flex flex-col space-y-3">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-sans font-bold text-slate-800">3D Conformational Structure</h3>
        <div className="flex items-center space-x-2">
          {isFolded && pdbString && (
            <button
              onClick={handleDownloadPDB}
              className="flex items-center space-x-1 px-2.5 py-1 text-[10.5px] font-sans font-semibold uppercase tracking-wider transition-all bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer"
              title={`Download official compliant PDB file for peptide: ${sequence}`}
              id="download-pdb-btn-header"
            >
              <Download size={11} className="text-slate-500 hover:text-slate-800 mr-0.5" />
              <span>Download PDB</span>
            </button>
          )}
          <span className="text-[10px] font-sans text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
            3DMOL.JS ENGINE
          </span>
        </div>
      </div>
      
      {isFolded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
          <div className="flex items-center space-x-1.5">
            <span className="text-[9px] font-sans font-bold text-slate-400 uppercase mr-1">View:</span>
            <button
              onClick={() => setViewMode('cartoon')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                viewMode === 'cartoon' 
                  ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              Cartoon
            </button>
            <button
              onClick={() => setViewMode('wireframe')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                viewMode === 'wireframe' 
                  ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              Wireframe
            </button>
            <button
              onClick={() => setViewMode('ball-and-stick')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                viewMode === 'ball-and-stick' 
                  ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              Ball & Stick
            </button>
            <button
              onClick={() => setViewMode('surface')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                viewMode === 'surface' 
                  ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              Surface
            </button>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="text-[9px] font-sans font-bold text-slate-400 uppercase mr-1">Color:</span>
            <button
              onClick={() => setColorMode('plddt')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                colorMode === 'plddt' 
                  ? 'bg-emerald-100 text-emerald-700 shadow-sm border border-emerald-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              pLDDT
            </button>
            <button
              onClick={() => setColorMode('default')}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
                colorMode === 'default' 
                  ? 'bg-emerald-100 text-emerald-700 shadow-sm border border-emerald-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
            >
              Elements
            </button>
            <div className="w-px h-4 bg-slate-200 mx-1"></div>
            <button
              onClick={() => setIsMeasuring(!isMeasuring)}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer flex items-center space-x-1 ${
                isMeasuring 
                  ? 'bg-rose-100 text-rose-700 shadow-sm border border-rose-200' 
                  : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'
              }`}
              title="Click two atoms to measure distance"
            >
              <span>{isMeasuring ? 'Measuring Mode' : 'Measure Distance'}</span>
            </button>
            <button
              onClick={() => {
                setUserMeasurements([]);
                measureAtomsRef.current = [];
              }}
              className="px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-700 border border-slate-200"
              title="Clear all active measurement lines and text labels on the WebGL viewport"
              id="clear-labels-btn"
            >
              Clear Labels
            </button>
          </div>
        </div>
      )}

      <div className="relative w-full h-[320px] bg-slate-900 rounded-xl overflow-hidden shadow-inner">
        {/* Decorative frame elements to establish Swiss/modern scientific precision */}
        <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></span>
          <span className="text-[10px] font-sans text-slate-300 tracking-wider font-medium">
             ({isFolded ? 'PREDICTED FOLD: ESM ATLAS' : 'LINEAR CHAIN'})
          </span>
        </div>
        <div className="absolute top-3 right-3 z-10 pointer-events-none bg-slate-800/75 px-2 py-0.5 rounded border border-slate-700">
          <span className="text-[9px] font-sans text-slate-400 font-medium">
            MOL CONTEXT: INTERACTIVE_DRAG
          </span>
        </div>

        <div 
          ref={containerRef} 
          className="w-full h-full cursor-pointer active:cursor-grabbing relative"
        />

        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-4 bg-slate-800/85 backdrop-blur-md px-4 py-1.5 rounded-full border border-slate-700 text-[10px] text-slate-300 font-sans tracking-wide pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 font-medium">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] inline-block shadow-sm"></span>
            <span>Hydrophobic</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6] inline-block shadow-sm"></span>
            <span>Polar</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6] inline-block shadow-sm"></span>
            <span>Basic (+)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] inline-block shadow-sm"></span>
            <span>Acidic (-)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
