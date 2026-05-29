import React, { useRef, useEffect } from 'react';
import * as $3Dmol from '3dmol';

interface ThreeDModelProps {
  sequence: string;
  isFolded: boolean;
}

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
        viewer.setStyle({}, { 
          cartoon: { 
            colorfunc: function(atom: any) {
              if (atom.b > 90) return '#0053D6'; // Dark Blue (Very High Confidence)
              if (atom.b > 70) return '#65C5F3'; // Light Blue (High Confidence)
              if (atom.b > 50) return '#FFF000'; // Yellow (Medium/Low Confidence)
              return '#FF7D00';                  // Orange/Red (Very Low Confidence)
            },
            ribbon: true, 
            thickness: 1.0 
          } 
        });
        
        // Add a subtle semi-transparent surface representing outer electron density/folding
        viewer.addSurface($3Dmol.SurfaceType.VDW, {
          opacity: 0.15,
          color: 'white',
        });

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
  }, [sanitizedSeq, isFolded]);

  return (
    <div className="relative w-full h-[320px] bg-[#0A0B0E] rounded-xl border border-white/5 overflow-hidden group">
      {/* Decorative frame elements to establish Swiss/modern scientific precision */}
      <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></span>
        <span className="text-[10px] font-mono text-slate-400 tracking-wider">
          3DMOL.JS ENGINE ({isFolded ? 'PREDICTED FOLD: 1L2Y PROXY' : 'LINEAR CHAIN'})
        </span>
      </div>
      <div className="absolute top-3 right-3 z-10 pointer-events-none bg-[#14171C]/75 px-2 py-0.5 rounded border border-white/5">
        <span className="text-[9px] font-mono text-slate-500">
          MOL CONTEXT: INTERACTIVE_DRAG
        </span>
      </div>

      <div 
        ref={containerRef} 
        className="w-full h-full cursor-pointer active:cursor-grabbing relative"
      />

      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-4 bg-[#14171C]/85 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/5 text-[10px] text-slate-400 font-mono tracking-wide pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] inline-block"></span>
          <span>Hydrophobic</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6] inline-block"></span>
          <span>Polar</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6] inline-block"></span>
          <span>Basic (+)</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] inline-block"></span>
          <span>Acidic (-)</span>
        </div>
      </div>
    </div>
  );
};
