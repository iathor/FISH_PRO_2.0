/**
 * @file forecast.tackle.js
 * @description Чек-лист сборов на выезд, энциклопедия монтажей/снастей, тактика и карповый таймер перезаброса.
 */
import { getSeasonalBaitsForContext } from '../../core/config.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { showToast, openModal, closeModal } from '../../ui/components.js?v=2.9.2-r286';
import { computeIceSafetyIndex } from '../weather/weather.module.js?v=2.9.2-r286';
import {
  escapeHtml,
  calcDynamicRig,
  renderBaitWithColorDots,
  computeDayKpAndDaylight,
  _normalizeWarmDayIce
} from './forecast.math.js?v=2.9.2-r286';

export function generateTripChecklist(fish, day, method, water, depth) {
  const s = store.getState();
  const rig = calcDynamicRig(method, water, depth, day?.windMax || 3, fish, day?.waterTemp ?? 10, day?.iceState || s.iceState);
  const baits = getSeasonalBaitsForContext(fish, method, day?.waterTemp ?? 10, day?.iceState || s.iceState);
  const iceSafety = computeIceSafetyIndex(day, water);
  const isWinter = (day?.iceState && day.iceState !== "open_water") || (day?.tDay ?? 10) <= 2 || (method && method.startsWith("winter_"));
  const gearItems = [
    `Основная снасть: ${rig.weight} (${rig.line})`,
    `Рабочие насадки/приманки: ${baits.slice(0, 3).join("; ")}`,
    `Глубиномер / эхолот (целевой горизонт стоянки ${fish.name}: ~${depth.toFixed(1)} м)`,
    `Запасные поводки, карабины, экстрактор / зевник и рулетка (контроль разрешённого размера)`
  ];
  const safetyItems = isWinter
    ? [
        `Спасалки («когти» на шнуре поверх куртки) и пешня для проверки льда (${iceSafety.statusText})`,
        `Непродуваемый костюм-поплавок, термобельё и нескользящие шипы на сапоги (воздух ${day?.tDay ?? 0}°/${day?.tNight ?? -3}°C)`,
        `Заряженный повербанк во внутреннем тёплом кармане + термос с горячим чаем`,
        `Отправленная точка «Экипаж (72ч)» близким или напарникам перед выходом на лёд`
      ]
    : [
        `Спасательный жилет (при ловле с лодки или взабродку, ветер до ${day?.windMax || 3} м/с)`,
        `Ветровлагозащитная мембрана и поляризационные очки (вода ~${day?.waterTemp ?? 10}°C)`,
        `Заряженный телефон с офлайн-кэшем «Клёв ПРО» и аптечка`,
        `Пакет под мусор и бережное отношение к прилову («Поймал — отпусти»)`
      ];
  return { gearItems, safetyItems, iceSafety, rig };
}
export function openTripChecklistModal() {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const effIce = _normalizeWarmDayIce(day, s.iceState);
  const effWaterTemp = Number(day.waterTemp ?? 8);
  const tDay = Number(day.tDay ?? 5);
  const tNight = Number(day.tNight ?? 0);
  const windMax = Number(day.windMax ?? 3);
  const windDir = day.windDir || 'З';
  const iceCm = effIce === 'open_water' ? 0 : Number(day.iceThickness ?? s.iceThickness ?? 0);
  const isWinterIce = effIce === 'ice_safe' || effIce === 'ice_danger' || effIce === 'ice_slush' || (tDay <= 1 && tNight <= -2);
  const rig = calcDynamicRig(s.method, s.water, s.depth, windMax, fish, effWaterTemp, effIce);
  const seasonalBaits = getSeasonalBaitsForContext(fish, s.method, effWaterTemp, effIce);
  const waterTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || 'Водоём';
  const lat = Number(s.lat ?? 55.7558);
  const lon = Number(s.lon ?? 37.6173);
  const basin = String(s.basinCode || '');
  const hasConfirmedRegion = Boolean(s.hasUserLocation || (s.locAdmin1 && s.locAdmin1 !== 'Регион РФ') || (s.locLabel && !String(s.locLabel).includes('определяется')));
  const isTaigaBearRegion = hasConfirmedRegion && (lat >= 56.0 || lon >= 58.0 || ['ob_lower', 'ob_middle', 'pur_taz', 'nadym', 'yenisei', 'lena', 'amur', 'kamchatka', 'sakhalin', 'karelia', 'kola', 'pechora', 'baikal'].some(k => basin.includes(k)));
  const isBoatOrBigWater = !isWinterIce && ['big_river', 'reservoir', 'lake', 'sea_gulf', 'coastal'].includes(s.water);
  const isPredator = ['pike', 'zander', 'perch', 'burbot', 'taimen', 'lenok', 'asp', 'catfish', 'trout', 'chub'].includes(fish.id);

  const gearItems = [
    `Основная снасть под вид «${fish.name}»: ${rig.weight} (${rig.line})`,
    `Рабочие приманки / насадки: ${seasonalBaits.slice(0, 3).join('; ')}`,
    isWinterIce
      ? `Утеплённая мотыльница / термоконтейнер во внутренний карман куртки (защита наживки от промерзания при ${tDay}°C)`
      : (s.method === 'bottom' || s.method === 'float'
          ? `Прикормочное ведро, сито, запас кормушек (${rig.weight}), поводочница и термосумка для наживки`
          : `Коробка с рабочими приманками, запас флюорокарбоновых/титановых поводков, заводные кольца и кусачки-ретривер`),
    isPredator
      ? `Зевник, длинный медицинский корцанг (экстрактор) для безопасного извлечения крючка у хищника и багорик/подсачек`
      : `Экстрактор (петлесшиватель), запасные крючки под «${fish.name}», глубомер и поводочная леска`,
    `Портативный эхолот / глубомер (целевой горизонт стоянки «${fish.name}»: ~${s.depth.toFixed(1)} м) и рулетка для контроля разрешённого размера`
  ];

  const seasonItems = [];
  if (isWinterIce) {
    seasonItems.push(
      iceCm < 15 || effIce !== 'ice_safe'
        ? `Тяжёлая разборная пешня с темляком для проверки каждого шага (лёд ~${iceCm || 5} см) и спасалки («когти») поверх куртки`
        : `Ледобур по диаметру лунки под «${fish.name}» (130–180 мм) с комплектом запасных ножей, отвёрткой и спасалками на груди`,
      `Шумовка (черпак) для очистки лунки от шуги, багорик с телескопической ручкой и наколенники из ЭВА`,
      `Термос с горячим сладким чаем (1.0–1.5 л), калорийный перекус (сало, шоколад, орехи) и химические грелки для рук и стелек`,
      `Непродуваемый зимний костюм-поплавок, трёхслойное термобельё, флис и сапоги ЭВА со съёмными ледоступами (шипами)`,
      (windMax >= 4 || tDay <= -12)
        ? `Зимняя ветрозащитная палатка-куб / зонт с комплектом стальных ввёртышей в лёд и ветровыми растяжками (ветер ${windDir} ${windMax} м/с, воздух ${tDay}°/${tNight}°C)`
        : `Рыболовный ящик с тёплой сидушкой, ветрозащитные рукавицы-шубенки и полотенце для рук`
    );
    if (fish.id === 'burbot' || tDay <= -10) {
      seasonItems.push(`Налобный фонарь с тёплым/красным светом и запасным аккумулятором во внутреннем кармане (сумеречный и ночной выход)`);
    }
  } else {
    seasonItems.push(
      `Защита от гнуса: усиленный спрей-репеллент от комаров, мошки и клещей (ДЭТА 30–50% + ванилин от мошки) и шляпа-накомарник с сеткой`,
      `Поляризационные очки (чтение бровки и защита глаз), мембранный дождевик/штормовка (ветер ${windDir} ${windMax} м/с) и забродные сапоги / вейдерсы`,
      `Запас чистой питьевой воды (не менее 2 л), термос с горячим чаем/кофе и герметичный пакет для документов и ключей`,
      isBoatOrBigWater
        ? `Лодочный комплект безопасности (${waterTitle}): спасательный жилет по размеру, якорь с фалом не менее ${Math.max(15, Math.round(s.depth * 4))} м, черпак и ремкомплект`
        : `Складное кресло / подставки под удилища (тычки/род-под), подсачек с длинной ручкой и садок`
    );
  }

  const safetyItems = [];
  if (!isWinterIce && isTaigaBearRegion) {
    safetyItems.push(
      `Таёжная безопасность (${s.locLabel}): защита от медведей и диких животных — противомедвежий перцовый баллон (Anti-Bear 225–650 мл), сигнал охотника / фальшфейер / фальш-свисток`,
      `Герметичные контейнеры для продуктов и улова (не оставлять пищевые отходы и запах рыбы открытыми у стоянки и палатки)`
    );
  } else if (isWinterIce && lat >= 60.0) {
    safetyItems.push(
      `Северная защита (${s.locLabel}): флисовая балаклава, ветрозащитные очки-маска от пурги и снежной слепоты, охотничьи спички в гермотубусе`
    );
  }
  safetyItems.push(
    `Заряженный повербанк (10 000–20 000 мАч) с коротким кабелем во внутреннем тёплом кармане и загруженная офлайн-карта квадрата в «Клёв ПРО»`,
    `Походная аптечка (перевязочный пакет, антисептик, пластырь, обезболивающее), острый нож в ножнах и верёвка 15–20 м`,
    `Контроль возврата: отправьте точку выезда напарникам через «Экипаж (72 ч)» и включите запись тропы на Карте`
  );

  const iceVerdictLine = isWinterIce
    ? (effIce === 'ice_safe' ? `Лёд ~${iceCm} см (выход пешком разрешён)` : `Внимание: тонкий лёд / шуга (~${iceCm} см), соблюдайте осторожность`)
    : `Открытая вода (температура воды ~${effWaterTemp > 0 ? '+' + effWaterTemp : effWaterTemp}°C)`;

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div class="glass-panel" style="padding:11px 13px;border-radius:14px;border:1px solid var(--accent);font-size:12px;line-height:1.45;">
        <div style="font-weight:900;font-size:13.5px;color:var(--text);width:100%;margin-bottom:4px;">Маршрут и условия выезда</div>
        <div><b>Локация:</b> ${escapeHtml(s.locLabel)} (${escapeHtml(waterTitle)})</div>
        <div><b>Целевая рыба и горизонт:</b> ${escapeHtml(fish.name)} (~${s.depth.toFixed(1)} м)</div>
        <div><b>Метеосводка:</b> воздух ${tDay > 0 ? '+' + tDay : tDay}°/${tNight > 0 ? '+' + tNight : tNight}°C, ветер ${windDir} ${windMax} м/с, давление ${day.pressAvg || 754} мм</div>
        <div><b>Режим водоёма:</b> <span style="color:var(--accent);font-weight:800;">${iceVerdictLine}</span></div>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="font-weight:900;font-size:13px;color:var(--accent);width:100%;padding:2px 0;">
          Снасти, оснастка и приманки (${escapeHtml(fish.name)})
        </div>
        ${gearItems.map((item, idx) => `
          <div class="klev-checklist-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;background:var(--card);border:1px solid var(--border);border-radius:12px;font-size:12px;line-height:1.4;">
            <span style="flex:1;min-width:0;">${item}</span>
            <label class="klev-switch"><input type="checkbox" data-tackle-check="${idx}" class="klev-check-box"><span class="klev-switch-slider"></span></label>
          </div>
        `).join('')}
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="font-weight:900;font-size:13px;color:var(--good);width:100%;padding:2px 0;">
          ${isWinterIce ? 'Зимняя экипировка, лёд и обогрев' : 'Сезонная экипировка, защита от гнуса и быт'}
        </div>
        ${seasonItems.map((item, idx) => `
          <div class="klev-checklist-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;background:var(--card);border:1px solid var(--border);border-radius:12px;font-size:12px;line-height:1.4;">
            <span style="flex:1;min-width:0;">${item}</span>
            <label class="klev-switch"><input type="checkbox" data-tackle-check="s_${idx}" class="klev-check-box"><span class="klev-switch-slider"></span></label>
          </div>
        `).join('')}
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="font-weight:900;font-size:13px;color:var(--warn);width:100%;padding:2px 0;">
          Региональная безопасность, дикая природа и связь
        </div>
        ${safetyItems.map((item, idx) => `
          <div class="klev-checklist-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;background:var(--card);border:1px solid var(--border);border-radius:12px;font-size:12px;line-height:1.4;">
            <span style="flex:1;min-width:0;">${item}</span>
            <label class="klev-switch"><input type="checkbox" data-tackle-check="safe_${idx}" class="klev-check-box"><span class="klev-switch-slider"></span></label>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  openModal('Чек-лист сборов и безопасности на выезд', html, (bodyEl) => {
    bindChecklistCompletionToMap10km(bodyEl);
  });
}

export function openChecklistCompleteMapPromptModal() {
  const promptHtml = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.45;">
      <div class="glass-panel" style="padding:12px 14px;border-radius:16px;border:1.5px solid var(--good);background:rgba(16,185,129,0.10);">
        <div style="font-weight:900;font-size:14.5px;color:var(--good);margin-bottom:6px;">Все пункты чек-листа отмечены</div>
        <div style="color:var(--text);font-size:13px;">
          Снасти и экипировка проверены. Перейти на карту для выбора ближайшей точки ловли в квадрате 10 км?
        </div>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="checklistGoMap10KmConfirmBtn" style="min-height:44px;font-weight:900;">На карту (10 км)</button>
  `;
  openModal('Готовность к выезду', promptHtml, (bodyEl, footerEl) => {
    (footerEl?.querySelector('#checklistGoMap10KmConfirmBtn') || bodyEl.querySelector('#checklistGoMap10KmConfirmBtn'))?.addEventListener('click', () => {
      closeModal();
      if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_MAP_10KM_SQUARE__ === 'function') {
        window.__KLEV_OPEN_MAP_10KM_SQUARE__();
      } else {
        if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') window.__KLEV_NAVIGATE_SECTION__('geo');
      }
    });
  }, true, { footerHtml });
}

export function bindChecklistCompletionToMap10km(scopeEl) {
  if (!scopeEl) return;
  const boxes = Array.from(scopeEl.querySelectorAll('input[type="checkbox"][data-tackle-check]'));
  if (!boxes.length) return;
  boxes.forEach(chk => {
    if (chk.__klevChecklistBound) return;
    chk.__klevChecklistBound = true;
    chk.addEventListener('change', () => {
      const allBoxes = Array.from(scopeEl.querySelectorAll('input[type="checkbox"][data-tackle-check]'));
      if (allBoxes.length > 0 && allBoxes.every(b => b.checked)) {
        setTimeout(() => {
          openChecklistCompleteMapPromptModal();
        }, 140);
      }
    });
  });
}

export function openRigEncyclopediaModal(fishParam) {
  const s = store.getState();
  const fish = fishParam || FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const effIce = _normalizeWarmDayIce(day, s.iceState);
  const effWaterTemp = Number(day.waterTemp ?? 8);
  const isWinterIce = effIce === 'ice_safe' || effIce === 'ice_danger' || effIce === 'ice_slush' || String(s.method || '').startsWith('winter_');
  const rig = calcDynamicRig(s.method, s.water, s.depth, day.windMax || 3, fish, effWaterTemp, effIce);
  const seasonalBaits = getSeasonalBaitsForContext(fish, s.method, effWaterTemp, effIce);
  const activeBait = s.selectedBait && seasonalBaits.includes(s.selectedBait) ? s.selectedBait : (seasonalBaits[0] || '');

  const fid = fish.id;
  const isCoregonid = ['whitefish', 'muksun', 'peled', 'chir', 'vendace', 'omul', 'tugun', 'smelt', 'grayling', 'nelma'].includes(fid);
  const isBurbot = fid === 'burbot';
  const isBigPredator = ['pike', 'zander', 'taimen', 'lenok', 'asp', 'catfish', 'chub'].includes(fid);
  const isPerchGroup = ['perch', 'volga_zander', 'trout', 'ide', 'rotan', 'ruffe'].includes(fid);

  let primaryCards = [];
  let knotItems = [];

  if (isBurbot) {
    primaryCards = [
      {
        tone: 'var(--accent)',
        title: `Тяжёлая блесна-стукалка / Джиг-головка со светонакопителем (${fish.name})`,
        mount: `Основная монолеска 0.35–0.45 мм (не обмерзает в лунке и не режет руки при вываживании), латунная/свинцовая стукалка или светонакопительная джиг-головка 18–36 г с крупным крючком №1/0–№3/0 и шумовой подвеской.`,
        baitAndAction: `На крючок подсаживается резка ерша, тюльки, корюшки или пучок червей. Подача: ритмичный стук по твёрдому каменистому/галечному дну с паузой 4–8 секунд на самом дне (налим прижимает добычу подбородком).`
      },
      {
        tone: 'var(--good)',
        title: `Донная зимняя поставушка / Жерлица со скользящим грузом (${fish.name})`,
        mount: `Монолеска 0.35–0.40 мм, скользящее грузило-оливка или плоская ложка 25–45 г (по течению), силиконовый стопор и поводок из флюорокарбона 0.30–0.35 мм длиной 35–45 см с одинарным крючком №2–№1/0 с длинным цевьём.`,
        baitAndAction: `Наживка (живой или давленый ёрш, пескарь, резка рыбы) должна лежать строго на дне на выходе из ямы или каменистой косе.`
      }
    ];
    knotItems = [
      `<b>Паломар (Palomar):</b> лучший узел для привязывания тяжёлой стукалки и джиг-головки к монолеске 0.35–0.45 мм (прочность до 95% на морозе).`,
      `<b>Усиленный Клинч (Improved Clinch, 6 витков):</b> надёжная привязка вертлюжка поставушки и заводного кольца.`,
      `<b>Петля-восьмёрка:</b> быстрое крепление сменного поводка поставушки «петля в петлю» замёрзшими руками.`
    ];
  } else if (isCoregonid) {
    primaryCards = [
      {
        tone: 'var(--accent)',
        title: `Сиговая гирлянда / Тандем микромормышек в толще воды (${fish.name})`,
        mount: `Основная флюорокарбоновая леска 0.12–0.16 мм. Нижняя вольфрамовая мормышка-якорь 1.5–3.0 г, выше через каждые 35–45 см привязаны 2–4 коротких отвода (3–4 см) с крючками №14–№16 (фосфорная бусина, кембрик, мушка под бокоплава).`,
        baitAndAction: `Плавный высокий подъём снасти с мягким покачиванием кивка в горизонте 0.5–2.5 м над дном. Подсадка: мотыль, опарыш, мормыш (гаммарус) или ловля на голую бусину.`
      },
      {
        tone: 'var(--good)',
        title: isWinterIce
          ? `Тонкая безмотыльная снасть: Гвоздешарик / Чёртик / Нимфа (${fish.name})`
          : `Сбирулино (Бомбарда) / Нахлыстовая нимфа и микроколебалка (${fish.name})`,
        mount: isWinterIce
          ? `Флюорокарбон 0.10–0.12 мм, длинный чувствительный лавсановый или карбоновый кивок, вольфрамовый гвоздешарик (латунь/кошачий глаз/неон) 0.4–0.9 г.`
          : `Плавающая или медленно тонущая бомбарда 10–20 г, тройной вертлюжок, поводок из флюорокарбона 0.14–0.16 мм длиной 1.2–1.5 м с искусственной мушкой или микроколебалкой 1.5–3.5 г.`,
        baitAndAction: isWinterIce
          ? `Высокочастотный дриблинг с короткими контрольными остановками через каждые 15–20 см подъёма.`
          : `Сплав по струе на границе переката и обратки с лёгкими подтвичиваниями.`
      }
    ];
    knotItems = [
      `<b>Свободная петля Рапала (Rapala Knot):</b> сохраняет идеальную вертикальную игру микромормышки и мушки на тонком флюорокарбоне 0.10–0.14 мм.`,
      `<b>Хирургическая петля (Dropper Loop):</b> формирование боковых отводов сиговой гирлянды без потери прочности основной лески.`,
      `<b>Узел Клинч с двойным продеванием в ушко:</b> предотвращает срез тонкой лески о края отверстия вольфрамовой мормышки.`
    ];
  } else if (isBigPredator) {
    primaryCards = isWinterIce ? [
      {
        tone: 'var(--accent)',
        title: `Зимний Виб (Rattlin 65–95 мм) и Балансир (${fish.name})`,
        mount: `Жёсткий зимний удильник с мультипликаторной катушкой, флюорокарбон 0.35–0.45 мм (или шнур с зимней пропиткой + шок-лидер). На щуку обязателен титановый или скрученный стальной поводок 20–25 см; на судака — флюорокарбон 0.45–0.55 мм.`,
        baitAndAction: `Короткий взмах на 15–25 см с плавным сбросом и мормышинговым покачиванием («кач») на паузе 4–10 секунд в 20–50 см от дна.`
      },
      {
        tone: 'var(--good)',
        title: `Зимняя жерлица / Поставушка на живца (${fish.name})`,
        mount: `Основная монолеска 0.35–0.40 мм, скользящая оливка 8–16 г, бусина-амортизатор, вертлюжок и поводок 30–35 см (двойной флюорокарбон 0.45–0.50 мм или мягкий вольфрам/титан) с двойником/тройником №6–№4.`,
        baitAndAction: `Живец (плотвичка, окунь, карасик, пескарь) цепляется за спинку под спинной плавник и выставляется в 25–45 см над дном вдоль бровки или коряжника.`
      }
    ] : [
      {
        tone: 'var(--accent)',
        title: `Джиг / Джиг-риг / Чебурашка с силиконом и мандулой (${fish.name})`,
        mount: `8-жильный PE-шнур #1.0–#1.5 + поводок-струна №2 (20–25 см на щуку) или флюорокарбон 0.45–0.60 мм (на судака в ракушечнике). Груз: ${rig.weight}.`,
        baitAndAction: `Ступенчатая проводка: 2 оборота катушки — пауза 2–6 сек (по холодной воде ниже +8°C лучшую реализацию даёт мандула и поролон с паузой до 6–8 сек).`
      },
      {
        tone: 'var(--good)',
        title: `Твичинг воблеров-минноу и крупных блёсен (${fish.name})`,
        mount: `Спиннинг быстрого строя (Fast / Extra-Fast), шнур PE #1.2–#1.5, жёсткий поводок-струна 20–25 см со скруткой (исключает перехлёст тройников воблера при рывках).`,
        baitAndAction: `Серия из 2 резких рывков с отдачей шнура и паузой 2–5 секунд (суспендер зависает в горизонте атаки хищника).`
      }
    ];
    knotItems = [
      `<b>Паломар (Palomar):</b> максимальная разрывная прочность на застёжке, поводке и джиг-головке.`,
      `<b>Морковка (Mahin / Улучшенный Олбрайт):</b> надёжное соединение основного PE-шнура с толстым шок-лидером из флюорокарбона (10 витков вперёд, 6 назад).`,
      `<b>Свободная петля Рапала:</b> привязка воблеров и балансиров к флюорокарбоновому поводку без зажима игры.`
    ];
  } else if (isPerchGroup) {
    primaryCards = isWinterIce ? [
      {
        tone: 'var(--accent)',
        title: `Вертикальная зимняя блесна (Маропедка / Листик) и Балансир №3–№5 (${fish.name})`,
        mount: `Монолеска или флюорокарбон 0.14–0.18 мм, блесна 30–45 мм с подвесным тройничком и яркой каплей-кембриком (красно-жёлтый / светонакопитель).`,
        baitAndAction: `Серия однотипных коротких взмахов (10–15 см) с возвратом точно в одну точку и паузой 2–4 секунды (при раскачке лунки — переход на КД, короткий дроч).`
      },
      {
        tone: 'var(--good)',
        title: `Вольфрамовая мормышка (Капля / Уралка / Безмотылка) (${fish.name})`,
        mount: `Леска 0.10–0.12 мм, приталенный лавсановый кивок, вольфрамовая мормышка 0.3–0.8 г (медь, серебро, чёрный никель).`,
        baitAndAction: `Подсадка 1–2 личинок мотыля (или ловля на бисер) с активной высокочастотной проводкой от дна до 50 см выше.`
      }
    ] : [
      {
        tone: 'var(--accent)',
        title: `Отводной поводок (Московская оснастка) и Дроп-шот (${fish.name})`,
        mount: `Тройной вертлюжок -> груз-палочка/балерина (${rig.weight}) на отводе 20–25 см (леска 0.22 мм) -> рабочий поводок 90–110 см из флюорокарбона 0.14–0.18 мм с офсетным крючком №6–№4.`,
        baitAndAction: `Медленное волочение по ракушечнику и каменистой бровке с двойными подёргиваниями кончиком спиннинга и паузами 2–4 секунды.`
      },
      {
        tone: 'var(--good)',
        title: `Микроджиг / Вращающаяся блесна и Тейл-спиннер (${fish.name})`,
        mount: `Шнур PE #0.3–#0.6, поводок из флюорокарбона 0.16–0.20 мм длиной 50–60 см, шарнирный монтаж Чебурашка 2–6 г или тейл-спиннер 4–10 г.`,
        baitAndAction: `Пелагическая волнообразная проводка в толще воды или двойной подрыв со дна.`
      }
    ];
    knotItems = [
      `<b>Улучшенный Клинч (Improved Clinch):</b> быстрая и надёжная фиксация застёжек, вертлюжков и мормышек.`,
      `<b>Узел Паломар (Palomar):</b> для офсетного крючка в оснастке Дроп-шот (жало крючка всегда смотрит строго вверх).`,
      `<b>Узел Олбрайт / Хирургический узел:</b> привязка тонкого флюорокарбонового поводка 0.14–0.18 мм к шнуру.`
    ];
  } else {
    primaryCards = isWinterIce ? [
      {
        tone: 'var(--accent)',
        title: `Зимний поплавок / Коромысло со дна (${fish.name})`,
        mount: `Основная леска 0.14–0.16 мм, двухсоставной тонущий поплавок или кивок Щербакова, свинцовое коромысло 2–10 г (под течение) с двумя поводками 5–7 см из плетёнки/лески 0.10–0.12 мм и крючками №12–№14.`,
        baitAndAction: `Точечный закорм лунки кормушкой-самосвалом в 20 см от дна. Насадка: пучок уральского мотыля или бутерброд с опарышем; поклёвка — классический подъём поплавка.`
      },
      {
        tone: 'var(--good)',
        title: `Тандем («Паровоз») из двух чёртиков / Мормышка с кивком (${fish.name})`,
        mount: `Леска 0.10–0.13 мм, нижний чёртик 0.5–0.9 г и верхний мелкий чёртик/коза в 25–30 см выше (скользящий или глухой монтаж), длинный металлический или карбоновый кивок.`,
        baitAndAction: `Плавный «лещовый» кач с медленным подъёмом до 60–80 см от дна и контрольной подсечкой в верхней точке.`
      }
    ] : [
      {
        tone: 'var(--accent)',
        title: `Фидерный монтаж: Инлайн (In-Line) и Патерностер Гарднера (${fish.name})`,
        mount: `Основной шнур PE #0.8–#1.0 (или монолеска 0.22–0.25 мм), скользящая кормушка (${rig.weight}) с отводом из фидергама 8–10 см. Поводок из флюорокарбона 0.10–0.14 мм длиной 50–80 см (на течении) или 30–45 см (в стоячей воде), крючок №12–№16.`,
        baitAndAction: `Стартовый закорм точки из 5–7 кормушек на клипсе, далее темповый перезаброс каждые 3–7 минут (по плотве/лещу) или ожидание 12–20 минут (по крупному лещу и карасю).`
      },
      {
        tone: 'var(--good)',
        title: `Флэт-Метод (Flat Method) и Безопасная карповая оснастка (${fish.name})`,
        mount: `Кормушка Flat 30–70 г, мягкий поводковый материал 15–25 lb длиной 8–12 см, крючок Wide Gape / Curve Shank №6–№10 с волосяным монтажом под бойл, вафтерс или кукурузу.`,
        baitAndAction: `Крючок с насадкой запрессовывается топтушкой в верхний слой методного пеллетса/прикормки — рыба находит насадку прямо в центре кормового пятна.`
      }
    ];
    knotItems = [
      `<b>Петля Гарднера (Восьмёрка):</b> базовый узел для формирования патерностера и соединения поводка «петля в петлю».`,
      `<b>Безузловой узел (Knotless Knot):</b> эталонный монтаж волосяной оснастки для карпа, сазана и флэт-фидера (100% засекаемость).`,
      `<b>Узел Лопатка (Spade End Knot) / Паломар:</b> надёжная привязка тонких фидерных и поплавочных крючков №12–№16.`
    ];
  }

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div class="glass-panel" style="padding:10px 12px;border-radius:14px;border:1.5px solid var(--accent);">
        <div style="font-weight:900;font-size:13.5px;color:var(--text);width:100%;margin-bottom:4px;">
          Текущая выбранная снасть (${escapeHtml(fish.name)})
        </div>
        <div style="font-size:12px;color:var(--text);">
          <b>Оснастка:</b> ${escapeHtml(rig.weight)} (${escapeHtml(rig.line)})<br>
          <b>Рекомендуемая приманка / насадка:</b> ${escapeHtml(activeBait)}<br>
          <b>Тактика подачи (горизонт ~${s.depth.toFixed(1)} м):</b> ${escapeHtml(rig.tactic)}
        </div>
      </div>

      ${primaryCards.map((c) => `
        <div style="padding:11px 13px;background:var(--panel);border:1.5px solid ${c.tone};border-radius:14px;">
          <div style="font-weight:900;font-size:13px;color:${c.tone};width:100%;margin-bottom:4px;">${c.title}</div>
          <div style="font-size:12px;color:var(--text);">
            <b>Схема монтажа:</b> ${c.mount}<br>
            <b>Насадка и подача:</b> ${c.baitAndAction}
          </div>
        </div>
      `).join('')}

      <div style="padding:11px 13px;background:var(--accent-soft-bg);border:1.5px solid var(--accent);border-radius:14px;">
        <div style="font-weight:900;font-size:13px;color:var(--accent);width:100%;margin-bottom:4px;">
          Проверенные узлы под оснастку «${escapeHtml(fish.name)}»
        </div>
        <div style="font-size:12px;color:var(--text);display:flex;flex-direction:column;gap:5px;">
          ${knotItems.map(k => `<div>• ${k}</div>`).join('')}
        </div>
      </div>
    </div>
  `;
  openModal(`Монтажи и узлы: ${fish.name}`, html);
}

let _recastTimerInterval = null;
let _recastTimerTargetTs = 0;
export function playCarpRecastChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch (e) {}
}
export function startCarpRecastTimer(minutes, container) {
  const mins = Math.max(1, parseInt(minutes, 10) || 15);
  _recastTimerTargetTs = Date.now() + mins * 60000;
  if (_recastTimerInterval) clearInterval(_recastTimerInterval);
  const updateDisp = () => {
    const remSec = Math.max(0, Math.ceil((_recastTimerTargetTs - Date.now()) / 1000));
    const disp = typeof document !== 'undefined' ? document.getElementById('fcRecastTimerDisplay') : null;
    if (disp) {
      if (remSec > 0) {
        const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
        const ss = String(remSec % 60).padStart(2, '0');
        disp.textContent = `${mm}:${ss}`;
        disp.className = 'pill pill-good';
      } else {
        disp.textContent = '00:00!';
        disp.className = 'pill pill-warn';
      }
    }
    if (remSec <= 0) {
      clearInterval(_recastTimerInterval);
      _recastTimerInterval = null;
      _recastTimerTargetTs = 0;
      playCarpRecastChime();
      const clip = store.getState().userProfile?.carpClipMeters || 42;
      showToast(` Время перезаброса снасти / докорма свима (клипса ${clip} м)!`, 'good');
    }
  };
  updateDisp();
  _recastTimerInterval = setInterval(updateDisp, 1000);
  showToast(` Таймер перезаброса запущен на ${mins} мин.`, 'good');
}
export function stopCarpRecastTimer() {
  if (_recastTimerInterval) clearInterval(_recastTimerInterval);
  _recastTimerInterval = null;
  _recastTimerTargetTs = 0;
  const disp = typeof document !== 'undefined' ? document.getElementById('fcRecastTimerDisplay') : null;
  if (disp) {
    disp.textContent = 'Выкл';
    disp.className = 'pill pill-neutral';
  }
  showToast('Таймер перезаброса остановлен', 'info');
}
export function buildSpecializedTacticalHtml(fish, s, day, waterTemp, iceState) {
  const savedClip = Number(s.userProfile?.carpClipMeters || 42);
  const savedBottom = s.userProfile?.carpBottomType || 'Ракушечник / Русловая бровка';
  const timerLeftSec = _recastTimerTargetTs > Date.now() ? Math.ceil((_recastTimerTargetTs - Date.now()) / 1000) : 0;
  const timerMm = String(Math.floor(timerLeftSec / 60)).padStart(2, '0');
  const timerSs = String(timerLeftSec % 60).padStart(2, '0');
  return `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="bento-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:9px;">
        <div style="width:100%;display:flex;flex-direction:column;gap:4px;">
          <div style="font-size:14px;font-weight:800;width:100%;">Карта свима и клипса</div>
          <div style="font-size:12px;color:var(--accent);font-weight:800;">Клипса: <b id="fcCarpClipBadgeVal">${savedClip} м</b> • Глубина ${s.depth.toFixed(1)} м • ${escapeHtml(savedBottom)}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label for="fcCarpClipInput" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:3px;">Дистанция / Клипса (м):</label>
            <input type="number" id="fcCarpClipInput" class="input" min="5" max="220" step="1" value="${savedClip}" style="width:100%;min-height:44px;font-weight:800;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:3px;">Рабочая глубина (м):</label>
            <input type="text" class="input" value="${s.depth.toFixed(1)}" readonly style="width:100%;min-height:44px;font-weight:800;opacity:0.85;">
          </div>
        </div>
        <div>
          <label for="fcCarpBottomSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:3px;">Характер рельефа и дна:</label>
          <select id="fcCarpBottomSelect" class="form-select" style="width:100%;min-height:44px;">
            ${['Ракушечник / Русловая бровка', 'Выход из ила на твёрдое плато', 'Русловой свал / Яма', 'Граница камыша / Коряжник'].map(opt => `<option value="${opt}" ${opt === savedBottom ? 'selected' : ''}>${opt}</option>`).join('')}
          </select>
        </div>
        <button type="button" class="pill-btn" id="fcSaveCarpSwimBtn" style="width:100%;min-height:44px;font-weight:800;font-size:12.5px;">Запомнить свим и привязать к точке</button>
      </div>

      <div class="bento-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:9px;">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:14px;font-weight:800;">Таймер перезаброса / проверки</span>
          <span id="fcRecastTimerDisplay" class="pill ${timerLeftSec > 0 ? 'pill-good' : 'pill-neutral'}" style="font-family:var(--font-mono);font-size:13.5px;font-weight:900;">${timerLeftSec > 0 ? `${timerMm}:${timerSs}` : '15:00'}</span>
        </div>
        <div class="seg-bar" style="display:grid;grid-template-columns:repeat(4,1fr);">
          <button type="button" class="seg-btn" data-recast-timer-min="10">10 мин</button>
          <button type="button" class="seg-btn active" data-recast-timer-min="15">15 мин</button>
          <button type="button" class="seg-btn" data-recast-timer-min="45">45 мин</button>
          <button type="button" class="seg-btn" data-recast-timer-min="120">2 ч</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="pill-btn" data-recast-timer-min="15" style="min-height:44px;font-weight:800;color:var(--good);border-color:var(--good);">Старт таймера</button>
          <button type="button" class="pill-btn" id="fcStopRecastTimerBtn" style="min-height:44px;font-weight:800;">Сброс</button>
        </div>
      </div>
    </div>
  `;
}
