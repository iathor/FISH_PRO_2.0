/**
 * @file geo.tracks-export.js
 * @description Выделенный модуль сериализации точек, треков и промеров батиметрии в GPX / KML / CSV.
 */

export function buildSpotsGpxXml(spots = [], dateIso = new Date().toISOString().slice(0, 10)) {
  const list = Array.isArray(spots) ? spots : [];
  const wpts = list.map(sp => {
    const safeName = String(sp.name || 'Точка').replace(/[<>&"']/g, '');
    return `  <wpt lat="${sp.lat}" lon="${sp.lon}">\n    <ele>-${sp.depth || 2.0}</ele>\n    <name>${safeName}</name>\n    <desc>Глубина: ${sp.depth || 2.0} м, тип: ${sp.water || 'small_river'}</desc>\n  </wpt>`;
  }).join('\n');
  return {
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="KlevPRO 2.0" xmlns="http://www.topografix.com/GPX/1/1">\n${wpts}\n</gpx>`,
    fileName: `klev-pro-spots-${dateIso}.gpx`
  };
}

export function buildSpotsKmlXml(spots = [], dateIso = new Date().toISOString().slice(0, 10)) {
  const list = Array.isArray(spots) ? spots : [];
  const placemarks = list.map(sp => {
    const safeName = String(sp.name || 'Точка').replace(/[<>&"']/g, '');
    return `    <Placemark>\n      <name>${safeName}</name>\n      <description>Глубина: ${sp.depth || 2.0} м, тип: ${sp.water || 'small_river'}</description>\n      <Point><coordinates>${sp.lon},${sp.lat},-${sp.depth || 2.0}</coordinates></Point>\n    </Placemark>`;
  }).join('\n');
  return {
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n <Document>\n <name>Клёв ПРО 2.0 — Рыболовные точки</name>\n${placemarks}\n </Document>\n</kml>`,
    fileName: `klev-pro-spots-${dateIso}.kml`
  };
}

export function buildPhase3RouteGpxXml(routeObj, dateIso = new Date().toISOString().slice(0, 10)) {
  const safeName = String(routeObj?.title || routeObj?.name || 'Маршрут Клёв ПРО').replace(/[<>&"']/g, '');
  const points = Array.isArray(routeObj?.points) ? routeObj.points : [];
  const trkpts = points.map(pt => {
    const lat = Array.isArray(pt) ? Number(pt[0]) : Number(pt?.lat);
    const lon = Array.isArray(pt) ? Number(pt[1]) : Number(pt?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
    const eleTag = Number.isFinite(Number(pt?.ele)) ? `<ele>${Number(pt.ele).toFixed(1)}</ele>` : '';
    const timeTag = Number.isFinite(Number(pt?.ts)) ? `<time>${new Date(Number(pt.ts)).toISOString()}</time>` : '';
    return `      <trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}">${eleTag}${timeTag}</trkpt>`;
  }).filter(Boolean).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="KlevPRO 2.0" xmlns="http://www.topografix.com/GPX/1/1">\n  <trk>\n    <name>${safeName}</name>\n    <trkseg>\n${trkpts}\n    </trkseg>\n  </trk>\n</gpx>`;
  const slug = safeName.toLowerCase().replace(/[^a-zа-яё0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'track';
  return {
    xml,
    safeName,
    fileName: `klev-pro-track-${slug}-${dateIso}.gpx`
  };
}

export function buildBathymetryCsv(pts = [], stateObj = {}, nowIso = new Date().toISOString()) {
  const list = Array.isArray(pts) ? pts : [];
  const s = stateObj || {};
  const rows = ['lat,lon,depth_m,bottom_type,note,water_name,created_at'];
  if (list.length === 0) {
    rows.push(`${Number(s.lat || 55.7558).toFixed(6)},${Number(s.lon || 37.6173).toFixed(6)},${Number(s.depth || 2.5).toFixed(1)},"Твёрдое дно / Ракушка","Текущая точка водоёма","${String(s.selectedWaterName || s.locLabel || 'Водоём').replace(/"/g, '""')}","${nowIso}"`);
  } else {
    list.forEach(p => {
      rows.push(`${Number(p.lat).toFixed(6)},${Number(p.lon).toFixed(6)},${Number(p.depth).toFixed(1)},"${String(p.bottomType || '').replace(/"/g, '""')}","${String(p.note || '').replace(/"/g, '""')}","${String(p.waterName || s.selectedWaterName || '').replace(/"/g, '""')}","${p.createdAt || ''}"`);
    });
  }
  return {
    csv: '\uFEFF' + rows.join('\n'),
    fileName: `klev-bathymetry-${nowIso.slice(0, 10)}.csv`,
    count: Math.max(1, list.length)
  };
}
