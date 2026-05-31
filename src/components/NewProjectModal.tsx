import React, { useState, useRef } from 'react';
import { X, Beaker, Brain, Shield, Rocket, Upload, FileJson } from 'lucide-react';
import { PipelineParams } from '../types';

interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  params: Partial<PipelineParams>;
}

const TEMPLATES: ProjectTemplate[] = [
  {
    id: 'blank',
    name: 'Standard Protocol',
    description: 'Empty workbench with default baseline parameters for general computational design.',
    icon: Beaker,
    color: 'text-slate-500 bg-slate-100',
    params: {
      targetReceptor: 'TrkB Receptor (BDNF Pathway)',
      initialCount: 100,
      kdThreshold: 50,
      vehicleType: 'TAT',
      bbbThreshold: 70,
    }
  },
  {
    id: 'neuro_lead',
    name: 'Neurodegenerative Lead',
    description: 'Optimized for Alzheimer\'s modeling. Targets Amyloid Beta with stringent affinity thresholds.',
    icon: Brain,
    color: 'text-purple-600 bg-purple-100',
    params: {
      targetReceptor: 'Amyloid Beta (Aβ) Oligomer Inhibitor',
      initialCount: 150,
      kdThreshold: 30, // stricter
      vehicleType: 'RVG',
      bbbThreshold: 75,
    }
  },
  {
    id: 'bbb_study',
    name: 'BBB Transcytosis Study',
    description: 'Focuses heavily on penetrating the blood-brain barrier via Transferrin or Angiopep-2.',
    icon: Shield,
    color: 'text-emerald-600 bg-emerald-100',
    params: {
      targetReceptor: 'TrkA Receptor (NGF Pathway)',
      initialCount: 200,
      kdThreshold: 60, // relaxed
      vehicleType: 'TfR',
      bbbThreshold: 85, // strict
    }
  },
  {
    id: 'synuclein_blocker',
    name: 'Parkinson\'s Synuclein Blocker',
    description: 'Generates high-volume candidate libraries aimed at Lewy body suppression.',
    icon: Rocket,
    color: 'text-rose-600 bg-rose-100',
    params: {
      targetReceptor: 'α-Synuclein Mutation Site Blocker',
      initialCount: 250, // max volume
      kdThreshold: 45,
      vehicleType: 'ANG',
      bbbThreshold: 80,
    }
  }
];

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string, params: Partial<PipelineParams>) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [projectName, setProjectName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('blank');
  const [customTemplate, setCustomTemplate] = useState<ProjectTemplate | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const allTemplates = customTemplate ? [...TEMPLATES, customTemplate] : TEMPLATES;
    const template = allTemplates.find(t => t.id === selectedTemplate);
    if (!template) return;
    
    onSubmit(projectName || template.name, template.params);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const result = event.target?.result as string;
        const json = JSON.parse(result);
        
        const params = json.params || json;
        const newTemplate: ProjectTemplate = {
          id: 'uploaded_custom',
          name: json.name || json.projectName || json.project_name || 'Uploaded Config',
          description: `Custom parameters loaded from ${file.name}`,
          icon: FileJson,
          color: 'text-indigo-600 bg-indigo-100',
          params: params
        };

        setCustomTemplate(newTemplate);
        setSelectedTemplate('uploaded_custom');
        
        const possibleName = json.name || json.projectName || json.project_name;
        if (possibleName) {
          setProjectName(possibleName);
        }
      } catch (error) {
        console.error('Failed to parse JSON configuration:', error);
        alert('Invalid JSON file format. Please upload a valid JSON template config.');
      }
      
      // Reset the file input so the same file could potentially be uploaded again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const allTemplates = customTemplate ? [...TEMPLATES, customTemplate] : TEMPLATES;

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex flex-col items-center justify-center p-4 z-[100] backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <h2 className="text-sm font-bold font-sans text-slate-800 flex items-center gap-2">
            <Beaker size={16} className="text-sky-600" />
            Initialize New Engineering Protocol
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-md transition-colors">
            <X size={16} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 flex flex-col space-y-6">
          <div className="flex flex-col space-y-2">
            <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest">
              Project / Protocol Name
            </label>
            <input
              type="text"
              autoFocus
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Aβ Inhibitor Discovery Cohort C"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 text-sm font-sans font-medium text-slate-800 placeholder:text-slate-300 transition-all outline-none"
              required
            />
          </div>

          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest">
                Starting Template
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 text-[10px] font-sans font-bold text-sky-600 hover:text-sky-700 bg-sky-50 hover:bg-sky-100 px-2.5 py-1.5 rounded-md transition-colors border border-sky-100 hover:border-sky-200"
              >
                <Upload size={12} />
                Upload Template Config
              </button>
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {allTemplates.map((t) => {
                const isSelected = selectedTemplate === t.id;
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTemplate(t.id)}
                    className={`flex items-start text-left gap-3 p-3 rounded-xl border transition-all ${
                      isSelected 
                        ? 'border-sky-500 bg-sky-50 shadow-[0_0_0_1px_rgba(14,165,233,0.3)]' 
                        : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${isSelected ? 'bg-sky-100 text-sky-600' : t.color}`}>
                      <Icon size={16} />
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className={`text-xs font-bold font-sans ${isSelected ? 'text-sky-900' : 'text-slate-800'}`}>
                        {t.name}
                      </span>
                      <span className="text-[10px] text-slate-500 leading-relaxed font-sans">
                        {t.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 mt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-bold font-sans text-slate-500 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl text-xs font-bold font-sans text-white bg-sky-600 hover:bg-sky-700 shadow-md hover:shadow-lg transition-all"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
