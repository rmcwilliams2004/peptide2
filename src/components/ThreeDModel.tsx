import React, { useRef, useEffect, useState } from 'react';
import * as $3Dmol from '3dmol';

interface ThreeDModelProps {
  sequence: string;
  isFolded: boolean;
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

export const ThreeDModel: React.FC<ThreeDModelProps> = ({ sequence, isFolded }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cartoon');

  const sanitizedSeq = sequence.replace(/^(TAT|RVG|TfR|ANG)-/, '');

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
    }

    if (isFolded) {
      // Load a genuine protein structure to simulate AlphaFold WebGL result
      // 1L2Y is a TRP-cage miniprotein construct that visually resembles our 12-mer targets
      $3Dmol.download('pdb:1L2Y', viewer, { onbond: false, multinmr: false }, () => {
        viewer.removeAllSurfaces();
        viewer.setStyle({}, { hidden: true });

        const confidenceColor = function(atom: any) {
          if (atom.b > 90) return '#0053D6'; // Dark Blue (Very High Confidence)
          if (atom.b > 70) return '#65C5F3'; // Light Blue (High Confidence)
          if (atom.b > 50) return '#FFF000'; // Yellow (Medium/Low Confidence)
          return '#FF7D00';                  // Orange/Red (Very Low Confidence)
        };

        if (viewMode === 'cartoon') {
          viewer.setStyle({}, { 
            cartoon: { 
              colorfunc: confidenceColor,
              ribbon: true, 
              thickness: 1.0 
            } 
          });
          // Add a subtle semi-transparent surface representing outer electron density/folding
          viewer.addSurface($3Dmol.SurfaceType.VDW, {
            opacity: 0.15,
            color: 'white',
          });
        } else if (viewMode === 'wireframe') {
          viewer.setStyle({}, { line: { colorfunc: confidenceColor } });
        } else if (viewMode === 'ball-and-stick') {
          viewer.setStyle({}, { 
            stick: { radius: 0.15, colorfunc: confidenceColor }, 
            sphere: { radius: 0.4, colorfunc: confidenceColor } 
          });
        } else if (viewMode === 'surface') {
          viewer.setStyle({}, { hidden: true });
          viewer.addSurface($3Dmol.SurfaceType.VDW, {
            opacity: 1.0,
            colorfunc: confidenceColor
          });
        }

        viewer.zoomTo();
        
        // Setup subtle auto-rotation
        viewer.spin('y', 0.5);
        viewer.render();
      });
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
      // Keep viewer alive, but stop spinners if needed
      // Cleanup is mostly handled by component unmount destroying the DOM.
    };
  }, [sanitizedSeq, isFolded, viewMode]);

  return (
    <div className="ThreeDModel bg-white rounded-2xl border border-slate-200 shadow-sm p-4 w-full group flex flex-col space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-sans font-bold text-slate-800">3D Conformational Structure</h3>
        <span className="text-[10px] font-sans text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
          3DMOL.JS ENGINE
        </span>
      </div>
      
      {isFolded && (
        <div className="flex items-center space-x-2 pb-1 border-b border-slate-100">
          <button
            onClick={() => setViewMode('cartoon')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'cartoon' 
                ? 'bg-sky-50 text-sky-700 shadow-sm border border-sky-200' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Cartoon
          </button>
          <button
            onClick={() => setViewMode('wireframe')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'wireframe' 
                ? 'bg-sky-50 text-sky-700 shadow-sm border border-sky-200' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Wireframe
          </button>
          <button
            onClick={() => setViewMode('ball-and-stick')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'ball-and-stick' 
                ? 'bg-sky-50 text-sky-700 shadow-sm border border-sky-200' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Ball & Stick
          </button>
          <button
            onClick={() => setViewMode('surface')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'surface' 
                ? 'bg-sky-50 text-sky-700 shadow-sm border border-sky-200' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Surface
          </button>
        </div>
      )}

      <div className="relative w-full h-[320px] bg-slate-900 rounded-xl overflow-hidden shadow-inner">
        {/* Decorative frame elements to establish Swiss/modern scientific precision */}
        <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></span>
          <span className="text-[10px] font-sans text-slate-300 tracking-wider font-medium">
             ({isFolded ? 'PREDICTED FOLD: 1L2Y' : 'LINEAR CHAIN'})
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
