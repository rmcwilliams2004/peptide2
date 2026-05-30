/**
 * Bioinformatics utility functions for calculating real-world biophysical properties
 * of peptide sequences.
 */

// Exact monoisotopic weights of standard free amino acids (g/mol or Da)
const MONOISOTOPIC_WEIGHTS: Record<string, number> = {
  'A': 89.047,  // Alanine
  'R': 174.111, // Arginine
  'N': 132.053, // Asparagine
  'D': 133.037, // Aspartate
  'C': 121.019, // Cysteine
  'Q': 146.069, // Glutamine
  'E': 147.053, // Glutamate
  'G': 75.032,  // Glycine
  'H': 155.069, // Histidine
  'I': 131.094, // Isoleucine
  'L': 131.094, // Leucine
  'K': 146.118, // Lysine
  'M': 149.051, // Methionine
  'F': 165.079, // Phenylalanine
  'P': 115.063, // Proline
  'S': 105.042, // Serine
  'T': 119.058, // Threonine
  'W': 204.089, // Tryptophan
  'Y': 181.073, // Tyrosine
  'V': 117.079  // Valine
};

// Kyte-Doolittle hydropathy values for amino acids
const KYTE_DOOLITTLE_HYDROPATHY: Record<string, number> = {
  'A': 1.8, 'R': -4.5, 'N': -3.5, 'D': -3.5, 'C': 2.5,
  'Q': -3.5, 'E': -3.5, 'G': -0.4, 'H': -3.2, 'I': 4.5,
  'L': 3.8, 'K': -3.9, 'M': 1.9, 'F': 2.8, 'P': -1.6,
  'S': -0.8, 'T': -0.7, 'W': -0.9, 'Y': -1.3, 'V': 4.2
};

/**
 * Cleanse custom prefixes such as 'TAT-', 'RVG-', 'AN6-', etc.
 */
export function sanitizeSequence(sequence: string): string {
  return sequence.replace(/^[A-Z0-9]+-/, '');
}

/**
 * Calculates molecular mass of a peptide sequence in Daltons (Da).
 * Sums the exact monoisotopic weights of the constituent amino acids,
 * subtracting 18.015 Da per peptide bond to account for condensation water loss.
 */
export function calculateMolecularMass(sequence: string, isCyclized?: boolean): number {
  const cleanSeq = sanitizeSequence(sequence);
  if (!cleanSeq) return 0;
  
  let totalMass = 0;
  for (const aa of cleanSeq) {
    totalMass += MONOISOTOPIC_WEIGHTS[aa.toUpperCase()] || 110.0;
  }
  
  const peptideBonds = cleanSeq.length - 1 + (isCyclized ? 1 : 0);
  const condensationWaterLoss = peptideBonds > 0 ? peptideBonds * 18.015 : 0;
  
  return parseFloat((totalMass - condensationWaterLoss).toFixed(3));
}

/**
 * Evaluates the net charge at pH 7.4 by summing basic side chains
 * (Lysine, Arginine as +1) and subtracting acidic side chains (Aspartate, Glutamate as -1).
 */
export function calculateNetCharge(sequence: string): number {
  const cleanSeq = sanitizeSequence(sequence);
  let netCharge = 0;
  for (const aa of cleanSeq) {
    const char = aa.toUpperCase();
    if (char === 'K' || char === 'R') {
      netCharge += 1;
    } else if (char === 'D' || char === 'E') {
      netCharge -= 1;
    }
  }
  return netCharge;
}

/**
 * Calculates Grand Average of Hydropathy (GRAVY) by averaging K-D values.
 */
export function calculateGravyHydrophobicity(sequence: string): number {
  const cleanSeq = sanitizeSequence(sequence);
  if (!cleanSeq) return 0;
  
  let totalHydropathy = 0;
  for (const aa of cleanSeq) {
    totalHydropathy += KYTE_DOOLITTLE_HYDROPATHY[aa.toUpperCase()] || 0.0;
  }
  
  return parseFloat((totalHydropathy / cleanSeq.length).toFixed(3));
}

export interface MPOResult {
  kdScore: number;
  massScore: number;
  chargeScore: number;
  bbbScore: number;
  cumulativeScore: number;
}

/**
 * Calculates Central Nervous System Multi-Parameter Optimization (MPO) values
 * based on biophysical metrics mapped to target CNS drug-likeness windows:
 * - Target Affinity (Kd): Ideal < 10 nM (1.0), Poor > 500 nM (0.0)
 * - Molecular Mass: Ideal < 1200 Da (1.0), Poor > 2000 Da (0.0)
 * - Net Charge: Ideal between 0 and +2 (1.0), Highly acidic or basic (0.0)
 * - BBB Permeability: Ideal > 90% (1.0), Poor < 50% (0.0)
 */
export function calculateMPOScores(metrics: {
  kd: number | null;
  mass: number;
  charge: number;
  bbb: number | null;
}): MPOResult {
  // 1. Target Affinity (Kd): Ideal < 10 nM (1.0), Poor > 500 nM (0.0)
  const kd = metrics.kd !== null ? metrics.kd : 500;
  let kdScore = 0;
  if (kd <= 10) {
    kdScore = 1.0;
  } else if (kd >= 500) {
    kdScore = 0.0;
  } else {
    kdScore = (500 - kd) / (500 - 10);
  }

  // 2. Molecular Mass: Ideal < 1200 Da (1.0), Poor > 2000 Da (0.0)
  const mass = metrics.mass;
  let massScore = 0;
  if (mass <= 1200) {
    massScore = 1.0;
  } else if (mass >= 2000) {
    massScore = 0.0;
  } else {
    massScore = (2000 - mass) / (2000 - 1200);
  }

  // 3. Net Charge: Ideal between 0 and +2 (1.0), Highly acidic/basic (0.0)
  // Drops to 0 at -4 and +6
  const charge = metrics.charge;
  let chargeScore = 0;
  if (charge >= 0 && charge <= 2) {
    chargeScore = 1.0;
  } else if (charge < 0) {
    chargeScore = Math.max(0, (4 + charge) / 4);
  } else {
    chargeScore = Math.max(0, (6 - charge) / 4);
  }

  // 4. BBB Permeability: Ideal > 90% (1.0), Poor < 50% (0.0)
  const bbb = metrics.bbb !== null ? metrics.bbb : 0;
  let bbbScore = 0;
  if (bbb >= 90) {
    bbbScore = 1.0;
  } else if (bbb <= 50) {
    bbbScore = 0.0;
  } else {
    bbbScore = (bbb - 50) / (90 - 50);
  }

  const cumulativeScore = parseFloat((kdScore + massScore + chargeScore + bbbScore).toFixed(2));

  return {
    kdScore: parseFloat(kdScore.toFixed(3)),
    massScore: parseFloat(massScore.toFixed(3)),
    chargeScore: parseFloat(chargeScore.toFixed(3)),
    bbbScore: parseFloat(bbbScore.toFixed(3)),
    cumulativeScore
  };
}
