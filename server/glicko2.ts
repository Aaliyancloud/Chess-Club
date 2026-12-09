// Glicko-2 Rating System implementation for IBA Public School Sukkur Evening Chess Club
// Reference: Prof. Mark E. Glickman (Boston University) Glicko-2 specification

export interface GlickoPlayer {
  rating: number; // e.g., 1200 initial
  rd: number;     // e.g., 350 initial (provisional when rd > 110)
  vol: number;    // e.g., 0.06 initial
}

const SCALE = 173.7178;
const TAU = 0.5;
const EPSILON = 0.000001;

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
}

function E(mu: number, muj: number, phij: number): number {
  return 1 / (1 + Math.exp(-g(phij) * (mu - muj)));
}

export function isProvisional(rd: number, gamesPlayed: number): boolean {
  return gamesPlayed < 8 || rd > 130;
}

export function calculateGlicko2Update(
  player: GlickoPlayer,
  opponent: GlickoPlayer,
  score: 1 | 0.5 | 0
): GlickoPlayer & { delta: number } {
  const mu = (player.rating - 1500) / SCALE;
  const phi = player.rd / SCALE;
  const sigma = player.vol;

  const muj = (opponent.rating - 1500) / SCALE;
  const phij = opponent.rd / SCALE;

  const gPhiJ = g(phij);
  const eVal = E(mu, muj, phij);
  const v = 1 / (gPhiJ * gPhiJ * eVal * (1 - eVal));
  const delta = v * gPhiJ * (score - eVal);

  // Step 5: Illinois algorithm for volatility
  const a = Math.log(sigma * sigma);
  const f = (x: number): number => {
    const ex = Math.exp(x);
    const num1 = ex * (delta * delta - phi * phi - v - ex);
    const den1 = 2 * Math.pow(phi * phi + v + ex, 2);
    return num1 / den1 - (x - a) / (TAU * TAU);
  };

  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0 && k < 50) {
      k += 1;
    }
    B = a - k * TAU;
  }

  let fA = f(A);
  let fB = f(B);
  let iter = 0;
  while (Math.abs(B - A) > EPSILON && iter < 60) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA = fA / 2;
    }
    B = C;
    fB = fC;
    iter += 1;
  }

  const newSigma = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * gPhiJ * (score - eVal);

  const newRating = Math.round(Math.max(100, Math.min(3500, newMu * SCALE + 1500)));
  const newRd = Math.round(Math.max(35, Math.min(350, newPhi * SCALE)));

  return {
    rating: newRating,
    rd: newRd,
    vol: Number(newSigma.toFixed(5)),
    delta: newRating - Math.round(player.rating),
  };
}
