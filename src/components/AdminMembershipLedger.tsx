import React from 'react';
import { 
  Users, 
  Settings, 
  Search, 
  ShieldAlert, 
  CheckCircle, 
  RefreshCw,
  TrendingUp,
  Cpu,
  Mail,
  MoreVertical,
  Activity,
  Award,
  Lock,
  Filter,
  X,
  UserPlus
} from 'lucide-react';

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  institution: string;
  role: string;
  membershipTier: 'Academic (Free)' | 'Biotech Pro' | 'Enterprise Lab';
  computationalCreditsUsed: number;
  computationalCreditsLimit: number;
  lastActive: string;
}

interface AdminMembershipLedgerProps {
  usersList: AdminUserRecord[];
  onUpdateUserTier: (id: string, newTier: 'Academic (Free)' | 'Biotech Pro' | 'Enterprise Lab') => void;
  onUpdateUserLimit: (id: string, newLimit: number) => void;
  onRemoveUser: (id: string) => void;
  onAddUser: (user: AdminUserRecord) => void;
}

export const AdminMembershipLedger: React.FC<AdminMembershipLedgerProps> = ({
  usersList,
  onUpdateUserTier,
  onUpdateUserLimit,
  onRemoveUser,
  onAddUser,
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [tierFilter, setTierFilter] = React.useState<string>('all');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = React.useState(false);
  const [newUserParams, setNewUserParams] = React.useState<Partial<AdminUserRecord>>({
    membershipTier: 'Academic (Free)',
    computationalCreditsLimit: 100,
  });

  const filteredUsers = usersList.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          u.institution.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTier = tierFilter === 'all' || u.membershipTier === tierFilter;
    return matchesSearch && matchesTier;
  });

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'Enterprise Lab':
        return 'bg-indigo-50 border-indigo-200 text-indigo-700 font-bold';
      case 'Biotech Pro':
        return 'bg-sky-50 border-sky-200 text-sky-700 font-bold';
      default:
        return 'bg-slate-100 border-slate-205 text-slate-600 font-medium';
    }
  };

  const getPercentageString = (used: number, limit: number) => {
    return Math.min(100, Math.round((used / limit) * 100)) + '%';
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 text-left w-full max-w-7xl mx-auto">
      
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-150 pb-5 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-sky-600" />
            <h2 className="text-sm font-bold text-slate-800 tracking-wider font-sans uppercase">
              Admin Membership & Resource Ledger
            </h2>
          </div>
          <p className="text-xs text-slate-505 font-sans leading-relaxed max-w-2xl">
            Inspect all authenticated and mock researcher credentials, examine cumulative folding simulation quota drawdowns, and execute security downgrades or administrative tier promotions.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2.5">
          <button 
            onClick={() => setIsAddUserModalOpen(true)}
            className="text-[10px] font-mono font-bold uppercase py-1 px-3 rounded bg-sky-600 text-white hover:bg-sky-700 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            + Add User
          </button>
          <span className="text-[10px] font-mono font-bold uppercase py-1 px-2.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-sm">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
            Super Admin Access: Active
          </span>
        </div>
      </div>

      {/* Grid Controls: Search & Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search size={14} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search researcher directory, email, lab..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs font-sans pl-9 pr-4 py-2 border border-slate-200 hover:border-slate-300 focus:border-sky-500 rounded-lg outline-none bg-slate-50 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter size={13} className="text-slate-400" />
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="text-xs font-sans border border-slate-200 outline-none p-2 bg-white rounded-lg focus:border-sky-500 w-44 font-semibold text-slate-700 shadow-sm cursor-pointer"
          >
            <option value="all">🔍 Show All Tiers</option>
            <option value="Academic (Free)">Academic (Free)</option>
            <option value="Biotech Pro">Biotech Pro</option>
            <option value="Enterprise Lab">Enterprise Lab</option>
          </select>
        </div>
      </div>

      {/* User Ledger Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-inner">
        <table className="w-full text-left border-collapse font-sans text-xs">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-250 text-[10px] text-slate-400 font-mono uppercase font-bold tracking-wider">
              <th className="p-4 py-3">Scientist Identity</th>
              <th className="p-4 py-3">Lab & Focus</th>
              <th className="p-4 py-3">Membership Tier</th>
              <th className="p-4 py-3">Compute Operations used</th>
              <th className="p-4 py-3">Last Active</th>
              <th className="p-4 py-3 text-right">Ledger Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-450 italic">
                  No registered administrator nodes match the search filters.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => {
                const initials = user.name
                  .split(' ')
                  .map(n => n[0])
                  .filter(Boolean)
                  .join('')
                  .substring(0, 2)
                  .toUpperCase() || 'CH';

                return (
                  <tr key={user.id} className="hover:bg-slate-50/50 transition-all">
                    {/* Scientist profile */}
                    <td className="p-4 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-sky-100 border border-sky-200 flex items-center justify-center font-bold text-sky-700 text-[10px]">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 flex items-center gap-1">
                          {user.name}
                          {user.id === 'user-active' && (
                            <span className="p-0.5 px-1 rounded bg-sky-100 text-sky-700 text-[8px] font-mono leading-none tracking-tight">Active</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-450 flex items-center gap-1 mt-0.5">
                          <Mail size={10} /> {user.email}
                        </div>
                      </div>
                    </td>

                    {/* Lab & research */}
                    <td className="p-4">
                      <div className="font-medium text-slate-700 truncate max-w-[200px]">{user.institution}</div>
                      <div className="text-[10px] text-slate-400 font-medium truncate max-w-[200px]">{user.role}</div>
                    </td>

                    {/* Membership pill status */}
                    <td className="p-4">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${getTierBadge(user.membershipTier)}`}>
                        {user.membershipTier}
                      </span>
                    </td>

                    {/* Compute Credits Meter */}
                    <td className="p-4 space-y-1 w-52">
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-slate-650 font-bold">{user.computationalCreditsUsed} <span className="text-slate-400">/ {user.computationalCreditsLimit}</span></span>
                        <span className="text-slate-400 font-semibold">{getPercentageString(user.computationalCreditsUsed, user.computationalCreditsLimit)}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full border border-slate-200/40 overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                             (user.computationalCreditsUsed / user.computationalCreditsLimit) > 0.8 
                               ? 'bg-gradient-to-r from-amber-500 to-orange-500' 
                               : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                          }`}
                          style={{ width: getPercentageString(user.computationalCreditsUsed, user.computationalCreditsLimit) }}
                        />
                      </div>
                      {(user.computationalCreditsUsed / user.computationalCreditsLimit) > 0.8 && (
                        <div className="flex items-center gap-1 text-[9px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mt-1">
                          <ShieldAlert size={10} /> Approaching Limit
                        </div>
                      )}
                    </td>

                    {/* Last active status */}
                    <td className="p-4 font-mono text-[10px] text-slate-400 font-medium">
                      {user.lastActive}
                    </td>

                    {/* Ledger Action Dropdown */}
                    <td className="p-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        <select
                          value={user.membershipTier}
                          onChange={(e) => {
                            const val = e.target.value as 'Academic (Free)' | 'Biotech Pro' | 'Enterprise Lab';
                            onUpdateUserTier(user.id, val);
                            // Automatic limit adjustment
                            let limit = 100;
                            if (val === 'Biotech Pro') limit = 1000;
                            else if (val === 'Enterprise Lab') limit = 10000;
                            onUpdateUserLimit(user.id, limit);
                          }}
                          className="text-[10px] font-sans border border-slate-205 focus:border-sky-500 font-bold text-slate-705 p-1 rounded-md bg-white hover:bg-slate-50 cursor-pointer shadow-sm outline-none w-36"
                        >
                          <option value="Academic (Free)">Academic (Free)</option>
                          <option value="Biotech Pro">Biotech Pro 💎</option>
                          <option value="Enterprise Lab">Enterprise Lab 🚀</option>
                        </select>
                        <button
                          onClick={() => {
                            if(window.confirm('Are you sure you want to remove this user?')) {
                              onRemoveUser(user.id);
                            }
                          }}
                          className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Remove user"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Database Connection Summary */}
      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-150 text-[11px] text-slate-500 leading-normal flex items-start space-x-2.5 max-w-3xl">
        <ShieldAlert size={15} className="mt-0.5 text-sky-600 shrink-0" />
        <div>
          <span className="font-bold text-slate-700">Audit Protocol Warning:</span> Membership downgrades take effect instantly. Active research pipelines drawing folding threads will dynamically lock layers if academic batch sizes are breached. All actions on this ledger are cryptographically logged on the Synapse database.
        </div>
      </div>

      {/* Add User Modal */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-[100] backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-bold font-sans text-slate-800 flex items-center gap-2">
                <UserPlus size={16} className="text-sky-600" />
                Provision Researcher Access
              </h2>
              <button onClick={() => setIsAddUserModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-md transition-colors">
                <X size={16} />
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              onAddUser({
                id: 'usr-' + Math.random().toString(36).substring(2, 9),
                name: newUserParams.name || 'New User',
                email: newUserParams.email || 'user@example.com',
                institution: newUserParams.institution || 'Unknown Lab',
                role: newUserParams.role || 'Researcher',
                membershipTier: newUserParams.membershipTier as any || 'Academic (Free)',
                computationalCreditsUsed: 0,
                computationalCreditsLimit: newUserParams.membershipTier === 'Enterprise Lab' ? 10000 : newUserParams.membershipTier === 'Biotech Pro' ? 1000 : 100,
                lastActive: 'Never',
              });
              setIsAddUserModalOpen(false);
              setNewUserParams({ membershipTier: 'Academic (Free)', computationalCreditsLimit: 100 });
            }} className="p-5 flex flex-col space-y-4">
              <div className="space-y-3">
                
                <div>
                  <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest block mb-1">Full Name</label>
                  <input type="text" required value={newUserParams.name || ''} onChange={e => setNewUserParams({...newUserParams, name: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-sky-500 text-sm font-sans" placeholder="e.g. Dr. Jane Doe" />
                </div>

                <div>
                  <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest block mb-1">Email Address</label>
                  <input type="email" required value={newUserParams.email || ''} onChange={e => setNewUserParams({...newUserParams, email: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-sky-500 text-sm font-sans" placeholder="e.g. jane.doe@lab.org" />
                </div>

                <div>
                  <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest block mb-1">Institution</label>
                  <input type="text" required value={newUserParams.institution || ''} onChange={e => setNewUserParams({...newUserParams, institution: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-sky-500 text-sm font-sans" placeholder="e.g. Synapse Research" />
                </div>

                <div>
                  <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest block mb-1">Role</label>
                  <input type="text" required value={newUserParams.role || ''} onChange={e => setNewUserParams({...newUserParams, role: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-sky-500 text-sm font-sans" placeholder="e.g. Lead Scientist" />
                </div>

                <div>
                  <label className="text-[10px] font-sans font-bold text-slate-500 uppercase tracking-widest block mb-1">Initial Tier</label>
                  <select value={newUserParams.membershipTier || 'Academic (Free)'} onChange={e => setNewUserParams({...newUserParams, membershipTier: e.target.value as any})} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-sky-500 text-sm font-sans bg-white">
                    <option value="Academic (Free)">Academic (Free)</option>
                    <option value="Biotech Pro">Biotech Pro</option>
                    <option value="Enterprise Lab">Enterprise Lab</option>
                  </select>
                </div>

              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 mt-2">
                <button type="button" onClick={() => setIsAddUserModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-bold font-sans text-slate-600 hover:bg-slate-100 transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg text-xs font-bold font-sans text-white bg-sky-600 hover:bg-sky-700 transition-colors">Provision User</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
