import { PeptideCandidate } from '../types';

export class DiscoveryPipeline {
  targetReceptor: string;

  constructor(targetReceptor: string) {
    this.targetReceptor = targetReceptor;
  }

  /**
   * Simulates in vivo efficacy (0-100) based on binding affinity (Kd) and BBB permeability.
   * Higher affinity (lower Kd) and higher permeability lead to higher efficacy.
   * 
   * @param candidates List of peptide candidates
   * @returns Updated list of peptide candidates with in_vivo_efficacy assigned
   */
  simulate_in_vivo_efficacy(candidates: PeptideCandidate[]): PeptideCandidate[] {
    return candidates.map(c => {
      // If either Kd or BBB permeability is not set, we cannot calculate efficacy yet.
      if (c.binding_affinity_kd === null || c.bbb_permeability_rate === null) {
        return {
          ...c,
          in_vivo_efficacy: null
        };
      }

      const kd = c.binding_affinity_kd;
      const bbb = c.bbb_permeability_rate;

      // 1. Normalize Kd (binding affinity).
      // Standard Kd values range from 1.0 (strongest) to 500.0 (weakest).
      // Let's map Kd so that Kd <= 10.0 nM yields a maximum score component (100%),
      // and any Kd >= 250.0 nM or worse results in a 0% score component.
      const affinityScore = Math.max(0, Math.min(100, 100 * (1 - (kd - 10) / 240)));

      // 2. Normalize BBB Permeability.
      // BBB permeability rate is already a percentage value (0.0 to 100.0).
      const permeabilityScore = Math.max(0, Math.min(100, bbb));

      // 3. Combine affinity and permeability to calculate simulated in vivo efficacy.
      // Efficacy is a clinical outcome of both target engagement and tissue delivery:
      // - 40% priority is given to binding affinity (target pocket potency).
      // - 60% priority is given to blood-brain barrier permeability (brain parenchymal bioavailability).
      const weightedScore = (affinityScore * 0.4) + (permeabilityScore * 0.6);
      const in_vivo_efficacy = Math.round(weightedScore);

      return {
        ...c,
        in_vivo_efficacy: Math.max(0, Math.min(100, in_vivo_efficacy))
      };
    });
  }
}
