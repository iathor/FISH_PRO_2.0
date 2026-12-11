// Векторные SVG-фигурки транспорта и пешего движения для 2D и 3D карт (нос направлен вверх, курс 0 deg)

function _normalizeSize(opts) {
  const n = Number(opts && opts.size);
  return Number.isFinite(n) && n >= 16 && n <= 128 ? Math.round(n) : 42;
}

function _buildCarSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.52));">` +
    // Боковые колёса
    `<rect x="10.5" y="10" width="3.5" height="8" rx="1.5" fill="#0f172a"/>` +
    `<rect x="34" y="10" width="3.5" height="8" rx="1.5" fill="#0f172a"/>` +
    `<rect x="10.5" y="30" width="3.5" height="8.5" rx="1.5" fill="#0f172a"/>` +
    `<rect x="34" y="30" width="3.5" height="8.5" rx="1.5" fill="#0f172a"/>` +
    // Боковые зеркала
    `<rect x="10" y="18.2" width="3.2" height="2.4" rx="1" fill="#38bdf8" stroke="#0f172a" stroke-width="0.7"/>` +
    `<rect x="34.8" y="18.2" width="3.2" height="2.4" rx="1" fill="#38bdf8" stroke="#0f172a" stroke-width="0.7"/>` +
    // Кузов внедорожника / пикапа
    `<rect x="13" y="6" width="22" height="36" rx="6.5" fill="#0284c7" stroke="#f8fafc" stroke-width="1.5"/>` +
    // Капот и рёбра жёсткости
    `<path d="M16 14.5 L17.5 8.5 H30.5 L32 14.5 Z" fill="#38bdf8" fill-opacity="0.45"/>` +
    `<line x1="19.5" y1="9" x2="19" y2="14" stroke="#e0f2fe" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.7"/>` +
    `<line x1="28.5" y1="9" x2="29" y2="14" stroke="#e0f2fe" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.7"/>` +
    // Лобовое стекло
    `<path d="M16 15.5 H32 L30.2 21.2 H17.8 Z" fill="#0f172a" stroke="#7dd3fc" stroke-width="0.8"/>` +
    `<path d="M18.4 16.6 H26.5 L25.5 18.4 H19 Z" fill="#e0f2fe" fill-opacity="0.35"/>` +
    // Крыша и рейлинги
    `<rect x="17.5" y="21.8" width="13" height="10.2" rx="2.4" fill="#38bdf8"/>` +
    `<line x1="18.8" y1="22.5" x2="18.8" y2="31.3" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>` +
    `<line x1="29.2" y1="22.5" x2="29.2" y2="31.3" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>` +
    // Заднее стекло / кузовной отсек
    `<path d="M17.5 32.8 H30.5 L31.6 37.6 H16.4 Z" fill="#0f172a" stroke="#7dd3fc" stroke-width="0.8"/>` +
    // Передние фары
    `<rect x="15.2" y="6.8" width="4.4" height="2" rx="1" fill="#fef08a"/>` +
    `<rect x="28.4" y="6.8" width="4.4" height="2" rx="1" fill="#fef08a"/>` +
    // Задние фонари
    `<rect x="15.2" y="39.4" width="4.2" height="1.8" rx="0.8" fill="#ef4444"/>` +
    `<rect x="28.6" y="39.4" width="4.2" height="1.8" rx="0.8" fill="#ef4444"/>` +
    `</svg>`;
}

function _buildBoatSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.48));">` +
    // Лёгкий кильватерный след
    `<path d="M19 38 L13.5 46.5" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.65"/>` +
    `<path d="M29 38 L34.5 46.5" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.65"/>` +
    `<path d="M24 41.5 V46.8" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.75"/>` +
    // Корпус моторной лодки с заострённым носом
    `<path d="M24 3.5 C29.5 9.5 33.2 17.2 33 27.5 L31.4 37.5 H16.6 L15 27.5 C14.8 17.2 18.5 9.5 24 3.5 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>` +
    // Внутренний кокпит
    `<path d="M24 8.2 C27.8 12.8 30.2 18.6 30 27.2 L28.8 35 H19.2 L18 27.2 C17.8 18.6 20.2 12.8 24 8.2 Z" fill="#0284c7"/>` +
    // Носовая палуба и ветровое стекло
    `<path d="M24 8.2 C26.6 11.4 28.4 14.5 29.1 17.5 H18.9 C19.6 14.5 21.4 11.4 24 8.2 Z" fill="#38bdf8"/>` +
    `<path d="M18.6 18.2 Q24 15.2 29.4 18.2 L28.6 21.4 Q24 19.2 19.4 21.4 Z" fill="#0f172a" stroke="#e0f2fe" stroke-width="0.8"/>` +
    // Сиденья кокпита
    `<rect x="19.8" y="23.5" width="8.4" height="3.2" rx="1.2" fill="#e2e8f0"/>` +
    `<rect x="19.6" y="29.6" width="8.8" height="3.4" rx="1.2" fill="#cbd5e1"/>` +
    // Подвесной мотор на транце
    `<rect x="21.2" y="36.2" width="5.6" height="5.6" rx="1.6" fill="#1e293b" stroke="#f8fafc" stroke-width="1"/>` +
    `<rect x="22.4" y="37.5" width="3.2" height="2" rx="0.7" fill="#38bdf8"/>` +
    `</svg>`;
}

function _buildSnowmobileSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.52));">` +
    // Две передние лыжи
    `<rect x="12.5" y="4" width="3.6" height="16.5" rx="1.8" fill="#1e293b" stroke="#f8fafc" stroke-width="1"/>` +
    `<rect x="31.9" y="4" width="3.6" height="16.5" rx="1.8" fill="#1e293b" stroke="#f8fafc" stroke-width="1"/>` +
    // Поперечные рычаги передней подвески
    `<line x1="16" y1="13" x2="20" y2="14.5" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>` +
    `<line x1="32" y1="13" x2="28" y2="14.5" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>` +
    // Задняя гусеница
    `<rect x="19" y="29" width="10" height="14.5" rx="2.2" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>` +
    `<line x1="20.5" y1="32.5" x2="27.5" y2="32.5" stroke="#475569" stroke-width="1.2"/>` +
    `<line x1="20.5" y1="36" x2="27.5" y2="36" stroke="#475569" stroke-width="1.2"/>` +
    `<line x1="20.5" y1="39.5" x2="27.5" y2="39.5" stroke="#475569" stroke-width="1.2"/>` +
    // Обтекатель и капот снегохода
    `<path d="M24 8.5 L30.2 15.5 L29.2 29.5 H18.8 L17.8 15.5 Z" fill="#f59e0b" stroke="#f8fafc" stroke-width="1.4" stroke-linejoin="round"/>` +
    // Фара
    `<ellipse cx="24" cy="11.8" rx="2.4" ry="1.3" fill="#fef08a"/>` +
    // Ветровое стекло
    `<path d="M19.2 16.5 Q24 13.8 28.8 16.5 L28 20 Q24 18 20 20 Z" fill="#0f172a" stroke="#fde68a" stroke-width="0.8"/>` +
    // Руль
    `<path d="M17.5 21.5 L24 20.4 L30.5 21.5" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>` +
    // Сиденье
    `<rect x="20.2" y="23" width="7.6" height="11" rx="2.8" fill="#1e293b" stroke="#cbd5e1" stroke-width="0.8"/>` +
    `</svg>`;
}

function _buildAtvSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.52));">` +
    // 4 широких внедорожных колеса
    `<rect x="7.5" y="7.5" width="7" height="11" rx="2.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>` +
    `<rect x="33.5" y="7.5" width="7" height="11" rx="2.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>` +
    `<rect x="7.5" y="29.5" width="7" height="11.5" rx="2.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>` +
    `<rect x="33.5" y="29.5" width="7" height="11.5" rx="2.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>` +
    // Корпус квадроцикла и крылья
    `<rect x="13.5" y="9" width="21" height="30" rx="5.5" fill="#d97706" stroke="#f8fafc" stroke-width="1.4"/>` +
    // Передний багажник (трубчатая решётка)
    `<rect x="16" y="10.5" width="16" height="6.2" rx="1.6" fill="#1e293b" fill-opacity="0.82" stroke="#f8fafc" stroke-width="0.9"/>` +
    `<line x1="16.5" y1="13.6" x2="31.5" y2="13.6" stroke="#94a3b8" stroke-width="0.9"/>` +
    `<line x1="21.3" y1="10.8" x2="21.3" y2="16.4" stroke="#94a3b8" stroke-width="0.9"/>` +
    `<line x1="26.7" y1="10.8" x2="26.7" y2="16.4" stroke="#94a3b8" stroke-width="0.9"/>` +
    // Фары
    `<rect x="16.2" y="8.4" width="3.8" height="1.7" rx="0.8" fill="#fef08a"/>` +
    `<rect x="28" y="8.4" width="3.8" height="1.7" rx="0.8" fill="#fef08a"/>` +
    // Руль с рукоятками
    `<path d="M15.5 20.2 L24 18.8 L32.5 20.2" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>` +
    `<circle cx="24" cy="19" r="1.6" fill="#f8fafc"/>` +
    // Сиденье
    `<rect x="19.2" y="21.8" width="9.6" height="9.4" rx="3" fill="#0f172a" stroke="#fde68a" stroke-width="0.8"/>` +
    // Задний багажник
    `<rect x="16" y="32.2" width="16" height="5.5" rx="1.6" fill="#1e293b" fill-opacity="0.82" stroke="#f8fafc" stroke-width="0.9"/>` +
    `<line x1="21.3" y1="32.4" x2="21.3" y2="37.4" stroke="#94a3b8" stroke-width="0.9"/>` +
    `<line x1="26.7" y1="32.4" x2="26.7" y2="37.4" stroke="#94a3b8" stroke-width="0.9"/>` +
    `</svg>`;
}

function _buildWalkSvg(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.48));">` +
    // Ноги с классами для CSS-анимации шага
    `<ellipse class="klev-walk-leg-l" cx="19.5" cy="17.5" rx="3.3" ry="6.2" fill="#1e293b" stroke="#f8fafc" stroke-width="1.2"/>` +
    `<ellipse class="klev-walk-leg-r" cx="28.5" cy="29.5" rx="3.3" ry="6.2" fill="#1e293b" stroke="#f8fafc" stroke-width="1.2"/>` +
    // Плечи / куртка рыболова
    `<rect x="12.5" y="18.5" width="23" height="11" rx="5.5" fill="#10b981" stroke="#f8fafc" stroke-width="1.5"/>` +
    // Рюкзак за спиной (снизу, так как движение направлено вверх)
    `<rect x="16.2" y="25.5" width="15.6" height="8.8" rx="3.4" fill="#0f766e" stroke="#f8fafc" stroke-width="1.2"/>` +
    `<line x1="18.5" y1="28.2" x2="29.5" y2="28.2" stroke="#99f6e4" stroke-width="1.1" stroke-linecap="round"/>` +
    // Голова и козырёк кепки, направленный вперёд (вверх)
    `<path d="M19.8 18.2 C20.5 13.8 27.5 13.8 28.2 18.2 Z" fill="#0f172a" stroke="#f8fafc" stroke-width="1"/>` +
    `<circle cx="24" cy="21.5" r="5.6" fill="#0284c7" stroke="#f8fafc" stroke-width="1.5"/>` +
    `<circle cx="24" cy="21.5" r="1.4" fill="#e0f2fe"/>` +
    `</svg>`;
}

export function getMovingVehicleSvg(transport, opts = {}) {
  const size = _normalizeSize(opts);
  const key = String(transport || 'car').trim().toLowerCase();
  switch (key) {
    case 'boat':
      return _buildBoatSvg(size);
    case 'snowmobile':
      return _buildSnowmobileSvg(size);
    case 'atv':
      return _buildAtvSvg(size);
    case 'walk':
      return _buildWalkSvg(size);
    case 'car':
    default:
      return _buildCarSvg(size);
  }
}
