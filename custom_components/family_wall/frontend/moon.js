/* ================= THE REAL MOON =================
   Works out the moon's phase from the date alone, so it needs no internet and no sensor.
   The numbers are the main terms of the standard astronomy formula (Jean Meeus,
   "Astronomical Algorithms", chapter 48). It is good to well under 1% of the moon's face.

   Gives back:
     lit      how much of the face is lit, 0 (new moon) to 1 (full moon)
     waxing   true while it grows from new to full, false while it shrinks */
export function moonPhase(date) {
  const T = (date / 86400000 + 2440587.5 - 2451545) / 36525;       // centuries since the year 2000
  const rad = d => d * Math.PI / 180, sin = d => Math.sin(rad(d));
  const D = 297.8501921 + 445267.1114034 * T;                      // the moon's average distance from the sun in the sky
  const M = 357.5291092 + 35999.0502909 * T;                       // where the Earth is on its orbit
  const N = 134.9633964 + 477198.8675055 * T;                      // where the moon is on its orbit
  // The orbits are not circles, so the moon runs ahead of or behind the average
  const angle = D + 6.289 * sin(N) - 2.1 * sin(M) + 1.274 * sin(2 * D - N) + .658 * sin(2 * D) + .214 * sin(2 * N) + .11 * sin(D);
  return { lit: (1 - Math.cos(rad(angle))) / 2, waxing: ((angle % 360) + 360) % 360 < 180 };
}
