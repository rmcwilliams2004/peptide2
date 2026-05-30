import React, { useState } from 'react';
import { PeptideCandidate } from '../types';
import { 
  User, 
  Award, 
  Database, 
  Sparkles, 
  Shield, 
  Fingerprint, 
  Edit3, 
  Check, 
  Bookmark, 
  Trash2, 
  Globe, 
  TrendingUp,
  Cpu,
  BookmarkCheck,
  Building,
  Atom
} from 'lucide-react';

interface UserProfileProps {
  membershipTier: 'Academic (Free)' | 'Biotech Pro' | 'Enterprise Lab';
  computationalCreditsUsed: number;
  computationalCreditsLimit: number;
  userProfile: {
    name: string;
    institution: string;
    focus: string;
    avatarChar: string;
  };
  onUpdateProfile: (profile: { name: string; institution: string; focus: string; avatarChar: string }) => void;
  pinnedCandidates: PeptideCandidate[];
  onRemovePin: (id: string) => void;
  onUpgradePrompt: () => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({
  membershipTier,
  computationalCreditsUsed,
  computationalCreditsLimit,
  userProfile,
  onUpdateProfile,
  pinnedCandidates,
  onRemovePin,
  onUpgradePrompt
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState(userProfile.name);
  const [institutionInput, setInstitutionInput] = useState(userProfile.institution);
  const [focusInput, setFocusInput] = useState(userProfile.focus);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const initials = nameInput
      .split(' ')
      .map(p => p[0])
      .filter(Boolean)
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'RS';
      
    onUpdateProfile({
      name: nameInput,
      institution: institutionInput,
      focus: focusInput,
      avatarChar: initials
    });
    setIsEditing(false);
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'Enterprise Lab':
        return 'from-indigo-600 to-indigo-800 text-white border-indigo-700 shadow-indigo-100';
      case 'Biotech Pro':
        return 'from-sky-600 to-sky-700 text-white border-sky-700 shadow-sky-100';
      default:
        return 'from-slate-50 to-slate-100 text-slate-800 border-slate-200';
    }
  };

  const getPercentageUsed = () => {
    return Math.min(100, Math.round((computationalCreditsUsed / computationalCreditsLimit) * 100));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full max-w-7xl mx-auto items-start text-left">
      
      {/* LEFT COLUMN: User Card & Quotas */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Profile Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
          {/* Subtle color wash header */}
          <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-r from-sky-550/10 to-indigo-550/10 border-b border-slate-100" />
          
          <div className="relative mt-4">
            <div className="w-20 h-20 bg-sky-100 text-sky-800 rounded-full flex items-center justify-center font-bold text-2xl border-4 border-white shadow-md uppercase">
              {userProfile.avatarChar}
            </div>
            <div className="absolute bottom-0 right-0 p-1.5 bg-sky-600 rounded-full border-2 border-white text-white shadow-sm">
              <Shield size={12} className="text-white" />
            </div>
          </div>

          <div className="mt-4 w-full">
            {isEditing ? (
              <form onSubmit={handleSave} className="space-y-3 w-full">
                <div className="text-left">
                  <label className="text-[9px] font-mono font-bold tracking-wider text-slate-400 uppercase">Reseacher Name</label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full text-xs font-sans border border-slate-200 outline-none focus:border-sky-500 rounded p-1.5 mt-0.5 bg-slate-50"
                    required
                  />
                </div>
                <div className="text-left">
                  <label className="text-[9px] font-mono font-bold tracking-wider text-slate-400 uppercase">Lab/Institution</label>
                  <input
                    type="text"
                    value={institutionInput}
                    onChange={(e) => setInstitutionInput(e.target.value)}
                    className="w-full text-xs font-sans border border-slate-200 outline-none focus:border-sky-500 rounded p-1.5 mt-0.5 bg-slate-50"
                    required
                  />
                </div>
                <div className="text-left">
                  <label className="text-[9px] font-mono font-bold tracking-wider text-slate-400 uppercase">Primary Research Focus</label>
                  <input
                    type="text"
                    value={focusInput}
                    onChange={(e) => setFocusInput(e.target.value)}
                    className="w-full text-xs font-sans border border-slate-200 outline-none focus:border-sky-500 rounded p-1.5 mt-0.5 bg-slate-50"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full mt-2 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg flex items-center justify-center gap-1.5 text-xs font-sans font-semibold transition-colors cursor-pointer"
                >
                  <Check size={12} /> Save Identity Profiles
                </button>
              </form>
            ) : (
              <div className="space-y-1.5 w-full">
                <h3 className="text-base font-bold text-slate-800 font-sans tracking-tight">{userProfile.name}</h3>
                <div className="text-xs font-sans text-slate-500 flex items-center justify-center gap-1.5">
                  <Building size={12} className="text-slate-400" />
                  <span>{userProfile.institution}</span>
                </div>
                <div className="text-xs font-sans text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-start gap-2 text-left mt-3">
                  <Atom size={14} className="text-sky-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[9px] text-slate-400 font-mono uppercase font-bold tracking-wider">Research Focus</div>
                    <div className="text-[11px] font-medium leading-relaxed truncate">{userProfile.focus}</div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setNameInput(userProfile.name);
                    setInstitutionInput(userProfile.institution);
                    setFocusInput(userProfile.focus);
                    setIsEditing(true);
                  }}
                  className="mt-4 px-3.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-md inline-flex items-center gap-1.5 text-[10px] font-sans font-bold uppercase transition-colors cursor-pointer"
                >
                  <Edit3 size={11} /> Edit Research Card
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Membership component with colored pill */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">Membership Status</span>
            <span className="text-[9px] font-mono font-bold text-slate-400">CREDIT LEDGER</span>
          </div>

          <div className="flex flex-col space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="text-left">
                <div className="text-xs font-sans font-bold text-slate-800">Current Tier</div>
                <div className="text-[10px] text-slate-400 font-sans">Authorized features allocation</div>
              </div>
              <span className={`px-2.5 py-1 text-[10px] font-sans font-bold uppercase tracking-wider rounded-md border bg-gradient-to-r shadow-sm ${getTierColor(membershipTier)}`}>
                {membershipTier}
              </span>
            </div>

            {/* Computational resource limits */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-xs font-sans font-bold text-slate-750 flex items-center gap-1.5">
                  <Cpu size={13} className="text-sky-600" /> Computes Allocation Meter
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-600">
                  {computationalCreditsUsed} <span className="text-slate-400">/ {computationalCreditsLimit}</span>
                </span>
              </div>
              
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
                <div 
                  className={`h-full transition-all duration-350 rounded-full bg-gradient-to-r ${
                    getPercentageUsed() > 85 ? 'from-amber-500 to-rose-500' : 'from-sky-500 to-indigo-500'
                  }`}
                  style={{ width: `${getPercentageUsed()}%` }}
                />
              </div>

              <div className="flex justify-between items-center text-[10px] font-sans text-slate-400">
                <span>{getPercentageUsed()}% operations used</span>
                <span>Reset cycle: Monthly</span>
              </div>
            </div>

            {membershipTier === 'Academic (Free)' && (
              <div className="bg-gradient-to-br from-indigo-50 to-sky-50 border border-indigo-100 rounded-xl p-3 text-[11px] text-slate-600 font-sans space-y-2 text-left">
                <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-indigo-600 animate-pulse" /> Upgrade to Biotech Pro
                </div>
                <p className="leading-relaxed text-slate-600">
                  Unlock limitless multi-threading, folding operations of complex structural targets, and lift the 10-sequence batch upload threshold.
                </p>
                <button
                  type="button"
                  onClick={onUpgradePrompt}
                  className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-center font-mono text-[9px] font-extrabold uppercase tracking-wide transition-all shadow-sm"
                >
                  Unshackle Processing Limits
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* RIGHT COLUMN: Pinned Sequences Vault */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-150 pb-4">
          <div className="flex items-center gap-2">
            <BookmarkCheck size={18} className="text-sky-600" />
            <h2 className="text-sm font-bold text-slate-800 tracking-wider font-sans uppercase">
              Saved Candidates Vault
            </h2>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-slate-600">
            {pinnedCandidates.length} Active Records
          </span>
        </div>

        <p className="text-[11px] text-slate-500 font-sans leading-relaxed">
          The Saved Candidates Vault is your private pre-clinical archive space. Sequences pinned here are secure against temporary sandbox workspace resets, guaranteeing permanent retention of high-affinity neuro-leads.
        </p>

        {pinnedCandidates.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/50 text-slate-400">
            <Bookmark size={28} className="text-slate-300 mb-3" />
            <h4 className="text-xs font-bold text-slate-600 uppercase font-sans">Vault Is Empty</h4>
            <p className="text-[10px] text-slate-400 mt-1 max-w-sm">
              Pin candidates from the Peptide Ingestion Table or AI Scholar Dossier details menu to populate this personal vault.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pinnedCandidates.map(cand => {
              const statusPill = () => {
                switch (cand.status) {
                  case 'passed_bbb':
                    return <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-200 text-[8px] font-mono font-bold rounded uppercase">BBB Passed</span>;
                  case 'engineered':
                    return <span className="px-1.5 py-0.5 bg-sky-50 text-sky-600 border border-sky-200 text-[8px] font-mono font-bold rounded uppercase">Conjugated</span>;
                  case 'failed_bbb':
                    return <span className="px-1.5 py-0.5 bg-rose-50 text-rose-600 border border-rose-200 text-[8px] font-mono font-bold rounded uppercase">Failed BBB</span>;
                  default:
                    return <span className="px-1.5 py-0.5 bg-slate-50 text-slate-500 border border-slate-200 text-[8px] font-mono font-bold rounded uppercase">Design Draft</span>;
                }
              };

              return (
                <div 
                  key={cand.id} 
                  className="p-3 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-inner bg-gradient-to-r from-slate-50/30 via-transparent to-transparent"
                >
                  <div className="space-y-1.5 text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-extrabold text-slate-800 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                        {cand.id}
                      </span>
                      {statusPill()}
                    </div>
                    
                    <div className="text-xs font-mono font-bold text-indigo-700 tracking-wider font-semibold break-all leading-relaxed">
                      {cand.sequence}
                    </div>

                    <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-[9px] font-mono text-slate-500">
                      <div>Mass: <span className="font-bold text-slate-700">{cand.molWeight} Da</span></div>
                      <div>Charge: <span className="font-bold text-slate-700">{cand.charge > 0 ? `+${cand.charge}` : cand.charge}</span></div>
                      <div>Kd binding: <span className="font-bold text-slate-700">{cand.binding_affinity_kd ? `${cand.binding_affinity_kd} nM` : 'N/A'}</span></div>
                      {cand.bbb_permeability_rate !== null && (
                        <div className="col-span-3">BBB Rate: <span className="font-bold text-slate-700">{cand.bbb_permeability_rate}%</span></div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => onRemovePin(cand.id)}
                      className="p-1 px-2 border border-slate-200 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-md text-[9px] font-sans font-bold uppercase transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={11} /> Unpin
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
};
