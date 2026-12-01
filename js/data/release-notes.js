/**
 * @file release-notes.js
 * @description Реестр релизов и ревизий Клёв ПРО 2.0 (v2.9.2 r268), дифференциальный чейнджлог и тексты рассылки обновлений.
 * Все пользовательские тексты содержат только важные пользовательские дополнения/функции и одну краткую строку об исправлении ошибок.
 */

export const DEFAULT_APK_GITHUB_URL = 'https://raw.githubusercontent.com/antonythor/klev-pro/main/apk/klev-pro-latest.apk';

export const FALLBACK_APK_URLS = [
  'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro-v2.9.2.apk',
  'https://klevpro.ru/apk/klev-pro-v2.9.2.apk'
];

export const BROADCAST_TEXT_SINCE_250 = [
  'Вышло обновление приложения Клёв ПРО 2.0 (версия v2.9.2 r268).',
  '',
  'Главные дополнения и новые функции начиная с версии 2.5.0:',
  '1. Карта и навигация на водоёме: построение водных маршрутов для лодки с обходом островов и учётом фарватера, зимние маршруты для снегохода по льду и зимникам, запись трека и возврат по маршруту с голосовыми подсказками.',
  '2. Офлайн-карты для работы без связи: скачивание участков спутниковой карты и схемы в память телефона, быстрый переключатель офлайн-режима и управление сохранёнными квадратами.',
  '3. Полная база водоёмов и рыб России: все 89 регионов РФ (более 2000 населённых пунктов, 1499 водоёмов и 115 видов рыб с региональными народными названиями и приоритетом выбранных видов).',
  '4. Точный прогноз клёва и ледовой обстановки: расчёт клёва на 10 дней вперёд и архив погоды за 5 дней с учётом данных метеостанций, толщины льда, прогрева или остывания воды и сезонных приманок.',
  '5. Определитель рыбы по фото и Журнал уловов: распознавание вида, примерной длины и веса рыбы по снимку, сохранение уловов с фотографиями и экспорт резервной копии профиля.',
  '6. Рыболовный Круг, чаты и безопасность: обмен рабочими точками, слипами и стоянками на карте, региональные чаты и закрытые группы экипажей, подача сигнала SOS и автономные инструменты выживания.',
  '',
  'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.',
  '',
  `Скачать актуальный установочный файл APK (v2.9.2 r268): ${DEFAULT_APK_GITHUB_URL}`
].join('\n');

export const BROADCAST_TEXT_SINCE_280 = [
  'Вышло обновление приложения Клёв ПРО 2.0 (версия v2.9.2 r268).',
  '',
  'Новые функции и дополнения начиная с версии 2.8.0:',
  '1. Водная и зимняя маршрутизация: автоматическое построение маршрутов для лодки по руслу и фарватеру в обход островов и берегов, а также зимних маршрутов для снегохода.',
  '2. Расширенная база регионов и водоёмов РФ: добавлены новые города, рыболовные посёлки и водоёмы во всех 89 регионах России, уточнены местные названия рыб и учёт реального состава рыбы в малых реках и озёрах.',
  '3. Удобное управление офлайн-картами и точками: быстрый переключатель офлайн-слоя на панели карты, фильтрация точек по категориям и фоновая досылка отчётов при появлении связи.',
  '4. Единый расчёт прогноза и персональные обновления: синхронизированы проценты прогноза клёва по видам рыб и снастям, добавлено персональное окно списка изменений при выходе новых ревизий.',
  '',
  'Исправлены ошибки в работе карты, компаса, журнала уловов и синхронизации прогноза.',
  '',
  `Скачать актуальный установочный файл APK (v2.9.2 r268): ${DEFAULT_APK_GITHUB_URL}`
].join('\n');

export const RELEASE_NOTES_HISTORY = [
  {
    version: '2.9.2',
    revision: 'r268',
    buildNumber: 268,
    versionCode: 293268,
    date: '2026-12-01',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r268)',
    changes: [
      'Добавлены кнопки быстрой жалобы на публикацию и блокировки нежелательных авторов в чатах и точках Круга.',
      'Улучшена работа разрешений фоновой геолокации при записи маршрута и голосовом ведении на водоёме.',
      'Добавлена поддержка обновления приложения через магазин RuStore и постоянная страница политики конфиденциальности.',
      'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r267',
    buildNumber: 267,
    versionCode: 293267,
    date: '2026-12-01',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r267)',
    changes: [
      'Персональный список изменений: приложение показывает только те новые функции, которые вышли после вашей установленной версии и ревизии.',
      'Прямое получение обновлений: добавлена поддержка уведомлений о выходе новой сборки с быстрой загрузкой установочного файла APK.',
      'Повышена точность построения маршрутов на карте в северных и арктических регионах, добавлена индикация статуса сигнала спутников при навигации.',
      'Оптимизировано сохранение журнала уловов с фотографиями в памяти устройства без переполнения хранилища.',
      'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r266',
    buildNumber: 266,
    versionCode: 293266,
    date: '2026-11-30',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r266)',
    changes: [
      'Точный подбор видов рыб по типу водоёма: для малых рек, тундровых озёр, крупных рек и водохранилищ отображаются только реально обитающие в них виды рыб.',
      'Единый расчёт прогноза клёва: синхронизированы показатели клёва по всем видам рыб, часам и лучшим снастям на 10 дней вперёд.',
      'Упрощена верхняя панель управления на карте: убраны дублирующиеся кнопки, улучшена плавность отклика кнопок и карточек.',
      'Исправлены ошибки в работе прогноза клёва, списка водоёмов и кнопок карты.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r265',
    buildNumber: 265,
    versionCode: 293265,
    date: '2026-11-29',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r265)',
    changes: [
      'Доработан мобильный интерфейс для удобного управления одной рукой, увеличены зоны нажатия кнопок и шрифты в карточках.',
      'Добавлен приоритетный вывод любимых видов рыб из настроек рыбака и избранного.',
      'Уточнены региональные народные названия для всех 115 видов рыб России.',
      'Исправлены ошибки в работе мобильного меню и отображения карточек рыб.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r263',
    buildNumber: 263,
    versionCode: 293263,
    date: '2026-11-27',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r263)',
    changes: [
      'Умное хранение офлайн-карт: часто используемые участки водоёмов открываются быстрее, а старые неиспользуемые квадраты автоматически освобождают память без потери точек и маршрутов.',
      'Фоновая досылка точек и отчётов Круга: точки и отчёты, созданные на водоёме без связи, сохраняются в очереди и автоматически отправляются при появлении интернета.',
      'Расширен справочник городов, рыболовных посёлков и водоёмов по всем 89 регионам России.',
      'Исправлены ошибки в работе офлайн-карт и синхронизации точек Круга.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r260',
    buildNumber: 260,
    versionCode: 293260,
    date: '2026-11-25',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r260)',
    changes: [
      'Водная маршрутизация для лодки: построение маршрута по воде с автоматическим обходом островов, кос и береговой линии и приоритетом фарватера.',
      'Панель управления офлайн-картами: добавлен быстрый тумблер включения сохранённого слоя карты и переход к списку загруженных участков.',
      'Фильтрация точек на карте: синхронизированы фильтры категорий точек (клёв, слипы, стоянки, коряги, опасности, магазины) со списком.',
      'Исправлены ошибки в работе построения водных маршрутов и фильтрации точек.'
    ]
  },
  {
    version: '2.9.2',
    revision: 'r257',
    buildNumber: 257,
    versionCode: 293257,
    date: '2026-11-23',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r257)',
    changes: [
      'Голосовое сопровождение на маршруте: добавлены раздельные переключатели голосовых подсказок при включённом экране и в фоновом режиме.',
      'Контроль ледовой и дорожной обстановки: учёт данных гидрологического обзора, толщины льда и предупреждений о гололедице на подъездах к водоёму.',
      'Улучшена работа компаса и отображения направления движения на карте.',
      'Исправлены ошибки в работе голосовых подсказок и записи GPS-трека.'
    ]
  },
  {
    version: '2.9.1',
    revision: 'r250',
    buildNumber: 250,
    versionCode: 291250,
    date: '2026-11-19',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.1 r250)',
    changes: [
      'Обновлённый дизайн карточек и нижней панели навигации для смартфонов и планшетов.',
      'Добавлен быстрый просмотр фотографий уловов на весь экран с возможностью сохранения снимка в галерею устройства.',
      'Улучшено распознавание рыбы по фото с автоматическим расчётом примерного веса по длине.',
      'Исправлены ошибки в работе журнала уловов, фотосканера и региональных чатов.'
    ]
  },
  {
    version: '2.9.0',
    revision: 'r240',
    buildNumber: 240,
    versionCode: 290240,
    date: '2026-11-15',
    title: 'Обновление Клёв ПРО 2.0 (v2.9.0 r240)',
    changes: [
      'Защита пользовательских данных в приложении: точки на карте, журнал уловов, маршруты и профиль сохраняются в защищённой памяти устройства и не удаляются при очистке кэша.',
      'Единый постоянный Рыболовный ID по логину и паролю на всех устройствах.',
      'Зимние и сухопутные маршруты для снегохода, автомобиля и пеших переходов с возвратом по записанному следу.',
      'Исправлены ошибки в работе авторизации, синхронизации профиля и сохранения маршрутов.'
    ]
  }
];

/**
 * Определяет числовой номер сборки (buildNumber) для старых и текущих версий приложения.
 * Маппинг для старых версий без явного buildNumber:
 * 2.5.x -> 220
 * 2.6.x / 2.7.x -> 225
 * 2.8.0..2.8.2 -> 226
 * 2.8.3 -> 230
 * 2.9.0 -> 240
 * 2.9.1 -> 241
 */
export function resolveLegacyBuildNumber(versionStr = '', revisionOrBuild = null) {
  if (typeof revisionOrBuild === 'number' && Number.isFinite(revisionOrBuild) && revisionOrBuild > 0) {
    return revisionOrBuild > 100000 ? (revisionOrBuild % 1000) : Math.floor(revisionOrBuild);
  }
  if (revisionOrBuild && typeof revisionOrBuild === 'object') {
    const objBuild = Number(revisionOrBuild.buildNumber);
    if (Number.isFinite(objBuild) && objBuild > 0) {
      return objBuild > 100000 ? (objBuild % 1000) : Math.floor(objBuild);
    }
    const objRevStr = String(revisionOrBuild.revision || revisionOrBuild.buildRevision || revisionOrBuild.version || '');
    const mObj = objRevStr.match(/r(\d+)/i);
    if (mObj && mObj[1]) {
      const parsed = parseInt(mObj[1], 10);
      if (parsed > 0) return parsed;
    }
    if (Number.isFinite(Number(revisionOrBuild.versionCode)) && Number(revisionOrBuild.versionCode) > 100000) {
      return Number(revisionOrBuild.versionCode) % 1000;
    }
  }
  if (typeof revisionOrBuild === 'string' && revisionOrBuild.trim()) {
    const s = revisionOrBuild.trim();
    const m = s.match(/r(\d+)/i);
    if (m && m[1]) {
      const parsed = parseInt(m[1], 10);
      if (parsed > 0) return parsed;
    }
    if (/^\d+$/.test(s)) {
      const num = parseInt(s, 10);
      if (num > 0) return num > 100000 ? (num % 1000) : num;
    }
  }

  const verRaw = String(
    (versionStr && typeof versionStr === 'object')
      ? (versionStr.version || versionStr.appVersion || '')
      : (versionStr || '')
  ).trim();

  const revInVer = verRaw.match(/r(\d+)/i);
  if (revInVer && revInVer[1]) {
    const parsed = parseInt(revInVer[1], 10);
    if (parsed > 0) return parsed;
  }

  const cleanVer = verRaw.replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
  if (!cleanVer) return 0;

  if (/^2\.5(\.|$)/.test(cleanVer)) return 220;
  if (/^2\.[67](\.|$)/.test(cleanVer)) return 225;
  if (/^2\.8\.[012](\.|$)/.test(cleanVer) || cleanVer === '2.8') return 226;
  if (/^2\.8\.3(\.|$)/.test(cleanVer)) return 230;
  if (/^2\.8\.[4-9](\.|$)/.test(cleanVer)) return 235;
  if (/^2\.9\.0(\.|$)/.test(cleanVer)) return 240;
  if (/^2\.9\.1(\.|$)/.test(cleanVer)) return 241;
  if (/^2\.9\.2(\.|$)/.test(cleanVer)) return 266;
  if (/^2\.[0-4](\.|$)/.test(cleanVer) || /^1\./.test(cleanVer)) return 210;

  return 0;
}

/**
 * Формирует дифференциальный список изменений для пользователя:
 * включает строго только те релизы и функции, которые вышли ПОСЛЕ установленной у пользователя версии/ревизии.
 */
export function getDifferentialReleaseNotes(installedVersion = '', installedBuildOrRev = null, customReleases = null) {
  const catalog = (Array.isArray(customReleases) && customReleases.length > 0 ? customReleases : RELEASE_NOTES_HISTORY)
    .slice()
    .sort((a, b) => (Number(b.buildNumber) || 0) - (Number(a.buildNumber) || 0));

  const latestRelease = catalog[0] || RELEASE_NOTES_HISTORY[0];
  const latestBuild = Number(latestRelease?.buildNumber) || 268;
  const installedBuild = resolveLegacyBuildNumber(installedVersion, installedBuildOrRev);

  const isOutdated = installedBuild > 0 ? (installedBuild < latestBuild) : true;
  let mode = 'up_to_date';
  let summaryText = '';

  if (installedBuild <= 0 || installedBuild <= 225) {
    mode = 'since250';
    summaryText = BROADCAST_TEXT_SINCE_250;
  } else if (installedBuild < 240) {
    mode = 'since280';
    summaryText = BROADCAST_TEXT_SINCE_280;
  } else if (installedBuild < latestBuild) {
    mode = 'differential';
  } else {
    mode = 'up_to_date';
  }

  const newerReleases = installedBuild > 0
    ? catalog.filter(r => (Number(r.buildNumber) || 0) > installedBuild)
    : catalog.slice();

  const effectiveReleases = newerReleases.length > 0 ? newerReleases : [latestRelease];

  const featureItems = [];
  let bugfixLine = '';

  for (const rel of effectiveReleases) {
    const chList = Array.isArray(rel?.changes) ? rel.changes : [];
    for (const rawLine of chList) {
      const line = String(rawLine || '').trim();
      if (!line) continue;
      if (/^Исправлены ошибки в работе/i.test(line)) {
        if (!bugfixLine) bugfixLine = line;
      } else if (!featureItems.includes(line)) {
        featureItems.push(line);
      }
    }
  }

  if (!bugfixLine) {
    bugfixLine = 'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.';
  }

  const flatChanges = [...featureItems, bugfixLine];

  if (mode === 'differential' || mode === 'up_to_date') {
    summaryText = [
      `Обновление Клёв ПРО 2.0 (v${latestRelease.version} ${latestRelease.revision}):`,
      ...flatChanges.map((item, idx) => `${idx + 1}. ${item}`),
      `Скачать APK: ${DEFAULT_APK_GITHUB_URL}`
    ].join('\n');
  }

  return {
    isOutdated,
    installedBuild,
    latestBuild,
    latestVersion: latestRelease?.version || '2.9.2',
    latestRevision: latestRelease?.revision || `r${latestBuild}`,
    mode,
    summaryText,
    releases: effectiveReleases,
    flatChanges
  };
}
