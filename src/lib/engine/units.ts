/** Unit conversions. Height is commonly given in feet and inches in Bangladesh; GRIT stores cm. */

const CM_PER_INCH = 2.54;

export function ftInToCm(ft: number, inch: number): number {
  return (ft * 12 + inch) * CM_PER_INCH;
}

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = Math.round(cm / CM_PER_INCH);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
}

/** Age in whole years now, from an age the user typed on a given day. */
export function ageOn(ageYears: number, ageAsOf: string, today: string): number {
  const [y0, m0, d0] = ageAsOf.split("-").map(Number);
  const [y1, m1, d1] = today.split("-").map(Number);
  let years = y1 - y0;
  if (m1 < m0 || (m1 === m0 && d1 < d0)) years -= 1;
  return ageYears + Math.max(0, years);
}
