import React, { useRef, useEffect, useState } from 'react';
import * as $3Dmol from '3dmol';
import { Download } from 'lucide-react';
import { motion } from 'motion/react';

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
  const [af3CifString, setAf3CifString] = useState<string | null>(null);
  const [af3Confidence, setAf3Confidence] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);

  // --- Restored State ---
  const [userMeasurements, setUserMeasurements] = useState<{p1: any, p2: any, distance: string}[]>([]);
  const sanitizedSeq = sequence.replace(/[^A-Za-z]/g, '').toUpperCase();

  useEffect(() => {
    isMeasuringRef.current = isMeasuring;
  }, [isMeasuring]);

  const handleDownloadPDB = () => {
    const content = af3CifString || pdbString;
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sequence}_structure.${af3CifString ? 'cif' : 'pdb'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Fetching Effect
  useEffect(() => {
    setUserMeasurements([]);
    setPdbString(null);
    setAf3CifString(null);
    setAf3Confidence(null);
    if (!isFolded) return;

    let isCancelled = false;

    const fetchStructure = async () => {
      setIsLoading(true);
      setViewerError(null);
      try {
        const af3Response = await fetch('/api/predict/af3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sequence: sanitizedSeq, targetReceptor: targetReceptor || 'TrkB Receptor' })
        });
        
        if (af3Response.ok) {
           const job = await af3Response.json();
        }

        const response = await fetch('/api/docking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sequence: sanitizedSeq,
            targetReceptor: targetReceptor || 'TrkB Receptor'
          }),
        });
        
        if (!response.ok) throw new Error('Failed to retrieve docking coordinates');

        const data = await response.text();
        if (!isCancelled) {
          setPdbString(data);
        }
      } catch (err) {
        console.error("Error fetching structure:", err);
        setViewerError("Failed to resolve structure.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchStructure();
    return () => { isCancelled = true; };
  }, [sanitizedSeq, targetReceptor, isFolded]);

  // Rendering Effect
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    let viewer = viewerRef.current;
    
    if (!viewer) {
      try {
        viewer = ($3Dmol as any).createViewer(container, {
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
    
    if (af3CifString) {
        viewer.addModel(af3CifString, "cif");
    } else if (pdbString) {
        viewer.addModel(pdbString, "pdb");
    }
    
    const plddtColorFunc = function(atom: any) {
       if (!af3Confidence) { return atom.b >= 90 ? '#0053D6' : atom.b >= 70 ? '#65C5F3' : atom.b >= 50 ? '#FFF000' : '#FF7D00'; }
       const residueIdx = atom.resi - 1;
       const plddt = (af3Confidence && af3Confidence[residueIdx]) || 0;
       if (plddt >= 90) return '#0053D6';
       if (plddt >= 70) return '#65C5F3';
       if (plddt >= 50) return '#FFF000';
       return '#FF7D00';
    };

    const alphaFoldBands = function(atom: any) {
       if (atom.b >= 90) return '#0053D6'; 
       if (atom.b >= 70) return '#65C5F3'; 
       if (atom.b >= 50) return '#FFF000'; 
       return '#FF7D00';
    };

    const peptideColoring = colorMode === 'plddt' 
      ? { colorfunc: colorMode === 'plddt' && af3Confidence ? plddtColorFunc : alphaFoldBands } 
      : { colorscheme: 'amino' };

    if (isFolded) {
      viewer.setStyle({ chain: 'A' }, { cartoon: { color: '#cbd5e1', opacity: 0.5, thickness: 1.0 } });
      viewer.setStyle({ chain: 'B' }, { cartoon: { ...peptideColoring, ribbon: true, thickness: 1.0 } });
      viewer.zoomTo({ chain: 'B' });
      viewer.spin('y', 0.5);

      const modelObj = viewer.getModel() || viewer.getModel(0);
      if (modelObj && typeof modelObj.selectedAtoms === 'function') {
        const atoms = modelObj.selectedAtoms({}) || [];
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
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq >= 2.4 * 2.4 && distSq <= 3.6 * 3.6) {
              addDashedCylinder(
                viewer,
                { x: aAtom.x, y: aAtom.y, z: aAtom.z },
                { x: bAtom.x, y: bAtom.y, z: bAtom.z },
                0.05, '#22d3ee', 0.3, 0.2
              );
            }
          });
        });
      }

      userMeasurements.forEach(m => {
        viewer.addSphere({ center: m.p1, radius: 0.35, color: '#eab308' });
        viewer.addSphere({ center: m.p2, radius: 0.35, color: '#eab308' });
        addDashedCylinder(viewer, m.p1, m.p2, 0.08, '#eab308', 0.4, 0.3);
        const mid = { x: (m.p1.x + m.p2.x) / 2, y: (m.p1.y + m.p2.y) / 2, z: (m.p1.z + m.p2.z) / 2 };

        if (viewer.addLabel) {
          viewer.addLabel(`${m.distance} Å`, {
            position: mid, backgroundColor: 'rgba(15, 23, 42, 0.9)', backgroundOpacity: 0.9,
            fontColor: '#eab308', borderThickness: 1, borderColor: '#eab308', fontSize: 11,
            showBackground: true, alignment: 'center'
          });
        }
      });

      viewer.setClickable({}, true, function(atom: any, v: any) {
        if (!isMeasuringRef.current) return;
        const selectedAtoms = measureAtomsRef.current;
        selectedAtoms.push(atom);
        v.addSphere({ center: { x: atom.x, y: atom.y, z: atom.z }, radius: 0.4, color: '#eab308' });
        v.render();
        
        if (selectedAtoms.length === 2) {
          const a1 = selectedAtoms[0];
          const a2 = selectedAtoms[1];
          const dx = a1.x - a2.x; const dy = a1.y - a2.y; const dz = a1.z - a2.z;
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz).toFixed(2);
          
          setUserMeasurements(prev => [
            ...prev,
            { p1: { x: a1.x, y: a1.y, z: a1.z }, p2: { x: a2.x, y: a2.y, z: a2.z }, distance }
          ]);
          measureAtomsRef.current = [];
        }
      });

      viewer.render();
    } else {
      const count = sanitizedSeq.length;
      for (let i = 0; i < count; i++) {
        const char = sanitizedSeq[i] || 'A';
        const color = AMINO_ACID_MAP[char] || '#94a3b8';
        const x = (i - count / 2) * 3.5;
        const y = Math.sin(i * 1.5) * 1.8;
        const z = Math.cos(i * 1.5) * 1.8;
        viewer.addSphere({ center: { x, y, z }, radius: 1.2, color });
      }
      viewer.zoomTo();
      viewer.render();
    }
  }, [pdbString, isFolded, viewMode, colorMode, targetReceptor, userMeasurements, sanitizedSeq, af3CifString, af3Confidence]);

  return (
    <div className="ThreeDModel bg-white rounded-2xl border border-slate-200 shadow-sm p-4 w-full group flex flex-col space-y-3">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-sans font-bold text-slate-800">3D Conformational Structure</h3>
        <div className="flex items-center space-x-2">
          {isFolded && (pdbString || af3CifString) && (
            <button
              onClick={handleDownloadPDB}
              className="flex items-center space-x-1 px-2.5 py-1 text-[10.5px] font-sans font-semibold uppercase tracking-wider transition-all bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer"
              title={`Download official compliant file for peptide: ${sequence}`}
              id="download-pdb-btn-header"
            >
              <Download size={11} className="text-slate-500 hover:text-slate-800 mr-0.5" />
              <span>Download {af3CifString ? 'CIF' : 'PDB'}</span>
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
            <button onClick={() => setViewMode('cartoon')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${viewMode === 'cartoon' ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>Cartoon</button>
            <button onClick={() => setViewMode('wireframe')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${viewMode === 'wireframe' ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>Wireframe</button>
            <button onClick={() => setViewMode('ball-and-stick')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${viewMode === 'ball-and-stick' ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>Ball & Stick</button>
            <button onClick={() => setViewMode('surface')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${viewMode === 'surface' ? 'bg-sky-100 text-sky-700 shadow-sm border border-sky-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>Surface</button>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="text-[9px] font-sans font-bold text-slate-400 uppercase mr-1">Color:</span>
            <button onClick={() => setColorMode('plddt')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${colorMode === 'plddt' ? 'bg-emerald-100 text-emerald-700 shadow-sm border border-emerald-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>pLDDT</button>
            <button onClick={() => setColorMode('default')} className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${colorMode === 'default' ? 'bg-emerald-100 text-emerald-700 shadow-sm border border-emerald-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}>Elements</button>
            
            <div className="w-px h-4 bg-slate-200 mx-1"></div>
            
            <button
              onClick={() => setIsMeasuring(!isMeasuring)}
              className={`px-2.5 py-1 rounded text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer flex items-center space-x-1 ${isMeasuring ? 'bg-rose-100 text-rose-700 shadow-sm border border-rose-200' : 'bg-white text-slate-500 hover:text-slate-700 border border-slate-200'}`}
              title="Click two atoms to measure distance"
            >
              <span>{isMeasuring ? 'Measuring Mode' : 'Measure Distance'}</span>
            </button>
            
            <div className="relative flex items-center gap-1.5">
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
              
              {/* Animated active labels badge next to Clear Labels button */}
              {userMeasurements.length > 0 && (
                <motion.span
                  key={userMeasurements.length}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: [1.25, 0.9, 1], opacity: 1 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold inline-flex items-center space-x-1 shadow-sm select-none"
                  id="measurements-count-indicator"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  <span>{userMeasurements.length}</span>
                </motion.span>
              )}
              
              {/* Added visual indicator tooltip for active measurements */}
              {userMeasurements.length > 0 && (
                <span className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-slate-800 text-emerald-400 px-2 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap shadow-md pointer-events-none z-50 animate-fade-in flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{userMeasurements.length} Active {userMeasurements.length === 1 ? 'Label' : 'Labels'}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full h-[320px] bg-slate-900 rounded-xl overflow-hidden shadow-inner">
        <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></span>
          <span className="text-[10px] font-sans text-slate-300 tracking-wider font-medium">
             ({isFolded ? 'PREDICTED FOLD: ESM ATLAS' : 'LINEAR CHAIN'})
          </span>
        </div>
        <div className="absolute top-3 right-3 z-10 pointer-events-none bg-slate-800/75 px-2 py-0.5 rounded border border-slate-700">
          <span className="text-[9px] font-sans text-slate-400 font-medium">MOL CONTEXT: INTERACTIVE_DRAG</span>
        </div>

        {isLoading && (
          <div className="absolute inset-0 z-20 bg-slate-900/80 flex items-center justify-center backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[12px] font-mono text-emerald-400">Resolving AF3 Fold...</span>
            </div>
          </div>
        )}
        <div ref={containerRef} className="w-full h-full cursor-pointer active:cursor-grabbing relative" />

        <div className="absolute top-8 left-3 z-10 flex flex-col gap-2 bg-slate-800/80 p-2 rounded-lg text-[10px] text-white mt-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" defaultChecked onChange={(e) => {
              if (viewerRef.current) {
                viewerRef.current.setStyle({chain: 'A'}, {hidden: !e.target.checked});
                viewerRef.current.render();
              }
            }} /> Chain A (Receptor)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" defaultChecked onChange={(e) => {
               if (viewerRef.current) {
                 viewerRef.current.setStyle({chain: 'B'}, {hidden: !e.target.checked});
                 viewerRef.current.render();
               }
            }} /> Chain B (Peptide)
          </label>
        </div>
      </div>
    </div>
  );
};
