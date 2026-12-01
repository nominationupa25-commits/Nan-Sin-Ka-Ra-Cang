export function milesBetween(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some(v => v === null || v === undefined || Number.isNaN(Number(v)))) return null;
  const R = 3958.7613;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a = Math.sin(dLat/2)**2 +
    Math.cos(toRad(Number(lat1))) * Math.cos(toRad(Number(lat2))) * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export function etaMinutes(distanceMiles, speedMph = 30) {
  if (distanceMiles === null) return null;
  return Math.max(1, Math.round((distanceMiles / Math.max(1, speedMph)) * 60));
}
