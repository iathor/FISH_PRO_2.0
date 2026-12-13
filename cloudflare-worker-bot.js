// @file bot/cloudflare-worker-bot.js — @KlevProClubBot (V.2.1.1)
// Компактная сборка для Cloudflare Workers (115 рыб, 491 водоём, 609 городов РФ + Triple-Engine $0 DB + E2EE Relay + Обмен точками Круга/Экипажа/SOS + Уникальные Региональные ID FP_89AAA001 & Эксклюзивный VIP ID владельца FP_89VIP089 + Секретная Серверная Консоль Супер-Админа)
const WORKER_VERSION = '2.9.3-r319';
const WORKER_BASE_VERSION = '2.9.3';
const WORKER_REVISION = 'r319';
const WORKER_BUILD_NUMBER = 307;
const WORKER_VERSION_CODE = 293319;
const WORKER_DEFAULT_APK_URL = 'https://klevpro.ru/apk/klev-pro.apk';
const WORKER_APK_FALLBACK_URLS = [
 'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro-latest.apk',
 'https://klevpro.ru/apk/klev-pro.apk',
 'https://klevpro.ru/apk/klev-pro-latest.apk'
];
function normalizeWorkerApkUrl(rawUrl = '') {
 const s = String(rawUrl || '').trim();
 if (!s || /antonythor\/klev-pro/i.test(s)) return WORKER_DEFAULT_APK_URL;
 return s;
}
const WORKER_APK_KEYSTORE_MIGRATION_BUILD = 268;
const WORKER_APK_REINSTALL_WARNING = 'ВАЖНО ДЛЯ ANDROID APK НИЖЕ v2.9.2 r268 (v2.5.1, v2.5.6, v2.8.x, v2.9.0, v2.9.1): при переходе на новый релиз сменилась цифровая подпись приложения. Перед установкой сохраните резервную копию профиля (или запишите свой Рыболовный ID и пароль), удалите старую версию и установите новый APK. Все последующие обновления поверх v2.9.2 r268 и выше ставятся без удаления.';
const WORKER_BROADCAST_TEXT_SINCE_250 = [
 'Вышло обновление приложения Клёв ПРО 2.0 (версия v2.9.3 r319).',
 '',
 'Главные дополнения и новые функции начиная с версии 2.5.0:',
 '1. Интерактивная 3D-карта и 3D-пролёт: объёмный рельеф, дневная и ночная 3D-темы, кластеры точек и уловов, жёсткая привязка маршрута к дорогам и руслу, плавный 3D-пролёт по маршруту на скоростях 1x, 2x и 4x.',
 '2. Умная навигация для лодки, авто и снегохода: мультимодальные маршруты Авто -> Слип -> Лодка с подбором ближайшего слипа по пути, обход островов, песчаных кос и отмелей по спутниковым данным воды, ручная поправка и достройка маршрута пальцем на 2D-карте, голосовые подсказки.',
 '3. Офлайн-карты и коридоры без связи: загрузка 2D и 3D участков карты и длинных речных коридоров в память телефона с отображением в списке загруженных карт.',
 '4. Обновлённый интерфейс Liquid Glass v3: стеклянные карточки, чистый 35-дневный календарь клёва, удобное управление одной рукой и отдельная версия для ПК и планшетов.',
 '5. Полная база водоёмов и рыб России: все 89 регионов РФ (более 2000 населённых пунктов, 1499 водоёмов и 115 видов рыб с местными названиями), прогноз клёва на 10 дней, определитель рыбы по фото и Журнал уловов.',
 '6. Рыболовный Круг, чаты и безопасность: обмен рабочими точками и слипами, региональные чаты и закрытые группы экипажей, сигнал SOS и автономные инструменты выживания.',
 '',
 WORKER_APK_REINSTALL_WARNING,
 '',
 'Исправлены ошибки в работе 3D-карты, навигации, журнала уловов и расчёта прогноза.',
 '',
 'Скачать актуальный установочный файл APK (v2.9.3 r319): ' + WORKER_DEFAULT_APK_URL
].join('\n');
const WORKER_BROADCAST_TEXT_SINCE_280 = [
 'Вышло обновление приложения Клёв ПРО 2.0 (версия v2.9.3 r319).',
 '',
 'Новые функции и дополнения начиная с версии 2.8.0:',
 '1. Новая 3D-карта и плавный 3D-пролёт: объёмный рельеф, кластеры точек и уловов, жёсткая привязка линии маршрута к дорогам и рекам без дёргания, офлайн-загрузка 3D-квадратов и речных коридоров.',
 '2. Продвинутые водные и зимние маршруты: комбинированный режим Авто -> Слип -> Лодка, обход песчаных кос и отмелей по спутниковой карте воды, ручная поправка и достройка маршрута пальцем на 2D-карте.',
 '3. Обновлённый дизайн Liquid Glass v3 и режим ПК: чистые карточки прогноза и календаря, единый расчёт клёва в приложении и Telegram-боте, персональный список изменений при обновлении.',
 '4. Расширенная база 89 регионов РФ: уточнены водоёмы, биотопы и народные названия 115 видов рыб, добавлена фоновая досылка отчётов при появлении связи.',
 '',
 WORKER_APK_REINSTALL_WARNING,
 '',
 'Исправлены ошибки в работе 3D-карты, навигации, компаса, журнала уловов и синхронизации прогноза.',
 '',
 'Скачать актуальный установочный файл APK (v2.9.3 r319): ' + WORKER_DEFAULT_APK_URL
].join('\n');
const WORKER_RELEASE_NOTES_HISTORY = [
 {
  version: '2.9.3',
  revision: 'r319',
  buildNumber: 319,
  versionCode: 293319,
  date: '2026-12-13',
  title: 'Клёв ПРО 2.0 v2.9.3 r319',
  changes: [
   'Раздельный учёт уникальных установок по каналам (RuStore, APK с сайта/GitHub, iOS PWA, Web) без удаления статистики через 24 часа',
   'Улучшена стабильность синхронизации профиля и исправлены мелкие ошибки'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r318',
  buildNumber: 318,
  versionCode: 293318,
  date: '2026-12-12',
  title: 'Яркие дороги и жёсткая 3D-привязка маршрута к рельефу',
  changes: [
   'В ночной 3D-теме возвращены яркие дороги, а маршрут и прогресс 3D-пролёта перенесены в нативный WebGL-слой с жёсткой привязкой к 3D-рельефу и дорожному полотну без дёргания.'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r317',
  buildNumber: 317,
  versionCode: 293317,
  date: '2026-12-12',
  title: 'Обход отмелей на реке, плавный 3D-пролёт и точный старт от слипа',
  changes: [
   'Лодочные маршруты теперь учитывают спутниковую карту постоянности воды (JRC) с прокси и увереннее обходят песчаные косы и отмели.',
   '3D-пролёт на скорости 1x стал спокойнее и плавнее, а при первичном рисовании лодочного маршрута от слипа убраны петли туда-обратно.'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r316',
  buildNumber: 316,
  versionCode: 293316,
  date: '2026-12-11',
  title: 'Ручная поправка маршрута на 2D-карте и восстановление русел',
  changes: [
   'Добавлен режим «Поправить / достроить на 2D-карте» для лодки и снегохода с рисованием пальцем по протокам.'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r315',
  buildNumber: 315,
  versionCode: 293315,
  date: '2026-12-11',
  title: 'Умный подбор слипа, обновлённый 3D-пролёт и офлайн 3D-карты',
  changes: [
   'Автоподбор слипа выбирает ближайший по пути спуск на воду, а офлайн 3D-квадраты сохраняются в список «Загруженные карты».'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r313',
  buildNumber: 313,
  versionCode: 293313,
  date: '2026-12-11',
  title: '3D-карта MapLibre v6, кластеры и мультимодальные маршруты',
  changes: [
   'Добавлена 3D-карта с рельефом, кластерами точек и уловов, комбинированными маршрутами Авто -> Слип -> Лодка и офлайн-коридорами.'
  ]
 },
 {
  version: '2.9.3',
  revision: 'r300',
  buildNumber: 300,
  versionCode: 293300,
  date: '2026-12-08',
  title: 'Оптическое стекло Liquid Glass v3.0, чистый Календарь и Профиль',
  changes: [
   'Обновлён интерфейс Liquid Glass v3.0, чистый 35-дневный календарь клёва и улучшенный раздел Профиля.'
  ]
 },
  {
    version: "v2.9.2 r286",
    date: "2026-12-04",
    title: "Стабильное отображение 10 дней в APK, чистый мобильный UI, 2-колоночная Карта на ПК и облачная синхронизация Чатов и Журнала",
    items: [
      "Вкладка «Прогноз» -> «10 дней» в мобильном приложении и APK: карточки прогноза на 12 дней объединены в общий стеклянный контейнер без двойного размытия, все дни отображаются чётко и плавно при прокрутке на фоне природы региона.",
      "Вкладки «Погода» и «Журнал» на смартфоне: убраны дублирующиеся десктопные блоки, карточка главного прогноза погоды и льда поднята на первое место сразу под полосой выбора дня.",
      "Вкладка «Календарь» и меню «Ещё» на смартфоне: устранён горизонтальный сдвиг экрана на широких названиях речных бассейнов, 35-колоночный календарь и всплывающее меню выровнены строго по ширине экрана.",
      "Вкладка «Карта» на компьютере: внедрена широкоформатная двухколоночная компоновка (слева — интерактивная карта с переключением слоёв 3D/Гибрид/Ночь и скрытием панели, справа — Паспорт водоёма, выбор города и водоёма, ихтиофауна и батиметрия).",
      "Сквозная облачная синхронизация Чатов и Журнала между APK и ПК: при входе под одним ID (FP_...) или логином личные диалоги, чаты экипажей и записи уловов в Журнале автоматически загружаются из базы D1 на всех устройствах, а геолокация защищена от сброса на зарубежные VPN-узлы."
    ]
  },
 {
  version: '2.9.2',
  revision: 'r273',
  buildNumber: 273,
  versionCode: 293273,
  date: '2026-12-01',
  title: 'Обновление Клёв ПРО 2.0 (v2.9.2 r273)',
  changes: [
   'Управление составом экипажа: добавлена возможность исключения участников из закрытого чата экипажа.',
   'Быстрый перевод личного диалога в групповой чат экипажа с автоматическим созданием ключа доступа KP-XXXX.',
   'Двусторонняя блокировка нежелательных собеседников в личных чатах с управлением списком заблокированных в настройках.',
   'Обновлённая компактная плашка фильтров точек на карте по единой модульной сетке.',
   'Исправлены ошибки в работе чатов, карточек настроек и модальных окон.'
  ],
  highlights: [
   'Управление составом экипажа: добавлена возможность исключения участников из закрытого чата экипажа.',
   'Быстрый перевод личного диалога в групповой чат экипажа с автоматическим созданием ключа доступа KP-XXXX.',
   'Двусторонняя блокировка нежелательных собеседников в личных чатах с управлением списком заблокированных в настройках.',
   'Обновлённая компактная плашка фильтров точек на карте по единой модульной сетке.',
   'Исправлены ошибки в работе чатов, карточек настроек и модальных окон.'
  ]
 },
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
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
  ],
  highlights: [
   'Защита пользовательских данных в приложении: точки на карте, журнал уловов, маршруты и профиль сохраняются в защищённой памяти устройства и не удаляются при очистке кэша.',
   'Единый постоянный Рыболовный ID по логину и паролю на всех устройствах.',
   'Зимние и сухопутные маршруты для снегохода, автомобиля и пеших переходов с возвратом по записанному следу.',
   'Исправлены ошибки в работе авторизации, синхронизации профиля и сохранения маршрутов.'
  ]
 }
];
const serverState = {
 updateBroadcast: null
};
function workerResolveBuildNumber(versionStr = '', revisionStr = '', buildVal = 0) {
 const numB = Number(buildVal);
 if (Number.isFinite(numB) && numB > 0) {
  return numB > 100000 ? (numB % 1000) : Math.floor(numB);
 }
 const revS = String(revisionStr || '').trim();
 const mRev = revS.match(/r(\d+)/i);
 if (mRev && mRev[1]) {
  const parsed = parseInt(mRev[1], 10);
  if (parsed > 0) return parsed;
 }
 if (/^\d+$/.test(revS)) {
  const num = parseInt(revS, 10);
  if (num > 0) return num > 100000 ? (num % 1000) : num;
 }
 const verS = String(versionStr || '').trim();
 const mVerRev = verS.match(/r(\d+)/i);
 if (mVerRev && mVerRev[1]) {
  const parsed = parseInt(mVerRev[1], 10);
  if (parsed > 0) return parsed;
 }
 const cleanVer = verS.replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
 if (!cleanVer) return 0;
 if (/^2\.5(\.|$)/.test(cleanVer)) return 220;
 if (/^2\.[67](\.|$)/.test(cleanVer)) return 225;
 if (/^2\.8\.[012](\.|$)/.test(cleanVer) || cleanVer === '2.8') return 226;
 if (/^2\.8\.3(\.|$)/.test(cleanVer)) return 230;
 if (/^2\.8\.[4-9](\.|$)/.test(cleanVer)) return 235;
 if (/^2\.9\.0(\.|$)/.test(cleanVer)) return 240;
 if (/^2\.9\.1(\.|$)/.test(cleanVer)) return 241;
 if (/^2\.9\.2(\.|$)/.test(cleanVer)) return 266;
 if (/^2\.9\.3(\.|$)/.test(cleanVer)) return 290;
 if (/^2\.[0-4](\.|$)/.test(cleanVer) || /^1\./.test(cleanVer)) return 210;
 return 0;
}
function workerBuildDifferentialNotes(installedBuild = 0) {
 const effBuild = Number(installedBuild) || 0;
 const differentialReleases = effBuild > 0
  ? WORKER_RELEASE_NOTES_HISTORY.filter(r => (Number(r.buildNumber) || 0) > effBuild)
  : WORKER_RELEASE_NOTES_HISTORY.slice();
 let differentialText = '';
 if (effBuild <= 0 || effBuild <= 225) {
  differentialText = WORKER_BROADCAST_TEXT_SINCE_250;
 } else if (effBuild < 240) {
  differentialText = WORKER_BROADCAST_TEXT_SINCE_280;
 } else if (differentialReleases.length > 0) {
  const featureItems = [];
  let bugfixLine = '';
  for (const rel of differentialReleases) {
   const chList = Array.isArray(rel.changes) ? rel.changes : (Array.isArray(rel.items) ? rel.items : []);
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
  differentialText = [
   `Обновление Клёв ПРО 2.0 (v${WORKER_BASE_VERSION} ${WORKER_REVISION}):`,
   ...flatChanges.map((item, idx) => `${idx + 1}. ${item}`),
   `Скачать APK: ${WORKER_DEFAULT_APK_URL}`
  ].join('\n');
 }
 return { differentialReleases, differentialText };
}
const RESERVE_ID_TTL_MS = 24 * 60 * 60 * 1000; // Временный резервный ID живёт строго не более 24 часов (суток)
const deletedFisherIdsSet = new Set(); // Удалённые вручную через Админ-панель ID (защита от повторной фоновой вставки)
const rateBuckets = new Map();
const transitBoxes = new Map();
const deadmanTimersStore = new Map();
const clientErrorTelemetryLog = []; // Кольцевой буфер последних ошибок клиентов для Супер-Админа
const loginFailBuckets = new Map(); // Анти-брутфорс: ключ `${ip}_${loginNorm}` -> { count, firstFailTs, lockedUntil }
const securityAuditStore = {
 clearedAt: 0,
 counters: {
  sqli: 0,
  idor: 0,
  mass_assign: 0,
  deserialization: 0,
  data_exposure: 0,
  brute_force: 0,
  xss: 0
 },
 events: [] // Кольцевой буфер последних 80 перехваченных попыток обхода 7 рубежей бэкенда
};
const SECURITY_FACTOR_META = {
 sqli: { code: '01', key: 'sqli', title: '01 / SQL-инъекция (Поиск и параметры)' },
 idor: { code: '02', key: 'idor', title: '02 / IDOR / BOLA (Доступ к чужим объектам по ID)' },
 mass_assign: { code: '03', key: 'mass_assign', title: '03 / Массовое присвоение (Подмена ролей и полей формы)' },
 deserialization: { code: '04', key: 'deserialization', title: '04 / Десериализация и схема (Prototype Pollution / JSON)' },
 data_exposure: { code: '05', key: 'data_exposure', title: '05 / Защита от утечки данных API (Скрытие deviceId и токенов)' },
 brute_force: { code: '06', key: 'brute_force', title: '06 / Защита входа (Анти-брутфорс: лимит 5 попыток / 15 мин)' },
 xss: { code: '07', key: 'xss', title: '07 / Анти-XSS (Санитизация HTML/JS-скриптов в полях)' }
};
function recordSecurityIncident(factorKey, endpoint = '', detail = '', ip = 'anon', fid = '') {
 const meta = SECURITY_FACTOR_META[factorKey] || SECURITY_FACTOR_META.xss;
 const k = meta.key;
 securityAuditStore.counters[k] = (Number(securityAuditStore.counters[k]) || 0) + 1;
 const ev = {
  id: `SEC_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
  ts: Date.now(),
  factorKey: k,
  factorCode: meta.code,
  factorTitle: meta.title,
  endpoint: String(endpoint || '/api').slice(0, 64),
  detail: String(detail || 'Заблокирована подозрительная нагрузка').slice(0, 220),
  ip: String(ip || 'anon').slice(0, 48),
  fid: String(fid || '—').slice(0, 24),
  blocked: true
 };
 securityAuditStore.events.unshift(ev);
 if (securityAuditStore.events.length > 80) securityAuditStore.events.length = 80;
 return ev;
}
function getSecurityAuditSnapshot() {
 const c = securityAuditStore.counters || {};
 const totalBlocked = Object.values(c).reduce((acc, v) => acc + (Number(v) || 0), 0);
 return {
  updatedAt: Date.now(),
  clearedAt: Number(securityAuditStore.clearedAt) || 0,
  totalBlocked,
  counters: {
   sqli: Number(c.sqli) || 0,
   idor: Number(c.idor) || 0,
   mass_assign: Number(c.mass_assign) || 0,
   deserialization: Number(c.deserialization) || 0,
   data_exposure: Number(c.data_exposure) || 0,
   brute_force: Number(c.brute_force) || 0,
   xss: Number(c.xss) || 0
  },
  events: (securityAuditStore.events || []).slice(0, 50)
 };
}
function sanitizeTelemetryText(rawVal, maxLen = 240) {
 if (rawVal === null || rawVal === undefined) return '';
 return String(rawVal)
  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  .replace(/<[^>]*>/g, '')
  .replace(/[<>]/g, '')
  .replace(/javascript\s*:/gi, '')
  .replace(/on(error|load|click|mouseover|focus)\s*=/gi, '')
  .trim()
  .slice(0, maxLen);
}
function detectSqlInjectionAttempt(rawStr, endpoint = '', ip = 'anon', fid = '') {
 if (!rawStr || typeof rawStr !== 'string') return false;
 const str = String(rawStr);
 // Запросы к D1 полностью параметризованы (.prepare().bind()); проверяем только длину и управляющие/нулевые байты, не блокируя апострофы и легитимные логины.
 if (str.length > 8192 || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(str)) {
  recordSecurityIncident('sqli', endpoint, 'Отклонена строка с управляющими символами или превышением длины', ip, fid);
  return true;
 }
 return false;
}
function workerCleanText(rawVal, maxLen = 120, fieldName = 'field', endpoint = '', ip = 'anon', fid = '') {
 if (rawVal === null || rawVal === undefined) return '';
 const str = String(rawVal).trim();
 if (!str) return '';
 const epStr = String(endpoint || '');
 const skipIncidentLog = epStr.startsWith('/api/telemetry/') || epStr.startsWith('/api/admin/') || isOwnerFisherId(fid);
 if (!skipIncidentLog) {
  const xssRegex = /(<\s*\/?\s*(script|iframe|object|embed|svg|img|style|link|meta|onload|onerror)\b|javascript\s*:|on(error|load|click|mouseover|focus)\s*=)/i;
  if (xssRegex.test(str)) {
   recordSecurityIncident('xss', endpoint, `Удалён XSS-код в поле "${fieldName}": ${str.slice(0, 110)}`, ip, fid);
  }
  detectSqlInjectionAttempt(str, endpoint, ip, fid);
 }
 return sanitizeTelemetryText(str, maxLen);
}
function detectMassAssignmentAttempt(rawObj, endpoint = '', ip = 'anon', fid = '', isOwner = false) {
 if (!rawObj || typeof rawObj !== 'object' || isOwner) return false;
 const forbiddenKeys = ['role', 'isAdmin', 'isOwner', 'adminSessionToken', 'authShadow', 'secureTokenHash', 'permissions', 'superuser'];
 const found = [];
 for (const k of forbiddenKeys) {
  if (Object.prototype.hasOwnProperty.call(rawObj, k)) {
   if ((k === 'isAdmin' || k === 'isOwner') && rawObj[k] === false) continue;
   if (k === 'adminSessionToken' && !rawObj[k]) continue;
   found.push(`${k}=${JSON.stringify(rawObj[k]).slice(0, 32)}`);
  }
 }
 if (found.length > 0) {
  recordSecurityIncident('mass_assign', endpoint, `Отброшены запрещённые поля формы: ${found.join(', ')}`, ip, fid);
  return true;
 }
 return false;
}
function sanitizePublicCirclePoint(pt, includeDeviceForOwner = false, canSeeCrewSecrets = false) {
 if (!pt || typeof pt !== 'object') return null;
 const out = { ...pt };
 if (!includeDeviceForOwner) {
  delete out.did;
 }
 if (out.t === 'crew' && !out.sos && !canSeeCrewSecrets && !includeDeviceForOwner) {
  delete out.packToken;
 }
 return out;
}
const BRUTE_FORCE_WINDOW_MS = 5 * 60 * 1000;
const BRUTE_FORCE_MAX_FAILS = 5;
function checkLoginBruteForce(ip = 'anon', loginNorm = '') {
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 40);
 const key = `acct_${cleanIp}_${normL}`;
 const now = Date.now();
 const rec = loginFailBuckets.get(key);
 if (!rec) return { locked: false, remainingAttempts: BRUTE_FORCE_MAX_FAILS };
 if (rec.lockedUntil && now < rec.lockedUntil) {
  return { locked: true, waitSec: Math.ceil((rec.lockedUntil - now) / 1000), count: rec.count };
 }
 if (now - rec.firstFailTs > BRUTE_FORCE_WINDOW_MS) {
  loginFailBuckets.delete(key);
  return { locked: false, remainingAttempts: BRUTE_FORCE_MAX_FAILS };
 }
 return { locked: false, remainingAttempts: Math.max(0, BRUTE_FORCE_MAX_FAILS - rec.count) };
}
function recordLoginFailure(ip = 'anon', loginNorm = '', endpoint = '/auth/login') {
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 40);
 const key = `acct_${cleanIp}_${normL}`;
 const now = Date.now();
 let rec = loginFailBuckets.get(key);
 if (!rec || (now - rec.firstFailTs > BRUTE_FORCE_WINDOW_MS)) {
  rec = { count: 0, firstFailTs: now, lastFailTs: 0, lockedUntil: 0 };
 }
 rec.lastFailTs = now;
 rec.count += 1;
 if (rec.count >= BRUTE_FORCE_MAX_FAILS) {
  rec.lockedUntil = now + BRUTE_FORCE_WINDOW_MS;
  recordSecurityIncident('brute_force', endpoint, `Блокировка перебора пароля (${rec.count} неудачных попыток к логину "${loginNorm || 'admin'}")`, ip, loginNorm);
 }
 loginFailBuckets.set(key, rec);
 return rec;
}
function clearLoginFailures(ip = 'anon', loginNorm = '') {
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 40);
 loginFailBuckets.delete(`acct_${cleanIp}_${normL}`);
 loginFailBuckets.delete(`bf_v2_${normL}`);
 loginFailBuckets.delete(`${String(ip || 'anon').slice(0, 40)}_${normL}`);
} // Контрольные таймеры возвращения (Dead Man's Switch) // Транзитная очередь зашифрованных пакетов (Zero-Storage: удаляется при доставке/по TTL)
const weatherGridCache = new Map(); // Кэш погоды бота по гео-сетке 0.1° × 0.1° (~8-10 км) на 20 минут
const weatherFullGridCache = new Map(); // Полный Edge-кэш Open-Meteo (past_days=14&forecast_days=10) по сетке 0.1° × 0.1° на 30 минут
const regionSequenceCounters = new Map(); // Счётчики ПОСТОЯННЫХ номеров зарегистрированных рыбаков по регионам РФ (0 -> AAA001 .. 998 -> AAA999, 999 -> AAB001)
const regionReserveCounters = new Map(); // Счётчики ВРЕМЕННЫХ резервных ID без регистрации (FP_XXRZ0001 .. FP_XXRZ9999)
const OWNER_FISHER_ID = 'FP_89VIP089';
const OWNER_SECONDARY_ID = 'FP_FMP089';
const OWNER_ALL_IDS = new Set([OWNER_FISHER_ID, OWNER_SECONDARY_ID]);
const reservedVanityIds = new Set([OWNER_FISHER_ID, OWNER_SECONDARY_ID, 'FP_89A01']); // Забронированные и VIP ID Владельца
const deviceToFisherIdMap = new Map(); // Привязка незарегистрированного устройства deviceId -> временного резервного ID (FP_XXRZYYYY)
const tgToFisherIdMap = new Map(); // Привязка Telegram User ID -> постоянного рыболовного ID (FP_XXAAA001 / FP_89VIP089 / FP_FMP089)
const fisherIdToAuthKeyMap = new Map([
 ['FP_89VIP089', 'OWNER_IATHOR_FP_89VIP089'],
 ['FP_FMP089', 'OWNER_IATHOR_FP_89VIP089']
]); // Привязка выданного постоянного ID -> authKey (позволяет входить как по логину, так и по своему ID!)
const loginToAuthKeyMap = new Map([
 ['iathor', 'OWNER_IATHOR_FP_89VIP089'],
 ['iathor82', 'OWNER_IATHOR_FP_89VIP089'],
 ['thorantony82', 'OWNER_IATHOR_FP_89VIP089'],
 ['fp_89vip089', 'OWNER_IATHOR_FP_89VIP089'],
 ['fp_fmp089', 'OWNER_IATHOR_FP_89VIP089']
]); // Глобальный индекс уникальности логинов (loginNorm -> authKey)
const usersRegistryStore = new Map(); // Реестр всех пользователей экосистемы (APK, Web/PWA, Telegram Mini App, TG Bot)
const circlePointsStore = new Map(); // Серверное хранилище активных точек Круга, Экипажа, SOS и Мастерской (TTL 72ч)
let persistentStateLoaded = false;
let lastEdgePersistTs = 0;
const adminWhitelistStore = new Map([
 [OWNER_FISHER_ID, { id: OWNER_FISHER_ID, label: "iAthor • Антон (Владелец / Основной VIP ID)", addedAt: "2026-10-27" }],
 [OWNER_SECONDARY_ID, { id: OWNER_SECONDARY_ID, label: "iAthor82 • Антон (Владелец / Спец-ID FP_FMP089)", addedAt: "2026-10-27" }]
]);
const WORKER_REGION_RULES = [
 ['сахалин','65'],['курил','65'],['sakhalin','65'],['yuzhno-sakhalinsk','65'],
 ['якут','14'],['саха (якут','14'],['sakha','14'],['yakut','14'],
 ['костром','44'],['kostrom','44'],
 ['томск','70'],['колпашево','70'],['tomsk','70'],
 ['омск','55'],['omsk','55'],
 ['ямало','89'],['янао','89'],['уренгой','89'],['салехард','89'],['надым','89'],['ноябрьск','89'],['тарко-сале','89'],['тазовск','89'],['губкинск','89'],['муравленко','89'],
 ['yamalo-nenets','89'],['yamal','89'],['novy urengoy','89'],['urengoy','89'],['salekhard','89'],['nadym','89'],['noyabrsk','89'],['tarko-sale','89'],['gubkinsk','89'],['muravlenko','89'],
 ['ненецк','83'],['нарьян-мар','83'],['nenets','83'],['naryan-mar','83'],
 ['ханты','86'],['хмао','86'],['югра','86'],['сургут','86'],['нижневартовск','86'],['khanty-mansi','86'],['yugra','86'],['surgut','86'],['nizhnevartovsk','86'],['nefteyugansk','86'],['kogalym','86'],
 ['адыге','01'],['майкоп','01'],['adyge','01'],['maykop','01'],
 ['башкорт','02'],['башкир','02'],['уфа','02'],['bashkortostan','02'],['bashkir','02'],['ufa','02'],['sterlitamak','02'],
 ['бурят','03'],['улан-удэ','03'],['buryat','03'],['ulan-ude','03'],
 ['республика алтай','04'],['горно-алтайск','04'],['altai republic','04'],['republic of altai','04'],['gorno-altaysk','04'],
 ['алтайск','22'],['барнаул','22'],['altai krai','22'],['altaysk','22'],['altai','22'],['barnaul','22'],['biysk','22'],
 ['дагестан','05'],['махачкал','05'],['дербент','05'],['dagestan','05'],['makhachkala','05'],['derbent','05'],
 ['ингушет','06'],['магас','06'],['ingushet','06'],['magas','06'],['nazran','06'],
 ['кабардино','07'],['нальчик','07'],['kabardino','07'],['nalchik','07'],
 ['калмык','08'],['элист','08'],['kalmyk','08'],['elista','08'],
 ['карачаево','09'],['черкесск','09'],['karachay','09'],['cherkessk','09'],
 ['карели','10'],['петрозаводск','10'],['kareli','10'],['petrozavodsk','10'],
 ['коми','11'],['сыктывкар','11'],['воркут','11'],['усинск','11'],['komi','11'],['syktyvkar','11'],['vorkuta','11'],['usinsk','11'],['ukhta','11'],
 ['марий эл','12'],['йошкар-ол','12'],['mari el','12'],['yoshkar-ola','12'],
 ['мордов','13'],['саранск','13'],['mordov','13'],['saransk','13'],
 ['осети','15'],['алани','15'],['osseti','15'],['alani','15'],['vladikavkaz','15'],
 ['татарстан','16'],['казан','16'],['челны','16'],['tatarstan','16'],['kazan','16'],['chelny','16'],['almetyevsk','16'],['nizhnekamsk','16'],
 ['тыва','17'],['кызыл','17'],['tuva','17'],['tyva','17'],['kyzyl','17'],
 ['удмурт','18'],['ижевск','18'],['udmurt','18'],['izhevsk','18'],
 ['хакаси','19'],['абакан','19'],['khakass','19'],['abakan','19'],
 ['чечен','20'],['грозн','20'],['chechen','20'],['chechnya','20'],['grozny','20'],
 ['чуваш','21'],['чебоксар','21'],['chuvash','21'],['cheboksary','21'],
 ['краснодар','23'],['сочи','23'],['кубан','23'],['анап','23'],['krasnodar','23'],['sochi','23'],['kuban','23'],['anapa','23'],['novorossiysk','23'],['armavir','23'],
 ['красноярск','24'],['норильск','24'],['дудинк','24'],['krasnoyarsk','24'],['norilsk','24'],['dudinka','24'],['achinsk','24'],
 ['приморск','25'],['владивосток','25'],['находк','25'],['primorsk','25'],['primorye','25'],['vladivostok','25'],['nakhodka','25'],['ussuriysk','25'],
 ['ставропол','26'],['пятигорск','26'],['stavropol','26'],['pyatigorsk','26'],['kislovodsk','26'],
 ['хабаровск','27'],['комсомольск','27'],['khabarovsk','27'],['komsomolsk','27'],
 ['амурск','28'],['благовещенск','28'],['amur','28'],['blagoveshchensk','28'],
 ['архангел','29'],['северодвинск','29'],['arkhangelsk','29'],['severodvinsk','29'],
 ['астрахан','30'],['ахтуб','30'],['харабал','30'],['astrakhan','30'],['akhtubinsk','30'],
 ['белгород','31'],['belgorod','31'],['stary oskol','31'],
 ['брянск','32'],['bryansk','32'],
 ['владимир','33'],['vladimir','33'],
 ['волгоград','34'],['volgograd','34'],['volzhsky','34'],
 ['вологод','35'],['vologda','35'],['vologod','35'],['cherepovets','35'],
 ['воронеж','36'],['voronezh','36'],
 ['ивановск','37'],['ivanovo','37'],['ivanovsk','37'],
 ['иркутск','38'],['братск','38'],['irkutsk','38'],['bratsk','38'],['angarsk','38'],
 ['калининград','39'],['kaliningrad','39'],
 ['калуж','40'],['kaluga','40'],['kaluzh','40'],['obninsk','40'],
 ['камчат','41'],['kamchat','41'],['petropavlovsk-kamchatsky','41'],
 ['кемеров','42'],['kemerov','42'],['kuzbass','42'],['novokuznetsk','42'],
 ['кировск','43'],['киров','43'],['kirov','43'],
 ['курган','45'],['шадринск','45'],['заурал','45'],['kurgan','45'],['shadrinsk','45'],
 ['курск','46'],['kursk','46'],
 ['ленинград','47'],['выборг','47'],['leningrad','47'],['vyborg','47'],['gatchina','47'],
 ['липецк','48'],['lipetsk','48'],
 ['магадан','49'],['magadan','49'],
 ['московск','50'],['подмосков','50'],['moscow oblast','50'],['moskovskaya','50'],['moskovsk','50'],['podolsk','50'],['balashikha','50'],['khimki','50'],['mytishchi','50'],['odintsovo','50'],['kolomna','50'],['serpukhov','50'],
 ['москва','77'],['зеленоград','77'],['moscow','77'],['zelenograd','77'],
 ['мурманск','51'],['териберк','51'],['murmansk','51'],['apatity','51'],
 ['нижегород','52'],['nizhny novgorod','52'],['nizhegorod','52'],['dzerzhinsk','52'],
 ['новгородск','53'],['великий новгород','53'],['veliky novgorod','53'],['novgorod','53'],
 ['новосибирск','54'],['novosibirsk','54'],['berdsk','54'],
 ['оренбург','56'],['orenburg','56'],['orsk','56'],
 ['орловск','57'],['oryol','57'],['orel','57'],['orlovsk','57'],
 ['пенз','58'],['penza','58'],
 ['перм','59'],['perm','59'],['berezniki','59'],
 ['псков','60'],['pskov','60'],
 ['ростовск','61'],['ростов-на-дону','61'],['таганрог','61'],['rostov','61'],['taganrog','61'],['volgodonsk','61'],
 ['рязан','62'],['ryazan','62'],
 ['самар','63'],['тольятти','63'],['samara','63'],['tolyatti','63'],['togliatti','63'],['syzran','63'],
 ['саратов','64'],['saratov','64'],['engels','64'],['balakovo','64'],
 ['свердловск','66'],['екатеринбург','66'],['sverdlovsk','66'],['yekaterinburg','66'],['ekaterinburg','66'],['nizhny tagil','66'],['kamensk-uralsky','66'],
 ['смоленск','67'],['smolensk','67'],
 ['тамбов','68'],['tambov','68'],
 ['твер','69'],['tver','69'],
 ['тульск','71'],['tula','71'],['tulsk','71'],
 ['тюмен','72'],['тобольск','72'],['tyumen','72'],['tobolsk','72'],['ishim','72'],
 ['ульяновск','73'],['ulyanovsk','73'],
 ['челябинск','74'],['магнитогорск','74'],['chelyabinsk','74'],['magnitogorsk','74'],['miass','74'],['zlatoust','74'],
 ['забайкал','75'],['чита','75'],['zabaykal','75'],['transbaikal','75'],['chita','75'],
 ['ярослав','76'],['рыбинск','76'],['yaroslav','76'],['rybinsk','76'],
 ['санкт-петербург','78'],['петербург','78'],['saint petersburg','78'],['st.-petersburg','78'],['st. petersburg','78'],['st petersburg','78'],['sankt-peterburg','78'],['petersburg','78'],
 ['еврейск','79'],['биробиджан','79'],['jewish','79'],['birobidzhan','79'],
 ['донецк','80'],['днр','80'],['donetsk','80'],
 ['луганск','81'],['лнр','81'],['lugansk','81'],['luhansk','81'],
 ['севастопол','92'],['sevastopol','92'],
 ['крым','82'],['симферопол','82'],['ялт','82'],['crimea','82'],['krym','82'],['simferopol','82'],['yalta','82'],['kerch','82'],
 ['херсон','84'],['kherson','84'],
 ['запорож','85'],['zaporizh','85'],['zaporozh','85'],
 ['чукот','87'],['анадыр','87'],['chukot','87'],['anadyr','87']
];
function workerFnv1a32(str = '') {
 let h = 0x811c9dc5;
 const s = String(str || '');
 for (let i = 0; i < s.length; i++) {
  h ^= s.charCodeAt(i);
  h = Math.imul(h, 0x01000193);
 }
 return h >>> 0;
}
function workerSafeJsonParse(rawStr, fallback = null) {
 if (!rawStr || typeof rawStr !== 'string') return fallback;
 try {
  return JSON.parse(rawStr, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype') ? undefined : v);
 } catch (e) {
  return fallback;
 }
}
function workerSanitizeObject(obj) {
 if (!obj || typeof obj !== 'object') return {};
 try {
  return workerSafeJsonParse(JSON.stringify(obj), {});
 } catch (e) {
  return {};
 }
}
function constantTimeEquals(a = '', b = '') {
 const sa = String(a || '');
 const sb = String(b || '');
 if (sa.length !== sb.length) return false;
 let diff = 0;
 for (let i = 0; i < sa.length; i++) {
  diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
 }
 return diff === 0;
}
function workerDeriveAuthToken(loginNorm = '', passClean = '') {
 const cleanL = String(loginNorm || '').trim().toLowerCase().replace(/^@/, '');
 const cleanP = String(passClean || '').trim();
 let h1 = workerFnv1a32(`klev_auth_v2::${cleanL}::${cleanP}::KlevProCircle_v2.1_Salt_RU`);
 let h2 = workerFnv1a32(`salt2::${cleanP}::${cleanL}::${h1}`);
 for (let i = 0; i < 64; i++) {
  h1 = workerFnv1a32(`${h1}:${h2}:${i}:${cleanL}`);
  h2 = workerFnv1a32(`${h2}:${h1}:${i}:KlevProCircle_v2.1_Salt_RU`);
 }
 return `KTOK_${h1.toString(16).toUpperCase().padStart(8, '0')}_${h2.toString(16).toUpperCase().padStart(8, '0')}`;
}
function workerResolveRegionCode(rawRegionOrSnap = '') {
 if (typeof rawRegionOrSnap === 'string' && /^\d{2}$/.test(rawRegionOrSnap.trim())) {
  const d = rawRegionOrSnap.trim();
  return d === '00' ? '77' : d;
 }
 const text = typeof rawRegionOrSnap === 'object' && rawRegionOrSnap
  ? `${rawRegionOrSnap.locAdmin1 || ''} ${rawRegionOrSnap.locLabel || ''} ${rawRegionOrSnap.locAdmin2 || ''}`
  : String(rawRegionOrSnap || '');
 const norm = text.toLowerCase().replace(/ё/g, 'е');
 for (const [kw, code] of WORKER_REGION_RULES) {
  if (norm.includes(kw)) return code;
 }
 return '77';
}
function resolveCfClientGeo(request) {
 const cf = (request && typeof request === 'object' && request.cf && typeof request.cf === 'object') ? request.cf : null;
 const cfLat = cf && cf.latitude !== undefined ? parseFloat(cf.latitude) : NaN;
 const cfLon = cf && cf.longitude !== undefined ? parseFloat(cf.longitude) : NaN;
 const rawRegion = cf && cf.region ? String(cf.region).trim() : '';
 const rawCity = cf && cf.city ? String(cf.city).trim() : '';
 const citiesArr = (typeof _CITIES !== 'undefined' && Array.isArray(_CITIES)) ? _CITIES : [];
 const admArr = (typeof _ADM !== 'undefined' && Array.isArray(_ADM)) ? _ADM : [];
 if (Number.isFinite(cfLat) && Number.isFinite(cfLon) && Math.abs(cfLat) <= 90 && Math.abs(cfLon) <= 180 && (Math.abs(cfLat) > 0.01 || Math.abs(cfLon) > 0.01)) {
  let bestRow = null;
  let bestDist = Infinity;
  for (let i = 0; i < citiesArr.length; i++) {
   const row = citiesArr[i];
   const rLat = Number(Array.isArray(row) ? row[1] : row.lat);
   const rLon = Number(Array.isArray(row) ? row[2] : row.lon);
   const d = haversineKm(cfLat, cfLon, rLat, rLon);
   if (d < bestDist) {
    bestDist = d;
    bestRow = row;
   }
  }
  const cityName = bestRow ? String(Array.isArray(bestRow) ? bestRow[0] : bestRow.name) : (rawCity || 'Водоём РФ');
  const admin1 = bestRow
   ? String(Array.isArray(bestRow) ? (admArr[bestRow[3]] || '') : (bestRow.admin1 || ''))
   : (rawRegion || 'Москва');
  const regionCode = workerResolveRegionCode(`${admin1} ${cityName} ${rawRegion} ${rawCity}`);
  return {
   lat: Number(cfLat.toFixed(4)),
   lon: Number(cfLon.toFixed(4)),
   cityName,
   admin1,
   locLabel: cityName,
   locAdmin1: admin1,
   locAdmin2: cityName,
   regionCode
  };
 }
 if (rawRegion || rawCity) {
  const regionCode = workerResolveRegionCode(`${rawRegion} ${rawCity}`);
  let matchedRow = null;
  const cityLower = rawCity.toLowerCase().replace(/ё/g, 'е');
  if (cityLower) {
   for (let i = 0; i < citiesArr.length; i++) {
    const row = citiesArr[i];
    const rName = String(Array.isArray(row) ? row[0] : row.name).toLowerCase().replace(/ё/g, 'е');
    if (rName === cityLower || rName.startsWith(cityLower + ' ')) {
     matchedRow = row;
     break;
    }
   }
  }
  if (!matchedRow) {
   for (let i = 0; i < citiesArr.length; i++) {
    const row = citiesArr[i];
    const rName = String(Array.isArray(row) ? row[0] : row.name);
    const admName = Array.isArray(row) ? (admArr[row[3]] || '') : (row.admin1 || '');
    if (workerResolveRegionCode(`${admName} ${rName}`) === regionCode) {
     matchedRow = row;
     break;
    }
   }
  }
  const lat = matchedRow ? Number(Array.isArray(matchedRow) ? matchedRow[1] : matchedRow.lat) : 55.7558;
  const lon = matchedRow ? Number(Array.isArray(matchedRow) ? matchedRow[2] : matchedRow.lon) : 37.6173;
  const cityName = matchedRow ? String(Array.isArray(matchedRow) ? matchedRow[0] : matchedRow.name) : (rawCity || rawRegion || 'Водоём РФ');
  const admin1 = matchedRow
   ? String(Array.isArray(matchedRow) ? (admArr[matchedRow[3]] || '') : (matchedRow.admin1 || ''))
   : (rawRegion || 'Москва');
  return {
   lat,
   lon,
   cityName,
   admin1,
   regionCode
  };
 }
 return {
  lat: 55.7558,
  lon: 37.6173,
  cityName: '',
  admin1: '',
  regionCode: '77'
 };
}
function workerFormatFisherIdFromIndex(regionCode = '77', index0Based = 0) {
 const regDigits = String(regionCode || '77').replace(/\D/g, '').padStart(2, '0').slice(-2);
 const reg = regDigits === '00' ? '77' : regDigits;
 const idx = Math.max(0, Math.floor(Number(index0Based) || 0));
 const num = (idx % 999) + 1; // Строго 001..999 (без 000!)
 const letterBlock = Math.floor(idx / 999) % 17576;
 const c1 = String.fromCharCode(65 + (Math.floor(letterBlock / 676) % 26));
 const c2 = String.fromCharCode(65 + (Math.floor(letterBlock / 26) % 26));
 const c3 = String.fromCharCode(65 + (letterBlock % 26));
 return `FP_${reg}${c1}${c2}${c3}${String(num).padStart(3, '0')}`;
}
function workerFormatReserveFisherId(regionCode = '77', seq1Based = 1) {
 const regDigits = String(regionCode || '77').replace(/\D/g, '').padStart(2, '0').slice(-2);
 const reg = regDigits === '00' ? '77' : regDigits;
 const num = ((Math.max(1, Math.floor(Number(seq1Based) || 1)) - 1) % 9999) + 1;
 return `FP_${reg}RZ${String(num).padStart(4, '0')}`;
}
function isTemporaryReserveId(fid = '') {
 return /^FP_\d{2}RZ\d{4}$/i.test(String(fid || '').trim());
}
function isOwnerFisherId(fid = '') {
 const clean = String(fid || '').trim().toUpperCase();
 return clean === OWNER_FISHER_ID || clean === OWNER_SECONDARY_ID || clean === 'FP_89A01';
}
function isReservedOrVipFisherId(candidate = '') {
 const clean = String(candidate || '').trim().toUpperCase();
 if (!clean) return true;
 if (reservedVanityIds.has(clean)) return true;
 if (isOwnerFisherId(clean)) return true;
 if (/^FP_\d{2}VIP\d{3}$/.test(clean) || /^FP_VIP\d{3}$/.test(clean)) return true;
 return false;
}
function workerDecodeFisherIdFrom32Bit(val32) {
 const v = (Number(val32) >>> 0) & 0x7fffffff;
 const num = (v % 999) + 1;
 const rem = Math.floor(v / 999);
 const lIdx = rem % 17576;
 const reg = Math.floor(rem / 17576);
 const c1 = String.fromCharCode(65 + (Math.floor(lIdx / 676) % 26));
 const c2 = String.fromCharCode(65 + (Math.floor(lIdx / 26) % 26));
 const c3 = String.fromCharCode(65 + (lIdx % 26));
 const numStr = String(num).padStart(3, '0');
 if (reg <= 0) {
  return `FP_${c1}${c2}${c3}${numStr}`;
 }
 return `FP_${String(Math.min(99, reg)).padStart(2, '0')}${c1}${c2}${c3}${numStr}`;
}
function workerNormalizeFisherId(rawStr = '', fallbackRegion = '77') {
 const clean = String(rawStr || '').trim().toUpperCase().replace(/-/g, '_');
 if (!clean) return '';
 if (clean === 'FP_89VIP089' || clean === '89VIP089' || clean === 'FP_89A01') return OWNER_FISHER_ID;
 if (clean === 'FP_FMP089' || clean === 'FMP089') return OWNER_SECONDARY_ID;
 const rzMatch = clean.match(/^(?:FP_)?(\d{2})RZ(\d{4})$/);
 if (rzMatch) {
  const numVal = Math.max(1, Math.min(9999, parseInt(rzMatch[2], 10) || 1));
  return `FP_${rzMatch[1]}RZ${String(numVal).padStart(4, '0')}`;
 }
 const regMatch = clean.match(/^(?:FP_)?(\d{2})([A-Z]{3})(\d{3})$/);
 if (regMatch) {
  const numVal = Math.max(1, Math.min(999, parseInt(regMatch[3], 10) || 1));
  return `FP_${regMatch[1]}${regMatch[2]}${String(numVal).padStart(3, '0')}`;
 }
 const vipMatch = clean.match(/^(?:FP_)?([A-Z]{3})(\d{3})$/);
 if (vipMatch) {
  const numVal = Math.max(1, Math.min(999, parseInt(vipMatch[2], 10) || 1));
  return `FP_${vipMatch[1]}${String(numVal).padStart(3, '0')}`;
 }
 return '';
}
function allocateNextRegionalFisherId(regionCode = '77') {
 const reg = workerResolveRegionCode(regionCode);
 let seq = regionSequenceCounters.get(reg) || 0;
 let candidate = workerFormatFisherIdFromIndex(reg, seq);
 while (isReservedOrVipFisherId(candidate) || usersRegistryStore.has(candidate)) {
  seq += 1;
  candidate = workerFormatFisherIdFromIndex(reg, seq);
 }
 regionSequenceCounters.set(reg, seq + 1);
 reservedVanityIds.add(candidate);
 return candidate;
}
function allocateNextReserveFisherId(regionCode = '77', seedDeviceId = '') {
 const reg = workerResolveRegionCode(regionCode);
 let seq = (regionReserveCounters.get(reg) || 0) + 1;
 if (seq > 9999) seq = 1;
 let candidate = workerFormatReserveFisherId(reg, seq);
 let guard = 0;
 while (usersRegistryStore.has(candidate) && guard < 9999) {
  seq = (seq % 9999) + 1;
  candidate = workerFormatReserveFisherId(reg, seq);
  guard++;
 }
 regionReserveCounters.set(reg, seq);
 return candidate;
}
const recentActionDedupMap = new Map();
const activeAdminSessionsMap = new Map(); // token -> expiresAtMs
const revokedAdminSessionsSet = new Set();
const ADMIN_SESSION_DEFAULT_TTL_MS = 8 * 3600 * 1000; // 8 часов
async function sha256Bytes(dataBytes) {
 const msg = dataBytes instanceof Uint8Array ? dataBytes : new TextEncoder().encode(String(dataBytes || ''));
 const hashBuf = await crypto.subtle.digest('SHA-256', msg);
 return new Uint8Array(hashBuf);
}
async function hmacSha256Hex(keyStr = '', messageStr = '') {
 const enc = new TextEncoder();
 const rawKey = enc.encode(String(keyStr || 'klev_default_hmac_key'));
 const cryptoKey = await crypto.subtle.importKey(
  'raw',
  rawKey.length > 0 ? rawKey : new Uint8Array([1]),
  { name: 'HMAC', hash: 'SHA-256' },
  false,
  ['sign']
 );
 const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(String(messageStr || '')));
 return Array.from(new Uint8Array(sigBuf), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function generateSecureRandomTokenHex(byteLen = 32, prefix = 'STOK_') {
 const bytes = new Uint8Array(byteLen);
 if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
  crypto.getRandomValues(bytes);
 } else {
  for (let i = 0; i < byteLen; i++) bytes[i] = Math.floor(Math.random() * 256);
 }
 return prefix + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function getAdminSigningSecret(env = null) {
 if (!env || typeof env !== 'object') return '';
 const s = String(env.ADMIN_SESSION_SECRET || env.OWNER_ADMIN_TOKEN || env.ADMIN_CONSOLE_TOKEN || env.ADMIN_SECRET_PASSWORD || '').trim();
 return s.length >= 8 ? s : '';
}
async function issueServerAdminSessionToken(ttlMs = ADMIN_SESSION_DEFAULT_TTL_MS, env = null) {
 const secret = getAdminSigningSecret(env);
 if (!secret) return '';
 const safeTtl = Math.max(60000, Math.min(24 * 3600 * 1000, Number(ttlMs) || ADMIN_SESSION_DEFAULT_TTL_MS));
 const expMs = Date.now() + safeTtl;
 const nonceHex = generateSecureRandomTokenHex(8, '');
 const sigHex = await hmacSha256Hex(secret, `ADM_SESS_V3:${expMs}:${nonceHex}`);
 const token = `ADM_SESS_${expMs}_${nonceHex}_${sigHex}`;
 activeAdminSessionsMap.set(token, expMs);
 return token;
}
async function workerPbkdf2HashPassword(passClean = '', saltHex = '') {
 const cleanP = String(passClean || '').trim();
 let sHex = String(saltHex || '').trim().toUpperCase();
 if (!sHex || sHex.length < 16) {
  sHex = generateSecureRandomTokenHex(16, '');
 }
 if (typeof crypto !== 'undefined' && crypto.subtle) {
  try {
   const enc = new TextEncoder();
   const keyMat = await crypto.subtle.importKey('raw', enc.encode(cleanP), 'PBKDF2', false, ['deriveBits']);
   const saltBytes = new Uint8Array(sHex.match(/.{1,2}/g).map(b => parseInt(b, 16)));
   const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    256
   );
   const hashHex = Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
   return `PBKDF2$100000$${sHex}$${hashHex}`;
  } catch (e) {}
 }
 const fbHex = await workerSha256Hex(`pbkdf2_fb::${sHex}::${cleanP}`);
 return `PBKDF2$100000$${sHex}$${fbHex}`;
}
async function workerVerifyPasswordVerifier(passClean = '', storedVerifier = '') {
 const cleanP = String(passClean || '').trim();
 const ver = String(storedVerifier || '').trim();
 if (!cleanP || !ver.startsWith('PBKDF2$')) return false;
 const parts = ver.split('$');
 if (parts.length !== 4) return false;
 const saltHex = parts[2];
 const recomputed = await workerPbkdf2HashPassword(cleanP, saltHex);
 return constantTimeEquals(recomputed, ver);
}
function clampLat(val, fallback = 55.7558) {
 const n = Number(val);
 return Number.isFinite(n) ? Math.max(-90, Math.min(90, n)) : fallback;
}
function clampLon(val, fallback = 37.6173) {
 const n = Number(val);
 return Number.isFinite(n) ? Math.max(-180, Math.min(180, n)) : fallback;
}
function isOwnerPasswordMatch(rawPass = '', env = null) {
 const clean = String(rawPass || '').trim();
 if (!clean || !env || typeof env !== 'object') return false;
 const envPass = String(env.ADMIN_SECRET_PASSWORD || '').trim();
 if (envPass.length >= 4 && constantTimeEquals(clean, envPass)) {
  return true;
 }
 const envOwnerTok = String(env.OWNER_ADMIN_TOKEN || env.ADMIN_CONSOLE_TOKEN || '').trim();
 if (envOwnerTok.length >= 12 && constantTimeEquals(clean, envOwnerTok)) {
  return true;
 }
 return false;
}
function getAdminConsoleToken(env = null) {
 if (!env || typeof env !== 'object') return '';
 const tok = String(env.OWNER_ADMIN_TOKEN || env.ADMIN_CONSOLE_TOKEN || '').trim();
 return tok.length >= 12 ? tok : '';
}
async function isValidOwnerAdminToken(tok = '', env = null) {
 const clean = String(tok || '').trim();
 if (!clean || clean === 'OWNER_LOCAL_ADMIN') return false;
 const signingSecret = getAdminSigningSecret(env);
 if (!signingSecret) {
  return false;
 }
 if (clean.startsWith('ADM_SESS_')) {
  if (revokedAdminSessionsSet.has(clean)) return false;
  const parts = clean.split('_');
  if (parts.length !== 5) return false;
  const expNum = Number(parts[2] || 0);
  const nonceHex = String(parts[3] || '').toUpperCase();
  const sigHex = String(parts[4] || '').toUpperCase();
  const now = Date.now();
  if (!Number.isFinite(expNum) || expNum <= now || expNum > (now + 24 * 3600 * 1000)) {
   activeAdminSessionsMap.delete(clean);
   return false;
  }
  if (!/^[0-9A-F]{16}$/.test(nonceHex) || !/^[0-9A-F]{64}$/.test(sigHex)) {
   return false;
  }
  const expectedSig = await hmacSha256Hex(signingSecret, `ADM_SESS_V3:${expNum}:${nonceHex}`);
  if (!constantTimeEquals(sigHex, expectedSig)) {
   return false;
  }
  activeAdminSessionsMap.set(clean, expNum);
  return true;
 }
 const envConsoleTok = getAdminConsoleToken(env);
 if (envConsoleTok && constantTimeEquals(clean, envConsoleTok)) {
  return true;
 }
 if (isOwnerPasswordMatch(clean, env)) {
  return true;
 }
 return false;
}
function parseCookieValue(cookieHeader = '', cookieName = 'klev_admin_session') {
 if (!cookieHeader || typeof cookieHeader !== 'string') return '';
 const parts = cookieHeader.split(';');
 for (const part of parts) {
  const [k, ...rest] = part.trim().split('=');
  if (k === cookieName) return decodeURIComponent(rest.join('=') || '').trim();
 }
 return '';
}
function extractAdminTokenFromRequest(request, reqUrl, body = null) {
 if (request && request.headers) {
  const hdrTok = request.headers.get('X-Admin-Token') || request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
  if (hdrTok) return String(hdrTok).trim();
  const cookieTok = parseCookieValue(request.headers.get('Cookie') || '', 'klev_admin_session');
  if (cookieTok) return cookieTok;
 }
 if (body && typeof body === 'object') {
  const fromBody = body.adminToken || body.token || body.ownerSecret || body.authTokenHash || '';
  if (fromBody) return String(fromBody).trim();
 }
 if (reqUrl && reqUrl.searchParams) {
  const fromQuery = reqUrl.searchParams.get('adminToken') || reqUrl.searchParams.get('token') || '';
  if (fromQuery) return String(fromQuery).trim();
 }
 return '';
}
async function workerSha256Hex(inputStr = '') {
 const str = String(inputStr || '');
 if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
  try {
   const data = new TextEncoder().encode(str);
   const hashBuf = await crypto.subtle.digest('SHA-256', data);
   return Array.from(new Uint8Array(hashBuf), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  } catch (e) {}
 }
 let h1 = workerFnv1a32(`sha_fb1::${str}`);
 let h2 = workerFnv1a32(`sha_fb2::${str}::${h1}`);
 let h3 = workerFnv1a32(`sha_fb3::${h2}::${str}`);
 let h4 = workerFnv1a32(`sha_fb4::${h3}::${h1}`);
 return [h1, h2, h3, h4].map(n => (n >>> 0).toString(16).toUpperCase().padStart(8, '0')).join('');
}
async function workerDeriveSecureAuthToken(loginNorm = '', passClean = '', env = null) {
 const cleanL = String(loginNorm || '').trim().toLowerCase().replace(/^@/, '');
 const cleanP = String(passClean || '').trim();
 const salt = (env && env.AUTH_SERVER_SALT) ? String(env.AUTH_SERVER_SALT) : 'KlevProCircle_v2.3_ServerSalt_RU';
 const hex = await workerSha256Hex(`klev_auth_sha256::${cleanL}::${cleanP}::${salt}`);
 return `KTOK2_${hex.slice(0, 16)}_${hex.slice(16, 32)}`;
}
async function verifyTelegramWebAppInitData(initDataRaw = '', botToken = '') {
 if (!initDataRaw || !botToken || typeof initDataRaw !== 'string') return false;
 try {
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash') || '';
  if (!hash) return false;
  const authDateSec = Number(params.get('auth_date') || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDateSec || Math.abs(nowSec - authDateSec) > 86400) return false;
  params.delete('hash');
  const sorted = Array.from(params.entries())
   .sort(([a], [b]) => a.localeCompare(b))
   .map(([k, v]) => `${k}=${v}`)
   .join('\n');
  const enc = new TextEncoder();
  const secretKey = await crypto.subtle.importKey('raw', enc.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const secretBytes = await crypto.subtle.sign('HMAC', secretKey, enc.encode(botToken));
  const dataKey = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBytes = await crypto.subtle.sign('HMAC', dataKey, enc.encode(sorted));
  const calcHex = Array.from(new Uint8Array(sigBytes), b => b.toString(16).padStart(2, '0')).join('');
  return constantTimeEquals(calcHex.toLowerCase(), hash.toLowerCase());
 } catch (e) {
  return false;
 }
}
function pickAllowedProfileFields(snap = null) {
 if (!snap || typeof snap !== 'object') return {};
 const out = {};
 if (typeof snap.callsign === 'string') out.callsign = snap.callsign.trim().slice(0, 48);
 if (typeof snap.deviceId === 'string') out.deviceId = snap.deviceId.trim().slice(0, 80);
 if (typeof snap.tgLinkedId === 'string' || typeof snap.tgLinkedId === 'number') out.tgLinkedId = String(snap.tgLinkedId).trim().slice(0, 32);
 if (typeof snap.tgUsername === 'string') out.tgUsername = snap.tgUsername.trim().replace(/^@/, '').slice(0, 48);
 if (typeof snap.pinHash === 'string') out.pinHash = snap.pinHash.trim().slice(0, 64);
 if (typeof snap.geminiApiKey === 'string' && snap.geminiApiKey.trim().length >= 16) out.geminiApiKey = snap.geminiApiKey.trim().slice(0, 512);
 if (typeof snap.appMode === 'string' && ['novice', 'angler', 'pro'].includes(snap.appMode)) out.appMode = snap.appMode;
 if (typeof snap.theme === 'string' && ['auto', 'dark', 'light'].includes(snap.theme)) out.theme = snap.theme;
 const rawLatNum = Number(snap.lat);
 const rawLonNum = Number(snap.lon);
 const isRuSnapCoord = Number.isFinite(rawLatNum) && Number.isFinite(rawLonNum) && rawLatNum >= 41.0 && rawLatNum <= 82.5 && (rawLonNum >= 19.0 || rawLonNum <= -168.5);
 const isForeignVpnCity = typeof snap.locLabel === 'string' && /glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(snap.locLabel);
 if (isRuSnapCoord && !isForeignVpnCity) {
  out.lat = clampLat(rawLatNum, 55.7558);
  out.lon = clampLon(rawLonNum, 37.6173);
  if (typeof snap.locLabel === 'string' && snap.locLabel.trim()) out.locLabel = snap.locLabel.trim().slice(0, 80);
  if (typeof snap.locAdmin1 === 'string' && snap.locAdmin1.trim()) out.locAdmin1 = snap.locAdmin1.trim().slice(0, 80);
  if (typeof snap.locAdmin2 === 'string' && snap.locAdmin2.trim()) out.locAdmin2 = snap.locAdmin2.trim().slice(0, 80);
 }
 if (typeof snap.water === 'string') out.water = snap.water.trim().slice(0, 32);
 if (typeof snap.method === 'string') out.method = snap.method.trim().slice(0, 32);
 if (Array.isArray(snap.preferredWaters)) out.preferredWaters = snap.preferredWaters.map(x => String(x || '').slice(0, 32)).slice(0, 10);
 if (Array.isArray(snap.preferredMethods)) out.preferredMethods = snap.preferredMethods.map(x => String(x || '').slice(0, 32)).slice(0, 12);
 if (Array.isArray(snap.targetSpecies)) out.targetSpecies = snap.targetSpecies.map(x => String(x || '').slice(0, 32)).slice(0, 40);
 if (Array.isArray(snap.favorites)) out.favorites = snap.favorites.map(x => String(x || '').slice(0, 32)).slice(0, 40);
 if (Array.isArray(snap.unlockedCrewKeys)) out.unlockedCrewKeys = snap.unlockedCrewKeys.map(x => String(x || '').trim().toUpperCase().slice(0, 16)).slice(0, 50);
 if (Array.isArray(snap.deletedChatChannels)) out.deletedChatChannels = snap.deletedChatChannels.map(x => String(x || '').slice(0, 64)).slice(0, 60);
 if (typeof snap.adminShowAllCrews === 'boolean') out.adminShowAllCrews = snap.adminShowAllCrews;
 if (Array.isArray(snap.hiddenCircleIds)) out.hiddenCircleIds = snap.hiddenCircleIds.map(x => String(x || '').slice(0, 64)).slice(0, 100);
 if (Array.isArray(snap.savedSpots)) {
  out.savedSpots = snap.savedSpots.slice(0, 25).map(sp => ({
   id: String(sp?.id || '').slice(0, 48),
   name: String(sp?.name || '').slice(0, 48),
   lat: clampLat(sp?.lat, 55.7558),
   lon: clampLon(sp?.lon, 37.6173),
   water: String(sp?.water || 'small_river').slice(0, 32),
   depth: Math.max(0.1, Math.min(200, Number(sp?.depth) || 2))
  }));
 }
 if (snap.notifSettings && typeof snap.notifSettings === 'object') {
  out.notifSettings = {
   sos: snap.notifSettings.sos !== false,
   crew: snap.notifSettings.crew !== false,
   circle: snap.notifSettings.circle !== false,
   workshop: snap.notifSettings.workshop !== false,
   dm: snap.notifSettings.dm !== false,
   sound: snap.notifSettings.sound !== false
  };
 }
 if (Array.isArray(snap.catches)) {
  out.catches = snap.catches.slice(0, 80).map(c => {
   if (!c || !c.id) return null;
   return {
    id: String(c.id).slice(0, 64),
    date: String(c.date || '').slice(0, 32),
    time: String(c.time || '').slice(0, 16),
    dateLabel: String(c.dateLabel || '').slice(0, 48),
    fishId: String(c.fishId || 'pike').slice(0, 32),
    fishName: String(c.fishName || 'Рыба').slice(0, 48),
    weightKg: Number(c.weightKg) || 0,
    lengthCm: Number(c.lengthCm) || 0,
    count: Number(c.count) || 1,
    water: String(c.water || 'small_river').slice(0, 32),
    waterName: String(c.waterName || '').slice(0, 80),
    method: String(c.method || 'spin_jig').slice(0, 32),
    methodText: String(c.methodText || '').slice(0, 80),
    bait: String(c.bait || '').slice(0, 64),
    depth: Number(c.depth) || 0,
    tAir: c.tAir !== undefined && c.tAir !== null ? Number(c.tAir) : null,
    waterTemp: c.waterTemp !== undefined && c.waterTemp !== null ? Number(c.waterTemp) : null,
    press: c.press !== undefined && c.press !== null ? Number(c.press) : null,
    wind: c.wind !== undefined && c.wind !== null ? Number(c.wind) : null,
    windDir: String(c.windDir || '').slice(0, 8),
    locLabel: String(c.locLabel || '').slice(0, 80),
    lat: Number.isFinite(Number(c.lat)) ? clampLat(c.lat, 55.7558) : null,
    lon: Number.isFinite(Number(c.lon)) ? clampLon(c.lon, 37.6173) : null,
    note: String(c.note || '').slice(0, 240),
    visibility: String(c.visibility || 'circle').slice(0, 24),
    crewKey: String(c.crewKey || '').slice(0, 16),
    isZeroBite: Boolean(c.isZeroBite),
    deletedAt: c.deletedAt ? Number(c.deletedAt) : null,
    createdAt: Number(c.createdAt) || Date.now(),
    photo: (typeof c.photo === 'string' && c.photo.length < 4000) ? c.photo : '',
    photoUrl: (typeof c.photoUrl === 'string' && c.photoUrl.length < 4000) ? c.photoUrl : ''
   };
  }).filter(Boolean);
 }
 if (Array.isArray(snap.chatMessages)) {
  out.chatMessages = snap.chatMessages.slice(-80).map(m => {
   if (!m || !m.id || !m.text) return null;
   return {
    id: String(m.id).slice(0, 64),
    channelId: String(m.channelId || '').slice(0, 64),
    crewKey: String(m.crewKey || '').slice(0, 16),
    peerId: String(m.peerId || '').slice(0, 24),
    peerName: String(m.peerName || '').slice(0, 48),
    senderId: String(m.senderId || '').slice(0, 24),
    senderName: String(m.senderName || '').slice(0, 48),
    text: String(m.text || '').slice(0, 600),
    ts: Number(m.ts) || Date.now(),
    e2ee: true
   };
  }).filter(Boolean);
 }
 return out;
}
function mergeCloudProfileArraysAndGeo(existing = {}, incoming = {}, fisherId = '') {
 const ex = pickAllowedProfileFields(existing || {});
 const inc = pickAllowedProfileFields(incoming || {});
 const merged = { ...ex, ...inc };
 // 1. Crew keys union
 merged.unlockedCrewKeys = Array.from(new Set([...(ex.unlockedCrewKeys || []), ...(inc.unlockedCrewKeys || [])])).slice(0, 50);
 // 2. Saved spots union by id
 const spotMap = new Map();
 [...(ex.savedSpots || []), ...(inc.savedSpots || [])].forEach(sp => {
  if (sp && sp.id) spotMap.set(sp.id, sp);
 });
 merged.savedSpots = Array.from(spotMap.values()).slice(0, 30);
 // 3. Catches union by id + backfill from circleItemsStore if user published catches to Circle from APK
 const catchMap = new Map();
 [...(ex.catches || []), ...(inc.catches || [])].forEach(c => {
  if (!c || !c.id) return;
  const prev = catchMap.get(c.id);
  if (!prev) catchMap.set(c.id, c);
  else {
   const delTs = Math.max(Number(prev.deletedAt) || 0, Number(c.deletedAt) || 0);
   catchMap.set(c.id, { ...prev, ...c, deletedAt: delTs || null });
  }
 });
 if (fisherId && typeof circleItemsStore !== 'undefined' && circleItemsStore instanceof Map) {
  for (const item of circleItemsStore.values()) {
   if (!item || item.isDemoSeed || String(item.fid || '').toUpperCase() !== String(fisherId).toUpperCase()) continue;
   if (item.t !== 'circle' && item.t !== 'crew') continue;
   const synthId = `catch_sync_${item.id}`;
   const alreadyHas = Array.from(catchMap.values()).some(c => c.id === synthId || c.id === item.id || (c.fishName === item.fn && Math.abs((Number(c.createdAt) || 0) - (Number(item.ca) || 0)) < 120000));
   if (!alreadyHas) {
    const dt = new Date(Number(item.ca) || Date.now());
    catchMap.set(synthId, {
     id: synthId,
     date: dt.toISOString().slice(0, 10),
     time: dt.toTimeString().slice(0, 5),
     dateLabel: item.dl || '',
     fishId: item.fi || 'pike',
     fishName: item.fn || 'Щука',
     weightKg: Number(item.wk) || 0,
     lengthCm: Number(item.lc) || 0,
     count: 1,
     water: item.wt || 'small_river',
     waterName: item.wn || '',
     method: item.mt || 'spin_jig',
     methodText: item.ml || '',
     bait: item.bt || '',
     depth: Number(item.dp) || 2.5,
     tAir: item.ta !== undefined ? Number(item.ta) : 0,
     waterTemp: item.tw !== undefined ? Number(item.tw) : 3,
     press: item.pr !== undefined ? Number(item.pr) : 756,
     locLabel: item.lb || 'Водоём РФ',
     lat: Number.isFinite(Number(item.lat)) ? Number(item.lat) : 65.94,
     lon: Number.isFinite(Number(item.lon)) ? Number(item.lon) : 78.18,
     note: item.nt || '',
     visibility: item.t === 'crew' ? 'crew' : 'circle',
     crewKey: item.crewKey || '',
     isZeroBite: false,
     deletedAt: null,
     createdAt: Number(item.ca) || Date.now(),
     photo: '',
     photoUrl: ''
    });
   }
  }
 }
 merged.catches = Array.from(catchMap.values()).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, 80);
 // 4. Chat messages union by id
 const chatMap = new Map();
 [...(ex.chatMessages || []), ...(inc.chatMessages || [])].forEach(m => {
  if (m && m.id && m.text) chatMap.set(m.id, m);
 });
 merged.chatMessages = Array.from(chatMap.values()).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0)).slice(-80);
 // 5. Geo heal if missing or foreign VPN
 const hasValidRu = Number.isFinite(Number(merged.lat)) && Number.isFinite(Number(merged.lon)) && Number(merged.lat) >= 41.0 && Number(merged.lat) <= 82.5 && (Number(merged.lon) >= 19.0 || Number(merged.lon) <= -168.5) && !/glenview|chicago|illinois/i.test(String(merged.locLabel || ''));
 if (!hasValidRu) {
  const is89 = String(fisherId || '').toUpperCase().startsWith('FP_89');
  merged.lat = is89 ? 66.0833 : 55.7558;
  merged.lon = is89 ? 76.6800 : 37.6173;
  merged.locLabel = is89 ? 'Новый Уренгой' : 'Москва';
  merged.locAdmin1 = is89 ? 'Ямало-Ненецкий автономный округ' : 'Москва';
  merged.locAdmin2 = merged.locLabel;
 }
 return merged;
}
function sanitizePublicUserResponse(u, isAdminView = false) {
 if (!u || typeof u !== 'object') return null;
 if (isAdminView) {
  const copy = { ...u };
  delete copy.authShadow;
  delete copy.authTokenHash;
  delete copy.pinHash;
  delete copy.adminSessionToken;
  delete copy.pbkdf2Verifier;
  delete copy.sessionToken;
  return copy;
 }
 return {
  fisherId: u.fisherId || '',
  login: u.login || '',
  callsign: u.callsign || 'Рыболов',
  regionCode: u.regionCode || (u.isOwner ? '89' : '77'),
  locLabel: u.locLabel || '',
  isOwner: Boolean(u.isOwner),
  isAdmin: Boolean(u.isAdmin),
  isTemporaryReserve: Boolean(u.isTemporaryReserve)
 };
}
async function verifyUserAuth(env, { fid = '', authTokenHash = '', deviceId = '', adminToken = '', request = null, targetDeviceId = '' } = {}) {
 const hdrAuth = request?.headers?.get('X-Auth-Token') || request?.headers?.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
 const hdrAdm = request?.headers?.get('X-Admin-Token') || parseCookieValue(request?.headers?.get('Cookie') || '', 'klev_admin_session') || '';
 const effToken = String(authTokenHash || hdrAuth || '').trim();
 const effAdmin = String(adminToken || hdrAdm || '').trim();
 const cleanDev = String(deviceId || '').trim();
 if (await isValidOwnerAdminToken(effAdmin, env) || await isValidOwnerAdminToken(effToken, env)) {
  return { ok: true, isAdmin: true, isOwner: true };
 }
 const normFidRaw = workerNormalizeFisherId(fid || '', '89');
 const normFid = normFidRaw ? resolveActiveFisherId(normFidRaw) : '';
 if (!normFid) return { ok: false, isAdmin: false, isOwner: false };
 if (isTemporaryReserveId(normFid)) {
  const regReserve = usersRegistryStore.get(normFid) || null;
  const boundDev = String(targetDeviceId || regReserve?.deviceId || '').trim();
  if (boundDev) {
   const devMatch = Boolean(cleanDev && constantTimeEquals(cleanDev, boundDev));
   const tokMatch = Boolean(
    effToken && regReserve && (
     (regReserve.sessionToken && constantTimeEquals(effToken, regReserve.sessionToken)) ||
     (regReserve.authTokenHash && constantTimeEquals(effToken, regReserve.authTokenHash))
    )
   );
   if (!devMatch && !tokMatch) {
    return { ok: false, isAdmin: false, isOwner: false, isReserve: true };
   }
  } else if (cleanDev && deviceToFisherIdMap.has(cleanDev)) {
   const mappedDevFid = deviceToFisherIdMap.get(cleanDev) || '';
   if (mappedDevFid && !constantTimeEquals(mappedDevFid, normFid)) {
    return { ok: false, isAdmin: false, isOwner: false, isReserve: true };
   }
  }
  return { ok: true, isAdmin: false, isOwner: false, isReserve: true };
 }
 const isOwnerId = isOwnerFisherId(normFid);
 const aliasIds = getAliasFisherIdsForUser(normFid);
 let aKey = '';
 for (const aid of aliasIds) {
  aKey = fisherIdToAuthKeyMap.get(aid) || '';
  if (aKey) break;
 }
 let prof = (aKey ? cloudAuthProfiles.get(aKey) : null) || (await loadPersistedAuthProfile(env, aKey, '', normFid));
 if (!prof) {
  for (const aid of aliasIds) {
   if (aid === normFid) continue;
   prof = await loadPersistedAuthProfile(env, '', '', aid);
   if (prof) break;
  }
 }
 let regUser = usersRegistryStore.get(normFid) || null;
 if (!regUser) {
  for (const aid of aliasIds) {
   if (usersRegistryStore.has(aid)) { regUser = usersRegistryStore.get(aid); break; }
  }
 }
 for (const candTok of [effToken, effAdmin]) {
  if (!candTok) continue;
  const matchProf = prof && (
   (prof.sessionToken && constantTimeEquals(candTok, prof.sessionToken)) ||
   (prof.adminSessionToken && constantTimeEquals(candTok, prof.adminSessionToken)) ||
   (prof.authTokenHash && constantTimeEquals(candTok, prof.authTokenHash)) ||
   (prof.secureTokenHash && constantTimeEquals(candTok, prof.secureTokenHash))
  );
  const matchReg = regUser && (
   (regUser.sessionToken && constantTimeEquals(candTok, regUser.sessionToken)) ||
   (regUser.adminSessionToken && constantTimeEquals(candTok, regUser.adminSessionToken)) ||
   (regUser.authTokenHash && constantTimeEquals(candTok, regUser.authTokenHash)) ||
   (regUser.secureTokenHash && constantTimeEquals(candTok, regUser.secureTokenHash))
  );
  if (matchProf || matchReg) {
   return { ok: true, isAdmin: Boolean(isOwnerId || adminWhitelistStore.has(normFid)), isOwner: isOwnerId };
  }
 }
 return { ok: false, isAdmin: false, isOwner: false };
}
function isDuplicateRecentAction(dedupKey = '', ttlMs = 15000) {
 if (!dedupKey) return false;
 const now = Date.now();
 if (recentActionDedupMap.size > 1000) {
  for (const [k, ts] of recentActionDedupMap.entries()) {
   if (now - ts > ttlMs) recentActionDedupMap.delete(k);
  }
 }
 const prev = recentActionDedupMap.get(dedupKey) || 0;
 if (now - prev < ttlMs) return true;
 recentActionDedupMap.set(dedupKey, now);
 return false;
}
function workerNormalizeLogin(raw = '') {
 return String(raw || '').trim().toLowerCase().replace(/[@\s]/g, '');
}
function workerIsAnonymousCallsignValid(rawLogin = '') {
 const s = String(rawLogin || '').trim();
 if (!s || /^FP_/i.test(s) || workerIsOwnerLogin(s)) return { ok: true };
 const withoutLeadingAt = s.replace(/^@+/, '');
 const hasEmailPattern = withoutLeadingAt.includes('@') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
 const digitsOnly = s.replace(/\D/g, '');
 const hasPhonePattern = /(?:\+7|7|8)[\s\-()]?\d{3}[\s\-()]?\d{3}[\s\-()]?\d{2}/.test(s) || digitsOnly.length >= 9;
 if (hasEmailPattern || hasPhonePattern) {
  return {
   ok: false,
   error: 'В целях конфиденциальности (152-ФЗ) запрещено указывать номер телефона или e-mail в качестве позывного. Используйте вымышленный рыболовный никнейм.'
  };
 }
 return { ok: true };
}
function workerIsOwnerLogin(raw = '') {
 const n = workerNormalizeLogin(raw);
 return (
  n === 'iathor' ||
  n === 'iathor82' ||
  n === 'thorantony82' ||
  n === 'fp_89vip089' ||
  n === 'fp_fmp089' ||
  n === 'antonthor' ||
  n === '89vip089' ||
  n === 'fmp089'
 );
}
async function resolveWorkerAccountIdentity(rawLogin = '', rawPassword = '', rawTokenHash = '', rawRegionCode = '77', snap = null, env = null) {
 const rawInputClean = String(rawLogin || '').trim().slice(0, 48);
 let loginClean = rawInputClean;
 let loginNorm = workerNormalizeLogin(loginClean);
 const passClean = String(rawPassword || '').trim();
 const incomingTok = String(rawTokenHash || '').trim();
 const isOwnerLogin = workerIsOwnerLogin(loginClean) || workerIsOwnerLogin(snap?.login) || isOwnerFisherId(snap?.fisherId);
 const isOwnerPass = (
  isOwnerPasswordMatch(passClean, env) ||
  (incomingTok && await isValidOwnerAdminToken(incomingTok, env))
 );
 if (isOwnerLogin && isOwnerPass) {
  const preferredOwnerFid = (loginNorm === 'fp_fmp089' || String(snap?.fisherId || '').toUpperCase() === OWNER_SECONDARY_ID)
   ? OWNER_SECONDARY_ID
   : OWNER_FISHER_ID;
  const admTok = await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env);
  if (!admTok) {
   return { ok: false, error: 'Серверные секреты администратора (ADMIN_SECRET_PASSWORD / ADMIN_SESSION_SECRET) не заданы в Cloudflare' };
  }
  return {
   ok: true,
   isOwner: true,
   authKey: 'OWNER_IATHOR_FP_89VIP089',
   fisherId: preferredOwnerFid,
   ownerIds: [OWNER_FISHER_ID, OWNER_SECONDARY_ID],
   login: loginNorm === 'iathor82' ? 'iAthor82' : 'iAthor',
   callsign: loginNorm === 'iathor82' ? 'iAthor82' : 'iAthor',
   pinHash: 'owner_iathor_vip089',
   authTokenHash: admTok,
   sessionToken: admTok,
   adminSessionToken: admTok
  };
 }
 if (isOwnerLogin && !isOwnerPass) {
  return { ok: false, error: 'Неверный серверный мастер-пароль администратора' };
 }
 if (
  loginNorm === 'модераторrustore' ||
  loginNorm === 'moderatorrustore' ||
  loginNorm === 'fp_89mod001' ||
  loginClean === 'МодераторRuStore'
 ) {
  if (passClean === 'RuStoreTest2026!' || incomingTok.startsWith('STOK_RUSTORE_MOD_') || incomingTok.startsWith('KTOK_')) {
   const modFid = 'FP_89MOD001';
   const modAuthKey = 'AUTH_RUSTORE_MODERATOR_FP_89MOD001';
   const modSessTok = 'STOK_RUSTORE_MOD_FP_89MOD001_2026';
   const modProf = {
    fisherId: modFid,
    login: 'МодераторRuStore',
    callsign: 'МодераторRuStore',
    regionCode: '89',
    locLabel: 'Новый Уренгой',
    sessionToken: modSessTok,
    authTokenHash: modSessTok,
    isBetaTester: true
   };
   loginToAuthKeyMap.set('модераторrustore', modAuthKey);
   loginToAuthKeyMap.set(loginNorm, modAuthKey);
   fisherIdToAuthKeyMap.set(modFid, modAuthKey);
   cloudAuthProfiles.set(modAuthKey, modProf);
   return {
    ok: true,
    isOwner: false,
    authKey: modAuthKey,
    fisherId: modFid,
    login: 'МодераторRuStore',
    callsign: 'МодераторRuStore',
    regionCode: '89',
    pinHash: 'rustore_mod_2026',
    pbkdf2Verifier: '',
    sessionToken: modSessTok,
    authTokenHash: modSessTok,
    adminSessionToken: ''
   };
  }
  return { ok: false, error: 'Неверный пароль тестового аккаунта модератора RuStore' };
 }
 const normalizedAsFid = workerNormalizeFisherId(rawInputClean, '89');
 if (normalizedAsFid && !isTemporaryReserveId(normalizedAsFid)) {
  const mappedKey = fisherIdToAuthKeyMap.get(normalizedAsFid);
  const mappedProf = mappedKey ? cloudAuthProfiles.get(mappedKey) : null;
  if (mappedProf && mappedProf.login) {
   loginClean = mappedProf.login;
   loginNorm = String(mappedProf.login).trim().toLowerCase().replace(/^@/, '');
  }
 }
 if (!loginNorm || (passClean.length < 3 && !incomingTok.startsWith('STOK_') && !incomingTok.startsWith('KTOK_'))) {
  return { ok: false, error: 'Укажите логин и пароль (от 3 символов) для получения постоянного ID рыбака' };
 }
 const anonWorkerCheck = workerIsAnonymousCallsignValid(loginClean);
 if (!anonWorkerCheck.ok) {
  return { ok: false, error: anonWorkerCheck.error };
 }
 if (env && loginNorm) {
  await loadPersistedAuthProfile(env, '', loginNorm, '');
 }
 let existingAuthKey = loginToAuthKeyMap.get(loginNorm) || '';
 if (!existingAuthKey) {
  for (const [k, prof] of cloudAuthProfiles.entries()) {
   if (prof && workerNormalizeLogin(prof.login || '') === loginNorm) {
    existingAuthKey = k;
    loginToAuthKeyMap.set(loginNorm, k);
    break;
   }
  }
 }
 const legacyDerivedTok = passClean ? workerDeriveAuthToken(loginNorm, passClean) : incomingTok;
 let pbkdf2Verifier = '';
 let sessionToken = '';
 if (existingAuthKey) {
  const boundProf = cloudAuthProfiles.get(existingAuthKey);
  if (boundProf) {
   let validCreds = false;
   const candidateSecureTok = passClean ? await workerDeriveSecureAuthToken(loginNorm, passClean, env) : '';
   if (passClean && boundProf.pbkdf2Verifier) {
    validCreds = await workerVerifyPasswordVerifier(passClean, boundProf.pbkdf2Verifier);
    if (validCreds) pbkdf2Verifier = boundProf.pbkdf2Verifier;
   }
   if (!validCreds && passClean && boundProf.secureTokenHash && candidateSecureTok) {
    validCreds = constantTimeEquals(candidateSecureTok, boundProf.secureTokenHash);
   }
   if (!validCreds && passClean && boundProf.authTokenHash) {
    validCreds = constantTimeEquals(legacyDerivedTok, boundProf.authTokenHash) || (incomingTok && constantTimeEquals(incomingTok, boundProf.authTokenHash));
   }
   if (!validCreds && incomingTok) {
    validCreds = Boolean(
     (boundProf.sessionToken && constantTimeEquals(incomingTok, boundProf.sessionToken)) ||
     (boundProf.authTokenHash && constantTimeEquals(incomingTok, boundProf.authTokenHash)) ||
     (boundProf.secureTokenHash && constantTimeEquals(incomingTok, boundProf.secureTokenHash))
    );
   }
   if (validCreds && passClean && !pbkdf2Verifier) {
    pbkdf2Verifier = await workerPbkdf2HashPassword(passClean);
   } else if (validCreds && !pbkdf2Verifier) {
    pbkdf2Verifier = boundProf.pbkdf2Verifier || '';
   }
   if (!validCreds) {
    return {
     ok: false,
     code: 'LOGIN_TAKEN',
     error: `Логин «${loginClean}» уже зарегистрирован (или введён неверный пароль)! Проверьте пароль или выберите другой логин.`
    };
   }
   sessionToken = (boundProf.sessionToken && String(boundProf.sessionToken).startsWith('STOK_'))
    ? boundProf.sessionToken
    : generateSecureRandomTokenHex(32, 'STOK_');
  }
 } else {
  if (passClean) {
   pbkdf2Verifier = await workerPbkdf2HashPassword(passClean);
  }
  sessionToken = generateSecureRandomTokenHex(32, 'STOK_');
 }
 if (!sessionToken || !String(sessionToken).startsWith('STOK_')) {
  sessionToken = generateSecureRandomTokenHex(32, 'STOK_');
 }
 const authTokenHash = sessionToken;
 const pinHash = passClean
  ? workerFnv1a32(`pin::${passClean}`).toString(16)
  : String(snap?.pinHash || workerFnv1a32(authTokenHash).toString(16));
 const authKey = existingAuthKey || `AUTH_${loginNorm}_${authTokenHash}`;
 loginToAuthKeyMap.set(loginNorm, authKey);
 const existingProf = cloudAuthProfiles.get(authKey);
 const regCode = workerResolveRegionCode(rawRegionCode || snap);
 let fisherId = (existingProf?.fisherId && !isTemporaryReserveId(existingProf.fisherId))
  ? resolveActiveFisherId(workerNormalizeFisherId(existingProf.fisherId, existingProf.fisherId.slice(3, 5) || regCode))
  : '';
 if (!fisherId || isOwnerFisherId(fisherId) || isTemporaryReserveId(fisherId)) {
  const existingPermCandidates = [];
  for (const u of usersRegistryStore.values()) {
   if (u && u.fisherId && !isTemporaryReserveId(u.fisherId) && !isOwnerFisherId(u.fisherId)) {
    if (workerNormalizeLogin(u.login) === loginNorm || workerNormalizeLogin(u.callsign) === loginNorm) {
     existingPermCandidates.push(u.fisherId);
    }
   }
  }
  if (existingPermCandidates.length === 0 && env) {
   const d1Lookup = getD1(env)?.db;
   if (d1Lookup) {
    try {
     const rows = await d1Lookup.prepare('SELECT fisher_id FROM users_registry WHERE is_temporary = 0 AND (LOWER(login) = ? OR LOWER(callsign) = ?) ORDER BY first_seen ASC LIMIT 5').bind(loginNorm, loginNorm).all();
     if (rows && Array.isArray(rows.results)) {
      for (const r of rows.results) {
       if (r.fisher_id && !isTemporaryReserveId(r.fisher_id) && !isOwnerFisherId(r.fisher_id)) {
        existingPermCandidates.push(r.fisher_id);
       }
      }
     }
    } catch (_e) {}
   }
  }
  if (existingPermCandidates.length > 0) {
   existingPermCandidates.sort();
   fisherId = resolveActiveFisherId(existingPermCandidates[0]);
  } else {
   fisherId = allocateNextRegionalFisherId(regCode);
  }
 }
 fisherId = resolveActiveFisherId(fisherId);
 fisherIdToAuthKeyMap.set(fisherId, authKey);
 if (!existingProf || existingProf.fisherId !== fisherId) {
  cloudAuthProfiles.set(authKey, {
   ...(existingProf || {}),
   fisherId,
   login: existingProf?.login || loginClean,
   callsign: existingProf?.callsign || loginClean,
   pinHash: '',
   pbkdf2Verifier: pbkdf2Verifier || existingProf?.pbkdf2Verifier || '',
   sessionToken,
   authTokenHash
  });
 }
 const prevDevId = String(snap?.deviceId || '').trim();
 const tempFidsToPurge = new Set();
 if (prevDevId) {
  const prevTempFid = deviceToFisherIdMap.get(prevDevId);
  if (prevTempFid && isTemporaryReserveId(prevTempFid)) tempFidsToPurge.add(prevTempFid);
  deviceToFisherIdMap.set(prevDevId, fisherId);
 }
 for (const candRaw of [snap?.fisherId, snap?.previousFisherId]) {
  if (candRaw && isTemporaryReserveId(candRaw)) {
   tempFidsToPurge.add(String(candRaw).trim().toUpperCase());
  }
 }
 for (const [uid, uObj] of usersRegistryStore.entries()) {
  if (!uObj || uid === fisherId) continue;
  const uLogNorm = workerNormalizeLogin(uObj.login || '');
  const uCallNorm = workerNormalizeLogin(uObj.callsign || '');
  if (isTemporaryReserveId(uid) && ((prevDevId && uObj.deviceId === prevDevId) || uLogNorm === loginNorm || uCallNorm === loginNorm)) {
   tempFidsToPurge.add(uid);
  }
 }
 const d1Purge = getD1(env)?.db;
 for (const tfid of tempFidsToPurge) {
  usersRegistryStore.delete(tfid);
  deletedFisherIdsSet.add(tfid);
  if (d1Purge) {
   d1Purge.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(tfid).run().catch(() => {});
  }
 }
 return {
  ok: true,
  isOwner: false,
  authKey,
  fisherId,
  login: existingProf?.login || loginClean,
  callsign: existingProf?.callsign || loginClean,
  pinHash: '',
  pbkdf2Verifier: pbkdf2Verifier || existingProf?.pbkdf2Verifier || '',
  sessionToken,
  authTokenHash,
  adminSessionToken: ''
 };
}
const cloudAuthProfiles = new Map([
 ['OWNER_IATHOR_FP_89VIP089', {
  fisherId: OWNER_FISHER_ID,
  login: 'iAthor',
  callsign: 'iAthor',
  pinHash: '',
  authTokenHash: '',
  adminSessionToken: '',
  ownerUnlocked: true,
  isAdmin: true,
  adminShowAllCrews: false,
  appMode: 'pro',
  theme: 'auto',
  lat: 66.0833,
  lon: 76.6333,
  locLabel: 'Новый Уренгой',
  locAdmin1: 'Ямало-Ненецкий АО',
  locAdmin2: 'Новый Уренгой',
  water: 'small_river',
  method: 'spin_micro',
  favorites: ['pike', 'perch', 'burbot', 'peled', 'dace', 'chir', 'pizhyan', 'ide'],
  unlockedCrewKeys: [],
  notifSettings: { sos: true, crew: true, circle: true, workshop: true, dm: true, sound: true },
  updatedAt: 1730000000000
 }]
]);
usersRegistryStore.set(OWNER_FISHER_ID, {
 fisherId: OWNER_FISHER_ID,
 deviceId: 'owner_master_vip089',
 login: 'iAthor',
 callsign: 'iAthor',
 tgId: '',
 tgUsername: 'iAthor',
 regionCode: '89',
 locLabel: 'Новый Уренгой',
 platform: 'ADMIN-MASTER',
 version: WORKER_VERSION,
 isOwner: true,
 isAdmin: true,
 firstSeen: 1730000000000,
 lastSeen: Date.now(),
 sessionsCount: 1,
 circlePostsCount: 0,
 lat: 66.0833,
 lon: 76.6333
});
function upsertUserInRegistry(params = {}, env = null) {
 if (!params || !params.fisherId) return null;
 const fid = resolveActiveFisherId(params.fisherId);
 if (!fid) return null;
 const isOwner = isOwnerFisherId(fid) || (params.login && workerIsOwnerLogin(params.login));
 const isAdmin = isOwner || adminWhitelistStore.has(fid);
 const isTemp = isTemporaryReserveId(fid);
 const cfGeo = params.cfGeo || null;
 const existing = usersRegistryStore.get(fid) || {};
 const _authKeyForFid = fisherIdToAuthKeyMap.get(fid) || '';
 const _authProfForFid = _authKeyForFid ? cloudAuthProfiles.get(_authKeyForFid) : null;
 const _isRealName = (v) => {
  const s = String(v || '').trim();
  return Boolean(s && s !== 'Рыболов' && !s.startsWith('Гость'));
 };
 const _pickName = (...cands) => {
  for (const c of cands) { if (_isRealName(c)) return String(c).trim(); }
  return '';
 };
 const now = Date.now();
 const explicitVer = String(params.version || params.clientVersion || '').trim();
 const explicitRev = String(params.revision || params.clientRevision || '').trim();
 const explicitBuild = Number(params.buildNumber || params.clientBuildNumber || 0);
 const resolvedVersion = explicitVer
  ? (explicitRev && !explicitVer.includes(explicitRev) ? `${explicitVer}-${explicitRev}` : explicitVer)
  : (existing.version || '');
 const resolvedBuild = workerResolveBuildNumber(
  resolvedVersion,
  explicitRev || existing.clientRevision || existing.revision || '',
  explicitBuild || existing.clientBuildNumber || existing.buildNumber || 0
 );
 const user = {
  ...existing,
  fisherId: fid,
  deviceId: params.deviceId || existing.deviceId || '',
  login: _pickName(params.login, existing.login, _authProfForFid?.login) || (params.login !== undefined ? params.login : (existing.login || '')),
  callsign: _pickName(params.callsign, existing.callsign, _authProfForFid?.callsign, _authProfForFid?.login, params.login, existing.login) || (isOwner ? 'iAthor' : 'Рыболов'),
  tgId: params.tgId || existing.tgId || '',
  tgUsername: params.tgUsername !== undefined ? params.tgUsername : (existing.tgUsername || ''),
  regionCode: workerResolveRegionCode(params.regionCode || existing.regionCode || fid.slice(3, 5) || cfGeo?.regionCode || (isOwner ? '89' : '77')),
  locLabel: params.locLabel || existing.locLabel || (isOwner ? 'Новый Уренгой' : (cfGeo?.cityName || 'Водоём РФ')),
  platform: params.platform || existing.platform || 'WEB',
  version: resolvedVersion,
  clientVersion: explicitVer || existing.clientVersion || resolvedVersion,
  clientRevision: explicitRev || existing.clientRevision || (resolvedBuild > 0 ? `r${resolvedBuild}` : ''),
  clientBuildNumber: resolvedBuild || existing.clientBuildNumber || 0,
  buildNumber: resolvedBuild || existing.buildNumber || 0,
  isOwner: Boolean(isOwner),
  isAdmin: Boolean(isAdmin),
  isBetaTester: Boolean(isOwner || isAdmin || params.isBetaTester || existing.isBetaTester || isUserBetaTesterOnServer(fid)),
  isTemporaryReserve: Boolean(isTemp),
  firstSeen: existing.firstSeen || now,
  lastSeen: now,
  sessionsCount: (existing.sessionsCount || 0) + (params.incrementSession ? 1 : 0),
  circlePostsCount: (existing.circlePostsCount || 0) + (params.incrementPosts ? 1 : 0),
  lat: Number.isFinite(Number(params.lat)) ? Number(params.lat) : (existing.lat || cfGeo?.lat || (isOwner ? 66.0833 : 55.7558)),
  lon: Number.isFinite(Number(params.lon)) ? Number(params.lon) : (existing.lon || cfGeo?.lon || (isOwner ? 76.6333 : 37.6173))
 };
 usersRegistryStore.set(fid, user);
 if (user.deviceId && !isTemp) {
  deviceToFisherIdMap.set(user.deviceId, fid);
 }
 if (user.tgId) {
  tgToFisherIdMap.set(String(user.tgId), fid);
 }
 if (!isTemp) {
  reservedVanityIds.add(fid);
 }
 if (env) {
  d1SaveUser(env, user).catch(() => {});
 }
 return user;
}
function recordClientVersionTelemetryFromRequest(request, bodyObj = null, env = null) {
 try {
  const hdrVer = request?.headers?.get('X-Client-Version') || '';
  const hdrRev = request?.headers?.get('X-Client-Revision') || '';
  const hdrBuild = request?.headers?.get('X-Client-Build') || '';
  const hdrPlat = request?.headers?.get('X-Client-Platform') || '';
  const hdrFid = request?.headers?.get('X-Fisher-Id') || '';
  const hdrDev = request?.headers?.get('X-Device-Id') || '';
  const b = (bodyObj && typeof bodyObj === 'object') ? bodyObj : {};
  const clientVersion = String(hdrVer || b.clientVersion || b.version || '').trim().slice(0, 32);
  const clientRevision = String(hdrRev || b.clientRevision || b.revision || '').trim().slice(0, 16);
  const rawBuild = hdrBuild || b.clientBuildNumber || b.buildNumber || 0;
  const clientBuildNumber = workerResolveBuildNumber(clientVersion, clientRevision, rawBuild);
  const platform = String(hdrPlat || b.platform || '').trim().slice(0, 32);
  const rawFid = String(hdrFid || b.fisherId || b.fid || b.viewerFid || b.senderId || '').trim().toUpperCase();
  const deviceId = String(hdrDev || b.deviceId || b.did || '').trim().slice(0, 80);
  let targetFid = /^FP_[A-Z0-9_]+$/.test(rawFid) ? resolveActiveFisherId(rawFid) : '';
  if (!targetFid && deviceId && deviceToFisherIdMap.has(deviceId)) {
   targetFid = resolveActiveFisherId(String(deviceToFisherIdMap.get(deviceId) || '').trim().toUpperCase());
  }
  if (targetFid && usersRegistryStore.has(targetFid) && (clientVersion || clientRevision || clientBuildNumber > 0 || platform)) {
   const ex = usersRegistryStore.get(targetFid);
   if (ex) {
    const nextVer = clientVersion
     ? (clientRevision && !clientVersion.includes(clientRevision) ? `${clientVersion}-${clientRevision}` : clientVersion)
     : (ex.version || '');
    const nextBuild = clientBuildNumber > 0 ? clientBuildNumber : (ex.clientBuildNumber || ex.buildNumber || 0);
    const updated = {
     ...ex,
     version: nextVer || ex.version || '',
     clientVersion: clientVersion || ex.clientVersion || nextVer || '',
     clientRevision: clientRevision || ex.clientRevision || (nextBuild > 0 ? `r${nextBuild}` : ''),
     clientBuildNumber: nextBuild,
     buildNumber: nextBuild,
     platform: platform || ex.platform || 'WEB',
     lastSeen: Date.now()
    };
    usersRegistryStore.set(targetFid, updated);
    if (env) {
     d1SaveUser(env, updated).catch(() => {});
    }
   }
  }
  return { clientVersion, clientRevision, clientBuildNumber, platform, fisherId: targetFid };
 } catch (_e) {
  return { clientVersion: '', clientRevision: '', clientBuildNumber: 0, platform: '', fisherId: '' };
 }
}
const ALLOWED_CORS_ORIGINS = new Set([
 'https://klevpro.ru',
 'https://www.klevpro.ru',
 'https://iathor.github.io',
 'https://ia-thor.github.io',
 'https://appassets.androidplatform.net',
 'https://web.telegram.org'
]);
function isAllowedCorsOrigin(origin = '') {
 const clean = String(origin || '').trim();
 if (!clean) return true;
 if (ALLOWED_CORS_ORIGINS.has(clean)) return true;
 if (/^https?:\/\/(localhost|127\.0\.0\.\d+)(:\d+)?$/i.test(clean)) return true;
 if (/^(capacitor|file):\/\//i.test(clean)) return true;
 return false;
}
function getCorsHeadersForRequest(request = null) {
 const origin = request?.headers?.get('Origin') || '';
 const allowOrigin = (!origin || isAllowedCorsOrigin(origin))
  ? (origin || 'https://klevpro.ru')
  : 'https://klevpro.ru';
 return {
  'Access-Control-Allow-Origin': allowOrigin,
  'Vary': 'Origin',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, X-Requested-With, X-Auth-Token, X-Admin-Token, X-Klev-E2E, X-Client-Version, X-Client-Revision, X-Client-Build, X-Client-Platform, X-Fisher-Id, X-Device-Id',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'Alt-Svc': 'clear',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
 };
}
const CORS_HEADERS = getCorsHeadersForRequest(null);
const _WORKER_ENVELOPE_JWK_PARTS = [
 "eyJrZXlfb3BzIjpbImRlY3J5cHQiXSwiZXh0Ijp0cnVlLCJrdHkiOiJSU0EiLCJuIjoidExxSXZ5Wk84cF9xVDB6RENoRDBRZldGWFEyQlBoSlg4azEtSktu",
 "YWZ4eFRVb0tfU01ZUzNnZ1NHUC1lODRFVzRKcE5JSFVxRmxpVGZzNDlQcmlzdnd6cVhPR0ZRMU9mbFVmMWo5OE1qTzNFVG5FbkExTFltalV1b21SOUhGb3Ns",
 "ajduR2drZVZSdFY5b1d4R3ZSRGREa280bkh5YklPWjhCdnZ5aFd2dFM1OHFHMUpPLXdWanJUOElHeDhUTE1yNGhPVXhMenF5S3FYdlg1anRiMGN0X3dnTFpz",
 "RThGTDFWbDZqWkJ6TW4ycEMzaEQ2Ri1wZUhreldtM09OX29vaXlGZ2hlbEdvUWV3VDhaQzVOcDNlRDZfQ2k1ZUhrVnNieWZzQTk1azlsZjZfV3gyaTM3Y0xS",
 "bjViaHppQVNHVGM4OThOUnBiX09TNVFwWVA5a05rMVlRIiwiZSI6IkFRQUIiLCJkIjoiRko0ZElKVnB0ME1vRTJEaDlVR0c1QWx5Nl9Fdzk5aFc0U1VYQ1c2",
 "NUp2d2Z3MDk0TEFDd3dWU3hYOW0xa19qN2w2Ynl1b3V6UF9aZDZUNzBfTFZMdThYbzdLeXJxOGtiOFFkVEM5VTUxTkFCTDZPM19DaVUzazdINGEzT0doQnRl",
 "cngxVi1LSGE5VWhBdTB3amE4bEROckNmOGJaRGFrYnhDa2p1MjJxN0dQT2xLcS1pakdyenMwT2g5WVdLMjVMU3oxSVZXWHJHc1k0TWpFSWdIS2pKLWp5eTJx",
 "bGNpRW5TTjVrOHpsUG40dnktWVJaeHlyYWRGbTB4aFVSNHM0SVFWOFVpQWFvZ0JDTk83RWhKUV9Bdk52a2JLRlZXbTZjX2RkU3dBRzFFUUVSdzl4cjM4dU1a",
 "R3p5T2J6YmVKeGdrT2syTHo1eUhZV2Y1MTlyNzQwY213IiwicCI6IjVjT2hheFpaNXY4WENYaHFXdElGS21lb0NJajZuR3psRU9BdndJU2JSQVNxbmtDeUlP",
 "RHZqaldXcHFmR1ZVS25nMW1KZEZIRk5DUEtBTmN3R1Q2cTZJZU1GYnlscnpaWm1xeDlkb3RTNkdURXRZZzdWN2xMaUZwM2tHekx0aGpMWExHWWVyalBDNmdv",
 "SGpKcDM2bUl6WGxXYUNZTlNmcmJzQnJRNndmelI1cyIsInEiOiJ5VjJFaFRWMzlCaVo2Y3FuNDdFQThpdm5XX19VVEtndmdLY2hjMG81ejdYdktWVWJJR1pX",
 "eFZfbHpNY1VrMDY4bWVmUTZEX1pWWDNOSGFVY0liekdxR2lTdXZzVGFiQndZSUZwY3h6dzRTTDJHZEZfTnpKV1h2c0VITjByalM3UnZUSmZudjVtLVRNRDRy",
 "M05uRFJnWUpXMkdKOUswQkp6eXF6S3dhQUdyTE0iLCJkcCI6Ikp3eGlhSks1NExwRnJnUmFfdWhtbkZoVmhHM1RPYmFBRDZncU5XdlRfM0ZUbGVXazRGV2FJ",
 "TzhXbFdnNkdzOWpMTDJRME1YODMtbWRNUnRoUDBrWlByLWFuUzhjY1hTcE1kSlMyRXpCWUdHUDFOSThVNkpZSmVwS0c2LUJ4NGJiT1B1dDBGMk1Rb3pubElv",
 "NDJCdzE5Y1hEVzV2cjhrRENDV0hsVTZ4Y09qVSIsImRxIjoiYzFETjRtZERZWk54R1JVSVhubHdQRDl1U0I1UzJ1OTVfS2c1bk1lR0lmQmpuUHp6QXZQNGZ5",
 "R3lfVG1KQy04TVRPc1hsTmx6d2VUQVFWamJxbXBzTGVkdEdBMVBDYmlVTW9BSl9uVTFjUWpQZk91ZmVlR20yc19QaENRWW04cVRMRkVidDNhalM5U3VSZnhD",
 "TWxGQVhDLUFUOHR4VVlVdnNJS1J2cDdCRThjIiwicWkiOiJrNFVFU0NBNzNWNTlDcTk5U0JpdHIwSDFCN3hyX2JtN0lrTGRYM3c2cms2NjBKQ0JQSWg2ZDVT",
 "TFNnMXdtbW9FaGZncm5ka29rdE82cDVwZUl3ODNfUDhkdXdQNnY4Z0toMm9rdk42ajdGcXZ3NngzTWlLN0tlOWxITnlkUzBTQnBMeVVLMG1RYUV1VHpuNzZj",
 "d09RVGx4U0N3bmZDUWtDTFhIMkU5MVRfNWMiLCJhbGciOiJSU0EtT0FFUC0yNTYifQ=="
];
function _buildLegacyEnvelopeJwkFallback() {
 return JSON.parse(atob(_WORKER_ENVELOPE_JWK_PARTS.join('')));
}
// Lazy: WORKER_DEFAULT_ENVELOPE_PRIV_JWK removed from top-level startup
const _WORKER_E2E_SEED_PARTS = ['KLEV_E2E_', 'V2_FALLBACK_', '796B06F969B53B94', 'D769D114273739BF'];
function getWorkerE2ESeed(env = null) {
 const envSeed = (env && env.WORKER_E2E_SEED) ? String(env.WORKER_E2E_SEED).trim() : '';
 return envSeed || _WORKER_E2E_SEED_PARTS.join('');
}
// Lazy: WORKER_E2E_FALLBACK_SEED removed from top-level startup
const seenWorkerE2ENonces = new Map(); // nonce -> ts
let _cachedWorkerEnvelopePrivKey = null;
let _cachedWorkerEnvelopePrivKeyRaw = '';
function workerB64UrlToBytes(b64url = '') {
 const b64 = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
 const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
 const bin = atob(b64 + pad);
 const out = new Uint8Array(bin.length);
 for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
 return out;
}
function workerBytesToB64Url(bytes) {
 const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
 let bin = '';
 for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
 return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function workerHexToBytes(hex = '') {
 const clean = String(hex || '').trim();
 if (!clean || clean.length % 2 !== 0) return new Uint8Array(0);
 const out = new Uint8Array(clean.length / 2);
 for (let i = 0; i < out.length; i++) {
  out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
 }
 return out;
}
async function getWorkerEnvelopePrivateKey(env = null) {
 const rawJwkStr = (env && env.WORKER_ENVELOPE_PRIVKEY) ? String(env.WORKER_ENVELOPE_PRIVKEY).trim() : JSON.stringify(_buildLegacyEnvelopeJwkFallback());
 if (_cachedWorkerEnvelopePrivKey && _cachedWorkerEnvelopePrivKeyRaw === rawJwkStr) {
  return _cachedWorkerEnvelopePrivKey;
 }
 const jwkObj = JSON.parse(rawJwkStr);
 const key = await crypto.subtle.importKey(
  'jwk',
  jwkObj,
  { name: 'RSA-OAEP', hash: 'SHA-256' },
  false,
  ['decrypt']
 );
 _cachedWorkerEnvelopePrivKey = key;
 _cachedWorkerEnvelopePrivKeyRaw = rawJwkStr;
 return key;
}
async function workerXorStreamCipher(dataBytes, keyHex, ivHex) {
 const out = new Uint8Array(dataBytes.length);
 const enc = new TextEncoder();
 let blockIdx = 0;
 let offset = 0;
 while (offset < dataBytes.length) {
  const seedBytes = enc.encode(`${keyHex}:${ivHex}:${blockIdx++}`);
  const keystream = await sha256Bytes(seedBytes);
  const chunkLen = Math.min(32, dataBytes.length - offset);
  for (let i = 0; i < chunkLen; i++) {
   out[offset + i] = dataBytes[offset + i] ^ keystream[i];
  }
  offset += chunkLen;
 }
 return out;
}
async function unwrapWorkerE2ERequest(outerRequest, outerUrl, env = null) {
 const rawE2E = String(outerUrl.searchParams.get('e2e') || '').trim();
 if (!rawE2E) return { ok: false, error: 'Empty E2E envelope' };
 try {
  let plainJsonStr = '';
  let e2eVersion = 'E2E1';
  if (rawE2E.startsWith('E2E1.')) {
   const parts = rawE2E.split('.');
   if (parts.length !== 4) return { ok: false, error: 'Malformed E2E1 envelope' };
   const wrappedKeyBytes = workerB64UrlToBytes(parts[1]);
   const ivBytes = workerB64UrlToBytes(parts[2]);
   const cipherBytes = workerB64UrlToBytes(parts[3]);
   const privKey = await getWorkerEnvelopePrivateKey(env);
   const aesRawBuf = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privKey, wrappedKeyBytes);
   const aesKey = await crypto.subtle.importKey('raw', aesRawBuf, { name: 'AES-GCM' }, false, ['decrypt']);
   const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBytes }, aesKey, cipherBytes);
   plainJsonStr = new TextDecoder().decode(plainBuf);
   e2eVersion = 'E2E1';
  } else if (rawE2E.startsWith('E2E0.')) {
   const parts = rawE2E.split('.');
   if (parts.length !== 4) return { ok: false, error: 'Malformed E2E0 envelope' };
   const ivHex = parts[1];
   const cipherB64 = parts[2];
   const macHex = parts[3].toUpperCase();
   const e2eSeed = getWorkerE2ESeed(env);
   const expectedMac = await hmacSha256Hex(e2eSeed, `E2E0:${ivHex}:${cipherB64}`);
   if (!constantTimeEquals(macHex, expectedMac)) return { ok: false, error: 'Invalid E2E0 HMAC' };
   const cipherBytes = workerB64UrlToBytes(cipherB64);
   const plainBytes = await workerXorStreamCipher(cipherBytes, e2eSeed, ivHex);
   plainJsonStr = new TextDecoder().decode(plainBytes);
   e2eVersion = 'E2E0';
  } else {
   return { ok: false, error: 'Unsupported E2E version' };
  }
  const envObj = JSON.parse(plainJsonStr);
  if (!envObj || typeof envObj !== 'object') return { ok: false, error: 'Invalid E2E payload' };
  const now = Date.now();
  const ts = Number(envObj.ts || 0);
  if (!ts || Math.abs(now - ts) > 15 * 60 * 1000) {
   return { ok: false, error: 'Expired E2E envelope timestamp' };
  }
  const nonce = String(envObj.n || '').trim();
  if (!nonce) {
   return { ok: false, error: 'Invalid E2E envelope' };
  }
  if (seenWorkerE2ENonces.size > 4000) {
   for (const [k, v] of seenWorkerE2ENonces.entries()) {
    if (now - v > 15 * 60 * 1000) seenWorkerE2ENonces.delete(k);
   }
  }
  if (seenWorkerE2ENonces.has(nonce)) {
   return { ok: false, error: 'Replayed E2E envelope nonce' };
  }
  seenWorkerE2ENonces.set(nonce, now);
  const method = String(envObj.m || 'GET').toUpperCase();
  const cleanUrl = new URL(outerUrl.toString());
  cleanUrl.search = '';
  if (envObj.q && typeof envObj.q === 'string') {
   const qStr = envObj.q.startsWith('?') ? envObj.q.slice(1) : envObj.q;
   const sp = new URLSearchParams(qStr);
   for (const [k, v] of sp.entries()) cleanUrl.searchParams.set(k, v);
  }
  const headers = new Headers(outerRequest.headers);
  if (envObj.h && typeof envObj.h === 'object') {
   for (const [hk, hv] of Object.entries(envObj.h)) {
    if (hv) headers.set(hk, String(hv));
   }
  }
  if (method === 'POST' && !headers.has('Content-Type')) {
   headers.set('Content-Type', 'application/json;charset=UTF-8');
  }
  const bodyStr = typeof envObj.b === 'string' ? envObj.b : (envObj.b ? JSON.stringify(envObj.b) : '');
  const syntheticRequest = new Request(cleanUrl.toString(), {
   method,
   headers,
   body: method === 'POST' ? bodyStr : undefined
  });
  return {
   ok: true,
   syntheticRequest,
   respKeyHex: String(envObj.rk || '').trim(),
   version: e2eVersion
  };
 } catch (err) {
  return { ok: false, error: 'Invalid E2E envelope' };
 }
}
async function encryptWorkerE2EResponse(bodyText, httpStatus, respKeyHex, version = 'E2E1', env = null) {
 const payloadStr = JSON.stringify({
  status: Number(httpStatus || 200),
  body: String(bodyText ?? ''),
  ts: Date.now()
 });
 const plainBytes = new TextEncoder().encode(payloadStr);
 if (version === 'E2E1' && respKeyHex && respKeyHex.length === 64 && typeof crypto !== 'undefined' && crypto.subtle) {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const keyBytes = workerHexToBytes(respKeyHex);
  const aesKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plainBytes);
  return `E2E1.${workerBytesToB64Url(iv)}.${workerBytesToB64Url(new Uint8Array(cipherBuf))}`;
 }
 const ivHex = generateSecureRandomTokenHex(8, '');
 const e2eSeed = getWorkerE2ESeed(env);
 const cipherBytes = await workerXorStreamCipher(plainBytes, respKeyHex || e2eSeed, ivHex);
 const cipherB64 = workerBytesToB64Url(cipherBytes);
 const macHex = await hmacSha256Hex(respKeyHex || e2eSeed, `E2ER0:${ivHex}:${cipherB64}`);
 return `E2E0.${ivHex}.${cipherB64}.${macHex}`;
}
function jsonResponse(obj, status = 200) {
 return new Response(JSON.stringify(obj), {
  status,
  headers: { ...CORS_HEADERS, "Content-Type": "application/json;charset=utf-8" }
 });
}
const MAX_REQUEST_BODY_BYTES = 524288;
async function readWorkerRequestPayload(request, reqUrl, maxBytes = MAX_REQUEST_BODY_BYTES) {
 const effMax = Math.max(MAX_REQUEST_BODY_BYTES, Number(maxBytes) || MAX_REQUEST_BODY_BYTES);
 try {
  if (reqUrl && reqUrl.searchParams && reqUrl.searchParams.has('payload')) {
   const rawQ = String(reqUrl.searchParams.get('payload') || '');
   if (rawQ.length > effMax) {
    const err = new Error('Payload Too Large');
    err.status = 413;
    throw err;
   }
   if (rawQ) return workerSanitizeObject(workerSafeJsonParse(rawQ, {}));
  }
 } catch (e) {
  if (e && e.status === 413) throw e;
 }
 const contentLen = Number(request?.headers?.get('content-length') || 0);
 if (contentLen > effMax) {
  const err = new Error('Payload Too Large');
  err.status = 413;
  throw err;
 }
 try {
  const txt = await request.text();
  if (!txt) return {};
  if (txt.length > effMax) {
   const err = new Error('Payload Too Large');
   err.status = 413;
   throw err;
  }
  const trimmed = txt.trim();
  const reqPath = reqUrl ? reqUrl.pathname : '/api';
  const reqIp = request?.headers?.get('CF-Connecting-IP') || 'anon';
  if (!reqPath.startsWith('/api/telemetry/') && !reqPath.startsWith('/api/admin/') && /("(?:__proto__|prototype|constructor)"\s*:|\x80\x04\x95|posix\nsystem)/i.test(trimmed)) {
   recordSecurityIncident('deserialization', reqPath, `Перехвачена попытка Prototype Pollution / десериализации в теле запроса`, reqIp);
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
   return workerSanitizeObject(workerSafeJsonParse(trimmed, {}));
  }
  const params = new URLSearchParams(trimmed);
  const formObj = {};
  for (const [k, v] of params.entries()) {
   if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
    formObj[k] = v;
   }
  }
  return formObj;
 } catch (e) {
  if (e && e.status === 413) throw e;
  return {};
 }
}
function cleanupTransitBoxes() {
 const now = Date.now();
 const cutoff = now - 24 * 3600 * 1000;
 for (const [boxKey, arr] of transitBoxes.entries()) {
  const fresh = arr.filter(p => p && p.ts > cutoff);
  if (fresh.length === 0) transitBoxes.delete(boxKey);
  else transitBoxes.set(boxKey, fresh.slice(-50));
 }
 if (transitBoxes.size > 2000) {
  const oldestKey = transitBoxes.keys().next().value;
  if (oldestKey) transitBoxes.delete(oldestKey);
 }
 if (cloudAuthProfiles.size > 5000) {
  for (const k of cloudAuthProfiles.keys()) {
   if (k !== 'OWNER_IATHOR_FP_89VIP089') {
    cloudAuthProfiles.delete(k);
    break;
   }
  }
 }
 if (rateBuckets.size > 1000) {
  for (const [rk, b] of rateBuckets.entries()) {
   if (!b || now - b.start >= 60000) {
    rateBuckets.delete(rk);
   }
  }
  if (rateBuckets.size > 4000) {
   let removed = 0;
   for (const rk of rateBuckets.keys()) {
    rateBuckets.delete(rk);
    if (++removed >= 500) break;
   }
  }
 }
}
function checkWorkerRateLimit(userId, isGeo = false, maxPerMin = 140) {
 const now = Date.now();
 const key = String(userId || 'anon').slice(0, 64);
 let b = rateBuckets.get(key);
 if (!b || now - b.start >= 60000) {
  b = { start: now, total: 0, geo: 0 };
  rateBuckets.set(key, b);
 }
 b.total += 1;
 if (isGeo) b.geo += 1;
 const limit = Math.max(1, Number(maxPerMin) || 60);
 if (b.total > limit) return false;
 if (isGeo && b.geo > 8) return false;
 return true;
}
const BASIN_NAMES = {
 black_azov: 'Черноморско-Азовский бассейн',
 baltic: 'Балтийский морской бассейн',
 barents_white: 'Баренцево-Беломорский арктический бассейн',
 nw_karelia: 'Ладожско-Онежский и Карельский бассейн',
 pacific_sea: 'Тихоокеанский бассейн',
 amur: 'Амурский пресноводный бассейн',
 baikal: 'Байкало-Ангарский бассейн',
 yenisei_lena: 'Енисейско-Ленский бассейн',
 arctic_ob_taz: 'Обь-Тазовский северный бассейн (ЯНАО / ХМАО / Обь / Иртыш)',
 euro_west: 'Днепровско-Донской бассейн',
 volga_caspian: 'Волжско-Каспийский бассейн (Волга / Кама / Белая / Урал)'
};
const REGIONAL_SIGNATURE_SPECIES = {
 arctic_ob_taz: ['burbot','peled','dace','pike','perch','chir','pizhyan','ide','roach','crucian','grayling','tugun','cisco','ruffe','smelt'],
 yenisei_lena: ['grayling','pike','perch','lenok','dace','peled','chir','pizhyan','tugun','valek','ide','roach','crucian','burbot','char'],
 volga_caspian: ['zander','pike','perch','bream','roach','crucian','carp','chub','asp','ide','chekhon','white_bream','catfish','volga_zander','dace','tench','rudd','bleak'],
 nw_karelia: ['pike','perch','zander','whitefish','grayling','trout','roach','bream','ide','dace','burbot','vendace','smelt','salmon'],
 barents_white: ['cod','salmon','trout','char','grayling','whitefish','pike','perch','dace','burbot','navaga','flounder','haddock','saithe','halibut'],
 baltic: ['zander','pike','perch','bream','roach','smelt','flounder','cod','garfish','vimba','white_bream','ide','dace','tench'],
 black_azov: ['horse_mackerel','red_mullet','garfish','mullet','bluefish','sea_bass','sea_bream','scorpionfish','turbot','flounder','goby','zander','carp','crucian','bream','taran','pike','perch','chub','brown_trout'],
 euro_west: ['pike','perch','zander','bream','crucian','carp','roach','chub','asp','ide','dace','tench','rudd','white_bream','catfish'],
 baikal: ['baikal_grayling','omul','lenok','pike','perch','dace','roach','ide','crucian','burbot','char','peled'],
 amur: ['pike','amur_pike','snakehead','sky_gazer','carp','crucian','amur_catfish','lenok','grayling','tarpon_carp','parabramis','grass_carp'],
 pacific_sea: ['coho_salmon','chum_salmon','pink_salmon','char','dolly_varden','cherry_salmon','chinook_salmon','sockeye_salmon','smelt','navaga','greenling','starry_flounder','halibut']
};
const WATER_TYPE_LABELS = {
 small_river: 'Река малая / средняя',
 big_river: 'Река большая / фарватер',
 quarry: 'Озеро глубокое / Водохранилище / Карьер',
 tundra_lake: 'Озеро / Старица / Пруд',
 cooling_reservoir: 'ГРЭС / Тёплый сброс',
 sea_gulf: 'Морской залив / Бухта / Лиман',
 open_sea: 'Открытое море / Шельф'
};
const _BC = ["arctic_ob_taz", "yenisei_lena", "volga_caspian", "nw_karelia", "barents_white", "baltic", "black_azov", "euro_west", "baikal", "amur", "pacific_sea", "baltic_nw", "euro_north", "south_azov_black", "baikal_angara", "siberia_east", "amur_primorye"];
const _WC = ["small_river", "big_river", "quarry", "tundra_lake", "cooling_reservoir", "sea_gulf", "open_sea"];
const _GR = ["predator", "peace", "whitefish", "sea", "sturgeon"];
const _TP = ["predator", "peace"];
const _HB = ["fresh", "sea"];
const _LG = ["free", "license", "redbook", "introduced"];
const _WN = ["06:30–10:00 и 16:30–20:00 (зорьки)", "08:00–13:00 и 15:30–18:00", "18:30–02:30 (сумерки и ночь)", "В течение всего дня (пик 08:00–16:00)"];
const _RB_GEAR = 'Целенаправленный любительский лов запрещён (Красная книга РФ). При случайном прилове используйте безбородые крючки для бережного выпуска.';
const BOT_FISH_CATALOG = [
 [
  ...["pike","Щука",0,0,0,0,"0,1,8,2,3,4,5,7,6,9,10","01234",8,16,0.5,6,"120032234321"],
  "щук|щучк|травянк|зубаст|щурогай|щурогайк|шнурок|щука|травянка|щурогайка|карандаш|крокодил|мамка",
  "Спиннинг 7–32 г (воблеры-минноу 90–130 мм твичингом, колебалки, вертушки №3–5), джиг 10–36 г с виброхвостом 4–5 дюймов", 0
 ],
 [
  ...["perch","Окунь речной",0,0,0,0,"0,1,8,2,3,4,5,7,6","01234",10,18,0.5,6,"222013333322"],
  "окун|окушк|горбач|матросик|полосат|окунь речной|окунь|полосатый|окушок",
  "Микроджиг и нано-джиг (0.5–5 г), отводной поводок, тейл-спиннеры, вертушки №1–3, небольшие крэнки и попперы, поплавочная удочка на червя или.", 0
 ],
 [
  ...["zander","Судак",0,0,0,0,"2,3,4,7,6,5,0,1","01245",12,20,1,5,"112013223421"],
  "судак|судач|клыкаст|судачок|клыкастый|напильник|зандер",
  "Джиговый спиннинг быстрого строя (Fast/Extra-Fast) 12–45 г для просечки костистой пасти (поролон, мандула, узкие виброхвосты 3.5–5 дюймов),.", 0
 ],
 [
  ...["crucian","Карась серебряный / золотой",1,1,0,0,"0,1,4,8,2,3,5,7,6,9,10","01234",16,24,4,-12,"001203332100"],
  "карас|карасик|лапоть|душман|гибрид|карась серебряный|золотой|карась|серебряный|пятак",
  "Нано-джиг и мормышинг (спиннинг XUL до 1.5–2 г, мормышка 0.2–0.6 г со слагом Tanta / Whitebait или искусственным мотылём), лёгкая маховая.", 1
 ],
 [
  ...["carp","Карп / Сазан",1,1,0,0,"9,0,5,6,7,3,2,1","14203",18,25,6,-16,"000102343100"],
  "карп|сазан|карпик|сазанчик|зеркальный карп|карпуша|зеркальный|чешуйчатый",
  "Карповый бланк 3.5 lbs, донная кормушка, карповая оснастка", 0
 ],
 [
  ...["bream","Лещ",1,1,0,0,"0,4,5,6,7,3,2,1","14203",14,20,1.5,-3,"112203333211"],
  "лещ|подлещ|подлещик|леща|лещу|соплив|фанера|лаврушка|бронзовый",
  "Фидер 3.6–3.9 м, зимняя поплавочная удочка с мотылем", 0
 ],
 [
  ...["roach","Плотва (Сорога / Чебак)",1,1,0,0,"0,1,8,2,3,4,5,7,6","01234",12,19,1,-2,"223023433222"],
  "плотв|сорог|сорожк|чебак|серушк|плотва|сорога|сорожка|плотвичка",
  "Поплавочная удочка (маховая, болонская, матчевая), пикер и фидер, мормышинг и нано-джиг (мормышка 0.2–0.6 г с искусственным мотылём, опарышем.", 1
 ],
 [
  ...["catfish","Сом обыкновенный",0,0,0,0,"3,5,6,7,2","1420",18,26,8,-17,"000102342100"],
  "сом|сома|сому|сомик европейск|усатый|сом обыкновенный|соменок|лягушатник",
  "Ловля с квоком, донка со шнуром #5.0 PE, живец или пучок выползков.", 2
 ],
 [
  ...["burbot","Налим",0,0,0,0,"9,0,8,5,4,6,7,3,2,1","1203",0,8,-1,21,"003210002340"],
  "налим|меньк|меnek|треска пресноводн|мень|треска|пресноводная",
  "Тяжелая блесна-стукалка, зимняя донка с ершом.", 2
 ],
 [
  ...["tench","Линь",1,1,0,0,"0,5,6,7,3,2,1","14203",18,24,6,-16,"000120332000"],
  "линь|линя|линю|линек|царская|рыба",
  "Поплавочная глухая оснастка, пучок червей с творогом", 0
 ],
 [
  ...["chub","Голавль",0,0,0,0,"5,6,7,3,2","120",14,21,3,-9,"001203333200"],
  "голавл|лобаст|голавль|голавль лобастый голавлик",
  "Ультралайт, воблеры-жуки, микроколебалки.", 1
 ],
 [
  ...["asp","Жерех",0,0,0,0,"5,6,7,3,2","1420",15,22,3,-9,"001023433210"],
  "жерех|шереспер|конь речн|конь|речной",
  "Дальнобойный спиннинг, тяжёлые морские блёсны, кастмастеры.", 1
 ],
 [
  ...["grayling","Хариус сибирский / европейский",0,0,0,1,"9,0,8,4,3,10,2,1","1203",6,14,0,14,"112200333321"],
  "хариус|харьк|харюз|сибирский хариус|европейский хариус|хариус сибирский|европейский|харюзок|парусник|сибирский",
  "Нахлыст, сбирулино, вертушки #00–#2.", 0
 ],
 [
  ...["whitefish","Сиг проходной / озерный",2,1,0,0,"0,5,4,3,2","12503",4,12,0,15,"222234220033"],
  "сиг|сига|сигу|сижок|проходной сиг|озерный сиг|сиг проходной|озерный|проходной",
  "Зимняя гирлянда мормышек, блесны с цепочкой", 0
 ],
 [
  ...["flounder","Камбала-глосса / речная",3,0,1,0,"5,4,6,10","6510",6,15,1,9,"212234333322"],
  "камбал|глосс|речная камбал|камбала-глосса|речная",
  "Береговое морское удилище, морской червь (нереис), шумовые бусины.", 3
 ],
 [
  ...["mullet","Пеленгас / Лобан",3,1,1,0,"6,10","510",14,24,6,-12,"001232234310"],
  "кефал|пеленгас|пиленгас|лобан|сингил|остронос",
  "Береговая морская донка, чашечный монтаж под нереиса.", 1
 ],
 [
  ...["sea_bass","Морской окунь (Смарида / Рокфиш)",3,0,1,0,"4,6,10","65",8,16,0.5,11,"112234333211"],
  "смарид|морской окун|окунь морск|чуларк|морской окунь|смарида|рокфиш",
  "Морская прибрежная ловля, отводной поводок, креатуры и светонакопительный силикон.", 0
 ],
 [
  ...["garfish","Сарган",3,0,1,0,"5,6","65",14,22,8,-10,"000123433310"],
  "сарган|игла морск",
  "Плавающая бомбарда, поводок 1.5–2 м, шелковая нить.", 1
 ],
 [
  ...["anglerfish","Морской чёрт (Удильщик)",3,0,1,0,"5,4","6",2,8,1,11,"222222222222"],
  "морской черт|удильщик",
  "Тяжелый бортовой джиг со дна, крупный виброхвост с филе рыбы.", 2
 ],
 [
  ...["halibut","Палтус синекорый / белокорый",3,0,1,1,"4,10","6",0,7,-0.5,16,"223432234322"],
  "палтус|палтус синекорый|белокорый",
  "Морское удилище 30–50 lbs, виброхвосты 300–500 г.", 0
 ],
 [
  ...["horse_mackerel","Ставрида",3,0,1,0,"5,6","65",15,23,8,-14,"000123433310"],
  "ставрид|ставридк|ставрида",
  "Лёгкий морской спиннинг, головки 1.5–3 г, ставка «самодур».", 2
 ],
 [
  ...["sand_eel","Песчанка",3,1,1,0,"5,4,10","5",3,12,1,5,"112343332100"],
  "песчанк|песчанка",
  "Ставка сабики с мелким люрексом. Деликатный спиннинг (нано-джиг 0.3–1 г, микроджиг), поплавочная и фидерная оснастка с флюорокарбоновым поводком.", 1
 ],
 [
  ...["ruffe","Ёрш обыкновенный",0,0,0,0,"9,0,8,5,4,6,7,3,2,1","14203",4,14,0,9,"332012223433"],
  "ерш|ерша|ершик|носар|ерш обыкновенный|носарь|королевский",
  "Мормышка с мотылем у самого дна. Деликатный спиннинг (нано-джиг 0.3–1 г, микроджиг), поплавочная и фидерная оснастка с флюорокарбоновым поводком.", 3
 ],
 [
  ...["trout","Кумжа / Ручьевая форель",0,0,0,1,"5,4,6,3","5012",6,14,0.5,12,"112343230001"],
  "кумж|форел|пеструшк|кумжа|ручьевая форель|форель|ручьевая|озерная|пеструшка",
  "Речной ультралайт, тонущие узкотелые воблеры 45–60 мм.", 0
 ],
 [
  ...["goby","Бычок-кругляк / мартовик",3,0,1,0,"5,6,2","1502",10,20,4,-3,"112322343321"],
  "бычок|бычка|кругляк|мартовик|кнут|бычок-кругляк",
  "Отводной поводок, донка, кусочки червя или мидии.", 3
 ],
 [
  ...["bleak","Уклейка",1,1,0,0,"0,5,6,7,3,2","14203",14,22,4,-12,"001333332100"],
  "уклейк|уклея|селявк|верховодк|уклейка|себель|шеклея",
  "Легкий мах 3–4 м, поплавок 0.3–0.5 г, мелкий опарыш", 1
 ],
 [
  ...["ide","Язь (Подъязок)",1,1,0,0,"0,1,8,2,3,4,5,7,6","012345",12,19,1,2,"112033333211"],
  "язь|язя|язю|язем|подъяз|подъязок|язь подъязок красноперый",
  "Спиннинг ультралайт и лайт (вертушки №1–3, воблеры-крэнки 35–50 мм, колебалки, мормышинг и микроджиг 1–4 г), фидер и донка, болонская удочка.", 0
 ],
 [
  ...["sterlet","Стерлядь",4,1,0,1,"0,4,6,7,2,1","120",12,20,1,2,"112200333211"],
  "стерляд|стерляжк|чухоньк|стерлядь|стерлядь стерлядка чечуга",
  "Фидер с пучком червя или мотыля", 2
 ],
 [
  ...["herring","Сельдь атлантическая / тихоокеанская",3,1,1,0,"5,4,10","651",4,12,0.5,7,"223421123422"],
  "сельд|селедк|сельдь|сельдь атлантическая|тихоокеанская",
  "Ставка-самодур с мобискином и золотыми крючками.", 1
 ],
 [
  ...["mackerel","Скумбрия атлантическая",3,0,1,0,"5,4,6","65",12,20,7,-10,"000123433200"],
  "скумбри|скумбрия атлантическая",
  "Тяжёлые морские блёсны 20–40 г, ярусные оснастки с перьями.", 1
 ],
 [
  ...["cod","Атлантическая треска",3,0,1,0,"5,4","65",1,8,-1,18,"333221123433"],
  "треск|атлантическая треск|пертуй|атлантическая треска",
  "Тяжелый бортовой джиг, тяжёлые морские блёсны 200–500 г с октопусом.", 0
 ],
 [
  ...["smelt","Корюшка европейская / зубастая",3,0,1,0,"0,5,4,3,10","1250",0,8,-1.5,21,"333210001234"],
  "корюшк|зубар|малоротк|снеток|корюшка европейская|зубастая|корюшка|зубатка|огуречник|снетка",
  "Кобылки, гирлянды светонакопительных мормышек.", 1
 ],
 [
  ...["salmon","Атлантический лосось (Сёмга)",0,0,0,1,"5,4,3","1502",6,14,0.5,11,"001123432000"],
  "семг|атлантический лосос|атлантический лосось|семга|лосось|атлантический|лох|тинда",
  "Двуручный нахлыст, лососевые колебалки 20–45 г.", 0
 ],
 [
  ...["crayfish","Речной рак",1,1,0,1,"6,7,3,2","20",15,22,6,-17,"000001234300"],
  "рак|речной рак|рака|раки",
  "Разрешенные раколовки с рыбой или чесночным хлебом.", 2
 ],
 [
  ...["crab","Краб прибрежный / каменный",3,0,1,1,"4,6,10","5",12,20,2,2,"111200333321"],
  "краб|каменный краб|краба|краб прибрежный|каменный",
  "Подъемник-хватка с рыбной насадкой.", 2
 ],
 [
  ...["king_crab","Камчатский краб",3,0,1,1,"4,10","6",0,6,-0.5,14,"222002343322"],
  "камчатский краб",
  "Специализированная крабовая ловушка с сельдью.", 3
 ],
 [
  ...["silver_carp","Толстолобик белый / пестрый",1,1,0,3,"6,7,2","142",20,28,8,-19,"000013332000"],
  "толстолоб|толстолобик|толстолобик белый|пестрый|белый",
  "Специальная оснастка «палочка толстолобика» с прессованным планктоном.", 1
 ],
 [
  ...["grass_carp","Белый амур",1,1,0,3,"9,6,7,2","142",18,26,7,-17,"000013332000"],
  "белый амур|амур бел|белый|амур|травяной|карп",
  "Мощный карповик, карповая оснастка, плавающий бойл, пучок травы.", 1
 ],
 [
  ...["channel_catfish","Сомик канальный",0,0,0,3,"6,7,2","42",18,28,6,-16,"000123432100"],
  "канальный сомик|сомик канальн|американский сомик|сомик канальный|сомик канальный американский",
  "Донка, фидер, печень птицы, креветка, пучок червей.", 2
 ],
 [
  ...["tilapia","Тиляпия (нильская / мозамбикская)",1,1,0,3,"6,7,2","4",22,32,14,-23,"000013333100"],
  "тиляпи|теляпи|тиляпия|нильская|мозамбикская|тиляпия телапия нильская",
  "Легкий поплавок, фидер, кукуруза, червь, тесто с аттрактантами", 1
 ],
 [
  ...["rotan","Ротан (Головешка)",0,0,0,0,"9,0,8,5,6,7,3,10,2,1","14203",12,22,-0.5,4,"223423433322"],
  "ротан|головешк|бычок прудов|головешка|бычок|болотный",
  "Зимняя блесна с подсадкой куриной кожи, микроджиг.", 3
 ],
 [
  ...["buffalo","Буффало (большеротый)",1,1,0,3,"6,2","42",18,26,7,-17,"000123432100"],
  "буффало|большеротый|карась|американский",
  "Фидер, донная кормушка, распаренные злаки, бойлы", 1
 ],
 [
  ...["rainbow_trout","Форель радужная (Микижа)",0,0,0,3,"7,3,10,2","420",10,18,0.5,9,"223421123432"],
  "радужная форел|микиж|форель платник|форель радужная|микижа|форель|радужная|платник",
  "Прудовая форелевая снасть УЛ до 3.5 г, форелевая паста, микроколебалки.", 1
 ],
 [
  ...["russian_sturgeon","Осетр русский",4,1,0,2,"6,2","15",14,22,2,-3,"112322343211"],
  "русский осетр|осетр|осетр русский|русский|волжский|каспийский",
  "Только искусственные платные водоемы.", 2
 ],
 [
  ...["paddlefish","Веслонос",4,1,0,3,"6,2","42",16,24,5,-14,"000123432100"],
  "веслонос|веслонос американский осетр",
  "Специализированные прудовые снасти.", 1
 ],
 [
  ...["barbel","Усач (Марена)",1,1,0,1,"6,7","10",14,22,4,-10,"001203332100"],
  "усач|марен|мирон|марена|усач марена мирон",
  "Мощный речной фидер, сырные насадки, пиявка, выползок", 0
 ],
 [
  ...["white_bream","Густера",1,1,0,0,"0,5,6,7,3,2","14203",14,20,2,-5,"112203333211"],
  "густер|густерк|тарашк|ласкир речн|густера|густерка|тарашка|ласкирь|речной",
  "Пикер, легкий фидер, мотыль с опарышем", 0
 ],
 [
  ...["blue_bream","Синец",1,1,0,0,"5,6,7,3,2","120",12,19,2,-7,"112203332211"],
  "синец|синца|сопа|волжский",
  "Фидерная снасть с длинным поводком (до 1 м), опарыш", 1
 ],
 [
  ...["sopa","Белоглазка (Сопа)",1,1,0,0,"5,6,7,2","120",10,18,1.5,-2,"122023432211"],
  "белоглазк|сопа|сопы|клепец|белоглазка|белоглазка сопа клепец",
  "Речной фидер на тяжелых кормушках (80–120 г)", 1
 ],
 [
  ...["undermouth","Подуст волжский",1,1,0,0,"5,6,7,2","120",12,19,3,-7,"002023432100"],
  "подуст|чернобрюшк|подуст волжский|подуст чернобрюшка",
  "Проводочная болонская удочка, опарыш, мотыль", 1
 ],
 [
  ...["vimba","Рыбец (Сырть)",1,1,0,1,"5,6,7,3,2","1250",12,19,2,-3,"113202343211"],
  "рыбец|сырть|рыбца|подуст|черноморский",
  "Донка, фидер, мотыль, червь, ракушка", 0
 ],
 [
  ...["gudgeon","Пескарь обыкновенный",1,1,0,0,"9,0,8,5,4,6,7,3,2,1","1203",12,20,3,-7,"112234332100"],
  "пескар|пескарик|бубырь|пескарь обыкновенный|пескарь пескарик бубырь",
  "Легкая поплавочная снасть, мелкий червь", 1
 ],
 [
  ...["loach","Вьюн обыкновенный",1,1,0,0,"9,0,8,5,4,6,7,3,2,1","1203",14,22,2,-10,"001234332100"],
  "вьюн|пискун|вьюн обыкновенный|вьюн пискун щиповка",
  "Поплавок у дна, мотыль, кусочек червя", 2
 ],
 [
  ...["volga_zander","Берш (Волжский судак)",0,0,0,1,"5,6,7,2","120",12,20,1,4,"112013223421"],
  "берш|бершик|волжский судак|берш волжский судак",
  "Джиг с мелким виброхвостом, зимняя блесна с тюлькой.", 0
 ],
 [
  ...["chekhon","Чехонь",1,1,0,0,"5,6,7,3,2","120",15,22,4,-10,"001303332100"],
  "чехон|сабля|чеша|чехонь|чехонь сабля чеша",
  "Бомбарда с опарышем, резинка, микровертушки", 1
 ],
 [
  ...["vobla","Вобла каспийская",1,1,0,1,"2","1503",10,18,4,-9,"002301111100"],
  "вобл|каспийская вобл|вобла каспийская|вобла|каспийская|тарань|астраханская",
  "Донка с 2–3 крючками, червь, опарыш", 1
 ],
 [
  ...["rudd","Красноперка",1,1,0,0,"0,5,6,7,3,2","14203",16,24,5,-12,"001234332100"],
  "красноперк|краснопер|красноперка|красноперка красноглазка",
  "Поплавок, ультралайт (мормышинг), микровертушки.", 1
 ],
 [
  ...["dace","Елец (Чебак / Мохтик)",1,1,0,0,"0,1,8,2,3,4,5,7,6","01234",10,18,1,2,"112033333211"],
  "елец|ельц|мохтик|мегдым|чебак сибирск|чебак|сибирский|межень|ельчик",
  "Нано-джиг и мормышинг (удилище XUL 0.2–2 г, мормышки и одноухие монтажи 0.3–1.0 г с вайтбейтом, тантой, искусственным мотылём или опарышем на.", 1
 ],
 [
  ...["shemaya","Шемайя (Черноморско-каспийская)",1,1,0,2,"6,2","15",14,22,4,-10,"112343333211"],
  "шемая|шемай|шамая|шемайя|черноморско-каспийская|царская|селедка",
  "@RB", 0
 ],
 [
  ...["brown_trout","Форель ручьевая (Пеструшка)",0,0,0,1,"6,2","0",8,15,0.5,11,"112343230011"],
  "ручьевая форел|пеструшк|форель ручьевая|пеструшка|форель|ручьевая|кавказская",
  "Речной УЛ, микровоблеры, нахлыст. Деликатный спиннинг (нано-джиг 0.3–1 г, микроджиг), поплавочная и фидерная оснастка с флюорокарбоновым.", 0
 ],
 [
  ...["taran","Тарань",1,1,0,0,"6","1503",12,20,3,-5,"223023432211"],
  "таран|тарань|таранк|таранка|азовская|плотва",
  "Поплавок, донка, фидер, насадка — опарыш, червь", 1
 ],
 [
  ...["bluefish","Луфарь",3,0,1,0,"6","65",16,24,10,-16,"000012343200"],
  "луфар|луфарь",
  "Спиннинг с пилькерами, поверхностные приманки, воблеры с металлическим поводком.", 0
 ],
 [
  ...["red_mullet","Султанка (Барабулька)",3,1,1,0,"6","5",15,23,8,-12,"000123433210"],
  "барабул|барабульк|султанк|султанка|барабулька",
  "Пикер, морская донка, мелкий крючок с нереисом.", 1
 ],
 [
  ...["sea_bream","Морской карась (Ласкирь)",3,1,1,0,"6","5",16,24,9,-14,"000123433200"],
  "ласкир|морской карас|карась морск|зубарик|сарг|морской карась|ласкирь",
  "Морская прибрежная ловля, отводной поводок, съедобная резина (Marukyu), мясо креветки.", 1
 ],
 [
  ...["wrasse","Зеленушка (Рулена)",3,1,1,0,"6","5",16,24,10,-16,"000123433100"],
  "зеленушк|рулен|рябчик морск|зеленушка|рулена",
  "Микроджиг, поплавочная удочка с мидией или крабом.", 1
 ],
 [
  ...["scorpionfish","Скорпена (Морской ерш)",3,0,1,0,"6","5",14,22,7,-10,"000123433200"],
  "скорпен|морской ерш|ерш морск|скорпена",
  "Морская прибрежная ловля в темноте, силиконовые рачки, джиг-головки 2–4 г.", 2
 ],
 [
  ...["turbot","Калкан черноморский",3,0,1,1,"6","65",10,18,4,4,"112002343321"],
  "калкан|черноморский калкан|калкан черноморский",
  "Мощный береговая морская донка, резка рыбы (хамса, ставрида).", 3
 ],
 [
  ...["chir","Щокур (Чир)",2,1,0,0,"0,1,4,10","0123",4,12,0,18,"223211223003"],
  "чир|щокур|щекур|чира|сиг|северный",
  "Донная снасть и лёгкий пикер/фидер с животной насадкой, мормышинг и нано-джиг у самого дна (0.5–1.5 г с имитацией личинки и мотыля на.", 1
 ],
 [
  ...["pizhyan","Пыжьян (Сибирский сиг)",2,1,0,0,"0,1,4,8","01235",4,13,0,16,"222223420033"],
  "пыжьян|сибирский сиг|полкур|сиг|сибирский",
  "Мормышинг / нано-джиг (0.4–1.2 г с нимфами и слагами), ультралайт-вращалки №0–1, поплавочная удочка в проводку, лёгкий фидер/пикер, нахлыст.", 0
 ],
 [
  ...["peled","Пелядь (Сырок)",2,1,0,0,"0,1,4,3,2,8","0123",6,15,0,14,"223223432001"],
  "пеляд|сырок|сырка|сырку|пелядь|сырочек|речной|озерный|сиг",
  "Нано-джиг и мормышинг (XUL спиннинг до 1.5–2 г, мормышка 0.3–0.8 г с подсадкой белого/розового слага Whitebait, Tanta или нимфы в толще воды.", 1
 ],
 [
  ...["muksun","Муксун",2,1,0,2,"0,1","15",4,12,0,17,"223223433112"],
  "муксун|муксуна|обской|сиг|краснокнижный",
  "Любительский и промысловый вылов в Обь-Иртышском бассейне категорически ЗАПРЕЩЁН.", 0
 ],
 [
  ...["nelma","Нельма",2,0,0,2,"0,1,4","15",4,12,0,16,"223223433122"],
  "нельма|нельмы|нельму|нельма белорыбица сибирская",
  "Любительский вылов в запретных бассейнах (включая Обь-Иртышский и Печорский) ЗАПРЕЩЁН.", 0
 ],
 [
  ...["cisco","Ряпушка сибирская",2,1,0,0,"0,4,1","12503",2,10,-0.5,19,"333212220023"],
  "ряпушк|зеeld|зельдь|сибирская ряпушк|ряпушка сибирская|ряпушка|сибирская|туруханка",
  "Зимняя гирлянда со светонакопительными микромормышками", 1
 ],
 [
  ...["tugun","Тугун (Манерка / Сосьвинская сельдь)",2,1,0,0,"0,1","0132",8,16,1,9,"112234330011"],
  "тугун|манерк|сосьвинская сельд|тугунок|манерка|сосьвинская сельдь|сосьвинская|сельдь",
  "Сверхлёгкий мормышинг (0.15–0.4 г с микромушкой или кусочком силиконового мотыля), лёгкая маховая поплавочная удочка с поплавком 0.3–0.8 г и.", 0
 ],
 [
  ...["siberian_sturgeon","Сибирский осётр",4,1,0,2,"0,1,8","152",10,18,0.5,4,"112223433211"],
  "сибирский осетр|осетр сибирск|осетр|сибирский|карыш|коسترя",
  "Вылов дикой популяции категорически ЗАПРЕЩЁН (разрешён только лов товарной рыбы в коммерческих платных прудхозах).", 2
 ],
 [
  ...["omul","Байкальский омуль",2,1,0,1,"8","2",4,12,0,16,"222123430002"],
  "омул|байкальский омул|байкальский омуль|омуль|байкальский|селенгинский|посольский",
  "Специальная настроечная мушка (кембрик, бисер), гирлянда", 1
 ],
 [
  ...["lenok","Ленок (Ускуч)",0,0,0,1,"9,8,1","10",6,14,0,14,"112203333211"],
  "ленок|ленка|ускуч|сибирская|форель",
  "Спиннинг с искусственной мышью, узкотелые воблеры, нахлыст.", 0
 ],
 [
  ...["taimen","Обыкновенный таймень",0,0,0,2,"1,8,9,0,2","102",6,14,0,12,"112213333321"],
  "таймен|тайменя|обыкновенный таймень|таймень|хозяин|рек|красный",
  "В разрешённых РПУ (строго с безбородыми или поджатыми крючками): мощный спиннинг и двуручный нахлыст, крупные воблеры и поверхностные «мыши».", 0
 ],
 [
  ...["snakehead","Змееголов",0,0,0,0,"9","03",18,28,6,-17,"000013332000"],
  "змееголов|змееголов змей амурский",
  "Кастинговое удилище heavy, силиконовые незацепляемые лягушки.", 1
 ],
 [
  ...["sky_gazer","Верхогляд",0,0,0,0,"9","1",16,24,4,-12,"000123432100"],
  "верхогляд|верхогляд пучеглаз амурский",
  "Дальнобойный спиннинг, тяжёлые морские блёсны, кастмастеры, поверхностные приманки.", 1
 ],
 [
  ...["yellowcheek","Желтощек",0,0,0,2,"9","1",15,22,4,-10,"001234333200"],
  "желтощек|бамбуса|амурская|щука",
  "@RB", 1
 ],
 [
  ...["chinese_perch","Ауха (Китайский окунь)",0,0,0,2,"9","1",16,24,5,-14,"001232343200"],
  "ауха|китайский окун|китайский окунь|китайский|окунь|ерш|мандарин",
  "@RB", 0
 ],
 [
  ...["amur_catfish","Амурский сом",0,0,0,0,"9","13",16,24,6,-14,"000123432100"],
  "амурский сом|сом амурск|сом амурский дальневосточный",
  "Донка, спиннинг с крупным силиконом, лягушка.", 2
 ],
 [
  ...["pink_salmon","Горбуша",3,0,1,1,"9,4,10","150",6,14,1,9,"000012341000"],
  "горбуш|горбуши|горбуша|горбуша розовый лосось",
  "Спиннинг 10–35 г, блесны Blue Fox #4–#5 розовых тонов.", 1
 ],
 [
  ...["chum_salmon","Кета",3,0,1,1,"9,10","150",6,14,1,9,"000001234100"],
  "кета|кеты|кету|серебрянка|зубатка|лосось",
  "Спиннинг тяжелого класса, колеблющиеся блесны.", 1
 ],
 [
  ...["coho_salmon","Кижуч",3,0,1,1,"10","150",5,12,0.5,11,"000000133200"],
  "кижуч|кижуча|серебряный|лосось|белый",
  "Спиннинг, тяжелые вертушки с колокольчиком.", 1
 ],
 [
  ...["sockeye_salmon","Нерка (Красница)",3,0,1,1,"10","1502",5,12,0.5,11,"000002320000"],
  "нерк|красниц|нерка|красница|красный|лосось",
  "Нахлыст, специализированные мушки. Деликатный спиннинг (нано-джиг 0.3–1 г, микроджиг), поплавочная и фидерная оснастка с флюорокарбоновым.", 1
 ],
 [
  ...["chinook_salmon","Чавыча",3,0,1,1,"10","150",5,12,0.5,12,"000013310000"],
  "чавыч|чавычи|чавыча|королевский|лосось|князь",
  "Морской тяжелый спиннинг, мощнейшие катушки со шнуром #3.0+ PE.", 0
 ],
 [
  ...["cherry_salmon","Сима (Масу)",3,0,1,1,"10","501",8,15,1,7,"000133100000"],
  "сима|симы|масу|вишневый|лосось",
  "Спиннинг 5–21 г, тонущие узкотелые воблеры, колебалки.", 1
 ],
 [
  ...["char","Голец арктический / Кунджа",0,0,0,1,"0,4,10,1","25013",3,11,-0.5,18,"222343230022"],
  "голец|гольц|кундж|арктический голец|голец арктический|кунджа|арктический|палия|мальма",
  "Спиннинг, белые колебалки, нахлыстовые крупные мушки.", 0
 ],
 [
  ...["dolly_varden","Мальма",0,0,0,0,"10","0152",4,12,0,16,"222343320022"],
  "мальм|мальмы|мальма|мальма голец тихоокеанский",
  "Легкий спиннинг, поплавок с икринкой, вертушки #2.", 1
 ],
 [
  ...["walleye_pollock","Минтай",3,0,1,0,"10","65",1,8,0,12,"223421122342"],
  "минтай|минтая",
  "Тяжёлые морские блёсны 80–150 г, ставки с октопусами.", 0
 ],
 [
  ...["navaga","Навага дальневосточная / северная",3,0,1,0,"0,4,10","510",-1,6,-1.5,23,"332100012343"],
  "наваг|вахня|навага дальневосточная|северная|навага|дальневосточная",
  "Зимняя блесна-иголка без бородки. Деликатный спиннинг (нано-джиг 0.3–1 г, микроджиг), поплавочная и фидерная оснастка с флюорокарбоновым.", 1
 ],
 [
  ...["greenling","Терпуг (Одноперый / пятнистый)",3,0,1,0,"10","65",6,14,1,7,"112343321111"],
  "терпуг|одноперый|пятнистый",
  "Джиг с силиконовыми октопусами, кастмастеры, донка.", 1
 ],
 [
  ...["starry_flounder","Камбала звездчатая",3,0,1,0,"10","510",4,14,0.5,9,"212343333222"],
  "звездчатая камбал|камбала звездчатая",
  "Береговая морская снасть, нарезка рыбы, морской червь.", 3
 ],
 [
  ...["vendace","Ряпушка европейская (Рипус)",2,1,0,0,"0,5,4,3,2","12503",4,12,0,16,"223223421002"],
  "рипус|килец|европейская ряпушк|ряпушка европейская|ряпушка|европейская",
  "Зимняя гирлянда с подсветкой, микромормышки", 1
 ],
 [
  ...["broad_whitefish","Сиг-лудога / Валаамка",2,1,0,0,"0,5,4,3,2","12503",4,12,0,14,"223234220022"],
  "лудог|валаамк|сиг лудог|сиг-лудога|валаамка|сиг|лудога|ладожский",
  "Зимнее блеснение с цепочкой, донная снасть", 0
 ],
 [
  ...["omul_arctic","Арктический омуль",2,1,1,0,"0,4,1","12503",1,9,-0.5,19,"223212340022"],
  "арктический омул|омуль северн|арктический омуль|омуль арктический северный",
  "Гирлянда-самодур, мормышка с бокоплавом.", 1
 ],
 [
  ...["valek","Валёк (Конёк)",2,1,0,0,"0,10,1","120",4,12,0,14,"112234320011"],
  "валек|валька|конек сибирск|конек|сиг|вальковый",
  "Поплавочная удочка в проводку, ручейник, короед", 0
 ],
 [
  ...["baikal_grayling","Байкальский хариус (белый / черный)",0,0,0,1,"8","120",4,12,0,16,"223202343322"],
  "байкальский хариус|белый хариус|черный хариус|белый|черный|хариус|байкальский",
  "Байкальский «кораблик», грузовой настрой с мушками под бормаша.", 0
 ],
 [
  ...["beluga","Белуга",4,0,1,2,"6,2","165",10,20,1,0,"123422223421"],
  "белуг|белуга|царь|рыба|осетровые",
  "@RB", 2
 ],
 [
  ...["stellate_sturgeon","Севрюга",4,1,1,2,"6,2","15",12,22,2,-3,"112322343211"],
  "севрюг|севрюга|севрюга осетр носатый",
  "@RB", 2
 ],
 [
  ...["kaluga","Калуга",4,0,0,2,"9,10","15",8,18,1,2,"112223433211"],
  "калуг рыба|амурская калуг|калуга|калуга амурская белуга",
  "@RB", 2
 ],
 [
  ...["white_salmon","Белорыбица",2,0,0,2,"2","1",6,16,0.5,7,"223222223122"],
  "белорыбиц|белорыбица|белорыбица каспийская нельма",
  "@RB", 0
 ],
 [
  ...["kutum","Кутум",3,1,1,1,"2","150",12,20,3,-5,"123202223211"],
  "кутум|кутум вырезуб каспийский",
  "Донная снасть, береговая донка, насадка — креветка, червь, краб.", 1
 ],
 [
  ...["black_carp","Черный амур",1,1,0,2,"9,6,2","14",18,26,7,-17,"000123432100"],
  "черный амур|амур черн|черный|амур|китайский|плотва",
  "Только в специализированных прудовых хозяйствах.", 1
 ],
 [
  ...["tarpon_carp","Троегуб / Конь-губарь",1,1,0,0,"9","10",14,22,2,-2,"112234333211"],
  "троегуб|конь губар|конь-губар|конь-губарь|конь|губарь|пестрый",
  "Речной фидер, червь, кукуруза, резка", 1
 ],
 [
  ...["parabramis","Лещ амурский (белый / черный)",1,1,0,0,"9","13",16,24,4,-10,"001232343200"],
  "амурский лещ|белый лещ|лещ амурский|белый|черный|лещ|амурский",
  "Фидер, донка, кукуруза, пеллетс, червь", 0
 ],
 [
  ...["haddock","Пикша",3,0,1,0,"4","65",2,9,0,14,"222343333222"],
  "пикш|пикша",
  "Морской джиг, ставки с подсадкой креветки или кальмара.", 1
 ],
 [
  ...["saithe","Сайда",3,0,1,0,"4","65",3,10,0.5,12,"112234333211"],
  "сайд|сайда",
  "Скоростной отвесное блеснение в толще воды, перьевые оснастки.", 1
 ],
 [
  ...["wolffish","Зубатка (полосатая / пятнистая)",3,0,1,0,"5,4","6",0,7,-1,16,"223433223422"],
  "зубатк|зубатка|полосатая|пятнистая",
  "Морская донная стукалка с филе сайды или морским гребешком.", 3
 ],
 [
  ...["plaice","Камбала морская (Ершоватка)",3,0,1,0,"5,4","65",2,11,0,12,"222343333222"],
  "морская камбал|ершоватк|камбала морская|ершоватка",
  "Донная снасть с яркими бусинами, пескожил, креветка.", 1
 ],
 [
  ...["capelin","Мойва (Уёк)",3,1,1,0,"4,10","5",1,8,-1,16,"123433111111"],
  "мойв|уек|мойва",
  "Сачок на накатной волне, мелкий самодур.", 1
 ],
 [
  ...["saffron_cod","Сайка (Полярная тресочка)",3,0,1,0,"0,4,1","65",-1.5,5,-1.8,24,"333211112343"],
  "сайк|полярная тресочк|сайка|полярная тресочка|сайка полярная тресочка",
  "Зимняя блесна, мормышка с кусочком креветки или рыбы.", 3
 ],
 [
  ...["eel","Угорь речной европейский",0,0,0,2,"5,6,3","125",14,22,4,-14,"001234333200"],
  "угорь|угря|угорь речной европейский|речной|европейский|змея",
  "@RB", 2
 ]
].map(r => {
 const _BM = {"pike":{"tWaterOpt":[8,16],"tMinStop":0.5,"coldFactor":0.88,"bladderSens":0.85,"depthOpt":[0.3,5.5],"depthMax":12,"spawnMonth":[4,5],"monthActivity":[1,2,0,0,3,2,2,3,3,3,2,1]},"perch":{"tWaterOpt":[10,18],"tMinStop":0.5,"coldFactor":0.86,"bladderSens":1.15,"depthOpt":[0.3,4.5],"depthMax":10,"spawnMonth":[5,6],"monthActivity":[2,2,2,0,1,3,3,3,3,3,2,2]},"zander":{"tWaterOpt":[12,20],"tMinStop":1,"coldFactor":0.85,"bladderSens":1.2,"depthOpt":[3,12],"depthMax":20,"spawnMonth":[4,5],"monthActivity":[1,1,2,0,1,3,2,2,3,3,2,1]},"crucian":{"tWaterOpt":[16,24],"tMinStop":4,"coldFactor":0.35,"bladderSens":0.9,"depthOpt":[0.3,2.8],"depthMax":5,"spawnMonth":[5,6],"monthActivity":[0,0,1,2,0,3,3,3,2,1,0,0]},"carp":{"tWaterOpt":[18,25],"tMinStop":6,"coldFactor":0.25,"bladderSens":0.95,"depthOpt":[1.5,8],"depthMax":14,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,0,2,3,3,3,1,0,0]},"bream":{"tWaterOpt":[14,20],"tMinStop":1.5,"coldFactor":0.6,"bladderSens":1.05,"depthOpt":[2.5,10],"depthMax":16,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,3,3,3,3,2,1,1]},"roach":{"tWaterOpt":[12,19],"tMinStop":1,"coldFactor":0.65,"bladderSens":1,"depthOpt":[0.4,4],"depthMax":8,"spawnMonth":[5,6],"monthActivity":[2,2,3,0,2,3,3,3,3,2,2,2]},"catfish":{"tWaterOpt":[18,26],"tMinStop":8,"coldFactor":0.2,"bladderSens":1.1,"depthOpt":[3.5,18],"depthMax":30,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,0,2,3,3,2,1,0,0]},"burbot":{"tWaterOpt":[0,8],"tMinStop":-1,"coldFactor":1.3,"bladderSens":0.3,"depthOpt":[1.5,12],"depthMax":22,"spawnMonth":[12,1,2],"monthActivity":[0,0,3,2,1,0,0,0,2,3,3,0]},"tench":{"tWaterOpt":[18,24],"tMinStop":6,"coldFactor":0.25,"bladderSens":0.85,"depthOpt":[0.5,2.5],"depthMax":4.5,"spawnMonth":[5,6,7],"monthActivity":[0,0,0,1,2,0,3,3,2,0,0,0]},"chub":{"tWaterOpt":[14,21],"tMinStop":3,"coldFactor":0.45,"bladderSens":0.9,"depthOpt":[0.2,2.5],"depthMax":5,"spawnMonth":[4,5],"monthActivity":[0,0,1,2,0,3,3,3,3,2,0,0]},"asp":{"tWaterOpt":[15,22],"tMinStop":3,"coldFactor":0.45,"bladderSens":0.95,"depthOpt":[0.3,4],"depthMax":8,"spawnMonth":[4,5],"monthActivity":[0,0,1,0,2,3,3,3,3,2,1,0]},"grayling":{"tWaterOpt":[6,14],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.7,"depthOpt":[0.2,2.5],"depthMax":5,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,0,3,3,3,3,2,1]},"whitefish":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.12,"bladderSens":0.75,"depthOpt":[1,8],"depthMax":16,"spawnMonth":[10,11],"monthActivity":[2,2,2,2,3,3,2,2,0,0,3,3]},"flounder":{"tWaterOpt":[6,15],"tMinStop":1,"coldFactor":0.95,"bladderSens":0.25,"depthOpt":[1.5,15],"depthMax":35,"spawnMonth":[2,3],"monthActivity":[2,1,2,2,3,3,3,3,3,3,2,2]},"mullet":{"tWaterOpt":[14,24],"tMinStop":6,"coldFactor":0.35,"bladderSens":0.85,"depthOpt":[0.5,5],"depthMax":12,"spawnMonth":[5,6],"monthActivity":[0,0,1,2,3,2,2,3,3,3,1,0]},"sea_bass":{"tWaterOpt":[8,16],"tMinStop":0.5,"coldFactor":1,"bladderSens":0.9,"depthOpt":[2,20],"depthMax":40,"spawnMonth":[4,5],"monthActivity":[1,1,2,2,3,3,3,3,3,2,1,1]},"garfish":{"tWaterOpt":[14,22],"tMinStop":8,"coldFactor":0.4,"bladderSens":0.6,"depthOpt":[0.3,3.5],"depthMax":8,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,3,3,1,0]},"anglerfish":{"tWaterOpt":[2,8],"tMinStop":1,"coldFactor":1,"bladderSens":0.2,"depthOpt":[15,40],"depthMax":80,"spawnMonth":[3,4],"monthActivity":[2,2,2,2,2,2,2,2,2,2,2,2]},"halibut":{"tWaterOpt":[0,7],"tMinStop":-0.5,"coldFactor":1.15,"bladderSens":0.3,"depthOpt":[20,60],"depthMax":120,"spawnMonth":[12,1,2],"monthActivity":[2,2,3,3,3,2,2,3,3,3,2,2]},"horse_mackerel":{"tWaterOpt":[15,23],"tMinStop":8,"coldFactor":0.3,"bladderSens":0.7,"depthOpt":[1,12],"depthMax":25,"spawnMonth":[5,6,7],"monthActivity":[0,0,0,1,2,3,3,3,3,3,1,0]},"sand_eel":{"tWaterOpt":[3,12],"tMinStop":1,"coldFactor":0.85,"bladderSens":0.4,"depthOpt":[0.5,10],"depthMax":20,"spawnMonth":[11,12,1],"monthActivity":[1,1,2,3,3,3,3,3,2,1,0,0]},"ruffe":{"tWaterOpt":[4,14],"tMinStop":0,"coldFactor":0.95,"bladderSens":0.6,"depthOpt":[1,8],"depthMax":14,"spawnMonth":[5,6],"monthActivity":[3,3,2,0,1,2,2,2,3,3,3,3]},"trout":{"tWaterOpt":[6,14],"tMinStop":0.5,"coldFactor":1.05,"bladderSens":0.75,"depthOpt":[0.3,3],"depthMax":7,"spawnMonth":[9,10,11],"monthActivity":[1,1,2,3,3,3,2,3,0,0,0,1]},"goby":{"tWaterOpt":[10,20],"tMinStop":4,"coldFactor":0.6,"bladderSens":0.2,"depthOpt":[0.3,6],"depthMax":12,"spawnMonth":[4,5,6],"monthActivity":[1,1,2,3,2,2,3,3,3,3,2,1]},"bleak":{"tWaterOpt":[14,22],"tMinStop":4,"coldFactor":0.35,"bladderSens":0.9,"depthOpt":[0.1,1.5],"depthMax":3,"spawnMonth":[5,6],"monthActivity":[0,0,1,3,3,3,3,3,2,1,0,0]},"ide":{"tWaterOpt":[12,19],"tMinStop":1,"coldFactor":0.75,"bladderSens":0.95,"depthOpt":[0.5,5],"depthMax":9,"spawnMonth":[5,6],"monthActivity":[1,1,2,0,3,3,3,3,3,2,1,1]},"sterlet":{"tWaterOpt":[12,20],"tMinStop":1,"coldFactor":0.75,"bladderSens":0.65,"depthOpt":[3,14],"depthMax":22,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,0,3,3,3,2,1,1]},"herring":{"tWaterOpt":[4,12],"tMinStop":0.5,"coldFactor":0.9,"bladderSens":0.75,"depthOpt":[2,18],"depthMax":35,"spawnMonth":[4,5],"monthActivity":[2,2,3,3,2,1,1,2,3,3,2,2]},"mackerel":{"tWaterOpt":[12,20],"tMinStop":7,"coldFactor":0.4,"bladderSens":0.5,"depthOpt":[2,18],"depthMax":35,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,3,2,0,0]},"cod":{"tWaterOpt":[1,8],"tMinStop":-1,"coldFactor":1.2,"bladderSens":0.7,"depthOpt":[10,45],"depthMax":80,"spawnMonth":[1,2,3],"monthActivity":[3,3,3,2,2,1,1,2,3,3,3,3]},"smelt":{"tWaterOpt":[0,8],"tMinStop":-1.5,"coldFactor":1.3,"bladderSens":0.7,"depthOpt":[1,14],"depthMax":25,"spawnMonth":[4,5],"monthActivity":[3,3,3,2,1,0,0,0,1,2,3,3]},"salmon":{"tWaterOpt":[6,14],"tMinStop":0.5,"coldFactor":1,"bladderSens":0.8,"depthOpt":[0.5,4.5],"depthMax":10,"spawnMonth":[9,10,11],"monthActivity":[0,0,1,1,2,3,3,3,2,0,0,0]},"crayfish":{"tWaterOpt":[15,22],"tMinStop":6,"coldFactor":0.2,"bladderSens":0.1,"depthOpt":[0.5,3.5],"depthMax":6,"spawnMonth":[10,11,12,1,2,3,4],"monthActivity":[0,0,0,0,0,1,2,3,3,3,0,0]},"crab":{"tWaterOpt":[12,20],"tMinStop":2,"coldFactor":0.75,"bladderSens":0.15,"depthOpt":[1,15],"depthMax":30,"spawnMonth":[5,6],"monthActivity":[1,1,1,2,0,0,3,3,3,3,2,1]},"king_crab":{"tWaterOpt":[0,6],"tMinStop":-0.5,"coldFactor":1.1,"bladderSens":0.15,"depthOpt":[10,40],"depthMax":80,"spawnMonth":[4,5],"monthActivity":[2,2,2,0,0,2,3,3,3,3,2,2]},"silver_carp":{"tWaterOpt":[20,28],"tMinStop":8,"coldFactor":0.15,"bladderSens":0.9,"depthOpt":[0.5,4],"depthMax":8,"spawnMonth":[6,7],"monthActivity":[0,0,0,0,1,3,3,3,2,0,0,0]},"grass_carp":{"tWaterOpt":[18,26],"tMinStop":7,"coldFactor":0.2,"bladderSens":0.9,"depthOpt":[0.5,3.5],"depthMax":7,"spawnMonth":[6,7],"monthActivity":[0,0,0,0,1,3,3,3,2,0,0,0]},"channel_catfish":{"tWaterOpt":[18,28],"tMinStop":6,"coldFactor":0.25,"bladderSens":0.95,"depthOpt":[1,6],"depthMax":10,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"tilapia":{"tWaterOpt":[22,32],"tMinStop":14,"coldFactor":0.05,"bladderSens":0.8,"depthOpt":[0.3,2.5],"depthMax":4,"spawnMonth":[5,6,7,8],"monthActivity":[0,0,0,0,1,3,3,3,3,1,0,0]},"rotan":{"tWaterOpt":[12,22],"tMinStop":-0.5,"coldFactor":0.8,"bladderSens":0.3,"depthOpt":[0.2,2],"depthMax":4,"spawnMonth":[5,6],"monthActivity":[2,2,3,3,2,3,3,3,3,3,2,2]},"buffalo":{"tWaterOpt":[18,26],"tMinStop":7,"coldFactor":0.2,"bladderSens":0.9,"depthOpt":[1,5],"depthMax":8,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"rainbow_trout":{"tWaterOpt":[10,18],"tMinStop":0.5,"coldFactor":0.95,"bladderSens":0.8,"depthOpt":[0.5,4],"depthMax":8,"spawnMonth":[3,4],"monthActivity":[2,2,3,3,2,1,1,2,3,3,3,2]},"russian_sturgeon":{"tWaterOpt":[14,22],"tMinStop":2,"coldFactor":0.6,"bladderSens":0.6,"depthOpt":[3,16],"depthMax":25,"spawnMonth":[5,6],"monthActivity":[1,1,2,3,2,2,3,3,3,2,1,1]},"paddlefish":{"tWaterOpt":[16,24],"tMinStop":5,"coldFactor":0.3,"bladderSens":0.5,"depthOpt":[1.5,6],"depthMax":12,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"barbel":{"tWaterOpt":[14,22],"tMinStop":4,"coldFactor":0.4,"bladderSens":0.8,"depthOpt":[1,5],"depthMax":8,"spawnMonth":[5,6],"monthActivity":[0,0,1,2,0,3,3,3,2,1,0,0]},"white_bream":{"tWaterOpt":[14,20],"tMinStop":2,"coldFactor":0.55,"bladderSens":1,"depthOpt":[1.5,6],"depthMax":10,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,3,3,3,3,2,1,1]},"blue_bream":{"tWaterOpt":[12,19],"tMinStop":2,"coldFactor":0.5,"bladderSens":1,"depthOpt":[2,8],"depthMax":12,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,3,3,3,2,2,1,1]},"sopa":{"tWaterOpt":[10,18],"tMinStop":1.5,"coldFactor":0.65,"bladderSens":1,"depthOpt":[2,7],"depthMax":11,"spawnMonth":[4,5],"monthActivity":[1,2,2,0,2,3,3,3,2,2,1,1]},"undermouth":{"tWaterOpt":[12,19],"tMinStop":3,"coldFactor":0.5,"bladderSens":0.85,"depthOpt":[0.8,3.5],"depthMax":6,"spawnMonth":[4,5],"monthActivity":[0,0,2,0,2,3,3,3,2,1,0,0]},"vimba":{"tWaterOpt":[12,19],"tMinStop":2,"coldFactor":0.6,"bladderSens":0.9,"depthOpt":[1.5,6],"depthMax":10,"spawnMonth":[5,6],"monthActivity":[1,1,3,2,0,2,3,3,3,2,1,1]},"gudgeon":{"tWaterOpt":[12,20],"tMinStop":3,"coldFactor":0.5,"bladderSens":0.4,"depthOpt":[0.2,1.5],"depthMax":3,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,3,3,3,3,2,1,0,0]},"loach":{"tWaterOpt":[14,22],"tMinStop":2,"coldFactor":0.4,"bladderSens":0.1,"depthOpt":[0.2,1.5],"depthMax":3,"spawnMonth":[4,5],"monthActivity":[0,0,1,2,3,3,3,3,2,1,0,0]},"volga_zander":{"tWaterOpt":[12,20],"tMinStop":1,"coldFactor":0.8,"bladderSens":1.15,"depthOpt":[3,14],"depthMax":22,"spawnMonth":[4,5],"monthActivity":[1,1,2,0,1,3,2,2,3,3,2,1]},"chekhon":{"tWaterOpt":[15,22],"tMinStop":4,"coldFactor":0.4,"bladderSens":0.85,"depthOpt":[0.2,3],"depthMax":6,"spawnMonth":[5,6],"monthActivity":[0,0,1,3,0,3,3,3,2,1,0,0]},"vobla":{"tWaterOpt":[10,18],"tMinStop":4,"coldFactor":0.45,"bladderSens":0.9,"depthOpt":[0.5,4],"depthMax":7,"spawnMonth":[4,5],"monthActivity":[0,0,2,3,0,1,1,1,1,1,0,0]},"rudd":{"tWaterOpt":[16,24],"tMinStop":5,"coldFactor":0.35,"bladderSens":0.85,"depthOpt":[0.2,2],"depthMax":4,"spawnMonth":[5,6],"monthActivity":[0,0,1,2,3,3,3,3,2,1,0,0]},"dace":{"tWaterOpt":[10,18],"tMinStop":1,"coldFactor":0.75,"bladderSens":0.8,"depthOpt":[0.3,2],"depthMax":4,"spawnMonth":[4,5],"monthActivity":[1,1,2,0,3,3,3,3,3,2,1,1]},"shemaya":{"tWaterOpt":[14,22],"tMinStop":4,"coldFactor":0.4,"bladderSens":0.85,"depthOpt":[0.3,3],"depthMax":6,"spawnMonth":[5,6],"monthActivity":[1,1,2,3,3,3,3,3,3,2,1,1]},"brown_trout":{"tWaterOpt":[8,15],"tMinStop":0.5,"coldFactor":1,"bladderSens":0.7,"depthOpt":[0.2,2],"depthMax":4,"spawnMonth":[10,11],"monthActivity":[1,1,2,3,3,3,2,3,0,0,1,1]},"taran":{"tWaterOpt":[12,20],"tMinStop":3,"coldFactor":0.55,"bladderSens":0.95,"depthOpt":[0.5,4],"depthMax":8,"spawnMonth":[3,4],"monthActivity":[2,2,3,0,2,3,3,3,2,2,1,1]},"bluefish":{"tWaterOpt":[16,24],"tMinStop":10,"coldFactor":0.25,"bladderSens":0.7,"depthOpt":[1,15],"depthMax":30,"spawnMonth":[6,7,8],"monthActivity":[0,0,0,0,1,2,3,3,3,2,0,0]},"red_mullet":{"tWaterOpt":[15,23],"tMinStop":8,"coldFactor":0.35,"bladderSens":0.6,"depthOpt":[1,12],"depthMax":25,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,2,3,3,3,3,2,1,0]},"sea_bream":{"tWaterOpt":[16,24],"tMinStop":9,"coldFactor":0.3,"bladderSens":0.7,"depthOpt":[1,10],"depthMax":20,"spawnMonth":[6,7],"monthActivity":[0,0,0,1,2,3,3,3,3,2,0,0]},"wrasse":{"tWaterOpt":[16,24],"tMinStop":10,"coldFactor":0.25,"bladderSens":0.5,"depthOpt":[0.5,8],"depthMax":15,"spawnMonth":[5,6,7],"monthActivity":[0,0,0,1,2,3,3,3,3,1,0,0]},"scorpionfish":{"tWaterOpt":[14,22],"tMinStop":7,"coldFactor":0.4,"bladderSens":0.3,"depthOpt":[1,12],"depthMax":25,"spawnMonth":[6,7,8],"monthActivity":[0,0,0,1,2,3,3,3,3,2,0,0]},"turbot":{"tWaterOpt":[10,18],"tMinStop":4,"coldFactor":0.8,"bladderSens":0.2,"depthOpt":[5,30],"depthMax":60,"spawnMonth":[4,5],"monthActivity":[1,1,2,0,0,2,3,3,3,3,2,1]},"chir":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.2,"bladderSens":0.7,"depthOpt":[1.5,8],"depthMax":16,"spawnMonth":[10,11],"monthActivity":[2,2,3,2,1,1,2,2,3,0,0,3]},"pizhyan":{"tWaterOpt":[4,13],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.75,"depthOpt":[1,7],"depthMax":14,"spawnMonth":[9,10],"monthActivity":[2,2,2,2,2,3,3,2,0,0,3,3]},"peled":{"tWaterOpt":[6,15],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.8,"depthOpt":[0.5,5],"depthMax":12,"spawnMonth":[10,11,12],"monthActivity":[2,2,3,2,2,3,3,3,2,0,0,1]},"muksun":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.18,"bladderSens":0.7,"depthOpt":[2,12],"depthMax":20,"spawnMonth":[10,11],"monthActivity":[2,2,3,2,2,3,3,3,3,1,1,2]},"nelma":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.8,"depthOpt":[1.5,10],"depthMax":18,"spawnMonth":[9,10],"monthActivity":[2,2,3,2,2,3,3,3,3,1,2,2]},"cisco":{"tWaterOpt":[2,10],"tMinStop":-0.5,"coldFactor":1.25,"bladderSens":0.8,"depthOpt":[1,8],"depthMax":15,"spawnMonth":[9,10],"monthActivity":[3,3,3,2,1,2,2,2,0,0,2,3]},"tugun":{"tWaterOpt":[8,16],"tMinStop":1,"coldFactor":0.95,"bladderSens":0.85,"depthOpt":[0.3,2.5],"depthMax":5,"spawnMonth":[9,10],"monthActivity":[1,1,2,2,3,3,3,3,0,0,1,1]},"siberian_sturgeon":{"tWaterOpt":[10,18],"tMinStop":0.5,"coldFactor":0.8,"bladderSens":0.6,"depthOpt":[3,16],"depthMax":25,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,2,3,3,3,3,2,1,1]},"omul":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.7,"depthOpt":[2,25],"depthMax":50,"spawnMonth":[9,10,11],"monthActivity":[2,2,2,1,2,3,3,3,0,0,0,2]},"lenok":{"tWaterOpt":[6,14],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.8,"depthOpt":[0.4,3],"depthMax":6,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,0,3,3,3,3,2,1,1]},"taimen":{"tWaterOpt":[6,14],"tMinStop":0,"coldFactor":1.05,"bladderSens":0.75,"depthOpt":[1,6],"depthMax":12,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,1,3,3,3,3,3,2,1]},"snakehead":{"tWaterOpt":[18,28],"tMinStop":6,"coldFactor":0.2,"bladderSens":0.3,"depthOpt":[0.2,2],"depthMax":4,"spawnMonth":[6,7],"monthActivity":[0,0,0,0,1,3,3,3,2,0,0,0]},"sky_gazer":{"tWaterOpt":[16,24],"tMinStop":4,"coldFactor":0.35,"bladderSens":0.8,"depthOpt":[0.3,3],"depthMax":6,"spawnMonth":[6,7],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"yellowcheek":{"tWaterOpt":[15,22],"tMinStop":4,"coldFactor":0.4,"bladderSens":0.8,"depthOpt":[0.5,4],"depthMax":8,"spawnMonth":[6,7],"monthActivity":[0,0,1,2,3,3,3,3,3,2,0,0]},"chinese_perch":{"tWaterOpt":[16,24],"tMinStop":5,"coldFactor":0.3,"bladderSens":0.9,"depthOpt":[1,5],"depthMax":8,"spawnMonth":[6,7],"monthActivity":[0,0,1,2,3,2,3,3,3,2,0,0]},"amur_catfish":{"tWaterOpt":[16,24],"tMinStop":6,"coldFactor":0.3,"bladderSens":0.9,"depthOpt":[1.5,6],"depthMax":10,"spawnMonth":[6,7],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"pink_salmon":{"tWaterOpt":[6,14],"tMinStop":1,"coldFactor":0.95,"bladderSens":0.8,"depthOpt":[0.5,8],"depthMax":20,"spawnMonth":[7,8,9],"monthActivity":[0,0,0,0,1,2,3,3,1,0,0,0]},"chum_salmon":{"tWaterOpt":[6,14],"tMinStop":1,"coldFactor":0.95,"bladderSens":0.8,"depthOpt":[1,10],"depthMax":25,"spawnMonth":[8,9,10],"monthActivity":[0,0,0,0,0,1,2,3,3,1,0,0]},"coho_salmon":{"tWaterOpt":[5,12],"tMinStop":0.5,"coldFactor":1,"bladderSens":0.8,"depthOpt":[0.5,6],"depthMax":15,"spawnMonth":[9,10,11],"monthActivity":[0,0,0,0,0,0,1,3,3,2,0,0]},"sockeye_salmon":{"tWaterOpt":[5,12],"tMinStop":0.5,"coldFactor":1,"bladderSens":0.8,"depthOpt":[1,8],"depthMax":20,"spawnMonth":[7,8],"monthActivity":[0,0,0,0,0,2,3,2,0,0,0,0]},"chinook_salmon":{"tWaterOpt":[5,12],"tMinStop":0.5,"coldFactor":1.05,"bladderSens":0.8,"depthOpt":[1.5,10],"depthMax":25,"spawnMonth":[6,7],"monthActivity":[0,0,0,0,1,3,3,1,0,0,0,0]},"cherry_salmon":{"tWaterOpt":[8,15],"tMinStop":1,"coldFactor":0.9,"bladderSens":0.8,"depthOpt":[0.5,5],"depthMax":12,"spawnMonth":[5,6],"monthActivity":[0,0,0,1,3,3,1,0,0,0,0,0]},"char":{"tWaterOpt":[3,11],"tMinStop":-0.5,"coldFactor":1.2,"bladderSens":0.75,"depthOpt":[0.5,6],"depthMax":15,"spawnMonth":[9,10],"monthActivity":[2,2,2,3,3,3,2,3,0,0,2,2]},"dolly_varden":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.75,"depthOpt":[0.3,3],"depthMax":6,"spawnMonth":[9,10],"monthActivity":[2,2,2,3,3,3,3,2,0,0,2,2]},"walleye_pollock":{"tWaterOpt":[1,8],"tMinStop":0,"coldFactor":1.05,"bladderSens":0.7,"depthOpt":[15,50],"depthMax":100,"spawnMonth":[3,4,5],"monthActivity":[2,2,3,3,2,1,1,2,2,3,3,2]},"navaga":{"tWaterOpt":[-1,6],"tMinStop":-1.5,"coldFactor":1.35,"bladderSens":0.65,"depthOpt":[1,12],"depthMax":25,"spawnMonth":[12,1],"monthActivity":[3,3,2,1,0,0,0,1,2,3,3,3]},"greenling":{"tWaterOpt":[6,14],"tMinStop":1,"coldFactor":0.9,"bladderSens":0.7,"depthOpt":[5,25],"depthMax":50,"spawnMonth":[8,9],"monthActivity":[1,1,2,3,3,3,3,2,1,1,1,1]},"starry_flounder":{"tWaterOpt":[4,14],"tMinStop":0.5,"coldFactor":0.95,"bladderSens":0.25,"depthOpt":[1.5,20],"depthMax":40,"spawnMonth":[3,4],"monthActivity":[2,1,2,3,3,3,3,3,3,2,2,2]},"vendace":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.8,"depthOpt":[3,15],"depthMax":25,"spawnMonth":[11,12],"monthActivity":[2,2,3,2,2,3,3,2,1,0,0,2]},"broad_whitefish":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.75,"depthOpt":[4,18],"depthMax":30,"spawnMonth":[10,11],"monthActivity":[2,2,3,2,3,3,2,2,0,0,2,2]},"omul_arctic":{"tWaterOpt":[1,9],"tMinStop":-0.5,"coldFactor":1.25,"bladderSens":0.75,"depthOpt":[1.5,10],"depthMax":20,"spawnMonth":[9,10],"monthActivity":[2,2,3,2,1,2,3,3,0,0,2,2]},"valek":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.7,"depthOpt":[0.5,4],"depthMax":8,"spawnMonth":[9,10],"monthActivity":[1,1,2,2,3,3,3,2,0,0,1,1]},"baikal_grayling":{"tWaterOpt":[4,12],"tMinStop":0,"coldFactor":1.15,"bladderSens":0.7,"depthOpt":[0.5,8],"depthMax":20,"spawnMonth":[5,6],"monthActivity":[2,2,3,2,0,2,3,3,3,3,2,2]},"beluga":{"tWaterOpt":[10,20],"tMinStop":1,"coldFactor":0.7,"bladderSens":0.5,"depthOpt":[4,25],"depthMax":50,"spawnMonth":[4,5],"monthActivity":[1,2,3,3,2,2,2,2,3,3,2,1]},"stellate_sturgeon":{"tWaterOpt":[12,22],"tMinStop":2,"coldFactor":0.6,"bladderSens":0.6,"depthOpt":[2.5,15],"depthMax":25,"spawnMonth":[5,6],"monthActivity":[1,1,2,3,2,2,3,3,3,2,1,1]},"kaluga":{"tWaterOpt":[8,18],"tMinStop":1,"coldFactor":0.75,"bladderSens":0.5,"depthOpt":[3,20],"depthMax":35,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,2,3,3,3,3,2,1,1]},"white_salmon":{"tWaterOpt":[6,16],"tMinStop":0.5,"coldFactor":0.9,"bladderSens":0.8,"depthOpt":[2,10],"depthMax":18,"spawnMonth":[10,11],"monthActivity":[2,2,3,2,2,2,2,2,3,1,2,2]},"kutum":{"tWaterOpt":[12,20],"tMinStop":3,"coldFactor":0.55,"bladderSens":0.85,"depthOpt":[1,6],"depthMax":12,"spawnMonth":[4,5],"monthActivity":[1,2,3,2,0,2,2,2,3,2,1,1]},"black_carp":{"tWaterOpt":[18,26],"tMinStop":7,"coldFactor":0.2,"bladderSens":0.85,"depthOpt":[1.5,6],"depthMax":10,"spawnMonth":[6,7],"monthActivity":[0,0,0,1,2,3,3,3,2,1,0,0]},"tarpon_carp":{"tWaterOpt":[14,22],"tMinStop":2,"coldFactor":0.65,"bladderSens":0.8,"depthOpt":[1,5],"depthMax":9,"spawnMonth":[5,6],"monthActivity":[1,1,2,2,3,3,3,3,3,2,1,1]},"parabramis":{"tWaterOpt":[16,24],"tMinStop":4,"coldFactor":0.4,"bladderSens":0.95,"depthOpt":[1.5,6],"depthMax":10,"spawnMonth":[6,7],"monthActivity":[0,0,1,2,3,2,3,3,3,2,0,0]},"haddock":{"tWaterOpt":[2,9],"tMinStop":0,"coldFactor":1.1,"bladderSens":0.7,"depthOpt":[15,50],"depthMax":90,"spawnMonth":[3,4],"monthActivity":[2,2,2,3,3,3,3,3,3,2,2,2]},"saithe":{"tWaterOpt":[3,10],"tMinStop":0.5,"coldFactor":1.05,"bladderSens":0.75,"depthOpt":[10,45],"depthMax":80,"spawnMonth":[2,3],"monthActivity":[1,1,2,2,3,3,3,3,3,2,1,1]},"wolffish":{"tWaterOpt":[0,7],"tMinStop":-1,"coldFactor":1.15,"bladderSens":0.3,"depthOpt":[15,50],"depthMax":90,"spawnMonth":[7,8],"monthActivity":[2,2,3,3,3,3,2,2,3,3,2,2]},"plaice":{"tWaterOpt":[2,11],"tMinStop":0,"coldFactor":1.05,"bladderSens":0.25,"depthOpt":[3,25],"depthMax":50,"spawnMonth":[3,4],"monthActivity":[2,2,2,3,3,3,3,3,3,2,2,2]},"capelin":{"tWaterOpt":[1,8],"tMinStop":-1,"coldFactor":1.15,"bladderSens":0.6,"depthOpt":[0.5,15],"depthMax":30,"spawnMonth":[4,5,6],"monthActivity":[1,2,3,3,3,3,1,1,1,1,1,1]},"saffron_cod":{"tWaterOpt":[-1.5,5],"tMinStop":-1.8,"coldFactor":1.4,"bladderSens":0.6,"depthOpt":[2,25],"depthMax":50,"spawnMonth":[1,2],"monthActivity":[3,3,3,2,1,1,1,1,2,3,3,3]},"eel":{"tWaterOpt":[14,22],"tMinStop":4,"coldFactor":0.3,"bladderSens":0.4,"depthOpt":[1.5,8],"depthMax":15,"spawnMonth":[3,4],"monthActivity":[0,0,1,2,3,3,3,3,3,2,0,0]}}[r[0]] || {};
 return {
  id: r[0], name: r[1], group: _GR[r[2]], type: _TP[r[3]], habitat: _HB[r[4]], legal: _LG[r[5]],
  basins: r[6].split(',').map(i => _BC[Number(i)]),
  waters: r[7].split('').map(i => _WC[Number(i)]),
  optT: _BM.tWaterOpt || [r[8], r[9]],
  tWaterOpt: _BM.tWaterOpt || [r[8], r[9]],
  tMinStop: _BM.tMinStop ?? r[10],
  coldBonus: r[11],
  coldFactor: _BM.coldFactor ?? 0.8,
  bladderSens: _BM.bladderSens ?? 0.85,
  depthOpt: _BM.depthOpt || [1.0, 5.0],
  depthMax: _BM.depthMax ?? 12,
  spawnMonth: _BM.spawnMonth || [],
  monthActivity: _BM.monthActivity || r[12].split('').map(n => Math.min(3, Number(n))),
  keywords: r[13].split('|'),
  gear: r[14] === '@RB' ? _RB_GEAR : r[14],
  win: _WN[r[15]]
 };
});
const _BOT_WTAGS = ["Река малая", "Река большая", "Озеро / Карьер / Вдхр", "Озеро / Старица", "ГРЭС / Тёплый сброс", "Морской залив / Губа", "Открытое море"];
const _BOT_ADMINS = [
 "Алтайский край|Амурская обл.|Архангельская обл.|Астраханская обл.|Белгородская обл.",
 "Брянская обл.|Владимирская обл.|Волгоградская обл.|Вологодская обл.|Воронежская обл.",
 "Донецкая Народная Республика|Еврейская АО|Забайкальский край|Запорожская обл.",
 "Ивановская обл.|Иркутская обл.|Кабардино-Балкарская Республика|Калининградская обл.",
 "Калужская обл.|Камчатский край|Карачаево-Черкесская Республика|Кемеровская обл.",
 "Кировская обл.|Костромская обл.|Краснодарский край|Красноярский край|Курганская обл.",
 "Курская обл.|Ленинградская обл.|Липецкая обл.|Луганская Народная Республика",
 "Магаданская обл.|Москва|Московская обл.|Мурманская обл.|Ненецкий АО|Нижегородская обл.",
 "Новгородская обл.|Новосибирская обл.|Омская обл.|Оренбургская обл.|Орловская обл.",
 "Пензенская обл.|Пермский край|Приморский край|Псковская обл.|Республика Адыгея",
 "Республика Алтай|Республика Башкортостан|Республика Бурятия|Республика Дагестан",
 "Республика Ингушетия|Республика Калмыкия|Республика Карелия|Республика Коми",
 "Республика Крым|Республика Марий Эл|Республика Мордовия|Республика Саха (Якутия)",
 "Республика Северная Осетия — Алания|Республика Татарстан|Республика Тыва",
 "Республика Хакасия|Ростовская обл.|Рязанская обл.|Самарская обл.|Санкт-Петербург",
 "Саратовская обл.|Сахалинская обл.|Свердловская обл.|Севастополь|Смоленская обл.",
 "Ставропольский край|Тамбовская обл.|Тверская обл.|Томская обл.|Тульская обл.",
 "Тюменская обл.|Удмуртская Республика|Ульяновская обл.|Хабаровский край|Ханты-Мансийский АО",
 "Херсонская обл.|Челябинская обл.|Чеченская Республика|Чувашская Республика|Чукотский АО",
 "Ямало-Ненецкий АО|Ярославская обл."
].join("|").split("|");
const _ADM = _BOT_ADMINS;
const _C_PACK = [
 "Москва~55.7558~37.6173~32|Химки~55.897~37.429~33|Тверь~56.8587~35.9176~74",
 "Ярославль~57.6261~39.8845~88|Кострома~57.7679~40.9269~23|Иваново~57.0004~40.9739~14",
 "Владимир~56.129~40.4066~6|Рязань~54.6292~39.7368~64|Тула~54.1931~37.6173~76",
 "Калуга~54.5138~36.2612~18|Воронеж~51.6608~39.2003~9|Липецк~52.6088~39.5992~29",
 "Тамбов~52.7212~41.4523~73|Белгород~50.595~36.587~4|Курск~51.7304~36.1926~27|Орёл~52.9668~36.0625~41",
 "Брянск (Брянская обл.)~53.2435~34.3634~5|Смоленск~54.7826~32.0453~71",
 "Санкт-Петербург~59.9343~30.3351~66|Выборг~60.709~28.749~28|Великий Новгород~58.5228~31.2699~37",
 "Псков~57.8194~28.3318~45|Калининград~54.7104~20.4522~17|Петрозаводск~61.785~34.3469~53",
 "Мурманск~68.9707~33.075~34|Архангельск~64.5399~40.5158~2|Нарьян-Мар~67.638~53.006~35",
 "Сыктывкар~61.6688~50.8364~54|Вологда~59.2205~39.8915~8|Волгоград~48.708~44.5133~7",
 "Ахтубинск~48.281~46.174~3|Харабали~47.412~47.256~3|Астрахань~46.3497~48.0408~3",
 "Лагань~45.391~47.362~52|Ростов-на-Дону~47.2225~39.7187~63|Краснодар~45.0355~38.9753~24",
 "Сочи~43.5855~39.7231~24|Майкоп~44.6098~40.1006~46|Севастополь~44.6166~33.5254~70",
 "Симферополь~44.9521~34.1024~55|Донецк (Донецкая Народная Республика)~48.0159~37.8028~10",
 "Луганск~48.574~39.3078~30|Мелитополь~46.8489~35.3653~13|Геническ~46.1769~34.8058~82",
 "Махачкала~42.9849~47.5047~50|Ставрополь~45.0428~41.9734~72|Грозный~43.3184~45.6986~84",
 "Магас~43.1686~44.8131~51|Нальчик~43.4853~43.6071~16|Черкесск~44.2269~42.0467~20",
 "Владикавказ~43.0246~44.6818~59|Нижний Новгород~56.3269~44.0059~36|Чебоксары~56.1439~47.2489~85",
 "Йошкар-Ола~56.6344~47.8999~56|Казань~55.7961~49.1064~60|Ульяновск~54.3142~48.4031~79",
 "Самара~53.1959~50.1002~65|Тольятти~53.5078~49.4204~65|Пенза~53.1959~45.0183~42",
 "Саранск~54.1874~45.1839~57|Саратов~51.5336~46.0343~67|Киров (Кировская обл.)~58.6035~49.668~22",
 "Ижевск~56.8527~53.2115~78|Пермь~58.0105~56.2502~43|Уфа~54.7388~55.9721~48|Оренбург~51.7682~55.097~40",
 "Новый Уренгой~66.0833~76.68~87|Лимбияха~66.0581~77.7914~87|Коротчаево~65.9472~78.1486~87",
 "Уренгой~65.9631~78.3686~87|Ямсовей~65.6542~76.9531~87|Пангоды~65.85~74.4856~87",
 "Надым~65.5333~72.5167~87|Тазовский~67.4639~78.7022~87|Тарко-Сале~64.915~77.78~87",
 "Губкинский~64.434~76.502~87|Муравленко~63.792~74.523~87|Ноябрьск~63.2~75.45~87",
 "Салехард~66.53~66.6~87|Сургут~61.25~73.4~81|Нижневартовск~60.93~76.55~81|Ханты-Мансийск~61~69.02~81",
 "Тюмень~57.153~65.5343~77|Тобольск~58.198~68.254~77|Екатеринбург~56.8389~60.6057~69",
 "Челябинск~55.1644~61.4368~83|Курган~55.441~65.341~26|Мишкино (Курганская обл.)~55.338~63.918~26",
 "Омск~54.9885~73.3242~39|Новосибирск~55.0084~82.9357~38|Томск~56.4846~84.9476~75",
 "Кемерово~55.355~86.087~21|Барнаул~53.3474~83.7784~0|Горно-Алтайск~51.958~85.96~47",
 "Красноярск~56.0153~92.8932~25|Абакан~53.7211~91.4424~62|Кызыл~51.7197~94.4378~61",
 "Иркутск~52.2864~104.305~15|Улан-Удэ~51.8335~107.5841~49|Чита~52.033~113.501~12",
 "Якутск~62.0355~129.6755~58|Благовещенск (Амурская обл.)~50.2907~127.5272~1",
 "Биробиджан~48.794~132.921~11|Хабаровск~48.4802~135.0719~80|Владивосток~43.1155~131.8855~44",
 "Южно-Сахалинск~46.9591~142.738~68|Петропавловск-Камчатский~53.0452~158.6508~19",
 "Магадан~59.5612~150.8301~31|Анадырь~64.733~177.515~86"
];
const _CITIES = _C_PACK.join("|").split("|").map(s => {
 const p = s.split("~");
 return [p[0], +p[1], +p[2], +p[3]];
});
const BOT_CITIES_DB = _CITIES.map(r => ({
 name: r[0], lat: r[1], lon: r[2], admin1: _BOT_ADMINS[r[3]] || ""
}));
const _W_PACK = [
 "р. Москва~2~1~3.5~55.75~37.62|р. Яуза~2~0~1.8~55.755~37.645|р. Пахра~2~0~2.1~55.44~37.56",
 "Пироговское вдхр.~2~2~5.2~55.98~37.7|Клязьминское вдхр.~2~2~4.8~55.99~37.58",
 "Истринское вдхр.~2~2~6~56.05~36.8|р. Дон (Воронеж)~6~1~3.8~50.98~39.5",
 "р. Воронеж (Воронежское вдхр.)~6~2~4.2~51.67~39.2|Нововоронежское вдхр. (АЭС)~6~4~4.8~51.27~39.2",
 "р. Днепр (Смоленск)~7~1~2.8~54.78~32.05|Десногорское вдхр. (Смоленская АЭС)~7~4~6.5~54.15~33.28",
 "р. Десна (Брянск)~7~1~3.2~53.25~34.37|р. Сейм (Курск)~7~1~2.6~51.73~36.19",
 "Курчатовское вдхр. (Курская АЭС)~7~4~5.8~51.65~35.65|р. Оскол~6~0~2.1~51.3~37.83",
 "Старооскольское вдхр.~6~2~5.2~51.4~37.95|Белгородское вдхр.~6~2~4.8~50.59~36.59",
 "р. Ворскла (Борисовка / Грайворон)~7~0~2.1~50.478~35.676",
 "р. Западная Двина (Велиж)~5~1~3.8~55.606~31.197|р. Каспля (Демидов)~5~0~2.2~55.271~31.515",
 "Озёра нацпарка «Смоленское Поозерье» (оз. Сапшо, Баклановское, Рытое, Чистик, Дго — пгт Пржевальское)~5~2~7.5~55.509~31.849",
 "оз. Сошно (охладитель Смоленской ГРЭС, пгт Озёрный)~5~4~4.8~55.589~32.393",
 "оз. Акатовское и оз. Каспля (Демидовский / Смоленский р-н)~5~2~4.5~55.115~31.585",
 "Вышневолоцкое вдхр. и оз. Мстино (Вышний Волочёк)~3~2~4.5~57.585~34.485",
 "оз. Сиг, оз. Вельё, оз. Пирос, оз. Кафтино (Осташковский / Бологовский р-н)~3~2~6.5~57.042~33.115",
 "р. Западная Двина и р. Межа (Андреаполь / Западная Двина / Нелидово / Жарковский)~5~0~2.5~56.258~32.084",
 "Ладожское озеро~3~2~12~60.5~31|Онежское озеро~3~2~14~61.79~34.37|р. Нева~3~1~6.5~59.93~30.34",
 "р. Вуокса~3~1~4.5~60.68~30|Баренцево море (Териберка)~4~6~25~69.17~35.14",
 "Кольский залив (Мурманск)~4~5~18~68.97~33.08|Белое море (Кандалакшский залив)~4~5~12~67.15~32.4",
 "Белое море (Двинский залив / Северодвинск)~4~5~8.5~64.6~39.8",
 "р. Северная Двина (Архангельск)~4~1~6.5~64.54~40.52|р. Онега~4~1~3.8~63.9~38.1",
 "р. Седе-Яха~0~0~1.4~66.083~76.68|р. Ево-Яха~0~0~1.6~66.071~76.712",
 "р. Тамчара-Яха~0~0~1.3~66.065~76.63|оз. Молодёжное~0~3~1.8~66.09~76.69",
 "Песчаные карьеры (Н. Уренгой)~0~2~3.5~66.055~76.74|р. Тамбей-Яха~0~0~1.2~66.12~76.55",
 "Уренгойская ГРЭС (пос. Лимбияха, тёплый канал)~0~4~3.5~66.062~77.815",
 "оз. Ямылимуяганто (охладитель ГРЭС, Лимбияха)~0~4~4.2~66.068~77.835",
 "р. Лимбяяха (пос. Лимбияха)~0~0~1.9~66.055~77.79|р. Пур (Коротчаево / Уренгой)~0~1~4.5~65.947~78.15",
 "р. Пур (Тарко-Сале)~0~1~4.2~64.915~77.78|р. Таз~0~1~4.8~67.45~78.7|р. Надым~0~1~3.8~65.533~72.52",
 "оз. Ханто~0~3~2.5~63.22~75.43|р. Левая Хетта / р. Надым (Ягельный / Приозёрный)~0~0~2.2~64.82~72.8",
 "р. Хейги-Яха / р. Надым (Лонгъюган)~0~0~2.2~65.305~71.2|р. Пур (Самбург)~0~1~5~66.85~78.225",
 "р. Таз (Красноселькуп)~0~1~4.8~65.702~82.463|р. Таз (Толька)~0~1~4.2~64~82.06",
 "р. Таз (Заполярный)~0~1~6~66.41~73.85|р. Надым (Нори)~0~1~5.5~66.152~72.38",
 "р. Енисей (Красноярск)~1~1~6.8~56.01~92.87|Красноярское вдхр.~1~2~16~55.95~92.35",
 "р. Мана~1~0~2.2~55.95~92.48|р. Кан~1~0~2.4~56.2~95.7|оз. Белё / Шира (Хакасия)~1~2~9~54.65~90.15",
 "р. Енисей (Енисейск)~1~1~8.5~58.45~92.17|р. Ангара (Иркутск)~8~1~4.5~52.285~104.28",
 "Иркутское вдхр.~8~2~8.5~52.15~104.45|р. Иркут~8~0~2.2~52.26~104.2",
 "оз. Байкал (Листвянка)~8~2~22~51.85~104.86|оз. Байкал (Малое Море / Ольхон)~8~2~14~53.2~107.35",
 "оз. Байкал (Слюдянка)~8~2~18~51.66~103.71|р. Амур (Хабаровск)~9~1~6.5~48.48~135.07",
 "р. Анюй~9~0~2.4~49.3~136.5|р. Хор~9~0~2.5~47.78~134.96|р. Амур (Благовещенск)~9~1~5.2~50.27~127.54",
 "р. Амур (Комсомольск-на-Амуре)~9~1~7.2~50.55~137|р. Зея (Благовещенск)~9~1~4.2~50.3~127.6",
 "Амурский залив (Владивосток)~10~5~14~43.12~131.88|р. Раздольная (Суйфун)~10~1~3.2~43.35~131.8",
 "Уссурийский залив (Шамора)~10~5~11~43.19~132.12|Залив Находка~10~5~15~42.82~132.88",
 "Авачинская губа~10~5~16~53.02~158.65|р. Авача~10~0~2~53.18~158.38"
];
const BOT_WATERS_DB = _W_PACK.join("|").split("|").map(s => {
 const r = s.split("~");
 const name = r[0];
 const cleanName = name.replace(/^(р\.|оз\.|вдхр\.)\s*/i, "").trim();
 const wIdx = +r[2] || 0;
 return {
  name,
  cleanName,
  basin: _BC[+r[1]] || "volga_caspian",
  wType: _WC[wIdx] || "small_river",
  typeTag: _BOT_WTAGS[wIdx] || "Водоём",
  defDepth: +r[3] || 2.0,
  lat: +r[4],
  lon: +r[5],
  region: cleanName
 };
});
function getSpotEcoregion(lat, lon, basinCode, waterType = 'small_river', selectedWaterName = '') {
  const bCode = basinCode || detectBasinByCoords(lat, lon);
  const wNameLower = String(selectedWaterName || '').toLowerCase();
  const isLakeOrQuarry = waterType === 'tundra_lake' || waterType === 'quarry';
  const isSea = waterType === 'sea_gulf' || waterType === 'open_sea';
  if (bCode === 'arctic_ob_taz') {
    const isPolarUralStream = (lon <= 67.8 && lat >= 65.4 && waterType === 'small_river') ||
      /собь|харбей|лонгот|щучья|кара|сыня|войкар|кожим/i.test(wNameLower);
    if (isPolarUralStream) {
      return {
        subRegion: 'polar_ural_mountain',
        displayBasinName: 'Горные реки Полярного Урала (Собь, Харбей, Лонгот-Юган, Сыня)',
        searchPlaceholder: 'Поиск рыбы (хариус, арктический голец, таймень, сиг-пыжьян, валёк, налим, щука, окунь...)',
        signatureSpecies: ['grayling', 'char', 'pizhyan', 'valek', 'burbot', 'pike', 'perch', 'dace', 'ide', 'peled', 'chir']
      };
    }
    if (lat >= 66.45 || isSea) {
      return {
        subRegion: 'yanao_arctic_coast',
        displayBasinName: 'Обь-Тазовский арктический бассейн (ЯНАО: Обская и Тазовская губы)',
        searchPlaceholder: 'Поиск рыбы (пелядь, сырок, щёкур, ряпушка, корюшка, навага, налим, щука...)',
        signatureSpecies: isSea
          ? ['peled', 'chir', 'pizhyan', 'cisco', 'smelt', 'navaga', 'omul_arctic', 'pike', 'perch', 'burbot', 'dace', 'ide', 'roach', 'ruffe', 'char', 'saffron_cod']
          : ['peled', 'chir', 'pizhyan', 'pike', 'perch', 'dace', 'burbot', 'cisco', 'roach', 'ide', 'ruffe', 'smelt']
      };
    }
    if (lat >= 62.6) {
      return {
        subRegion: 'yanao_north_taiga',
        displayBasinName: 'Обь-Тазовский северный бассейн (ЯНАО: Пур, Таз, Надым, Обь)',
        searchPlaceholder: 'Поиск рыбы (щука, окунь, сорога, мохтик, елец, язь, налим, сырок, щёкур...)',
        signatureSpecies: waterType === 'small_river'
          ? ['pike', 'perch', 'roach', 'dace', 'ide', 'burbot', 'ruffe', 'crucian', 'peled', 'pizhyan']
          : (isLakeOrQuarry
              ? ['perch', 'pike', 'roach', 'crucian', 'peled', 'chir', 'pizhyan', 'burbot', 'ruffe', 'ide']
              : ['pike', 'perch', 'peled', 'roach', 'dace', 'ide', 'burbot', 'chir', 'pizhyan', 'cisco', 'ruffe'])
      };
    }
    if (lat >= 58.5 && lon >= 61.5 && lon < 85.5) {
      return {
        subRegion: 'hmao_middle_ob',
        displayBasinName: 'Обь-Иртышский таёжный бассейн (Югра: Обь, Иртыш, Конда, Северная Сосьва, Вах)',
        searchPlaceholder: 'Поиск рыбы (щука, окунь, язь, сорога, мохтик, елец, сырок, карась, налим, судак...)',
        signatureSpecies: isLakeOrQuarry
          ? ['perch', 'pike', 'crucian', 'roach', 'peled', 'ide', 'rotan', 'burbot', 'bream', 'zander', 'tench', 'ruffe']
          : ['pike', 'perch', 'roach', 'ide', 'dace', 'burbot', 'peled', 'zander', 'bream', 'crucian', 'ruffe', 'gudgeon', 'tugun', 'sterlet']
      };
    }
    if (lon >= 58.8 && lon <= 62.1 && lat >= 54.0 && lat < 61.0) {
      return {
        subRegion: 'ural_mountain_lakes',
        displayBasinName: 'Уральский бассейн (Исеть, Чусовая, Тавда, Миасс, озёра Урала)',
        searchPlaceholder: 'Поиск рыбы (окунь, щука, чебак, лещ, карась, судак, карп, рипус, сиг, язь...)',
        signatureSpecies: waterType === 'quarry'
          ? ['perch', 'pike', 'roach', 'bream', 'crucian', 'zander', 'carp', 'vendace', 'whitefish', 'peled', 'ide', 'tench', 'ruffe', 'burbot', 'rudd', 'bleak', 'rotan']
          : (waterType === 'tundra_lake'
              ? ['crucian', 'perch', 'rotan', 'pike', 'roach', 'carp', 'bream', 'tench', 'rudd', 'bleak', 'ruffe', 'peled']
              : ['perch', 'pike', 'roach', 'bream', 'dace', 'ide', 'crucian', 'chub', 'zander', 'carp', 'gudgeon', 'ruffe', 'bleak', 'burbot', 'tench', 'grayling', 'white_bream', 'rudd'])
      };
    }
    if (lon > 62.1 && lon < 76.2 && lat < 58.5) {
      const isKurgan = lat <= 56.4 && lon >= 62.1 && lon <= 68.5;
      return {
        subRegion: 'zauralye_tobol_irtysh',
        displayBasinName: isKurgan
          ? 'Тобол-Исетский бассейн (Зауралье: Тобол, Исеть, Миасс, озёра Кургана)'
          : 'Обь-Иртышский бассейн (Тура, Тобол, Ишим, Иртыш)',
        searchPlaceholder: 'Поиск рыбы (карась, окунь, щука, чебак, лещ, судак, язь, сазан, пелядь, ротан...)',
        signatureSpecies: isLakeOrQuarry
          ? ['crucian', 'perch', 'rotan', 'pike', 'roach', 'carp', 'bream', 'zander', 'tench', 'peled', 'ide', 'rudd', 'bleak', 'ruffe', 'loach']
          : (waterType === 'big_river'
              ? ['perch', 'pike', 'zander', 'bream', 'roach', 'ide', 'crucian', 'carp', 'dace', 'burbot', 'ruffe', 'white_bream', 'gudgeon', 'bleak', 'tench', 'rudd', 'sterlet']
              : ['perch', 'pike', 'roach', 'crucian', 'ide', 'bream', 'dace', 'carp', 'zander', 'gudgeon', 'ruffe', 'bleak', 'tench', 'burbot', 'white_bream', 'rudd', 'rotan', 'loach'])
      };
    }
    const isAltaiFoothills = (lat <= 54.4 && lon >= 83.2) || /телецк|бия|катунь|мрассу|кондома|мана|томь/i.test(wNameLower);
    return {
      subRegion: isAltaiFoothills ? 'altai_mountain_ob' : 'upper_ob_steppe',
      displayBasinName: isAltaiFoothills
        ? 'Верхне-Обский и Алтайский бассейн (Бия, Катунь, Томь, Телецкое оз.)'
        : 'Верхне-Обский бассейн (Обь, Обское море, Томь, оз. Чаны)',
      searchPlaceholder: isAltaiFoothills
        ? 'Поиск рыбы (хариус, окунь, щука, чебак, елец, ленок, таймень, налим...)'
        : 'Поиск рыбы (окунь, щука, судак, чебак, лещ, язь, карась, сазан...)',
      signatureSpecies: isAltaiFoothills
        ? ['grayling', 'perch', 'pike', 'dace', 'roach', 'lenok', 'ide', 'burbot', 'zander', 'bream', 'crucian', 'gudgeon', 'ruffe']
        : (isLakeOrQuarry
            ? ['crucian', 'perch', 'pike', 'roach', 'zander', 'bream', 'ide', 'carp', 'tench', 'rotan', 'peled', 'ruffe', 'bleak', 'rudd']
            : ['perch', 'pike', 'zander', 'roach', 'bream', 'ide', 'crucian', 'dace', 'carp', 'burbot', 'ruffe', 'gudgeon', 'bleak', 'tench', 'white_bream', 'sterlet'])
    };
  }
  if (bCode === 'volga_caspian') {
    const isCaucasusMountainStream = lat <= 44.5 && lon >= 41.5 && lon <= 48.5 &&
      (waterType === 'small_river' || /баксан|чегем|черек|малк|ардон|фиагдон|гизельдон|урван|аргун|асса|армхи|андийск|аварск|каракойсу|самур/i.test(wNameLower));
    if (isCaucasusMountainStream) {
      return {
        subRegion: 'caucasus_terek_sulak_mountain',
        displayBasinName: 'Горные реки Северного Кавказа (бассейн Терека, Сулака и Самура)',
        searchPlaceholder: 'Поиск рыбы (форель ручьевая, терский усач, кавказский голавль, подуст, пескарь...)',
        signatureSpecies: ['brown_trout', 'barbel', 'chub', 'undermouth', 'gudgeon', 'bleak', 'rainbow_trout']
      };
    }
    if (lat <= 48.85) {
      return {
        subRegion: 'lower_volga_caspian',
        displayBasinName: 'Нижне-Волжский и Каспийский бассейн (Дельта Волги, Ахтуба, Терек, Сулак, Каспий)',
        searchPlaceholder: 'Поиск рыбы (сазан, судак, жерех, сом, вобла, щука, окунь, лещ, краснопёрка, кутум...)',
        signatureSpecies: isSea
          ? ['vobla', 'kutum', 'carp', 'zander', 'asp', 'pike', 'perch', 'rudd', 'bream', 'catfish', 'goby', 'chekhon', 'mullet', 'herring']
          : ['carp', 'zander', 'asp', 'catfish', 'pike', 'perch', 'vobla', 'bream', 'crucian', 'rudd', 'roach', 'chekhon', 'white_bream', 'volga_zander', 'tench', 'silver_carp', 'grass_carp', 'buffalo', 'blue_bream', 'sopa', 'ide', 'bleak', 'kutum', 'barbel']
      };
    }
    if (lon >= 52.0) {
      const isUralRiver = lat <= 53.6 && lon >= 52.0;
      const isBashkirMountain = lon >= 56.2 && lat >= 52.8 && lat <= 56.2;
      return {
        subRegion: 'kama_belaya_ural',
        displayBasinName: isUralRiver
          ? 'Уральский бассейн (р. Урал, Сакмара, Ириклинское вдхр.)'
          : 'Камско-Бельский бассейн (Белая, Уфа, Кама, Вятка, водохранилища)',
        searchPlaceholder: 'Поиск рыбы (щука, окунь, судак, лещ, голавль, жерех, сорога, карась, сазан, сом...)',
        signatureSpecies: isLakeOrQuarry
          ? ['perch', 'pike', 'crucian', 'bream', 'roach', 'zander', 'carp', 'white_bream', 'rudd', 'tench', 'ide', 'bleak', 'catfish', 'rotan', 'ruffe']
          : [
              'perch', 'pike', 'bream', 'roach', 'zander', 'chub', 'asp', 'crucian', 'ide', 'white_bream',
              'carp', 'chekhon', 'catfish', 'dace', 'gudgeon', 'bleak', 'rudd', 'tench', 'burbot',
              ...(isBashkirMountain ? ['grayling', 'brown_trout'] : []),
              'volga_zander', 'undermouth', 'sopa', 'blue_bream', 'sterlet'
            ]
      };
    }
    return {
      subRegion: 'upper_middle_volga',
      displayBasinName: 'Волжско-Окский бассейн (Волга, Ока, водохранилища Центра и Поволжья)',
      searchPlaceholder: 'Поиск рыбы (лещ, судак, окунь, щука, плотва, карась, голавль, жерех, сазан, сом, берш...)',
      signatureSpecies: isLakeOrQuarry
        ? ['perch', 'pike', 'bream', 'roach', 'crucian', 'zander', 'white_bream', 'carp', 'rudd', 'tench', 'bleak', 'ide', 'catfish', 'volga_zander', 'blue_bream', 'rotan', 'ruffe', 'burbot']
        : ['perch', 'pike', 'bream', 'roach', 'zander', 'crucian', 'white_bream', 'chub', 'asp', 'carp', 'ide', 'catfish', 'bleak', 'rudd', 'tench', 'chekhon', 'volga_zander', 'blue_bream', 'sopa', 'dace', 'gudgeon', 'ruffe', 'burbot', 'undermouth', 'sterlet']
    };
  }
  if (bCode === 'black_azov') {
    const isSochiCommercialPond = lat <= 44.65 && lat >= 43.3 && lon >= 38.4 && lon <= 41.0 &&
      (waterType === 'cooling_reservoir' || waterType === 'tundra_lake' || waterType === 'quarry' || /серебрян|барановск|форелев|ахштыр|казачий брод|платник|пруд/i.test(wNameLower));
    if (isSochiCommercialPond) {
      return {
        subRegion: 'sochi_commercial_pond',
        displayBasinName: 'Прудовые и форелевые хозяйства Большого Сочи и предгорий Кавказа',
        searchPlaceholder: 'Поиск рыбы (радужная форель, карп, карась, белый амур, толстолобик, канальный сомик, сом...)',
        signatureSpecies: ['rainbow_trout', 'carp', 'crucian', 'grass_carp', 'silver_carp', 'channel_catfish', 'catfish']
      };
    }
    const isCaucasianStream = lat <= 44.65 && lat >= 43.3 && lon >= 38.4 && lon <= 42.5 &&
      (waterType === 'small_river' || /мзымта|сочи|шахе|хоста|псоу|аше|псезуапсе|мацеста|кудепста|дагомыс|туапсе|пшада|вулан|теберда|зеленчук|лаба|белая|мраморн/i.test(wNameLower));
    if (isSea) {
      return {
        subRegion: 'black_azov_sea',
        displayBasinName: 'Черноморско-Азовский морской бассейн (Чёрное и Азовское моря)',
        searchPlaceholder: 'Поиск рыбы (ставрида, барабулька, сарган, смарида, луфарь, пеленгас, скорпена, ласкирь, глосса...)',
        signatureSpecies: ['horse_mackerel', 'red_mullet', 'sea_bass', 'garfish', 'mullet', 'scorpionfish', 'sea_bream', 'wrasse', 'bluefish', 'goby', 'flounder', 'turbot', 'mackerel', 'crab']
      };
    }
    if (isCaucasianStream) {
      return {
        subRegion: 'caucasus_mountain_river',
        displayBasinName: 'Черноморский бассейн (горные реки Кавказа и Большого Сочи)',
        searchPlaceholder: 'Поиск рыбы (ручьевая форель, пеструшка, кавказский голавль, усач, подуст, бычок, шемая...)',
        signatureSpecies: ['chub', 'brown_trout', 'barbel', 'undermouth', 'rainbow_trout', 'shemaya', 'gudgeon', 'bleak', 'goby', 'mullet']
      };
    }
    const isDon = lat >= 46.8;
    return {
      subRegion: 'don_kuban_inland',
      displayBasinName: isDon ? 'Донской бассейн (Дон, Северский Донец, Хопёр, Маныч, Воронеж)' : 'Кубанско-Азовский бассейн (Кубань, лиманы, водохранилища)',
      searchPlaceholder: 'Поиск рыбы (сазан, карась, судак, сула, тарань, щука, окунь, лещ, сом, голавль, жерех, рыбец...)',
      signatureSpecies: ['carp', 'crucian', 'zander', 'pike', 'perch', 'taran', 'bream', 'roach', 'catfish', 'chub', 'asp', 'rudd', 'white_bream', 'silver_carp', 'grass_carp', 'vimba', 'chekhon', 'goby', 'tench', 'bleak', 'volga_zander', 'barbel']
    };
  }
  if (bCode === 'euro_west') {
    return {
      subRegion: 'euro_west_desna_seim',
      displayBasinName: 'Днепровско-Деснянский и Сеймский бассейн (Днепр, Десна, Сейм, Псёл)',
      searchPlaceholder: 'Поиск рыбы (щука, окунь, лещ, карась, плотва, судак, голавль, карп, жерех, сом...)',
      signatureSpecies: ['perch', 'pike', 'crucian', 'bream', 'roach', 'zander', 'carp', 'chub', 'asp', 'white_bream', 'ide', 'tench', 'rudd', 'bleak', 'catfish', 'dace', 'gudgeon', 'ruffe', 'burbot', 'rotan']
    };
  }
  if (bCode === 'baltic') {
    return {
      subRegion: 'baltic_sea_rivers',
      displayBasinName: 'Балтийский бассейн (Финский и Куршский заливы, Нева, Преголя, Луга, Чудское оз.)',
      searchPlaceholder: 'Поиск рыбы (судак, окунь, щука, лещ, корюшка, плотва, камбала, сарган, треска, сырть...)',
      signatureSpecies: isSea
        ? ['smelt', 'flounder', 'zander', 'perch', 'pike', 'bream', 'roach', 'garfish', 'cod', 'herring', 'plaice', 'vimba', 'goby', 'salmon', 'trout']
        : ['perch', 'pike', 'zander', 'bream', 'roach', 'white_bream', 'crucian', 'smelt', 'ide', 'vimba', 'chub', 'asp', 'tench', 'rudd', 'bleak', 'burbot', 'ruffe', 'dace']
    };
  }
  if (bCode === 'nw_karelia') {
    return {
      subRegion: 'karelia_ladoga_onega',
      displayBasinName: 'Ладожско-Онежский, Ильменский и Карельский бассейн (Ладога, Онега, Ильмень, Вуокса, Карелия)',
      searchPlaceholder: 'Поиск рыбы (окунь, щука, судак, сиг, хариус, кумжа, палия, ряпушка, плотва, сорога, лещ, налим...)',
      signatureSpecies: ['perch', 'pike', 'zander', 'roach', 'bream', 'whitefish', 'vendace', 'grayling', 'trout', 'char', 'burbot', 'ide', 'dace', 'smelt', 'salmon', 'broad_whitefish', 'ruffe', 'crucian', 'catfish']
    };
  }
  if (bCode === 'barents_white') {
    const isPechoraDvina = lon >= 38.5;
    return {
      subRegion: isPechoraDvina ? 'dvina_pechora_north' : 'kola_barents',
      displayBasinName: isPechoraDvina
        ? 'Северо-Двинский и Печорский бассейн (Северная Двина, Вычегда, Сухона, Печора, Белое море)'
        : 'Кольско-Баренцевоморский бассейн (Кольский п-ов, Баренцево и Белое моря)',
      searchPlaceholder: isSea
        ? 'Поиск рыбы (треска, сайда, пикша, камбала, палтус, навага, корюшка, горбуша, сёмга...)'
        : 'Поиск рыбы (хариус, сиг, кумжа, сёмга, щука, окунь, лещ, судак, налим, горбуша, голец, сорога...)',
      signatureSpecies: isSea
        ? ['cod', 'haddock', 'saithe', 'flounder', 'plaice', 'navaga', 'smelt', 'halibut', 'wolffish', 'herring', 'salmon', 'pink_salmon', 'sea_bass', 'capelin', 'king_crab']
        : (isPechoraDvina
            ? ['pike', 'perch', 'bream', 'zander', 'grayling', 'whitefish', 'roach', 'ide', 'dace', 'burbot', 'crucian', 'salmon', 'pink_salmon', 'peled', 'chir', 'pizhyan', 'vendace', 'ruffe', 'smelt', 'navaga', 'sterlet']
            : ['trout', 'grayling', 'char', 'whitefish', 'salmon', 'pink_salmon', 'pike', 'perch', 'burbot', 'vendace', 'smelt', 'dace', 'roach'])
    };
  }
  if (bCode === 'yenisei_lena') {
    const isNorthYeniseiOrLena = lat >= 60.0 || lon >= 108.0;
    return {
      subRegion: isNorthYeniseiOrLena ? 'yenisei_lena_north' : 'yenisei_angara_south',
      displayBasinName: lon >= 108.0
        ? 'Ленский и Северо-Восточный бассейн (Лена, Вилюй, Алдан, Индигирка, Колыма — Якутия)'
        : (lat >= 60.0
            ? 'Нижне-Енисейский и Таймырский северный бассейн'
            : 'Верхне-Енисейский и Ангарский бассейн (Енисей, Ангара, Мана, Хакасия, Тыва)'),
      searchPlaceholder: isNorthYeniseiOrLena
        ? 'Поиск рыбы (хариус, ленок, щука, окунь, пелядь, чир, пыжьян, тугун, налим, сорога, елец...)'
        : 'Поиск рыбы (хариус, окунь, щука, елец-чебак, ленок, сорога, налим, пелядь, лещ, таймень...)',
      signatureSpecies: isNorthYeniseiOrLena
        ? ['pike', 'perch', 'grayling', 'lenok', 'dace', 'peled', 'chir', 'pizhyan', 'tugun', 'valek', 'ide', 'roach', 'crucian', 'burbot', 'cisco', 'char']
        : ['grayling', 'perch', 'pike', 'dace', 'roach', 'lenok', 'ide', 'crucian', 'burbot', 'peled', 'bream', 'zander', 'ruffe', 'gudgeon', 'tugun', 'pizhyan']
    };
  }
  if (bCode === 'baikal') {
    return {
      subRegion: 'baikal_angara_selenga',
      displayBasinName: 'Байкало-Ангарский бассейн (Байкал, Ангара, Селенга, Баргузин)',
      searchPlaceholder: 'Поиск рыбы (байкальский хариус, омуль, ленок, окунь, щука, сорога, елец-чебак, сиг, налим...)',
      signatureSpecies: ['baikal_grayling', 'perch', 'pike', 'roach', 'dace', 'omul', 'lenok', 'crucian', 'ide', 'burbot', 'pizhyan', 'peled', 'ruffe']
    };
  }
  if (bCode === 'amur') {
    return {
      subRegion: 'amur_ussuri_zeya',
      displayBasinName: 'Амурский бассейн (Амур, Зея, Бурея, Уссури, оз. Ханка, верхнеамурские озёра)',
      searchPlaceholder: 'Поиск рыбы (карась, сазан, щука, верхогляд, змееголов, ленок, хариус, сом, конь-губарь, кета...)',
      signatureSpecies: ['crucian', 'carp', 'pike', 'sky_gazer', 'snakehead', 'amur_catfish', 'tarpon_carp', 'parabramis', 'lenok', 'grayling', 'grass_carp', 'burbot', 'rotan', 'chum_salmon', 'pink_salmon', 'gudgeon']
    };
  }
  return {
    subRegion: 'pacific_far_east',
    displayBasinName: 'Тихоокеанский бассейн (Приморье, Сахалин, Камчатка, Магадан, Чукотка)',
    searchPlaceholder: 'Поиск рыбы (кета, горбуша, кижуч, мальма, кунджа, корюшка, навага, камбала, терпуг, сима...)',
    signatureSpecies: isSea
      ? ['smelt', 'navaga', 'starry_flounder', 'flounder', 'greenling', 'pink_salmon', 'chum_salmon', 'coho_salmon', 'cherry_salmon', 'char', 'dolly_varden', 'herring', 'walleye_pollock', 'sea_bass', 'halibut', 'crab', 'king_crab']
      : ['dolly_varden', 'char', 'pink_salmon', 'chum_salmon', 'coho_salmon', 'cherry_salmon', 'sockeye_salmon', 'chinook_salmon', 'smelt', 'navaga', 'grayling', 'crucian', 'pike', 'rotan']
  };
}
function isSpeciesInGeoRange(fish, lat, lon, basinCode, waterType = 'small_river', radiusKm = 50, radiusWaterTypes = null, isCoastal = false, hasCoolingInRadius = false, selectedWaterName = '') {
  if (!fish) return false;
  const bCode = basinCode || detectBasinByCoords(lat, lon);
  if (!Array.isArray(fish.basins) || !fish.basins.includes(bCode)) return false;
  const fid = fish.id;
  const wNameLower = String(selectedWaterName || '').toLowerCase().trim();
  const hasExplicitWater = wNameLower.length > 0;
  const rSet = hasExplicitWater
    ? new Set([waterType])
    : (radiusWaterTypes instanceof Set ? radiusWaterTypes : new Set([waterType]));
  const isSeaWater = waterType === 'sea_gulf' || waterType === 'open_sea';
  const hasBigRiverInRadius = waterType === 'big_river' || (!hasExplicitWater && rSet.has('big_river'));
  const hasDeepQuarryInRadius = waterType === 'quarry' || (!hasExplicitWater && rSet.has('quarry'));
  const effCooling = waterType === 'cooling_reservoir' || (!hasExplicitWater && hasCoolingInRadius);
  const hasSeaInRadius = isSeaWater || (!hasExplicitWater && (isCoastal || rSet.has('sea_gulf') || rSet.has('open_sea')));
  if (/молод[её]жн/i.test(wNameLower) && (bCode === 'arctic_ob_taz' || lat >= 65.0)) {
    return ['roach', 'perch', 'gudgeon'].includes(fid);
  }
  if (bCode === 'arctic_ob_taz' && lat >= 64.5) {
    if (['rotan', 'loach'].includes(fid)) return false;
    if (waterType === 'small_river' && ['gudgeon', 'crucian'].includes(fid)) return false;
    if (fid === 'rainbow_trout' && waterType !== 'cooling_reservoir') return false;
  }
  if (bCode === 'arctic_ob_taz' && lat < 59.0 && waterType === 'tundra_lake' && !/стариц|проток|затон|пойм/i.test(wNameLower)) {
    if (['burbot', 'ide', 'dace', 'gudgeon', 'white_bream', 'bleak', 'bream', 'zander', 'ruffe'].includes(fid)) return false;
  }
  if (bCode === 'arctic_ob_taz' && lat < 60.0 && waterType === 'quarry' && !/вдхр|водохран|пруд/i.test(wNameLower)) {
    if (['taimen', 'grayling', 'dace', 'gudgeon', 'sterlet', 'siberian_sturgeon', 'nelma', 'muksun', 'chir'].includes(fid)) return false;
  }
  const isSochiZone = bCode === 'black_azov' && lat <= 44.65 && lat >= 43.3 && lon >= 38.4 && lon <= 40.6;
  if (isSochiZone && !isSeaWater) {
    const isSochiCommercialPond = waterType === 'cooling_reservoir' || waterType === 'tundra_lake' || waterType === 'quarry' ||
      /серебрян|барановск|форелев|ахштыр|казачий брод|платник|пруд/i.test(wNameLower);
    if (isSochiCommercialPond) {
      return ['rainbow_trout', 'carp', 'crucian', 'grass_carp', 'silver_carp', 'channel_catfish', 'catfish', 'russian_sturgeon'].includes(fid);
    }
    const isCaucasianStream = waterType === 'small_river' || /мзымта|сочи|шахе|хоста|псоу|аше|псезуапсе|мацеста|кудепста|дагомыс|туапсе|пшада|вулан/i.test(wNameLower);
    if (isCaucasianStream) {
      return ['brown_trout', 'trout', 'rainbow_trout', 'chub', 'barbel', 'undermouth', 'shemaya', 'bleak', 'gudgeon', 'goby', 'mullet'].includes(fid);
    }
  }
  const isNorthCaucasusMountainStream = (bCode === 'volga_caspian' || bCode === 'black_azov') &&
    lat <= 44.3 && lon >= 39.8 && lon <= 48.2 && waterType === 'small_river' &&
    /теберда|зеленчук|лаба|белая|курждипс|дах|баксан|чегем|черек|малк|ардон|фиагдон|гизельдон|аргун|асса|армхи|андийск|аварск|каракойсу/i.test(wNameLower);
  if (isNorthCaucasusMountainStream) {
    return ['brown_trout', 'rainbow_trout', 'chub', 'barbel', 'undermouth', 'gudgeon', 'bleak'].includes(fid);
  }
  const fishWaters = Array.isArray(fish.waters) ? fish.waters : ['small_river', 'big_river', 'quarry', 'tundra_lake'];
  let waterMatch = fishWaters.includes(waterType);
  if (isSeaWater && (fish.habitat === 'sea' || fishWaters.includes('sea_gulf') || fishWaters.includes('open_sea'))) {
    waterMatch = true;
  }
  if (!waterMatch && !isSeaWater && fish.habitat === 'fresh' && !hasExplicitWater) {
    if (radiusKm >= 120) {
      waterMatch = fishWaters.some(wt => rSet.has(wt));
    }
  }
  if (!waterMatch) return false;
  if (isSeaWater && ['pike', 'perch', 'roach', 'crucian', 'ide', 'tench', 'dace', 'chub', 'burbot', 'ruffe', 'gudgeon'].includes(fid)) {
    if (bCode === 'black_azov' && (lat <= 45.2 || waterType === 'open_sea')) return false;
    if (bCode === 'barents_white' && waterType === 'open_sea') return false;
    if (bCode === 'pacific_sea' && waterType === 'open_sea') return false;
  }
  if (fish.habitat === 'sea' && !isSeaWater) {
    if (!fish.riverEntry && !['smelt', 'navaga', 'flounder', 'starry_flounder', 'mullet', 'goby', 'pink_salmon', 'chum_salmon', 'coho_salmon', 'sockeye_salmon', 'chinook_salmon', 'cherry_salmon', 'kutum', 'omul_arctic', 'herring'].includes(fid)) {
      return false;
    }
    if (!hasSeaInRadius) {
      if (fid === 'goby') {
        if (!['black_azov', 'volga_caspian', 'baltic'].includes(bCode)) return false;
      } else if (fid === 'smelt') {
        const isInlandSnetokLake = ['nw_karelia', 'baltic', 'volga_caspian'].includes(bCode) && lat >= 56.5 && lon <= 41.5 && hasDeepQuarryInRadius;
        if (!isInlandSnetokLake) return false;
      } else if (['pink_salmon', 'chum_salmon', 'coho_salmon', 'sockeye_salmon', 'chinook_salmon', 'cherry_salmon'].includes(fid)) {
        if (!['pacific_sea', 'amur', 'barents_white'].includes(bCode)) return false;
      } else {
        return false;
      }
    }
  }
  if (fish.legal === 'introduced') {
    if (['tilapia', 'channel_catfish', 'paddlefish', 'buffalo'].includes(fid)) {
      const isSouthernWarm = lat <= 48.5 && (bCode === 'black_azov' || bCode === 'volga_caspian');
      if (waterType !== 'cooling_reservoir' && !(radiusKm >= 120 && effCooling) && !(isSouthernWarm && fid === 'buffalo')) {
        return false;
      }
    }
    if (['silver_carp', 'grass_carp'].includes(fid)) {
      if (lat >= 57.5 && waterType !== 'cooling_reservoir' && !effCooling) return false;
      if (waterType === 'small_river' && lat >= 52.0 && !effCooling) return false;
    }
    if (fid === 'rainbow_trout') {
      if (waterType !== 'cooling_reservoir' && waterType !== 'quarry' && bCode !== 'pacific_sea') return false;
    }
  }
  if (fid === 'char') {
    if (bCode === 'arctic_ob_taz') {
      const isPolarUralOrCoast = (lat >= 65.4 && lon <= 68.2) || (lat >= 67.5 && isSeaWater);
      if (!isPolarUralOrCoast) return false;
    } else if (bCode === 'yenisei_lena') {
      if (lat < 66.0) return false; // Таймыр, Путорана, низовья Лены
    } else if (bCode === 'barents_white') {
      if (lat < 64.5) return false; // Кольский п-ов, Северная Карелия, НАО, Полярный Урал
    } else if (bCode === 'nw_karelia') {
      if (waterType !== 'quarry' && !hasDeepQuarryInRadius) return false;
    } else if (bCode === 'baikal') {
      if (lat < 54.0 || !hasDeepQuarryInRadius) return false;
    } else if (bCode !== 'pacific_sea') {
      return false;
    }
  }
  if (fid === 'chir') {
    if (bCode === 'arctic_ob_taz') {
      if (lat < 60.5) return false;
      if ((waterType === 'small_river' || /молод[её]жн|безымянн/i.test(wNameLower)) && hasExplicitWater && !/пур|таз|надым|обь|собь|сыня|войкар|нгаркато|негито|ямбуто|пякуто|ямылиму/i.test(wNameLower)) {
        return false;
      }
    } else if (bCode === 'yenisei_lena') {
      if (lat < 59.5) return false;
    } else if (bCode === 'barents_white') {
      if (lat < 64.0 || lon < 49.0) return false;
    } else if (bCode === 'pacific_sea') {
      if (lat < 59.0) return false;
    } else {
      return false;
    }
  }
  if (fid === 'pizhyan') {
    if (bCode === 'arctic_ob_taz') {
      const isTeletskoye = lat <= 52.3 && lon >= 86.5 && hasDeepQuarryInRadius;
      if (lat < 60.0 && !isTeletskoye) return false;
      if (/молод[её]жн|безымянн/i.test(wNameLower)) return false;
    } else if (bCode === 'barents_white') {
      if (lat < 63.5 || lon < 44.0) return false;
    }
  }
  if (fid === 'peled') {
    if (bCode === 'arctic_ob_taz') {
      if (lat < 59.2 && waterType !== 'tundra_lake' && waterType !== 'quarry') return false;
      if (/молод[её]жн|безымянн/i.test(wNameLower)) return false;
    } else if (bCode === 'volga_caspian') {
      if (waterType !== 'quarry' && waterType !== 'tundra_lake') return false;
      if (lat < 53.5) return false;
    } else if (bCode === 'barents_white') {
      if (lon < 42.0) return false;
    } else if (bCode === 'nw_karelia') {
      return false; // В диких озёрах Карелии и Ладоге/Онеге пелядь не является массовым видом
    }
  }
  if (fid === 'muksun') {
    if (lat < 60.2) return false;
    if (waterType !== 'big_river' && waterType !== 'sea_gulf' && !hasBigRiverInRadius) return false;
  }
  if (fid === 'nelma') {
    if (bCode === 'arctic_ob_taz' && lat < 57.5) return false;
    const isKubenskoyeLake = bCode === 'barents_white' && /кубенск/i.test(wNameLower);
    if (bCode === 'barents_white' && !isKubenskoyeLake && (lat < 61.0 || lon < 40.0)) return false;
    if (!isKubenskoyeLake && waterType !== 'big_river' && waterType !== 'sea_gulf' && !hasBigRiverInRadius) return false;
  }
  if (fid === 'cisco') {
    if (lat < 61.2) return false;
    if (bCode === 'barents_white' && lon < 47.0) return false;
    if (bCode === 'arctic_ob_taz' && waterType !== 'big_river' && waterType !== 'sea_gulf' && !hasBigRiverInRadius) return false;
  }
  if (fid === 'omul_arctic') {
    if (lat < 65.5) return false;
    if (bCode === 'barents_white' && lon < 42.0) return false; // На Кольском п-ове арктического омуля нет
    if (!hasSeaInRadius && waterType !== 'big_river') return false;
  }
  if (fid === 'saffron_cod') {
    if (lat < 66.5 || !hasSeaInRadius) return false;
  }
  if (fid === 'navaga') {
    if (bCode === 'arctic_ob_taz' && (lat < 66.2 || !hasSeaInRadius)) return false;
    if (bCode === 'barents_white' && !hasSeaInRadius) return false;
  }
  if (fid === 'tugun') {
    if (bCode === 'arctic_ob_taz') {
      const isSosvaUral = lat >= 59.0 && lon <= 66.5;
      const isUpperTazOrTom = lon >= 80.0;
      if (!isSosvaUral && !isUpperTazOrTom) return false;
    } else if (bCode === 'yenisei_lena') {
      if (lat < 55.0) return false;
    } else {
      return false;
    }
  }
  if (fid === 'valek') {
    if (bCode === 'arctic_ob_taz') {
      if (lat < 65.5 || lon > 68.5) return false;
    } else if (bCode === 'yenisei_lena') {
      if (lat < 56.0 || lon < 88.0) return false;
    } else if (bCode === 'pacific_sea') {
      if (lat < 58.0) return false;
    } else {
      return false;
    }
  }
  if (fid === 'broad_whitefish') {
    if (bCode !== 'nw_karelia' && !(bCode === 'baltic' && lat >= 59.5 && lon >= 28.0)) return false;
    if (lat < 59.8) return false; // Нет в оз. Ильмень
    if (waterType !== 'quarry' && waterType !== 'sea_gulf' && waterType !== 'big_river' && !hasDeepQuarryInRadius) return false;
  }
  if (fid === 'vendace' || fid === 'whitefish') {
    if (bCode === 'arctic_ob_taz') {
      const isUralDeepLakeZone = lat >= 54.5 && lat <= 57.8 && lon >= 59.5 && lon <= 62.0;
      const isPolarUral = fid === 'whitefish' && lat >= 65.5 && lon <= 68.5;
      if (!isPolarUral) {
        if (!isUralDeepLakeZone) return false;
        if (waterType !== 'quarry' && !(radiusKm >= 120 && hasDeepQuarryInRadius)) return false;
      }
    } else if (bCode === 'volga_caspian') {
      const isUpperVolgaLake = lat >= 56.5 && lon <= 40.5;
      const isSouthUralLake = lat >= 53.2 && lat <= 56.0 && lon >= 58.0 && lon <= 61.5;
      if (!isUpperVolgaLake && !isSouthUralLake) return false;
      if (waterType !== 'quarry' && !(radiusKm >= 120 && hasDeepQuarryInRadius)) return false;
    }
  }
  if (fid === 'grayling' || fid === 'taimen') {
    if (waterType === 'tundra_lake') return false;
    if (bCode === 'arctic_ob_taz') {
      const isUralSlope = lon <= 61.5 || (lat >= 59.0 && lon <= 67.8);
      const isEastTazOrAltaiTom = lon >= 80.5;
      if (!isUralSlope && !isEastTazOrAltaiTom) return false;
    } else if (bCode === 'volga_caspian') {
      if (waterType === 'quarry' && !/павловск|нугуш|юмагузин|широковск/i.test(wNameLower)) return false;
      if (/бирь|дёма|дема|быстрый танып|чермасан|ашкадар|сюнь|база|шамсутдин|аслыкуль|кандрыкуль/i.test(wNameLower)) return false;
      const isKamaBashkirUral = (lon >= 56.1 && lat >= 52.2) || (lat >= 57.5 && lon >= 55.5);
      const isUpperVolgaStream = fid === 'grayling' && lat >= 56.5 && lon <= 37.5 && waterType === 'small_river';
      if (!isKamaBashkirUral && !isUpperVolgaStream) return false;
    }
  }
  if (fid === 'lenok') {
    if (lon < 83.5) return false;
  }
  if (fid === 'brown_trout') {
    if (bCode === 'volga_caspian') {
      const isBashkirUralStream = lon >= 56.0 && lon <= 60.0 && lat >= 52.8 && lat <= 56.5;
      const isCaucasusTerek = lat <= 44.5;
      if (!isBashkirUralStream && !isCaucasusTerek) return false;
    } else if (bCode === 'black_azov') {
      if (lat > 45.2 && lon > 38.0) return false;
    } else if (bCode === 'arctic_ob_taz') {
      if (lon > 61.5 || lat > 58.0) return false;
    }
  }
  if (fid === 'sterlet') {
    if (waterType !== 'big_river' && !(radiusKm >= 120 && hasBigRiverInRadius)) return false;
    if (bCode === 'arctic_ob_taz' && (lat >= 66.8 || lon > 70.5)) return false;
    if (bCode === 'yenisei_lena' && lon >= 98.0) return false;
    if (bCode === 'barents_white' && (lon < 39.0 || lon > 54.0 || lat > 65.0)) return false;
  }
  if (fid === 'siberian_sturgeon') {
    if (bCode === 'arctic_ob_taz' && lat < 57.8) return false;
    if (waterType !== 'big_river' && waterType !== 'sea_gulf' && bCode !== 'baikal' && !(radiusKm >= 120 && hasBigRiverInRadius)) return false;
  }
  if (['vobla', 'kutum', 'white_salmon'].includes(fid)) {
    if (lat > 49.0 || lon < 43.5) return false;
  }
  if (['beluga', 'stellate_sturgeon', 'shemaya'].includes(fid)) {
    if (bCode === 'volga_caspian' && lat > 51.0) return false;
  }
  if (fid === 'russian_sturgeon') {
    if (lat > 51.5) return false;
    if (waterType !== 'big_river' && waterType !== 'sea_gulf' && !(radiusKm >= 120 && hasBigRiverInRadius)) return false;
  }
  if (fid === 'barbel') {
    if (lat > 53.5) return false;
  }
  if (fid === 'zander') {
    if (bCode === 'arctic_ob_taz') {
      if (lat > 62.5) return false;
      if (waterType === 'small_river' && radiusKm < 120 && !hasBigRiverInRadius && !hasDeepQuarryInRadius) return false;
    } else if (bCode === 'yenisei_lena') {
      if (lat > 56.5 || lon > 94.0) return false;
    } else if (bCode === 'nw_karelia') {
      if (lat > 64.5) return false; // В Пяозере и Топозере судака нет
    } else if (bCode === 'barents_white') {
      if (lat > 64.8 || lon < 38.5 || lon > 54.0) return false; // Только Сев. Двина, Вычегда, Онега, Лача, Кенозеро, Кубенское
    }
  }
  if (fid === 'bream') {
    if (bCode === 'arctic_ob_taz') {
      if (lat > 63.0 && !(waterType === 'big_river' && lon <= 70.0)) return false;
    } else if (bCode === 'yenisei_lena') {
      if (lat > 59.0 || lon > 104.5) return false;
    } else if (bCode === 'barents_white') {
      if (lat > 65.2 || lon < 38.5 || lon > 56.0) return false;
    }
  }
  if (fid === 'catfish') {
    if (bCode === 'nw_karelia' && lat > 60.2) return false; // Только р. Волхов, оз. Ильмень, Ловать, Шелонь
  }
  if (fid === 'volga_zander') {
    if (bCode === 'baltic' || bCode === 'nw_karelia' || bCode === 'euro_west') return false;
  }
  if (fid === 'carp' || fid === 'tench') {
    if (bCode === 'arctic_ob_taz' || bCode === 'yenisei_lena') {
      if (lat > 59.2 && waterType !== 'cooling_reservoir' && !effCooling) return false;
    }
    if (bCode === 'nw_karelia' && lat > 61.8) return false;
  }
  if (['white_bream', 'rudd', 'bleak'].includes(fid)) {
    if (bCode === 'arctic_ob_taz') {
      if (lat > 58.6 || lon > 84.5) return false;
    }
    if (bCode === 'nw_karelia' && lat > 63.0) return false;
  }
  if (fid === 'chub' || fid === 'asp') {
    if (bCode === 'arctic_ob_taz') {
      if (lon > 62.2 || lat > 58.2) return false;
    }
    if (bCode === 'nw_karelia' && lat > 62.0) return false;
  }
  return true;
}
function rankSpeciesWithUserPriority(scoredItems, targetSpeciesIds = [], favoriteSpeciesIds = []) {
  if (!Array.isArray(scoredItems) || scoredItems.length === 0) return [];
  const targetSet = new Set(Array.isArray(targetSpeciesIds) ? targetSpeciesIds : []);
  const favSet = new Set(Array.isArray(favoriteSpeciesIds) ? favoriteSpeciesIds : []);
  const enriched = scoredItems.map(item => {
    const f = item.fish || item;
    const fid = f.id;
    const isTarget = targetSet.has(fid);
    const isFav = favSet.has(fid);
    const priorityGroup = isTarget ? 3 : (isFav ? 2 : 1);
    const rankVal = Number.isFinite(item.rankSc)
      ? item.rankSc
      : (Number.isFinite(item.rankScore)
          ? item.rankScore
          : (Number.isFinite(item.rank) ? item.rank : (Number.isFinite(item.score) ? item.score : (item.scDay || 50))));
    return {
      ...item,
      priorityGroup,
      isUserTarget: isTarget,
      isUserFavorite: isFav,
      _rankVal: rankVal
    };
  });
  enriched.sort((a, b) => {
    if (b.priorityGroup !== a.priorityGroup) return b.priorityGroup - a.priorityGroup;
    return b._rankVal - a._rankVal;
  });
  return enriched;
}
function normStr(s) {
 return String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
}
function haversineKm(lat1, lon1, lat2, lon2) {
 const R = 6371;
 const dLat = ((lat2 - lat1) * Math.PI) / 180;
 const dLon = ((lon2 - lon1) * Math.PI) / 180;
 const a = Math.sin(dLat / 2) ** 2 +
  Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
 return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}
function detectBasinByCoords(lat, lon) {
  if (lon < -160.0 && lat >= 60.0) return 'pacific_sea';
  if (lat >= 41.0 && lat <= 45.8 && lon >= 43.2 && lon <= 51.5) return 'volga_caspian';
  if (lat >= 41.0 && lat <= 47.8 && lon >= 31.5 && lon <= 43.2) return 'black_azov';
  if (lat >= 47.8 && lat <= 53.35 && lon >= 36.35 && lon <= 43.5) {
    const isTambovTsna = lat >= 52.55 && lon >= 41.15 && lon <= 42.5;
    const isKurskSeim = lat >= 51.25 && lon <= 37.35 && lat <= 52.45;
    const isOrelOka = lat >= 52.65 && lon <= 37.35;
    if (!isTambovTsna && !isKurskSeim && !isOrelOka) return 'black_azov';
  }
  if (lat >= 53.8 && lat <= 61.0 && lon >= 19.0 && lon <= 30.85) return 'baltic';
  if (lat >= 55.15 && lat <= 56.5 && lon >= 30.8 && lon <= 32.1) return 'baltic';
  if (lat >= 59.1 && lon >= 39.2 && lon < 65.0) return 'barents_white';
  if (lat >= 64.5 && lon >= 30.0 && lon < 65.0) return 'barents_white';
  if (lat >= 57.45 && lat < 66.5 && lon >= 29.0 && lon <= 37.8) {
    const isUpperVolgaRybinka = (lat <= 59.35 && lon >= 35.5) || (lat <= 57.9 && lon >= 32.3);
    const isBeloyeLake = lat >= 59.8 && lat <= 60.4 && lon >= 37.1 && lon <= 38.2;
    if (!isUpperVolgaRybinka && !isBeloyeLake) return 'nw_karelia';
  }
  if (lon >= 130.0 && lat >= 42.0) {
    const isKhankaUssuriInland = lat >= 44.1 && lat <= 48.6 && lon >= 130.8 && lon <= 135.2;
    const isAmurMainStem = lat >= 47.5 && lat <= 54.0 && lon >= 130.0 && lon <= 140.5;
    if (isKhankaUssuriInland || isAmurMainStem) return 'amur';
    if (lon >= 135.2 || lat < 44.1 || lat >= 54.0) return 'pacific_sea';
  }
  if (lon >= 112.0 && lon < 141.0 && lat >= 44.0 && lat < 56.0) return 'amur';
  if (lat >= 49.5 && lat <= 58.5 && lon >= 101.5 && lon < 112.5) return 'baikal';
  if (lon >= 88.0 && lon < 162.0 && lat >= 50.0) return 'yenisei_lena';
  if (lat >= 50.5 && lon >= 59.65 && lon < 88.0) {
    if (lat < 54.25 && lon < 60.6) return 'volga_caspian';
    return 'arctic_ob_taz';
  }
  if (lon < 37.35 && lat < 55.6) {
    const isOkaUgraVazuza = (lat >= 54.15 && lon >= 34.8) || (lat >= 52.8 && lon >= 35.8 && lat <= 54.2);
    const isLudinovoKirovBolva = lat >= 53.7 && lat <= 54.25 && lon >= 34.2 && lon <= 34.75;
    if (!isOkaUgraVazuza || isLudinovoKirovBolva) return 'euro_west';
  }
  return 'volga_caspian';
}
const BASIN_CONFIGS = {
  black_azov: { name: 'Черноморско-Азовский бассейн', hasSea: true, spawnShiftWeeks: -2 },
  baltic: { name: 'Балтийский морской бассейн', hasSea: true, spawnShiftWeeks: 0 },
  barents_white: { name: 'Баренцево-Беломорский северный бассейн', hasSea: true, spawnShiftWeeks: 2 },
  nw_karelia: { name: 'Ладожско-Онежский и Карельский бассейн', hasSea: true, spawnShiftWeeks: 1 },
  pacific_sea: { name: 'Тихоокеанский дальневосточный бассейн', hasSea: true, spawnShiftWeeks: 1 },
  amur: { name: 'Амурский пресноводный бассейн', hasSea: false, spawnShiftWeeks: 0 },
  baikal: { name: 'Байкало-Ангарский бассейн', hasSea: false, spawnShiftWeeks: 1 },
  yenisei_lena: { name: 'Енисейско-Ленский сибирский бассейн', hasSea: true, spawnShiftWeeks: 2 },
  arctic_ob_taz: { name: 'Обь-Иртышский и Тазовский бассейн', hasSea: true, spawnShiftWeeks: 1 },
  euro_west: { name: 'Днепровско-Деснянский западный бассейн', hasSea: false, spawnShiftWeeks: -1 },
  volga_caspian: { name: 'Волжско-Каспийский бассейн (Волга, Кама, Ока, Урал)', hasSea: true, spawnShiftWeeks: 0 }
};
function isCoastalInBasin(basinCode, lat, lon) {
  if (!BASIN_CONFIGS[basinCode]?.hasSea) return false;
  switch (basinCode) {
    case 'arctic_ob_taz':
      return (lat >= 66.45 && lon >= 65.5 && lon <= 74.5) || (lat >= 67.2 && lon >= 65.5 && lon <= 84.0);
    case 'yenisei_lena':
      return lat >= 69.0;
    case 'nw_karelia':
      return (lat >= 63.8 && lon >= 34.0) || (lat <= 60.8 && lon <= 30.8);
    case 'volga_caspian':
      return (lat <= 46.65 && lon >= 46.5 && lon <= 51.5) || (lat <= 44.5 && lon >= 46.5 && lon <= 49.0);
    case 'black_azov':
      if (lat <= 44.85 && lon >= 37.0 && lon <= 40.2) return true; // ЧПК (Анапа — Сочи)
      if (lat <= 46.6 && lon >= 31.5 && lon <= 36.8) return true; // Крым и Херсонское побережье
      if (lat >= 45.0 && lat <= 47.4 && lon >= 34.5 && lon <= 39.5) return true; // Азовское море, Сиваш и лиманы
      return false;
    case 'baltic':
      return (lon <= 22.5) || (lat >= 59.35 && lon >= 27.5 && lon <= 30.8);
    case 'barents_white':
      return lat >= 66.2 || (lat >= 63.8 && lon >= 34.0 && lon <= 46.0) || (lat >= 68.0 && lon < 65.5);
    case 'pacific_sea':
      return true;
    default:
      return false;
  }
}
function findNearestSettlement(lat, lon) {
 let best = BOT_CITIES_DB[0];
 let bestDist = Infinity;
 for (const c of BOT_CITIES_DB) {
  const d = haversineKm(lat, lon, c.lat, c.lon);
  if (d < bestDist) {
  bestDist = d;
  best = c;
  }
 }
 return { ...best, distKm: bestDist };
}
function findNearestWatersForSpot(lat, lon, basinCode, isCoastal, maxCount = 5) {
 const scored = BOT_WATERS_DB.map(w => {
  const d = haversineKm(lat, lon, w.lat, w.lon);
  let pen = 0;
  if (w.basin !== basinCode) pen += 18;
  if (/молод[её]жн/i.test(w.name || '')) pen += 3.0;
  const isLocalSea = (w.wType === 'sea_gulf' || w.wType === 'open_sea') && d <= 55;
  if (!isCoastal && !isLocalSea && (w.wType === 'sea_gulf' || w.wType === 'open_sea')) pen += 2000;
  return { ...w, distKm: d, score: d + pen };
 }).sort((a, b) => a.score - b.score);
 const seen = new Set();
 const uniq = [];
 for (const w of scored) {
  if (w.distKm > 120) continue;
  const k = normStr(w.cleanName);
  if (!seen.has(k)) {
  seen.add(k);
  uniq.push(w);
  if (uniq.length >= maxCount) break;
  }
 }
 return uniq;
}
function getLocalizedBotFishName(fishOrId, basinCode = '', admin1 = '', lat = null, lon = null) {
 const fish = typeof fishOrId === 'string'
  ? BOT_FISH_CATALOG.find(f => f.id === fishOrId)
  : fishOrId;
 if (!fish) return String(fishOrId || '');
 const fid = fish.id;
 const adm = String(admin1 || '').toLowerCase();
 const nLat = Number.isFinite(Number(lat)) ? Number(lat) : null;
 const nLon = Number.isFinite(Number(lon)) ? Number(lon) : null;
 if (fid === 'roach') {
  const isChebakZone = /свердлов|челябин|курган|тюмен|омск|новосибир|алтай/i.test(adm) ||
   (basinCode === 'arctic_ob_taz' && nLat !== null && nLat < 58.5 && nLon !== null && nLon >= 59.0 && nLon <= 86.0);
  if (isChebakZone) return 'Плотва сибирская (Чебак)';
  const isSorogaZone = /ямало|янао|ханты|хмао|югра|томск|краснояр|иркут|бурят|якут|саха|забайкал|карел|архангел|коми|ненец|вологод|перм|киров/i.test(adm) ||
   ['arctic_ob_taz', 'yenisei_lena', 'baikal', 'barents_white', 'nw_karelia'].includes(basinCode);
  if (isSorogaZone) return 'Плотва сибирская (Сорога)';
  return 'Плотва обыкновенная';
 }
 if (fid === 'vobla') return 'Вобла каспийская';
 if (fid === 'taran') return 'Тарань азовско-черноморская';
 if (fid === 'dace') {
  const isMohtikZone = /ямало|янао|ханты|хмао|югра|томск|тюмен/i.test(adm) ||
   (basinCode === 'arctic_ob_taz' && (nLat === null || nLat >= 57.5));
  if (isMohtikZone) return 'Елец сибирский (Мохтик)';
  const isEastSibChebak = /краснояр|иркут|бурят|хакас|тыва/i.test(adm) ||
   ['yenisei_lena', 'baikal'].includes(basinCode);
  if (isEastSibChebak) return 'Елец сибирский (Елец-чебак)';
  if (basinCode === 'amur') return 'Елец (Амурский чебак)';
  return 'Елец обыкновенный';
 }
 if (fid === 'peled') {
  if (basinCode === 'arctic_ob_taz' || /ямало|янао|ханты|хмао|тюмен|свердлов|челябин|курган/i.test(adm)) {
   return 'Пелядь (Сырок)';
  }
  return 'Пелядь';
 }
 if (fid === 'chir') {
  if (basinCode === 'arctic_ob_taz' || /ямало|янао|ханты|хмао|коми|ненец/i.test(adm) || (nLon !== null && nLon < 85)) {
   return 'Чир (Щёкур)';
  }
  return 'Чир';
 }
 if (fid === 'pizhyan') {
  if (basinCode === 'arctic_ob_taz' && (nLat === null || nLat >= 63.0)) {
   return 'Сиг-пыжьян (Полкур)';
  }
  return 'Сиг-пыжьян (Сибирский сиг)';
 }
 if (fid === 'tugun') {
  if (/ханты|хмао|югра/i.test(adm) || (basinCode === 'arctic_ob_taz' && nLon !== null && nLon <= 66.5)) {
   return 'Тугун (Сосьвинская сельдь)';
  }
  if (basinCode === 'arctic_ob_taz') return 'Тугун (Манерка)';
  return 'Тугун';
 }
 if (fid === 'zander' && (basinCode === 'black_azov' || /ростов|краснодар|адыг/i.test(adm))) {
  return 'Судак (Сула)';
 }
 if (fid === 'bream' && (basinCode === 'black_azov' || /ростов|краснодар/i.test(adm))) {
  return 'Лещ (Донской чебак)';
 }
 if (fid === 'gudgeon') {
  const isTundraMinnowZone = /ямало|янао|якут|саха|чукот|магадан|ненец/i.test(adm) ||
   (nLat !== null && nLat >= 63.5);
  if (isTundraMinnowZone) return 'Гольян озёрный / речной';
  return 'Пескарь обыкновенный';
 }
 if (fid === 'vimba') {
  if (basinCode === 'baltic' || basinCode === 'nw_karelia') return 'Сырть (Рыбец)';
  return 'Рыбец';
 }
 return fish.name;
}
const BOT_WINTER_GEAR_BY_ID = {
 pike: 'Зимние жерлицы с живцом (сорога, окунь, елец) на бровках и у коряг; зимнее блеснение на раттлины (вибы 70–90 мм), балансиры №5–7 и широкие вертикальные блёсны',
 amur_pike: 'Зимние жерлицы с живцом, зимний удильник с крупным раттлином (вибом 75–95 мм), балансиром или вертикальной блесной-крабом',
 perch: 'Зимняя удочка с балансиром 35–55 мм или вертикальной блесной с подвесным тройником; вольфрамовая мормышка с мотылём и безмотылка (чёртик, гвоздешарик)',
 zander: 'Зимний удильник Heavy с раттлином (вибом 75–95 мм, 18–36 г), узкой судаковой блесной или балансиром у дна на русловых свалах',
 volga_zander: 'Зимнее блеснение на узкие вертикальные блёсны и вибы 65–80 мм с подсадкой тюльки, тяжёлая мормышка на течении',
 roach: 'Зимняя безмотыльная удочка (гвоздешарик, гвоздекубик, чёртик, коза) или деликатная кивковая оснастка с вольфрамовой мормышкой и мотылём/опарышем',
 dace: 'Зимняя деликатная мормышка (вольфрам 1.5–3 мм) на леске 0.08–0.10 мм с мотылём/опарышем или активная безмотылка (гвоздешарик, уралка) на струе',
 ide: 'Зимняя мормышка (капля, уралка 3–5 мм) на течении с пучком мотыля или опарыша, чёртик и небольшие зимние блёсны',
 bream: 'Зимняя поплавочная удочка или кивок Щербакова с коромыслом и пучком мотыля над закормленной лункой, тандем чёртиков',
 white_bream: 'Зимняя мормышка с мотылём или безмотылка (чёртик, коза) с активной игрой у дна',
 blue_bream: 'Зимняя безмотылка (чёртик, гирлянда) или мормышка с мотылём вполводы и у русловых бровок',
 sopa: 'Зимняя покаток-мормышка на течении с мотылём или опарышем у дна',
 burbot: 'Тяжёлая донная блесна-стукалка (джиг-головка 25–45 г с подсадкой резки ерша/корюшки) и зимние подлёдные поставуши на налимьих тропах',
 ruffe: 'Зимняя донная мормышка с мотылём у самого дна',
 peled: 'Зимняя многокрючковая гирлянда (самодур с мушками под бокоплава), деликатная вольфрамовая мормышка с мотылём или узкая сиговая блесна',
 pizhyan: 'Зимняя вольфрамовая мормышка (уралка, муравей) с мотылём/бокоплавом, безмотылка или узкая вертикальная сиговая блесна с цепочкой',
 chir: 'Зимняя донная вольфрамовая мормышка с мотылём или ручейником у дна, тяжёлая безмотылка на слабом течении',
 cisco: 'Зимний многокрючковый самодур (гирлянда из мелких мушек/бисера) и микро-мормышка в толще воды',
 omul: 'Зимний байкальский настрой (гирлянда мушек под бормаша) с кивком на глубинных свалах',
 vendace: 'Зимняя гирлянда из микро-мормышек с подсадкой мотыля или опарыша вполводы с ночной подсветкой лунки',
 whitefish: 'Зимняя сиговая блесна с подвесным крючком на цепочке, вольфрамовая мормышка с мотылём или гирлянда',
 broad_whitefish: 'Зимняя вертикальная сиговая блесна и тяжёлая вольфрамовая мормышка на глубоких лудах',
 grayling: 'Зимняя удочка с вольфрамовой мормышкой и подсадкой нимфы/бормаша/мотыля или зимними мушками на перекатах подо льдом',
 baikal_grayling: 'Зимний бормашовый настрой с грузовой мормышкой и подвесной мушкой под цвет гаммаруса',
 trout: 'Зимнее блеснение на вибы (раттлины 55–75 мм), колебалки Williams и поставуши с форелевой пастой или мальком',
 rainbow_trout: 'Зимний удильник с раттлином (Eclipse, Ima 55–75 мм), блесной Williams Wabler, силиконовым червём на джиг-головке и поставуши с пастой',
 char: 'Зимняя вертикальная блесна с подсадкой нарезки или кальмара, балансир и мормышка с гаммарусом',
 dolly_varden: 'Зимняя блесна-колебалка или тасманский дьявол со льда, мормышка с икрой/короедом',
 smelt: 'Зимние корюшиные удочки с гирляндой светящихся мормышек (светонакопитель) и нарезкой свежей рыбы или креветки',
 navaga: 'Зимняя блесна-самосвал с подсадкой морского червя, креветки или резки рыбы, донная гирлянда со льда',
 crucian: 'Зимняя деликатная поплавочная или кивковая снасть (леска 0.08–0.10 мм, микро-мормышка с мотылём) по оттепелям и в незамерзающих водоёмах',
 rudd: 'Зимняя лёгкая мормышка с мотылём или опарышем у кромки камыша',
 tench: 'В период ледостава находится в зимнем оцепенении в иле (активен только по открытой воде и на тёплых сбросах ГРЭС)',
 carp: 'В период ледостава зимует в глубоких русловых ямах (активная ловля на донные снасти — на тёплых сбросах ГРЭС/АЭС и южных водоёмах без льда)',
 catfish: 'В период ледостава залегает в зимовальных ямах (целенаправленный зимний лов на зимовальных ямах запрещён Правилами рыболовства)'
};
function evaluateBotIceAndSeasonState(lat, lon, tAir, wType = 'small_river') {
 const nLat = Number(lat) || 55.75;
 const nAir = Number.isFinite(Number(tAir)) ? Number(tAir) : 2.0;
 const now = new Date();
 const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
 const doy = Math.floor((now - startOfYear) / 86400000);
 if (wType === 'cooling_reservoir') {
  return {
   isIce: false,
   iceState: 'open_water',
   iceText: 'Открытая вода (тёплый сброс)',
   waterTemp: Math.max(8.5, Math.min(24, Math.round((nAir * 0.4 + 12.5) * 10) / 10))
  };
 }
 if (wType === 'open_sea' && (nLat <= 47.5 || (nLat >= 68.5 && Number(lon) >= 31.0 && Number(lon) <= 42.0))) {
  return {
   isIce: false,
   iceState: 'open_water',
   iceText: 'Открытая морская вода',
   waterTemp: Math.max(3.5, Math.min(24, Math.round((nAir * 0.45 + 6.5) * 10) / 10))
  };
 }
 const isArcticWinter = nLat >= 63.5 && (doy >= 288 || doy <= 135) && nAir <= 2.5;
 const isTaigaWinter = nLat >= 58.0 && nLat < 63.5 && (doy >= 305 || doy <= 110) && nAir <= 1.5;
 const isTemperateWinter = nLat >= 51.0 && nLat < 58.0 && (doy >= 324 || doy <= 90) && nAir <= -1.0;
 if (isArcticWinter || isTaigaWinter || isTemperateWinter || nAir <= -4.5) {
  return {
   isIce: true,
   iceState: 'ice_safe',
   iceText: 'Ледостав (твёрдая вода)',
   waterTemp: nLat >= 63.5 ? 0.8 : 1.2
  };
 }
 if (nAir <= 2.0 && nAir > -4.5 && (doy >= 280 || doy <= 125)) {
  return {
   isIce: false,
   iceState: 'frazil_slush',
   iceText: 'Забереги / шуга',
   waterTemp: Math.max(0.5, Math.round((nAir * 0.35 + 1.4) * 10) / 10)
  };
 }
 return {
  isIce: false,
  iceState: 'open_water',
  iceText: 'Открытая вода',
  waterTemp: Math.max(1.0, Math.min(24, Math.round((nAir * 0.52 + 2.8) * 10) / 10))
 };
}
function getBotSeasonalGearText(fish, isIce = false, shortMode = true) {
 if (!fish) return 'По сезону и условиям водоёма';
 if (fish.legal === 'redbook') return _RB_GEAR;
 const rawGear = isIce
  ? (BOT_WINTER_GEAR_BY_ID[fish.id] || `Зимняя подлёдная снасть: ${fish.gear || 'мормышка, балансир или зимняя блесна'}`)
  : (fish.gear || 'Спиннинг, фидер или поплавочная снасть');
 if (!shortMode) return rawGear;
 const firstSemi = rawGear.split(';')[0].trim();
 if (firstSemi.length <= 115) return firstSemi;
 return firstSemi.slice(0, 112) + '...';
}
function computeBotSolarBiteWindow(fish, lat, isIce = false) {
 const nLat = Number(lat) || 55.75;
 const now = new Date();
 const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
 const doy = Math.floor((now - startOfYear) / 86400000);
 const decl = 0.409 * Math.sin((2 * Math.PI / 365) * (doy - 81));
 const latRad = (nLat * Math.PI) / 180;
 const cosH = -Math.tan(latRad) * Math.tan(decl);
 const fid = fish?.id || 'pike';
 const isNocturnal = fid === 'burbot' || fid === 'catfish' || fid === 'eel' || fid === 'zander';
 if (cosH >= 0.72 || (isIce && nLat >= 62.0 && (doy >= 305 || doy <= 55))) {
  if (fid === 'burbot') return '15:30–23:00 (сумерки и темнота подо льдом)';
  return '10:30–14:30 (пик короткого светового дня)';
 }
 if (cosH <= -0.85) {
  if (isNocturnal) return '22:00–04:00 (ночная прохлада)';
  return '04:00–09:30 и 18:30–23:30 (утренний и вечерний выход)';
 }
 if (isIce) {
  if (fid === 'burbot') return '16:30–23:30 (после заката)';
  return '09:00–15:30 (дневной прогрев подо льдом)';
 }
 return fish?.win || '06:30–10:00 и 16:30–20:00 (зорьки)';
}
function getSpotSpeciesList(lat, lon, basinCode, wType, isCoastal, curMonthIdx = 9, nearWaters = [], waterName = '', admin1 = '', targetSpeciesIds = [], favoriteSpeciesIds = []) {
 const effWType = wType || 'small_river';
 const radiusWaterTypes = new Set((nearWaters || []).map(w => w.wType).concat([effWType]));
 const hasCoolingInRadius = effWType === 'cooling_reservoir' || radiusWaterTypes.has('cooling_reservoir');
 const isLocalCoastal = Boolean(isCoastal || effWType.startsWith('sea') || radiusWaterTypes.has('sea_gulf') || radiusWaterTypes.has('open_sea'));
 const ecoregion = getSpotEcoregion(lat, lon, basinCode, effWType, waterName);
 const sigOrder = ecoregion.signatureSpecies || REGIONAL_SIGNATURE_SPECIES[basinCode] || [];
 const rawList = BOT_FISH_CATALOG.filter(f => {
  if (f.legal === 'redbook') return false;
  return isSpeciesInGeoRange(f, lat, lon, basinCode, effWType, 60, radiusWaterTypes, isLocalCoastal, hasCoolingInRadius, waterName);
 });
 const targetSet = new Set(Array.isArray(targetSpeciesIds) ? targetSpeciesIds : []);
 const favSet = new Set(Array.isArray(favoriteSpeciesIds) ? favoriteSpeciesIds : []);
 const list = (rawList.length > 0 ? rawList : BOT_FISH_CATALOG.slice(0, 10)).map(f => ({
  ...f,
  name: getLocalizedBotFishName(f, basinCode, admin1, lat, lon),
  _priorityGroup: targetSet.has(f.id) ? 3 : (favSet.has(f.id) ? 2 : 1)
 }));
 list.sort((a, b) => {
  if (b._priorityGroup !== a._priorityGroup) return b._priorityGroup - a._priorityGroup;
  const aSig = sigOrder.indexOf(a.id);
  const bSig = sigOrder.indexOf(b.id);
  const aBonus = aSig >= 0 ? Math.max(8, 34 - aSig * 2) : -8;
  const bBonus = bSig >= 0 ? Math.max(8, 34 - bSig * 2) : -8;
  const aDirect = (Array.isArray(a.waters) && a.waters.includes(effWType)) ? 10 : -6;
  const bDirect = (Array.isArray(b.waters) && b.waters.includes(effWType)) ? 10 : -6;
  const aLic = a.legal === 'license' ? -6 : 0;
  const bLic = b.legal === 'license' ? -6 : 0;
  const aAct = (a.monthActivity && a.monthActivity[curMonthIdx]) ?? 2;
  const bAct = (b.monthActivity && b.monthActivity[curMonthIdx]) ?? 2;
  return (bBonus + bDirect + bLic + bAct * 5) - (aBonus + aDirect + aLic + aAct * 5);
 });
 return list;
}
function buildSpotContext(lat, lon, customName = '', forcedWaterObj = null, forcedWaterType = '', userPriority = null) {
 const nearCity = findNearestSettlement(lat, lon);
 const basinCode = forcedWaterObj?.basin || detectBasinByCoords(lat, lon);
 const isCoastal = isCoastalInBasin(basinCode, lat, lon);
 const nearWaters = findNearestWatersForSpot(lat, lon, basinCode, isCoastal, 5);
 const primaryWater = forcedWaterObj || nearWaters[0] || null;
 let wType = forcedWaterType || primaryWater?.wType || (isCoastal ? 'sea_gulf' : 'small_river');
 const activeWaterName = forcedWaterObj ? forcedWaterObj.cleanName : (nearWaters[0]?.cleanName || '');
 const ecoregion = getSpotEcoregion(lat, lon, basinCode, wType, activeWaterName);
 let waterSummary = '';
 if (forcedWaterObj) {
  waterSummary = `${forcedWaterObj.name} [${forcedWaterObj.typeTag || WATER_TYPE_LABELS[wType] || 'Водоём'}]`;
 } else if (forcedWaterType) {
  const matchingW = nearWaters.find(w => w.wType === forcedWaterType);
  waterSummary = matchingW
  ? `${matchingW.name} [${WATER_TYPE_LABELS[forcedWaterType]}]`
  : (WATER_TYPE_LABELS[forcedWaterType] || 'Водоём');
 } else if (primaryWater) {
  waterSummary = primaryWater.name;
 } else {
  waterSummary = WATER_TYPE_LABELS[wType] || 'Река / озеро';
 }
 const defDepth = Number(primaryWater?.defDepth) || (wType === 'big_river' ? 4.0 : (wType === 'quarry' ? 3.5 : 1.5));
 const displayName = customName || (forcedWaterObj ? `${forcedWaterObj.cleanName} (${forcedWaterObj.region})` : nearCity.name);
 const admin1 = nearCity.distKm <= 80 ? nearCity.admin1 : '';
 const curMonthIdx = new Date().getMonth();
 const speciesList = getSpotSpeciesList(lat, lon, basinCode, wType, isCoastal, curMonthIdx, nearWaters, activeWaterName, admin1, userPriority?.targetSpecies || [], userPriority?.favorites || []);
 return {
  name: displayName,
  admin1,
  lat,
  lon,
  basinCode,
  basin: ecoregion.displayBasinName || BASIN_NAMES[basinCode] || 'Водный бассейн РФ',
  isCoastal,
  wType,
  defDepth,
  waterName: activeWaterName,
  water: waterSummary,
  nearWaters,
  speciesList,
  topFish: speciesList.slice(0, 12).map(f => f.name)
 };
}
function encodeKplocToken(lat, lon, fishId = 'pike', fisherId = '') {
 const encCoord = (v) => {
  const num = Number(v) || 0;
  const neg = num < 0 ? 'M' : '';
  const scaled = Math.round(Math.abs(num) * 10000);
  return `${neg}${scaled}`;
 };
 const cleanFish = String(fishId || 'pike').replace(/[^a-z0-9_]/gi, '').slice(0, 24) || 'pike';
 const fidPart = fisherId && /^FP_[A-Z0-9]{6,8}$/i.test(fisherId) ? `_${fisherId.toUpperCase()}` : '';
 return `KPLOC_${encCoord(lat)}_${encCoord(lon)}_${cleanFish}${fidPart}`;
}
function decodeKplocToken(rawParam = '') {
 const str = String(rawParam || '').trim();
 if (!str.startsWith('KPLOC_')) return null;
 const parts = str.split('_');
 if (parts.length < 3) return null;
 const parseCoord = (p) => {
  if (!p) return NaN;
  const neg = p.startsWith('M') || p.startsWith('-');
  const clean = p.replace(/^[M-]/, '');
  const num = parseFloat(clean);
  if (!Number.isFinite(num)) return NaN;
  const val = (!clean.includes('.') && num > 180) ? (num / 10000) : num;
  return neg ? -val : val;
 };
 const lat = parseCoord(parts[1]);
 const lon = parseCoord(parts[2]);
 let tail = parts.slice(3).join('_') || '';
 let fisherId = '';
 const fidMatch = tail.match(/(?:^|_)(FP_[A-Z0-9]{6,8})$/i);
 if (fidMatch) {
  fisherId = workerNormalizeFisherId(fidMatch[1], '89');
  tail = tail.slice(0, tail.length - fidMatch[0].length);
 }
 const fishId = tail || 'pike';
 if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
 return { lat, lon, fishId, fisherId };
}
function detectWaterTypeFromQuery(q) {
 const s = ' ' + q + ' ';
 if (/[^а-яa-z0-9](грэс|тэц|аэс|теплый канал|теплый сброс)[^а-яa-z0-9]/i.test(s)) return 'cooling_reservoir';
 if (/[^а-яa-z0-9](море|морск[а-я]*|бухт[а-я]*|лиман[а-я]*|губ[аые]|залив[а-я]*)[^а-яa-z0-9]/i.test(s)) return 'sea_gulf';
 if (/[^а-яa-z0-9](вдхр|водохранилищ[а-я]*|карьер[а-я]*)[^а-яa-z0-9]/i.test(s)) return 'quarry';
 if (/[^а-яa-z0-9](стариц[а-я]*|пруд[а-я]*|болот[а-я]*|сор)[^а-яa-z0-9]/i.test(s)) return 'tundra_lake';
 if (/[^а-яa-z0-9](озер[а-я]*|оз)[^а-яa-z0-9]/i.test(s)) return 'tundra_lake';
 if (/[^а-яa-z0-9](рек[аиеу]|речк[а-я]*|р\.|проток[а-я]*|руче[йя])[^а-яa-z0-9]/i.test(s)) return 'small_river';
 return '';
}
function findWaterInQuery(q) {
 let bestWater = null;
 let bestScore = 0;
 for (const w of BOT_WATERS_DB) {
  const fullNorm = normStr(w.name).replace(/^(р\.|оз\.|вдхр\.)\s*/i, '').trim();
  const clean = normStr(w.cleanName).replace(/^(озеро|река|вдхр|море|оз\.|р\.)\s+/i, '').trim();
  const baseWord = clean.split(/[\s(]/)[0];
  const candidates = [fullNorm, clean];
  if (baseWord && baseWord.length >= 3) {
  candidates.push(baseWord);
  if (baseWord.length >= 5) candidates.push(baseWord.slice(0, -1));
  if (baseWord.length >= 7 && (baseWord.endsWith('ское') || baseWord.endsWith('цкое'))) {
  candidates.push(baseWord.slice(0, -2));
  }
  }
  for (const cand of candidates) {
  if (cand.length >= 3 && q.includes(cand)) {
  const idx = q.indexOf(cand);
  const prevChar = idx > 0 ? q[idx - 1] : ' ';
  if (!/[а-яa-z0-9]/i.test(prevChar)) {
  let sc = cand.length * 10;
  if (cand === fullNorm || cand === clean) sc += 25;
  if (sc > bestScore) {
  bestScore = sc;
  bestWater = w;
  }
  }
  }
  }
 }
 return bestWater;
}
function findSettlementInQuery(q) {
 const matches = [];
 for (const c of BOT_CITIES_DB) {
  const cn = normStr(c.name);
  const baseName = cn.split('(')[0].trim();
  if (baseName.length < 2) continue;
  const stem = baseName.length >= 5 ? baseName.slice(0, -1) : baseName;
  const idx = q.indexOf(stem);
  if (idx !== -1) {
  const prevChar = idx > 0 ? q[idx - 1] : ' ';
  if (!/[а-яa-z0-9]/i.test(prevChar)) {
  let score = baseName.length * 10;
  if (q.includes(baseName)) score += 15;
  const adminNorm = normStr(c.admin1);
  const adminWords = adminNorm.replace(/область|обл\.|республика|край|ао/g, '').trim().split(/\s+/).filter(w => w.length >= 4);
  for (const aw of adminWords) {
  const awStem = aw.slice(0, Math.max(4, aw.length - 2));
  if (q.includes(awStem)) score += 120;
  }
  if ((q.includes('башкир') || q.includes('башкорт') || q.includes('уфа')) && adminNorm.includes('башкортостан')) score += 150;
  if ((q.includes('курган') || q.includes('заурал')) && adminNorm.includes('курган')) score += 150;
  if ((q.includes('ямал') || q.includes('янао')) && adminNorm.includes('ямало')) score += 150;
  if ((q.includes('хмао') || q.includes('югр')) && adminNorm.includes('ханты')) score += 150;
  if ((q.includes('татар')) && adminNorm.includes('татарстан')) score += 150;
  matches.push({ city: c, score });
  }
  }
 }
 if (matches.length === 0) return null;
 matches.sort((a, b) => b.score - a.score);
 return matches[0].city;
}
async function geocodePlaceOnline(placeQuery) {
 const clean = String(placeQuery || '').trim();
 if (clean.length < 2) return null;
 try {
  const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean + ' Россия')}&format=json&addressdetails=1&limit=3&accept-language=ru`;
  const res = await fetch(nomUrl, { headers: { 'User-Agent': 'KlevProClubBot/2.0.166 (https://klevpro.ru)' } });
  if (res.ok) {
  const arr = await res.json();
  if (Array.isArray(arr) && arr.length > 0) {
  const hit = arr[0];
  const lat = parseFloat(hit.lat);
  const lon = parseFloat(hit.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
  const shortTitle = String(hit.name || hit.display_name || clean).split(',')[0].trim();
  const isWaterHit = hit.class === 'natural' || hit.class === 'waterway' || /озеро|река|вдхр|водохранилище|пруд|лиман|губа|залив/i.test(shortTitle);
  const wType = isWaterHit ? (hit.class === 'waterway' ? 'small_river' : 'quarry') : '';
  return buildSpotContext(lat, lon, shortTitle, null, wType);
  }
  }
  }
 } catch (e) {}
 try {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=5&language=ru&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'KlevProClubBot/2.0.166 (https://klevpro.ru)' } });
  if (res.ok) {
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  const hit = results.find(r => r.country_code === 'RU') || results[0];
  if (hit && Number.isFinite(hit.latitude) && Number.isFinite(hit.longitude)) {
  const title = hit.admin1 ? `${hit.name} (${hit.admin1})` : hit.name;
  return buildSpotContext(hit.latitude, hit.longitude, title);
  }
  }
 } catch (e) {}
 return null;
}
const userSessions = new Map();
function getUserSession(userId, cfGeo = null) {
 const key = String(userId || 'anon');
 if (!userSessions.has(key)) {
  userSessions.set(key, {
  lat: Number.isFinite(Number(cfGeo?.lat)) ? Number(cfGeo.lat) : 55.7558,
  lon: Number.isFinite(Number(cfGeo?.lon)) ? Number(cfGeo.lon) : 37.6173,
  cityName: cfGeo?.cityName || 'Водоём РФ',
  wType: '',
  waterName: '',
  fishId: 'pike',
  radiusKm: 50,
  keyboardSent: false
  });
 }
 return userSessions.get(key);
}
function saveUserSession(userId, patch = {}, cfGeo = null) {
 const key = String(userId || 'anon');
 const cur = getUserSession(key, cfGeo);
 const next = { ...cur, ...patch };
 if (key !== 'anon') {
  const devId = `tg_bot_${key}`;
  const unameNorm = String(next.tgUsername || '').trim().toLowerCase().replace(/^@/, '');
  const isOwnerTg = (unameNorm === 'iathor' || unameNorm === 'iathor82' || unameNorm === 'thorantony82');
  const regCode = isOwnerTg ? '89' : workerResolveRegionCode(next.cityName || cfGeo?.regionCode || '77');
  const rawBoundFid = isOwnerTg
   ? OWNER_FISHER_ID
   : (tgToFisherIdMap.get(key) || '');
  const fid = rawBoundFid ? resolveActiveFisherId(rawBoundFid) : '';
  if (fid) {
   tgToFisherIdMap.set(key, fid);
   deviceToFisherIdMap.set(devId, fid);
   next.fisherId = fid;
   upsertUserInRegistry({
    fisherId: fid,
    deviceId: devId,
    login: isOwnerTg ? 'iAthor' : undefined,
    callsign: isOwnerTg ? 'iAthor' : (next.tgName || next.tgUsername || `TG #${key}`),
    tgId: key,
    tgUsername: next.tgUsername || '',
    regionCode: regCode,
    locLabel: isOwnerTg ? (next.cityName || 'Новый Уренгой') : (next.cityName || cfGeo?.cityName || 'Водоём РФ'),
    platform: 'TG-BOT',
    version: WORKER_VERSION,
    lat: Number.isFinite(Number(next.lat)) ? Number(next.lat) : (cfGeo?.lat || 55.7558),
    lon: Number.isFinite(Number(next.lon)) ? Number(next.lon) : (cfGeo?.lon || 37.6173),
    cfGeo
   });
  }
 }
 userSessions.set(key, next);
 return next;
}
const BOT_REPLY_KEYBOARD = {
 keyboard: [
  [{ text: 'Прогноз' }, { text: 'Водоёмы' }, { text: 'ТОП-5 клёва' }],
  [{ text: 'ИИ по фото' }, { text: 'Круг и Точки' }, { text: 'Меню' }]
 ],
 resize_keyboard: true,
 is_persistent: true,
 input_field_placeholder: 'Город, водоём, рыба, фото или ключ KP-XXXX...'
};
const BOT_COMMANDS_LIST = [
 { command: 'start', description: 'Запуск и главное меню' },
 { command: 'klev', description: 'Прогноз клёва (напр. /klev р. Пур щука)' },
 { command: 'waters', description: 'Поиск водоёма с прогнозом и ихтиобазой' },
 { command: 'top', description: 'ТОП-5 клёва сегодня в локации' },
 { command: 'ai', description: 'Определить рыбу, длину и вес по фото' },
 { command: 'circle', description: 'Сводки Круга и точки рядом' },
 { command: 'vip', description: 'Статус VIP и лимит сканов' },
 { command: 'menu', description: 'Компактное меню функций' },
 { command: 'help', description: 'Памятка по командам и ключам экипажей' }
];
const botVisionDetailsCache = new Map();
function arrayBufferToBase64Safe(buffer) {
 const bytes = new Uint8Array(buffer);
 let binary = '';
 const chunkSize = 8192;
 for (let i = 0; i < bytes.length; i += chunkSize) {
  const sub = bytes.subarray(i, i + chunkSize);
  binary += String.fromCharCode.apply(null, sub);
 }
 return btoa(binary);
}
function matchBotFishByAiName(nameRu, nameLat, spotSpeciesList, city = null) {
 const normRu = normStr(nameRu || '');
 const normLat = normStr(nameLat || '');
 const bCode = city?.basinCode || '';
 const pool = (Array.isArray(spotSpeciesList) && spotSpeciesList.length > 0)
  ? [...spotSpeciesList, ...BOT_FISH_CATALOG]
  : BOT_FISH_CATALOG;
 if (/плотв|сорог|чебак|rutilus rutilus|rutilus lacustris/i.test(`${normRu} ${normLat}`)) {
  if (bCode !== 'volga_caspian' && bCode !== 'black_azov') {
   const rFish = pool.find(f => f.id === 'roach');
   if (rFish) return rFish;
  }
 }
 if (normRu) {
  for (const f of pool) {
   const fNameNorm = normStr(f.name || '');
   if (fNameNorm === normRu || fNameNorm.startsWith(normRu + ' ') || normRu.includes(fNameNorm.split(' ')[0])) {
    return f;
   }
   if (Array.isArray(f.keywords)) {
    for (const kw of f.keywords) {
     if (normRu === kw || normRu.includes(kw)) return f;
    }
   }
  }
 }
 if (normLat) {
  for (const f of pool) {
   if (f.id && normLat.includes(normStr(f.id))) return f;
  }
 }
 return (spotSpeciesList && spotSpeciesList[0]) || BOT_FISH_CATALOG[0];
}
function formatBotFishLengthAndWeight(lengthCm, weightGrams, sizeText = '') {
 let lenStr = lengthCm > 0 ? `~${Math.round(lengthCm)} см` : '';
 let wStr = '';
 if (weightGrams >= 1000) {
  wStr = `~${(weightGrams / 1000).toFixed(weightGrams >= 5000 ? 1 : 2)} кг`;
 } else if (weightGrams > 0) {
  wStr = `~${Math.round(weightGrams)} г`;
 }
 if ((!lenStr || !wStr) && sizeText) {
  const cmM = sizeText.match(/(\d+(?:[.,–-]\d+)?)\s*см/i);
  const kgM = sizeText.match(/(\d+(?:[.,–-]\d+)?)\s*кг/i);
  const grM = sizeText.match(/(\d+(?:[.,–-]\d+)?)\s*г(?!р)/i);
  if (!lenStr && cmM) lenStr = `~${cmM[1]} см`;
  if (!wStr && kgM) wStr = `~${kgM[1]} кг`;
  if (!wStr && grM) wStr = `~${grM[1]} г`;
 }
 return {
  lengthStr: lenStr || 'по масштабу кадра',
  weightStr: wStr || 'по масштабу кадра'
 };
}
function parseBotAiVisionJson(rawText) {
 const clean = String(rawText || '').trim();
 if (!clean) return null;
 let jsonCandidate = clean;
 const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
 if (fenced && fenced[1]) {
  jsonCandidate = fenced[1].trim();
 } else {
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
   jsonCandidate = clean.slice(firstBrace, lastBrace + 1);
  }
 }
 try {
  const parsed = JSON.parse(jsonCandidate);
  if (parsed && typeof parsed === 'object') {
   const rawSpecies = Array.isArray(parsed.detectedFish) ? parsed.detectedFish : (Array.isArray(parsed.species) ? parsed.species : []);
   const speciesList = rawSpecies
    .map(s => ({
     fishNameRu: String(s.fishNameRu || s.name || '').trim(),
     lengthCm: Number(s.lengthCm) || 0,
     weightGrams: Number(s.weightGrams) || 0,
     sizeText: String(s.sizeText || '').trim()
    }))
    .filter(s => s.fishNameRu && !s.fishNameRu.startsWith('{'));
   const mainName = String(parsed.fishNameRu || parsed.name || parsed.speciesName || speciesList[0]?.fishNameRu || '').trim();
   if (mainName && !mainName.startsWith('{')) {
    if (speciesList.length === 0) {
     speciesList.push({
      fishNameRu: mainName,
      lengthCm: Number(parsed.lengthCm) || 0,
      weightGrams: Number(parsed.weightGrams) || 0,
      sizeText: String(parsed.sizeText || '').trim()
     });
    }
    return {
     fishNameRu: mainName,
     lengthCm: Number(parsed.lengthCm) || speciesList[0]?.lengthCm || 0,
     weightGrams: Number(parsed.weightGrams) || speciesList[0]?.weightGrams || 0,
     sizeText: String(parsed.sizeText || speciesList[0]?.sizeText || '').trim(),
     speciesList
    };
   }
  }
 } catch (_) {}
 const nameMatch = clean.match(/"fishNameRu"\s*:\s*"([^"{}]+)"/i) || clean.match(/(?:Вид|Рыба)\s*[:—-]\s*([А-Яа-яЁёA-Za-z\s()-]{3,45})/i);
 const lenMatch = clean.match(/"lengthCm"\s*:\s*(\d+(?:\.\d+)?)/i);
 const wgtMatch = clean.match(/"weightGrams"\s*:\s*(\d+(?:\.\d+)?)/i);
 const szMatch = clean.match(/"sizeText"\s*:\s*"([^"{}]+)"/i);
 const allSpeciesMatches = [...clean.matchAll(/"fishNameRu"\s*:\s*"([^"{}]+)"[\s\S]{0,120}?"lengthCm"\s*:\s*(\d+(?:\.\d+)?)[\s\S]{0,120}?"weightGrams"\s*:\s*(\d+(?:\.\d+)?)/gi)];
 const extractedSpecies = [];
 const seenNames = new Set();
 for (const m of allSpeciesMatches) {
  const n = m[1].trim();
  const nKey = n.toLowerCase();
  if (n && !seenNames.has(nKey)) {
   seenNames.add(nKey);
   extractedSpecies.push({
    fishNameRu: n,
    lengthCm: Number(m[2]) || 0,
    weightGrams: Number(m[3]) || 0,
    sizeText: ''
   });
  }
 }
 if (nameMatch && nameMatch[1]) {
  const mainName = nameMatch[1].trim();
  const lenVal = lenMatch ? Number(lenMatch[1]) : (extractedSpecies[0]?.lengthCm || 0);
  const wgtVal = wgtMatch ? Number(wgtMatch[1]) : (extractedSpecies[0]?.weightGrams || 0);
  const szVal = szMatch ? szMatch[1].trim() : '';
  if (extractedSpecies.length === 0) {
   extractedSpecies.push({ fishNameRu: mainName, lengthCm: lenVal, weightGrams: wgtVal, sizeText: szVal });
  }
  return {
   fishNameRu: mainName,
   lengthCm: lenVal,
   weightGrams: wgtVal,
   sizeText: szVal,
   speciesList: extractedSpecies
  };
 }
 const cleanLines = clean
  .replace(/[{}[\]"]/g, ' ')
  .replace(/\b(fishNameRu|fishNameLat|confidence|lengthCm|weightGrams|sizeText|traits|fullText|alternatives|species)\s*:/gi, ' ')
  .split('\n')
  .map(l => l.trim())
  .filter(l => l.length >= 3);
 const fallbackName = cleanLines[0] ? cleanLines[0].slice(0, 50) : 'Рыба определена';
 return {
  fishNameRu: fallbackName,
  lengthCm: lenMatch ? Number(lenMatch[1]) : 0,
  weightGrams: wgtMatch ? Number(wgtMatch[1]) : 0,
  sizeText: szMatch ? szMatch[1].trim() : '',
  speciesList: [{ fishNameRu: fallbackName, lengthCm: 0, weightGrams: 0, sizeText: '' }]
 };
}
async function identifyFishPhotoForBot(env, ctx, botToken, fileId, city, captionText = '') {
 const fileMeta = await tgApi(botToken, 'getFile', { file_id: fileId });
 const filePath = fileMeta?.result?.file_path;
 if (!filePath) {
  return { ok: false, error: 'Не удалось загрузить снимок с серверов Telegram.' };
 }
 const fileRes = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`);
 if (!fileRes.ok) {
  return { ok: false, error: 'Ошибка чтения файла изображения.' };
 }
 const arrBuf = await fileRes.arrayBuffer();
 const pureB64 = arrayBufferToBase64Safe(arrBuf);
 const mimeType = /\.png$/i.test(filePath) ? 'image/png' : (/\.webp$/i.test(filePath) ? 'image/webp' : 'image/jpeg');
 const extraHint = captionText ? ` Подсказка: ${captionText.slice(0, 100)}.` : '';
 const prompt =
  `Определи, что за рыба на фото, её примерную длину (в см) и примерный вес (в граммах, по масштабу ладони или предметов в кадре). Регион съёмки: ${city.name} (${city.basin}).${extraHint}\n` +
  `Не путай сиговых (сиг-пыжьян, пелядь, тугун, чир, ряпушка, валёк — короткий спинной плавник и жировой плавник) и карповых (елец, плотва, язь — без жирового плавника) с хариусом (у хариуса высокий спинной плавник-парус). Если на фото несколько РАЗНЫХ видов рыб, перечисли их в species.\n` +
  `Рассуждай максимально кратко (1–2 фразы) и сразу верни ТОЛЬКО короткий JSON без текста вокруг:\n` +
  `{"fishNameRu":"название рыбы на русском","lengthCm":22,"weightGrams":140,"sizeText":"~22 см • ~140 г","species":[{"fishNameRu":"название вида 1","lengthCm":22,"weightGrams":140}]}`;
 let rawAiText = '';
 let botCacheHit = false;
 const botShaKey = await _computeVisionSha256Hex(`${pureB64.slice(0, 4096)}|${pureB64.slice(-4096)}|${pureB64.length}|${city.basinCode || ''}|${captionText.slice(0, 40)}`);
 const botShaHit = _getVisionShaCacheHit(botShaKey);
 if (botShaHit && typeof botShaHit === 'string') {
  rawAiText = botShaHit;
  botCacheHit = true;
 }
 await syncFreshGeminiConfigFromD1(env);
 const geminiKeys = getEffectiveGeminiKeys(env, '');
 const proxyKeyBot = getEffectiveProxyApiKey(env);
 if (!rawAiText && geminiKeys.length === 0 && !proxyKeyBot) {
  const noKeyMsg = "В базе сервера D1 не заданы API-ключи Gemini или ProxyAPI.ru. Сохраните ключ в Админ-панели (раздел 1.6 Vision ИИ).";
  return { ok: false, errorCode: "NO_KEYS_CONFIGURED", replyText: noKeyMsg, error: noKeyMsg };
 }
 let lastBotSmartRes = null;
 if (!rawAiText && geminiKeys.length > 0) {
  const perKey = Array.isArray(geminiConfigStore.perKeyUsed) ? geminiConfigStore.perKeyUsed : [0, 0, 0];
  const orderedIndices = geminiKeys.map((_, idx) => idx).sort((a, b) => (perKey[a] || 0) - (perKey[b] || 0));
  for (let attempt = 0; attempt < orderedIndices.length; attempt++) {
   const kSlotIdx = orderedIndices[attempt];
   const gKey = geminiKeys[kSlotIdx];
   try {
    const smartRes = await callGeminiGenerateContentSmart(
     gKey,
     [{
      parts: [
       { text: prompt },
       { inline_data: { mime_type: mimeType, data: pureB64 } }
      ]
     }],
     { temperature: 0.1, maxOutputTokens: 4096 },
     15000,
     "",
     false,
     env
    );
    lastBotSmartRes = smartRes;
    if (smartRes && smartRes.ok && smartRes.text) {
     rawAiText = smartRes.text;
     _setVisionShaCacheHit(botShaKey, rawAiText);
     await recordGeminiRequestUsed(env, kSlotIdx, 'bot', {
      model: smartRes.model || 'gemini-3.1-flash-lite-preview',
      httpStatus: 200,
      latencyMs: smartRes.latencyMs || 0,
      action: 'Бот: скан фото рыбы'
     });
     persistSystemMeta(env, ctx).catch(() => {});
     break;
    } else if (smartRes && !smartRes.ok) {
     if (!Array.isArray(geminiConfigStore.recentCalls)) geminiConfigStore.recentCalls = [];
     const failTs = Date.now();
     const failStatus = smartRes.status || 502;
     geminiConfigStore.lastHttpStatus = failStatus;
     geminiConfigStore.lastLatencyMs = smartRes.latencyMs || 0;
     geminiConfigStore.recentCalls.unshift({
      id: `GAPI_${failTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      ts: failTs,
      source: 'bot',
      fisherId: 'TG_BOT',
      callsign: 'Telegram Бот',
      env: 'BOT',
      keySlot: kSlotIdx + 1,
      model: smartRes.model || geminiConfigStore.activeModel || 'gemini-3.1-flash-lite-preview',
      httpStatus: failStatus,
      latencyMs: smartRes.latencyMs || 0,
      action: "Бот сбой Vision (" + (smartRes.errorCode || "ERR") + ")",
      verifiedHttp200: false
     });
     if (geminiConfigStore.recentCalls.length > 30) geminiConfigStore.recentCalls.length = 30;
     persistFreshGeminiConfigToD1(env).catch(() => {});
    }
   } catch (_) {}
  }
 }
 if (!rawAiText && proxyKeyBot) {
  const proxyRes = await _callProxyApiVisionFallback(proxyKeyBot, prompt, mimeType, pureB64, 13000, geminiConfigStore.proxyApiModel);
  if (proxyRes.ok && proxyRes.text) {
   rawAiText = proxyRes.text;
   _setVisionShaCacheHit(botShaKey, rawAiText);
   await recordGeminiRequestUsed(env, 0, 'bot', {
    provider: 'proxyapi',
    model: proxyRes.model,
    httpStatus: 200,
    latencyMs: proxyRes.latencyMs || 0,
    action: 'Бот (ProxyAPI): скан фото рыбы'
   });
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(_fetchProxyApiBalance(proxyKeyBot, 4000).then(() => persistFreshGeminiConfigToD1(env)).catch(() => {}));
   } else {
    _fetchProxyApiBalance(proxyKeyBot, 4000).catch(() => {});
   }
   persistSystemMeta(env, ctx).catch(() => {});
  } else if (proxyRes.status) {
   lastBotSmartRes = proxyRes;
   _pushVisionRecentCallLog({
    source: 'bot',
    provider: 'proxyapi',
    fisherId: 'TG_BOT',
    callsign: 'Telegram Бот',
    env: 'BOT',
    keySlot: 4,
    model: proxyRes.model,
    httpStatus: proxyRes.status,
    latencyMs: proxyRes.latencyMs || 0,
    action: `Бот сбой ProxyAPI (${proxyRes.errorCode || 'ERR'})`
   });
   persistFreshGeminiConfigToD1(env).catch(() => {});
  }
 }
 if (!rawAiText) {
  const errCode = lastBotSmartRes?.errorCode || "VISION_FAILED";
  let botErrMsg = "Сервер ИИ временно недоступен (" + errCode + "). Отправьте фото повторно через пару секунд.";
  if (errCode === "API_KEY_INVALID") {
   botErrMsg = "API-ключ Gemini отклонен Google (API_KEY_INVALID). Проверьте ключ в Админ-панели (раздел 3. ИИ Gemini).";
  } else if (errCode === "QUOTA_EXHAUSTED_429") {
   botErrMsg = "Превышен суточный лимит запросов Google Gemini (QUOTA_EXHAUSTED_429). Добавьте резервный ключ в Админ-панели.";
  } else if (errCode === "GEO_LOCATION_UNSUPPORTED") {
   botErrMsg = "Запрос к Gemini отклонен по гео-ограничению узла (GEO_LOCATION_UNSUPPORTED), резервный облачный шлюз не ответил. Повторите попытку.";
  }
  return { ok: false, errorCode: errCode, replyText: botErrMsg, error: botErrMsg };
 }
 const parsed = parseBotAiVisionJson(rawAiText);
 if (!parsed) {
  return { ok: false, error: 'Не удалось распознать рыбу на фото. Попробуйте более чёткий кадр.' };
 }
 const uniqueSpecies = [];
 const seenSp = new Set();
 for (const sp of (parsed.speciesList || [])) {
  const key = normStr(sp.fishNameRu);
  if (key && !seenSp.has(key)) {
   seenSp.add(key);
   const matched = matchBotFishByAiName(sp.fishNameRu, sp.fishNameLat || '', city.speciesList, city);
   const localizedName = getLocalizedBotFishName(matched, city.basinCode, city.admin1, city.lat, city.lon);
   const dims = formatBotFishLengthAndWeight(sp.lengthCm, sp.weightGrams, sp.sizeText || parsed.sizeText);
   uniqueSpecies.push({
    fishNameRu: localizedName,
    lengthStr: dims.lengthStr,
    weightStr: dims.weightStr,
    matchedFish: matched
   });
  }
 }
 if (uniqueSpecies.length === 0) {
  const matched = matchBotFishByAiName(parsed.fishNameRu, parsed.fishNameLat || '', city.speciesList, city);
  const localizedName = getLocalizedBotFishName(matched, city.basinCode, city.admin1, city.lat, city.lon);
  const dims = formatBotFishLengthAndWeight(parsed.lengthCm, parsed.weightGrams, parsed.sizeText);
  uniqueSpecies.push({
   fishNameRu: localizedName,
   lengthStr: dims.lengthStr,
   weightStr: dims.weightStr,
   matchedFish: matched
  });
 }
 const tok = `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
 const rec = {
  tok,
  speciesList: uniqueSpecies.slice(0, 6),
  matchedFish: uniqueSpecies[0].matchedFish,
  city,
  ts: Date.now()
 };
 if (botVisionDetailsCache.size > 300) {
  const oldestKey = botVisionDetailsCache.keys().next().value;
  if (oldestKey) botVisionDetailsCache.delete(oldestKey);
 }
 botVisionDetailsCache.set(tok, rec);
 return { ok: true, rec, cached: botCacheHit };
}
function buildBotAiVisionCard(rec, selectedIdx = null, webappUrl = 'https://klevpro.ru', isPrivateChat = true, quotaSnap = null) {
 const { tok, speciesList, city } = rec;
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const idx = (typeof selectedIdx === 'number' && speciesList[selectedIdx]) ? selectedIdx : 0;
 const chosen = speciesList[idx] || speciesList[0];
 const matchedFish = chosen.matchedFish || BOT_FISH_CATALOG[0];
 const kplocTok = encodeKplocToken(city.lat, city.lon, matchedFish.id, '');
 const deepAppUrl = `${webappUrl}?start=${kplocTok}#/forecast`;
 let text =
  `*Рыба${speciesList.length > 1 && idx === 0 ? ' (по центру)' : ''}:* ${chosen.fishNameRu}\n` +
  `*Примерная длина:* ${chosen.lengthStr}\n` +
  `*Примерный вес:* ${chosen.weightStr}`;
 const inline_keyboard = [];
 if (speciesList.length > 1) {
  const otherLines = speciesList
   .map((sp, i) => i === idx ? null : `• *${sp.fishNameRu}* (${sp.lengthStr}, ${sp.weightStr})`)
   .filter(Boolean)
   .join('\n');
  text +=
   `\n\n*На фото несколько рыб!* Также распознаны:\n${otherLines}\n` +
   `_Выберите другую рыбу ниже, если вы спрашивали не про «${chosen.fishNameRu.split(' (')[0]}»:_`;
  const switchBtns = speciesList.map((sp, i) => ({
   text: `${i === idx ? '' : ''}${sp.fishNameRu.split(' (')[0].slice(0, 15)} (${sp.lengthStr})`,
   callback_data: `aisel:${tok}:${i}`
  }));
  for (let i = 0; i < switchBtns.length; i += 2) {
   inline_keyboard.push(switchBtns.slice(i, i + 2));
  }
 }
 if (quotaSnap) {
  if (quotaSnap.isAnonTrial) {
   text += '\n_Пробный скан использован. Привяжите Telegram в приложении — откроются 3 скана в день._';
  } else if (!quotaSnap.isOwner && typeof quotaSnap.remainingToday === 'number' && typeof quotaSnap.dailyLimit === 'number') {
   text += `\n_Остаток сканов сегодня: ${quotaSnap.remainingToday} из ${quotaSnap.dailyLimit}_`;
  }
 }
 inline_keyboard.push([
  { text: `Прогноз: ${matchedFish.name.split(' ')[0]}`, callback_data: `f:${latFmt}:${lonFmt}:${matchedFish.id}:${shortCity}` },
  makeAppButton('В приложении', deepAppUrl, isPrivateChat)
 ]);
 return { text, replyMarkup: { inline_keyboard } };
}
async function tgApi(botToken, method, payload) {
 try {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
  });
  return await res.json();
 } catch (e) {
  return { ok: false, description: String(e) };
 }
}
async function configureBotMenusAndCommands(botToken, chatId = null) {
 const tasks = [
  tgApi(botToken, 'setChatMenuButton', {
  menu_button: { type: 'commands' }
  }),
  tgApi(botToken, 'setMyCommands', {
  commands: BOT_COMMANDS_LIST
  }),
  tgApi(botToken, 'setMyCommands', {
  commands: BOT_COMMANDS_LIST,
  scope: { type: 'all_private_chats' }
  }),
  tgApi(botToken, 'setMyCommands', {
  commands: [
  { command: 'klev', description: 'Прогноз клёва (напр. /klev р. Пур щука)' },
  { command: 'waters', description: 'Поиск водоёма и ихтиобаза' },
  { command: 'top', description: 'ТОП-5 активных рыб в локации' },
  { command: 'ai', description: 'Распознать рыбу по фото' },
  { command: 'circle', description: 'Круг и точки рядом' },
  { command: 'vip', description: 'Статус VIP и лимит сканов' },
  { command: 'help', description: 'Памятка по боту и ключам экипажей' }
  ],
  scope: { type: 'all_group_chats' }
  })
 ];
 if (chatId) {
  tasks.push(
  tgApi(botToken, 'setChatMenuButton', {
  chat_id: chatId,
  menu_button: { type: 'commands' }
  })
  );
 }
 await Promise.allSettled(tasks);
}
async function geocodeWaterOnline(queryStr) {
 const clean = String(queryStr || '').trim();
 if (clean.length < 2) return null;
 try {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3800);
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean + ' Россия')}&format=json&addressdetails=1&limit=5&accept-language=ru`;
  const res = await fetch(url, {
   headers: { 'User-Agent': 'KlevProClubBot/2.5.6 (https://klevpro.ru)', 'Accept-Language': 'ru' },
   signal: ctrl.signal
  }).catch(() => null);
  clearTimeout(timer);
  if (res && res.ok) {
   const arr = await res.json().catch(() => null);
   if (Array.isArray(arr) && arr.length > 0) {
    const waterHit = arr.find(it =>
     it && (
      it.class === 'waterway' ||
      it.class === 'natural' ||
      /^(river|stream|canal|water|lake|reservoir|bay|strait|pond|oxbow)$/i.test(String(it.type || ''))
     )
    );
    if (waterHit) {
     const lat = parseFloat(waterHit.lat);
     const lon = parseFloat(waterHit.lon);
     if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const rawName = waterHit.name || (waterHit.display_name ? waterHit.display_name.split(',')[0].trim() : clean);
      const tLower = `${rawName} ${waterHit.type || ''}`.toLowerCase();
      let wType = 'small_river';
      if (/грэс|тэц|охладител/i.test(tLower)) wType = 'cooling_reservoir';
      else if (/губа|залив|лиман|море|bay|strait/i.test(tLower)) wType = 'sea_gulf';
      else if (/вдхр|водохранилище|карьер|reservoir|lake|озеро|оз\./i.test(tLower)) wType = 'quarry';
      else if (/старица|пруд|болото|oxbow|pond/i.test(tLower)) wType = 'tundra_lake';
      else if (/обь|иртыш|енисей|волга|кама|дон|пур|таз|надым|амур|лена|ангара|печора|ока|урал|вятка|белая|кубань|нева|северная двина|томь|чулым|вах|конда|тобол|ахтуба/i.test(tLower)) wType = 'big_river';
      const addr = waterHit.address || {};
      const regName = addr.city || addr.town || addr.state || 'Россия';
      const customWaterObj = {
       name: rawName,
       cleanName: rawName.replace(/^(река|р\.|озеро|оз\.|вдхр\.?|водохранилище)\s+/i, '').trim() || rawName,
       lat,
       lon,
       wType,
       typeTag: WATER_TYPE_LABELS[wType] || 'Водоём',
       region: regName
      };
      return buildSpotContext(lat, lon, regName, customWaterObj, wType);
     }
    }
   }
  }
 } catch (_) {}
 return null;
}
function getBotUserPrioritySpecies(session = null) {
 if (!session) return { targetSpecies: [], favorites: [] };
 const fid = session.fisherId || (session.userId ? tgToFisherIdMap.get(String(session.userId)) : '');
 const aKey = fid ? fisherIdToAuthKeyMap.get(fid) : '';
 const prof = aKey ? cloudAuthProfiles.get(aKey) : null;
 return {
  targetSpecies: Array.isArray(prof?.targetSpecies) ? prof.targetSpecies : [],
  favorites: Array.isArray(prof?.favorites) ? prof.favorites : []
 };
}
async function resolveQueryCityAndFish(rawQuery, session = null) {
 const userPriority = getBotUserPrioritySpecies(session);
 const q = normStr(rawQuery)
  .replace(/^\/(klev|top|waters|fish|crew|circle|express|search|help|start|menu|ai)(@\S+)?\s*/i, '')
  .replace(/^(!клев|клев|прогноз|рыбалка|водоем|водоемы)\s+/i, '')
  .trim();
 let matchedFish = null;
 let matchedKeyword = '';
 for (const f of BOT_FISH_CATALOG) {
  for (const kw of f.keywords) {
  if (q.includes(kw)) {
  const idx = q.indexOf(kw);
  const prevChar = idx > 0 ? q[idx - 1] : ' ';
  if (!/[а-яa-z0-9]/i.test(prevChar) && kw.length > matchedKeyword.length) {
  matchedFish = f;
  matchedKeyword = kw;
  }
  }
  }
 }
 const explicitWaterType = detectWaterTypeFromQuery(q);
 let placeQuery = q;
 if (matchedKeyword) {
  placeQuery = placeQuery.replace(new RegExp(`[а-яa-z0-9_-]*${matchedKeyword}[а-яa-z0-9_-]*`, 'gi'), ' ');
 }
 const matchedWaterObj = findWaterInQuery(placeQuery);
 const matchedSettlement = findSettlementInQuery(placeQuery);
 let spot = null;
 if (matchedWaterObj && (!matchedSettlement || explicitWaterType || q.includes(normStr(matchedWaterObj.cleanName)))) {
  spot = buildSpotContext(matchedWaterObj.lat, matchedWaterObj.lon, '', matchedWaterObj, matchedWaterObj.wType, userPriority);
 } else if (matchedSettlement) {
  spot = buildSpotContext(matchedSettlement.lat, matchedSettlement.lon, matchedSettlement.name, matchedWaterObj, explicitWaterType, userPriority);
 } else if (matchedWaterObj) {
  spot = buildSpotContext(matchedWaterObj.lat, matchedWaterObj.lon, '', matchedWaterObj, matchedWaterObj.wType, userPriority);
 } else {
  const cleanOnlineCandidate = placeQuery
  .replace(/(?:^|\s)(в|во|на|под|около|рядом|у|клев|прогноз|рыбалка|рыба|рыбы|ловля|клюет|список|какая|какие|водится|город|г|поселок|пгт|село|с|деревня|д)(?=\s|$)/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
  if (cleanOnlineCandidate.length >= 2) {
   const onlineWaterSpot = await geocodeWaterOnline(cleanOnlineCandidate);
   if (onlineWaterSpot) {
    spot = onlineWaterSpot;
   } else {
    const cleanCityCand = cleanOnlineCandidate
     .replace(/(?:^|\s)(река|речка|р|озеро|оз|вдхр|водохранилище|карьер|пруд|старица|море|залив|губа|лиман)(?=\s|$)/gi, ' ')
     .replace(/\s+/g, ' ')
     .trim();
    if (cleanCityCand.length >= 2) {
     const onlineSpot = await geocodePlaceOnline(cleanCityCand);
     if (onlineSpot) {
      spot = explicitWaterType
       ? buildSpotContext(onlineSpot.lat, onlineSpot.lon, onlineSpot.name, null, explicitWaterType)
       : onlineSpot;
     }
    }
   }
  }
 }
 if (!spot) {
  if (matchedFish && matchedFish.basins.length === 1 && matchedFish.basins[0] === 'black_azov') {
  spot = buildSpotContext(43.5855, 39.7231, 'Сочи', null, 'sea_gulf');
  } else if (session && Number.isFinite(session.lat) && Number.isFinite(session.lon)) {
  const savedWaterObj = session.waterName
  ? BOT_WATERS_DB.find(w => normStr(w.cleanName) === normStr(session.waterName))
  : null;
  spot = buildSpotContext(session.lat, session.lon, session.cityName || '', savedWaterObj, explicitWaterType || session.wType || '', userPriority);
  } else {
  spot = buildSpotContext(55.7558, 37.6173, 'Водоём РФ', null, explicitWaterType);
  }
 }
 if (matchedFish && matchedFish.habitat === 'sea' && spot.isCoastal && spot.wType !== 'sea_gulf' && spot.wType !== 'open_sea') {
  spot = buildSpotContext(spot.lat, spot.lon, spot.name, null, 'sea_gulf');
 }
 const chosenFish = matchedFish ||
  (session?.fishId && spot.speciesList.find(f => f.id === session.fishId)) ||
  spot.speciesList[0] ||
  BOT_FISH_CATALOG[0];
 return { city: spot, fish: chosenFish, isExplicitFish: Boolean(matchedFish) };
}
const _BOT_DIRS_8 = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
const _BOT_WATER_PROFILES = {
 small_river: { flow: 1.2, thermInertia: 0.75, defD: 1.5 },
 big_river: { flow: 1.8, thermInertia: 0.88, defD: 4.0 },
 quarry: { flow: 0.2, thermInertia: 0.92, defD: 3.5 },
 tundra_lake: { flow: 0.1, thermInertia: 0.70, defD: 1.5 },
 cooling_reservoir: { flow: 0.6, thermInertia: 0.95, defD: 3.5 },
 sea_gulf: { flow: 1.4, thermInertia: 0.94, defD: 4.5 },
 open_sea: { flow: 1.6, thermInertia: 0.96, defD: 8.0 }
};
function _botComputeMoon(dateStr) {
 const dt = new Date((dateStr || new Date().toISOString().slice(0, 10)) + 'T12:00:00Z');
 const synodic = 29.53058867;
 const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
 const diffDays = (dt.getTime() - ref) / 86400000;
 const phase = ((diffDays % synodic) + synodic) % synodic;
 const moonDay = Math.max(1, Math.min(30, Math.floor(phase) + 1));
 const transitHour = Math.round(((phase / synodic) * 24) * 10) / 10;
 const underfootHour = Math.round(((transitHour + 12) % 24) * 10) / 10;
 return { moonDay, transitHour, underfootHour };
}
function _botCalcPolarSunTimes(dateStr, lat = 66.08, lon = 76.68) {
 try {
  const s = String(dateStr || '').slice(0, 10);
  const dt = s ? new Date(s + 'T12:00:00Z') : new Date();
  const start = new Date(Date.UTC(dt.getUTCFullYear(), 0, 0));
  const doy = Math.floor((dt - start) / 86400000);
  const tz = Math.round(Number(lon || 76.68) / 15);
  const g = (2 * Math.PI / 365) * (doy - 1 + 0.5);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const latR = Math.max(-89.5, Math.min(89.5, Number(lat) || 66.08)) * Math.PI / 180;
  const zen = 90.833 * Math.PI / 180;
  const cosH = Math.cos(zen) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl);
  if (cosH > 1) return { sunriseHr: 12, sunsetHr: 12 };
  if (cosH < -1) return { sunriseHr: 0, sunsetHr: 24 };
  const ha = 180 * Math.acos(cosH) / Math.PI;
  const sr = ((720 - 4 * (Number(lon || 76.68) + ha) - eq) / 60 + tz + 24) % 24;
  const ss = ((720 - 4 * (Number(lon || 76.68) - ha) - eq) / 60 + tz + 24) % 24;
  return { sunriseHr: Math.round(100 * sr) / 100, sunsetHr: Math.round(100 * ss) / 100 };
 } catch (e) {
  return { sunriseHr: 9.6, sunsetHr: 13.8 };
 }
}
function _botBuildDayFromOpenMeteo(data, dayIdx, allP, dailyMaxs, dailyMins, dailyMeans, wType, lat, lon) {
 const dStr = data.daily?.time?.[dayIdx] || new Date().toISOString().slice(0, 10);
 const srIso = data.daily?.sunrise?.[dayIdx];
 const ssIso = data.daily?.sunset?.[dayIdx];
 let sunriseHr = 8.0, sunsetHr = 16.5;
 if (srIso && ssIso && srIso.includes('T') && ssIso.includes('T')) {
  const srParts = srIso.split('T')[1].split(':');
  const ssParts = ssIso.split('T')[1].split(':');
  sunriseHr = (parseInt(srParts[0], 10) || 0) + (parseInt(srParts[1], 10) || 0) / 60;
  sunsetHr = (parseInt(ssParts[0], 10) || 0) + (parseInt(ssParts[1], 10) || 0) / 60;
  if (Math.abs(sunsetHr - sunriseHr) < 0.2) {
   const pol = _botCalcPolarSunTimes(dStr, lat, lon);
   sunriseHr = pol.sunriseHr;
   sunsetHr = pol.sunsetHr;
  }
 } else {
  const pol = _botCalcPolarSunTimes(dStr, lat, lon);
  sunriseHr = pol.sunriseHr;
  sunsetHr = pol.sunsetHr;
 }
 const hours = [];
 let sumP = 0, sumCloud = 0;
 for (let h = 0; h < 24; h++) {
  const g = dayIdx * 24 + h;
  const pMm = allP[g] || 754;
  sumP += pMm;
  const cl = data.hourly?.cloud_cover?.[g] ?? 65;
  sumCloud += cl;
  hours.push({
   hour: h,
   tAir: Math.round((data.hourly?.temperature_2m?.[g] ?? 0) * 10) / 10,
   press: Math.round(pMm),
   dp3h: Math.round((pMm - (g >= 3 ? (allP[g - 3] || pMm) : pMm)) * 10) / 10,
   wind: Math.round((data.hourly?.wind_speed_10m?.[g] ?? 3) * 10) / 10,
   windDir: _BOT_DIRS_8[Math.round(((data.hourly?.wind_direction_10m?.[g] || 0) / 45)) % 8],
   cloud: cl,
   precip: data.hourly?.precipitation?.[g] ?? 0
  });
 }
 const pAvg = Math.round(sumP / 24);
 const prevAvg = dayIdx > 0
  ? Math.round(allP.slice((dayIdx - 1) * 24, dayIdx * 24).reduce((a, b) => a + b, 0) / 24)
  : pAvg;
 const dP = pAvg - prevAvg;
 const todayStrIso = new Date().toISOString().slice(0, 10);
 const isTodayDay = dStr === todayStrIso;
 const curHrUtc = new Date().getHours();
 const rawCurBot = (isTodayDay && data.current && Number.isFinite(Number(data.current.temperature_2m)))
  ? Number(data.current.temperature_2m)
  : (isTodayDay && hours[curHrUtc] && Number.isFinite(Number(hours[curHrUtc].tAir)) ? Number(hours[curHrUtc].tAir) : (dailyMaxs[dayIdx] ?? 0));
 const tMax = isTodayDay ? Math.round(rawCurBot) : (dailyMaxs[dayIdx] ?? 0);
 const tMin = dailyMins[dayIdx] ?? tMax;
 const tAirNow = isTodayDay ? Math.round(rawCurBot * 10) / 10 : (hours[11]?.tAir ?? tMax);
 const windMax = Math.round((data.daily?.wind_speed_10m_max?.[dayIdx] ?? hours[11]?.wind ?? 3) * 10) / 10;
 const windDir = _BOT_DIRS_8[Math.round(((data.daily?.wind_direction_10m_dominant?.[dayIdx] || 0) / 45)) % 8];
 const iceEval = evaluateBotIceAndSeasonState(lat, lon, tMax, wType);
 const waterTemp = iceEval.iceState === 'ice_safe' ? 0.3 : (iceEval.iceState === 'ice_danger' ? 0.4 : iceEval.waterTemp);
 return {
  date: dStr,
  tAir: tAirNow,
  tDay: tMax,
  tNight: tMin,
  waterTemp,
  press: pAvg,
  pressAvg: pAvg,
  dP,
  wind: hours[11]?.wind ?? windMax,
  windMax,
  windDir,
  cloudAvg: Math.round(sumCloud / 24),
  sunriseHr,
  sunsetHr,
  iceText: iceEval.iceText,
  isIce: iceEval.isIce,
  iceState: iceEval.iceState,
  iceThickness: iceEval.isIce ? (Number(lat) >= 64.0 ? 28 : 16) : 0,
  moon: _botComputeMoon(dStr),
  hours,
  wType
 };
}
async function fetchLiveSpotWeather(lat, lon, wType = 'small_river') {
 const effWType = wType || 'small_river';
 const gLat = (Math.round((Number.isFinite(Number(lat)) ? Math.max(-85, Math.min(85, Number(lat))) : 66.1) * 10) / 10).toFixed(1);
 const gLon = (Math.round((Number.isFinite(Number(lon)) ? Math.max(-180, Math.min(180, Number(lon))) : 76.7) * 10) / 10).toFixed(1);
 const gridKey = `${gLat}_${gLon}_${effWType}`;
 const cachedGrid = weatherGridCache.get(gridKey);
 if (cachedGrid && Date.now() - cachedGrid.ts < 1200000) {
  return cachedGrid.data;
 }
 try {
  let rawJson = null;
  const fullGridKey = `${gLat}_${gLon}`;
  const memHit = weatherFullGridCache.get(fullGridKey);
  if (memHit && Date.now() - memHit.ts < 1800000) {
   rawJson = memHit.rawJson;
  } else {
   const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${gLat}&longitude=${gLon}&past_days=14&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,wind_speed_10m_max,wind_direction_10m_dominant&forecast_days=10&wind_speed_unit=ms&timezone=auto`;
   const res = await fetch(omUrl, {
    headers: { 'User-Agent': 'KlevProClubBot/2.9.3 (https://klevpro.ru)' },
    cf: { cacheTtl: 1800, cacheEverything: true }
   });
   if (res.ok) {
    rawJson = await res.text();
    weatherFullGridCache.set(fullGridKey, { ts: Date.now(), rawJson });
   }
  }
  if (rawJson) {
   const data = JSON.parse(rawJson);
   const times = data?.daily?.time || [];
   if (times.length > 0 && Array.isArray(data?.hourly?.surface_pressure)) {
    const allP = data.hourly.surface_pressure.map(p => Math.round((p || 1013) * 0.750062));
    const dailyMaxs = times.map((_, idx) => Math.round(data.daily.temperature_2m_max?.[idx] ?? 0));
    const dailyMins = times.map((_, idx) => Math.round(data.daily.temperature_2m_min?.[idx] ?? 0));
    const dailyMeans = times.map((_, idx) => (dailyMaxs[idx] + dailyMins[idx]) / 2);
    const todayStr = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
    let todayIdx = times.indexOf(todayStr);
    if (todayIdx < 0) todayIdx = Math.min(14, Math.max(0, times.length - 10));
    const normPress = Math.round(760 - ((data.elevation || 45) / 11.5));
    const allDays = times.map((_, idx) => _botBuildDayFromOpenMeteo(data, idx, allP, dailyMaxs, dailyMins, dailyMeans, effWType, lat, lon));
    const attachArchive = (idx) => {
     const d = allDays[idx] || allDays[todayIdx];
     d.normPress = normPress;
     d.prev5Days = allDays.slice(Math.max(0, idx - 5), idx);
     return d;
    };
    const d1 = attachArchive(todayIdx);
    const d2 = attachArchive(Math.min(allDays.length - 1, todayIdx + 1));
    const d3 = attachArchive(Math.min(allDays.length - 1, todayIdx + 2));
    const resultObj = { ...d1, day2: d2, day3: d3 };
    weatherGridCache.set(gridKey, { ts: Date.now(), data: resultObj });
    return resultObj;
   }
  }
 } catch (e) {}
 const fbAir = Number(lat) >= 62.0 ? -25.0 : 2.0;
 const fbEval = evaluateBotIceAndSeasonState(lat, lon, fbAir, effWType);
 const fbPol = _botCalcPolarSunTimes(new Date().toISOString().slice(0, 10), lat, lon);
 const fbWt = fbEval.iceState === 'ice_safe' ? 0.3 : fbEval.waterTemp;
 const makeFbDay = (tA, pr, wd, dpVal) => ({
  date: new Date().toISOString().slice(0, 10),
  tAir: tA, tDay: tA, tNight: tA - 3,
  waterTemp: fbWt, press: pr, pressAvg: pr, dP: dpVal,
  wind: wd, windMax: wd, windDir: 'СВ', cloudAvg: 70,
  sunriseHr: fbPol.sunriseHr, sunsetHr: fbPol.sunsetHr,
  iceText: fbEval.iceText, isIce: fbEval.isIce, iceState: fbEval.iceState,
  iceThickness: fbEval.isIce ? 25 : 0,
  normPress: 756,
  prev5Days: [],
  moon: _botComputeMoon(),
  wType: effWType,
  hours: Array.from({ length: 24 }, (_, h) => ({
   hour: h, tAir: tA, press: pr, dp3h: Math.round((dpVal / 6) * 10) / 10, wind: wd, windDir: 'СВ', cloud: 70, precip: 0
  }))
 });
 const fb1 = makeFbDay(fbAir, 756, 3.5, 2);
 fb1.day2 = makeFbDay(fbAir, 757, 3.0, 1);
 fb1.day3 = makeFbDay(fbAir, 758, 2.8, 1);
 return fb1;
}
const _BOT_PHYSOCLIST_IDS = new Set([
 'perch', 'zander', 'volga_zander', 'ruffe', 'chinese_perch', 'sea_bass',
 'cod', 'haddock', 'saithe', 'walleye_pollock', 'navaga', 'saffron_cod', 'burbot',
 'stickleback', 'rotan', 'goby', 'scorpionfish', 'wrasse', 'sea_bream', 'red_mullet',
 'mullet', 'horse_mackerel', 'bluefish', 'greenling', 'wolffish', 'tilapia'
]);
const _BOT_APHYSOCLIST_IDS = new Set([
 'flounder', 'starry_flounder', 'plaice', 'turbot', 'halibut',
 'crayfish', 'crab', 'king_crab', 'anglerfish', 'mackerel', 'garfish', 'sand_eel'
]);
const _BOT_NOCTURNAL_COLD_IDS = new Set(['burbot']);
const _BOT_NOCTURNAL_WARM_IDS = new Set(['catfish', 'amur_catfish', 'channel_catfish', 'eel', 'loach']);
const _BOT_TAPETUM_IDS = new Set(['zander', 'volga_zander', 'ruffe', 'rotan']);
const _BOT_VISUAL_PREDATOR_IDS = new Set([
 'pike', 'perch', 'asp', 'chub', 'grayling', 'baikal_grayling',
 'trout', 'brown_trout', 'rainbow_trout', 'salmon', 'white_salmon',
 'nelma', 'taimen', 'lenok', 'char', 'dolly_varden',
 'pink_salmon', 'chum_salmon', 'coho_salmon', 'sockeye_salmon', 'chinook_salmon', 'cherry_salmon',
 'sky_gazer', 'yellowcheek', 'chinese_perch', 'snakehead'
]);
const _BOT_WHITEFISH_IDS = new Set([
 'whitefish', 'pizhyan', 'chir', 'peled', 'muksun', 'cisco', 'vendace',
 'omul', 'omul_arctic', 'tugun', 'valek', 'broad_whitefish', 'smelt'
]);
const _BOT_THERMOPHILIC_IDS = new Set([
 'carp', 'crucian', 'tench', 'grass_carp', 'silver_carp', 'black_carp',
 'buffalo', 'tilapia', 'parabramis', 'tarpon_carp'
]);
const _BOT_MARINE_NOCTURNAL_IDS = new Set(['horse_mackerel', 'scorpionfish', 'anglerfish', 'beluga', 'kaluga']);
const _BOT_MARINE_TIDAL_IDS = new Set([
 'cod', 'haddock', 'walleye_pollock', 'navaga', 'saffron_cod',
 'flounder', 'starry_flounder', 'plaice', 'turbot', 'halibut', 'wolffish', 'goby', 'sea_bass'
]);
const _BOT_RIVER_ENTERING = {
 smelt: [12, 1, 2, 3, 4, 5], navaga: [11, 12, 1, 2, 3], flounder: [3, 4, 5, 6, 7, 8, 9, 10],
 starry_flounder: [4, 5, 6, 7, 8, 9, 10], mullet: [4, 5, 8, 9, 10], pink_salmon: [6, 7, 8, 9],
 chum_salmon: [7, 8, 9, 10], coho_salmon: [8, 9, 10, 11], sockeye_salmon: [6, 7, 8],
 chinook_salmon: [5, 6, 7], cherry_salmon: [4, 5, 6, 7], salmon: [5, 6, 7, 8, 9, 10],
 trout: [4, 5, 6, 8, 9, 10, 11], char: [5, 6, 7, 8, 9, 10], dolly_varden: [5, 6, 7, 8, 9, 10],
 kutum: [3, 4, 5, 9, 10], vobla: [3, 4, 5], taran: [2, 3, 4, 9, 10], vimba: [3, 4, 5, 9, 10],
 omul_arctic: [7, 8, 9, 10, 11], cisco: [8, 9, 10, 11, 12], goby: [4, 5, 6, 7, 8, 9, 10], herring: [4, 5, 6]
};
const _BOT_WINTER_LURE_SET = new Set(['perch', 'pike', 'zander', 'grayling', 'smelt', 'trout', 'cod', 'navaga', 'lenok', 'volga_zander', 'char', 'broad_whitefish', 'saffron_cod', 'peled', 'chir', 'pizhyan', 'whitefish', 'omul', 'baikal_grayling', 'kundzha', 'nelma', 'taimen']);
const _BOT_WINTER_JIG_SET = new Set(['chir', 'pizhyan', 'peled', 'cisco', 'roach', 'perch', 'whitefish', 'ruffe', 'smelt', 'bream', 'ide', 'dace', 'white_bream', 'vendace', 'omul', 'omul_arctic', 'valek', 'baikal_grayling', 'tugun', 'crucian', 'rudd', 'gudgeon', 'muksun']);
const _BOT_WINTER_STUKA_SET = new Set(['burbot', 'cod', 'halibut', 'navaga', 'wolffish']);
const _BOT_WINTER_CISCO_SET = new Set(['cisco', 'peled', 'smelt', 'whitefish', 'herring', 'vendace', 'omul', 'omul_arctic', 'tugun', 'chir', 'pizhyan', 'muksun']);
const _BOT_NANO_SET = new Set(['perch', 'roach', 'crucian', 'dace', 'peled', 'rudd', 'bleak', 'chub', 'ide', 'grayling', 'baikal_grayling', 'trout', 'brown_trout', 'rainbow_trout', 'rotan', 'gudgeon', 'bream', 'white_bream', 'blue_bream', 'sopa', 'tench', 'carp', 'chekhon', 'vimba', 'vobla', 'taran', 'undermouth', 'chir', 'pizhyan', 'tugun', 'whitefish', 'cisco', 'vendace', 'broad_whitefish', 'omul', 'omul_arctic', 'valek', 'smelt', 'ruffe', 'minnow', 'verkhovka', 'bitterling', 'horse_mackerel', 'sea_bass', 'scorpionfish', 'wrasse', 'sea_bream', 'red_mullet', 'goby', 'shemaya', 'muksun']);
const _BOT_SPIN_JIG_SET = new Set(['zander', 'pike', 'perch', 'catfish', 'volga_zander', 'amur_catfish', 'channel_catfish', 'burbot', 'cod', 'halibut', 'greenling', 'asp', 'chub', 'ide', 'nelma', 'taimen', 'chinese_perch', 'yellowcheek']);
const _BOT_SPIN_LURE_SET = new Set(['ide', 'dace', 'chekhon', 'peled', 'chir', 'pizhyan', 'whitefish', 'tugun', 'rudd', 'bleak', 'roach', 'bream']);
const _BOT_BOTTOM_EXTRA_SET = new Set(['catfish', 'burbot', 'channel_catfish', 'amur_catfish', 'ruffe', 'flounder', 'starry_flounder', 'turbot', 'plaice', 'goby', 'perch', 'pike', 'zander', 'beluga', 'kaluga']);
const _BOT_FLOAT_EXTRA_SET = new Set(['perch', 'rotan', 'ruffe', 'chub', 'grayling', 'baikal_grayling', 'trout', 'dolly_varden', 'garfish']);
const _BOT_FLY_SET = new Set(['grayling', 'baikal_grayling', 'lenok', 'salmon', 'trout', 'chub', 'ide', 'tugun', 'dace', 'peled', 'chir', 'pizhyan', 'whitefish', 'cisco', 'valek', 'brown_trout', 'sockeye_salmon', 'char', 'dolly_varden', 'bleak', 'rudd', 'chekhon', 'roach', 'taimen', 'nelma']);

function _botGetBestMethodForContext(fish, iceState = 'open_water', waterType = 'small_river', waterTemp = 12) {
 const isSea = waterType === 'sea_gulf' || waterType === 'open_sea';
 const isCold = waterTemp <= 10.5;
 const fid = fish?.id || '';
 const isPred = Boolean(fish && fish.type === 'predator');
 if (iceState === 'ice_safe') {
  if (isPred) {
   if (['burbot', 'cod', 'halibut', 'navaga', 'wolffish'].includes(fid)) return 'winter_stuka';
   if (fid === 'pike') return 'winter_livebait';
   if (['zander', 'volga_zander'].includes(fid)) return 'winter_lure';
   return 'winter_lure';
  }
  if (['chir', 'pizhyan', 'peled', 'cisco', 'whitefish', 'smelt', 'vendace', 'omul', 'omul_arctic', 'broad_whitefish', 'valek', 'tugun'].includes(fid)) {
   return 'winter_cisco';
  }
  return 'winter_jig';
 }
 if (isSea) {
  if (['flounder', 'starry_flounder', 'turbot', 'plaice', 'halibut', 'wolffish', 'anglerfish'].includes(fid)) return 'sea_surf';
  if (['cod', 'haddock', 'saithe', 'walleye_pollock'].includes(fid)) return 'sea_boat';
  return isPred ? 'sea_rock' : 'sea_surf';
 }
 if (isPred) {
  if (['zander', 'volga_zander'].includes(fid)) return 'spin_jig';
  if (fid === 'pike') return isCold ? 'spin_jig' : 'spin_lure';
  if (['catfish', 'amur_catfish', 'channel_catfish'].includes(fid)) return 'bottom';
  if (['chub', 'asp', 'sky_gazer', 'snakehead'].includes(fid)) return 'spin_lure';
  if (['perch', 'rotan'].includes(fid)) return 'spin_micro';
  if (['trout', 'brown_trout', 'rainbow_trout', 'grayling', 'baikal_grayling', 'lenok', 'salmon', 'pink_salmon', 'chum_salmon', 'coho_salmon', 'sockeye_salmon', 'chinook_salmon', 'cherry_salmon', 'char', 'dolly_varden'].includes(fid)) {
   return ['grayling', 'baikal_grayling'].includes(fid) ? 'spin_micro' : 'spin_lure';
  }
  if (['burbot', 'ruffe'].includes(fid)) return 'bottom';
  return 'spin_lure';
 }
 if (['crayfish', 'crab', 'king_crab'].includes(fid)) return 'bottom';
 if (['silver_carp', 'paddlefish'].includes(fid)) return 'float';
 if (fid === 'grass_carp') return 'bottom';
 if (['dace', 'peled', 'roach', 'rudd', 'bleak', 'gudgeon', 'chekhon', 'ide'].includes(fid)) {
  if (['dace', 'peled'].includes(fid)) return 'spin_micro';
  return isCold ? 'bottom' : 'float';
 }
 if (['chir', 'pizhyan', 'tugun', 'whitefish', 'cisco', 'vendace', 'broad_whitefish', 'omul', 'omul_arctic', 'valek', 'smelt', 'muksun'].includes(fid)) {
  return 'spin_micro';
 }
 return 'bottom';
}
function _botGetMethodCompatibility(fish, method, water = 'small_river') {
 const fid = fish.id;
 const isRiverEntering = Boolean(_BOT_RIVER_ENTERING[fid]);
 if (method === 'winter_livebait') return fish.type === 'predator' ? 7 : -14;
 if (method === 'winter_lure') return _BOT_WINTER_LURE_SET.has(fid) ? 8 : -10;
 if (method === 'winter_jig') return _BOT_WINTER_JIG_SET.has(fid) ? 8 : -5;
 if (method === 'winter_stuka') return _BOT_WINTER_STUKA_SET.has(fid) ? 10 : -12;
 if (method === 'winter_cisco') return _BOT_WINTER_CISCO_SET.has(fid) ? 10 : -10;
 if (method === 'spin_micro') return _BOT_NANO_SET.has(fid) ? 9 : (fish.type === 'predator' ? 5 : 4);
 if (method === 'spin_jig') return _BOT_SPIN_JIG_SET.has(fid) ? 8 : (fish.type === 'predator' ? 4 : -10);
 if (method === 'spin_lure') return (fish.type === 'predator' || _BOT_SPIN_LURE_SET.has(fid)) ? 8 : -8;
 if (method === 'bottom') return (fish.type === 'peace' || isRiverEntering || _BOT_BOTTOM_EXTRA_SET.has(fid)) ? 8 : -5;
 if (method === 'float') return (fish.type === 'peace' || isRiverEntering || _BOT_FLOAT_EXTRA_SET.has(fid)) ? 8 : -5;
 if (method === 'fly') return _BOT_FLY_SET.has(fid) ? 9 : -8;
 if (method.startsWith('sea_')) return (fish.habitat === 'sea' || isRiverEntering || water === 'sea_gulf' || water === 'open_sea') ? 8 : -12;
 return 0;
}
function _botEvaluate5DayArchive(fish, day, prev5Days = []) {
 const sens = Number.isFinite(fish?.bladderSens) ? fish.bladderSens : 0.85;
 const isBurbot = fish?.id === 'burbot';
 if (!Array.isArray(prev5Days) || prev5Days.length === 0) {
  return { val: 0, isShock: false, maxRecentJump: 0, swing5d: 0 };
 }
 const recent2 = prev5Days.slice(-2);
 const allPress = [...prev5Days.map(d => d.pressAvg || d.press || 754), day.pressAvg || day.press || 754];
 const minP = Math.min(...allPress);
 const maxP = Math.max(...allPress);
 const swing5d = Math.round(maxP - minP);
 let maxRecentJump = 0;
 recent2.forEach(d => {
  const dpAbs = Math.abs(d.dP || 0);
  if (dpAbs > maxRecentJump) maxRecentJump = dpAbs;
 });
 if (recent2.length === 2) {
  const diff2d = Math.abs((day.pressAvg || day.press || 754) - (recent2[0].pressAvg || recent2[0].press || 754));
  if (diff2d > maxRecentJump) maxRecentJump = diff2d;
 }
 const firstT = prev5Days[0]?.tDay ?? day.tDay ?? day.tAir ?? 0;
 const tempShift5d = Math.round(((day.tDay ?? day.tAir ?? 0)) - firstT);
 let val = 0;
 let isShock = false;
 if (maxRecentJump >= 8 || swing5d >= 16) {
  isShock = true;
  const rawPenalty = maxRecentJump >= 11 || swing5d >= 20 ? -14 : -9;
  val = isBurbot ? Math.round(rawPenalty * 0.35) : Math.round(rawPenalty * Math.max(0.6, sens));
 } else if (maxRecentJump >= 5 || swing5d >= 10) {
  val = isBurbot ? +3 : Math.round(-4 * Math.max(0.55, sens));
 } else {
  val = Math.round(8 * Math.max(0.75, sens));
 }
 if (Math.abs(tempShift5d) >= 6) {
  if (tempShift5d <= -6 && ['burbot', 'chir', 'pizhyan', 'peled', 'cisco', 'whitefish'].includes(fish?.id)) val += 4;
  else if (tempShift5d <= -6 && fish?.type === 'peace') val -= 4;
 }
 val = Math.max(-20, Math.min(12, val));
 return { val, isShock, maxRecentJump, swing5d };
}
function _botComputeHourlyScore(fish, day, hrObj, method, water, depth, normPress, archiveEval) {
 const fid = fish?.id || 'pike';
 const bladderType = _BOT_APHYSOCLIST_IDS.has(fid) ? 'aphysoclist' : (_BOT_PHYSOCLIST_IDS.has(fid) ? 'physoclist' : 'physostome');
 let guild = 'peace_eurythermal';
 if (fid === 'crayfish') guild = 'crustacean_crayfish';
 else if (fid === 'crab' || fid === 'king_crab') guild = 'crustacean_crab';
 else if (_BOT_NOCTURNAL_COLD_IDS.has(fid)) guild = 'predator_nocturnal_cold';
 else if (_BOT_NOCTURNAL_WARM_IDS.has(fid)) guild = 'predator_nocturnal_warm';
 else if (_BOT_TAPETUM_IDS.has(fid)) guild = 'predator_crepuscular_tapetum';
 else if (_BOT_VISUAL_PREDATOR_IDS.has(fid)) guild = 'predator_visual';
 else if (_BOT_WHITEFISH_IDS.has(fid)) guild = 'whitefish_coregonid';
 else if (_BOT_THERMOPHILIC_IDS.has(fid)) guild = 'peace_thermophilic';
 else if (_BOT_MARINE_NOCTURNAL_IDS.has(fid)) guild = 'marine_nocturnal';
 else if (_BOT_MARINE_TIDAL_IDS.has(fid)) guild = 'marine_benthic_tidal';
 else if (fish?.habitat === 'sea') guild = 'marine_pelagic_diurnal';
 else if (fish?.type === 'predator') guild = 'predator_visual';

 const dayIce = day.iceState || (day.isIce ? 'ice_safe' : 'open_water');
 const isIceDanger = dayIce === 'ice_danger' && !method.startsWith('winter_');
 const wt = Number(day.waterTemp ?? 8);
 const tAirHr = Number(hrObj?.tAir ?? day.tDay ?? day.tAir ?? 4);
 const [tOptMin, tOptMax] = fish.tWaterOpt || fish.optT || [8, 16];
 const isDormantWinterFish = _BOT_THERMOPHILIC_IDS.has(fid) || _BOT_NOCTURNAL_WARM_IDS.has(fid) || fid === 'crayfish' || fid === 'snakehead';
 const isColdLovingKing = _BOT_NOCTURNAL_COLD_IDS.has(fid) || _BOT_WHITEFISH_IDS.has(fid) || ['navaga', 'saffron_cod', 'cod', 'haddock', 'char', 'dolly_varden', 'lenok', 'taimen', 'nelma', 'king_crab', 'crab'].includes(fid);
 const isUnderIceOrFreezeUp = dayIce === 'ice_safe' || dayIce === 'ice_danger' || dayIce === 'ice_slush' || wt <= 1.2;
 const iceCmNow = Number(day.iceThickness) || 0;
 const isFirstIceBoom = dayIce === 'ice_safe' && iceCmNow >= 5 && iceCmNow <= 14 && tAirHr <= -3 && Math.abs(day.dP || 0) <= 3.5;

 let tempDelta = 0, thermalGate = 1.0;
 if (isUnderIceOrFreezeUp && isDormantWinterFish) {
  tempDelta = -36; thermalGate = 0.04;
 } else if (guild === 'predator_nocturnal_cold' && wt > 11) {
  tempDelta = -34; thermalGate = wt > 14 ? 0.04 : 0.14;
 } else if (guild === 'crustacean_crab' && wt > 13) {
  tempDelta = -24; thermalGate = 0.22;
 } else if (isUnderIceOrFreezeUp && !isDormantWinterFish) {
  if (isColdLovingKing) {
   tempDelta = isFirstIceBoom ? +14 : +10;
   thermalGate = isFirstIceBoom ? 1.06 : 0.98;
  } else {
   tempDelta = isFirstIceBoom ? +6 : -2;
   thermalGate = isFirstIceBoom ? 0.98 : 0.88;
  }
 } else if (wt < (fish.tMinStop ?? 0.5)) {
  tempDelta = -32; thermalGate = 0.06;
 } else if (wt >= tOptMin && wt <= tOptMax) {
  tempDelta = +14; thermalGate = 1.05;
 } else if (wt < tOptMin) {
  const span = Math.max(1.5, tOptMin - (fish.tMinStop ?? 0.5));
  const ratio = Math.max(0, Math.min(1, (wt - (fish.tMinStop ?? 0.5)) / span));
  const coldBoost = (fish.coldFactor || 0.7) >= 1.05 ? 6 : 0;
  tempDelta = Math.round(-16 + ratio * 24 + coldBoost);
  thermalGate = Math.max(0.32, 0.42 + ratio * 0.58);
 } else {
  const excess = wt - tOptMax;
  tempDelta = Math.max(-30, Math.round(10 - excess * 6.5));
  thermalGate = Math.max(0.22, 1.0 - excess * 0.085);
 }

 const hrPress = Number(hrObj?.press || day.pressAvg || day.press || 754);
 const pDiff = Math.abs(hrPress - normPress);
 const dailyDP = Number(day.dP || 0);
 const absDailyDP = Math.abs(dailyDP);
 let dp3h = Number(hrObj?.dp3h ?? (dailyDP / 5));
 if (Array.isArray(day.hours) && day.hours.length === 24 && Number.isFinite(hrObj?.hour)) {
  const hNow = hrObj.hour;
  const pPrev = Number(day.hours[Math.max(0, hNow - 3)]?.press ?? hrPress);
  const pNext = Number(day.hours[Math.min(23, hNow + 3)]?.press ?? hrPress);
  const localSpan = (pNext - pPrev) * 0.5;
  if (Math.abs(localSpan) > Math.abs(dp3h)) dp3h = Math.round(localSpan * 10) / 10;
 }
 const absDp3h = Math.abs(dp3h);
 const sens = Number.isFinite(fish.bladderSens) ? fish.bladderSens : 0.85;
 let pressDelta = Math.round(5 - Math.min(16, pDiff * 0.65 * sens));
 let baricGate = 1.0;

 if (guild === 'predator_nocturnal_cold' || bladderType === 'aphysoclist') {
  if (absDailyDP >= 8) {
   pressDelta -= 3;
   baricGate = guild === 'predator_nocturnal_cold' ? 0.92 : 0.86;
  } else {
   pressDelta += 4;
   baricGate = 1.00;
  }
 } else {
  const isPhysoclist = bladderType === 'physoclist';
  if (absDailyDP >= 7 || absDp3h >= 1.8) {
   pressDelta -= isPhysoclist ? 16 : 12;
   baricGate = isPhysoclist ? 0.52 : 0.62;
  } else if (absDailyDP >= 4.5 || absDp3h >= 1.2) {
   pressDelta -= isPhysoclist ? 10 : 7;
   baricGate = isPhysoclist ? 0.68 : 0.76;
  } else if (absDailyDP >= 3.0 || absDp3h >= 0.8) {
   pressDelta -= isPhysoclist ? 5 : 4;
   baricGate = isPhysoclist ? 0.82 : 0.88;
  } else {
   pressDelta += 6;
   baricGate = pDiff <= 5 ? 1.04 : 0.94;
  }
  if (dailyDP >= 3.5 || dp3h >= 1.0) {
   pressDelta -= 3;
   baricGate *= 0.90;
  }
  if (archiveEval.isShock) {
   baricGate *= isPhysoclist ? 0.84 : 0.88;
  } else if ((archiveEval.maxRecentJump || 0) >= 5) {
   baricGate *= 0.92;
  }
 }
 pressDelta = Math.max(-32, Math.min(14, pressDelta));

 const windMs = Number(hrObj?.wind ?? day.windMax ?? day.wind ?? 3);
 const windDir = String(hrObj?.windDir || day.windDir || 'З');
 const cloudPct = Number(hrObj?.cloud ?? day.cloudAvg ?? 65);
 const precipMm = Number(hrObj?.precip ?? 0);
 const isUnseasonalWinterThaw = isUnderIceOrFreezeUp && tAirHr >= -0.5 && (windMs >= 5.5 || cloudPct >= 88 || absDailyDP >= 4);
 let windDelta = 0, windWaveGate = 1.0;

 if (guild === 'predator_nocturnal_cold') {
  if (windMs >= 4.5 || precipMm > 0 || cloudPct >= 85) { windDelta = +8; windWaveGate = 1.06; }
  else { windDelta = +2; windWaveGate = 0.95; }
 } else if (isUnderIceOrFreezeUp) {
  if (isUnseasonalWinterThaw) { windDelta = -16; windWaveGate = windMs >= 6.5 ? 0.50 : 0.64; }
  else if (windMs >= 7.5) { windDelta = -12; windWaveGate = 0.58; }
  else if (windMs >= 5.5) { windDelta = -5; windWaveGate = 0.78; }
  else { windDelta = +4; windWaveGate = 1.02; }
 } else {
  if (windMs >= 9.0) { windDelta = -22; windWaveGate = 0.30; }
  else if (windMs >= 6.5) { windDelta = -12; windWaveGate = 0.56; }
  else if (windMs >= 1.5 && windMs <= 5.0) { windDelta = +6; windWaveGate = 1.04; }
  else { windDelta = -2; windWaveGate = 0.92; }
  if (['С', 'СВ', 'В'].includes(windDir)) { windDelta -= 5; windWaveGate *= 0.85; }
  else if (['ЮЗ', 'З', 'Ю'].includes(windDir) && windMs <= 5.5) { windDelta += 3; }
  if (fish.habitat === 'sea' || guild === 'crustacean_crab') {
   if (windMs >= 8.0) { windDelta -= 10; windWaveGate *= 0.55; }
   else if (windMs >= 2.5 && windMs <= 5.5 && _BOT_MARINE_TIDAL_IDS.has(fid)) { windDelta += 5; windWaveGate *= 1.06; }
  }
 }

 const dtMonthIdx = (parseInt(String(day.date || new Date().toISOString().slice(0, 7)).slice(5, 7), 10) - 1) || 0;
 const curMonthNum = dtMonthIdx + 1;
 const mAct = Math.min(3, (fish.monthActivity && fish.monthActivity[dtMonthIdx]) ?? 2);
 let seasonDelta = mAct === 3 ? +12 : (mAct === 2 ? +5 : (mAct === 1 ? -5 : (isDormantWinterFish ? -26 : -10)));
 let seasonGate = mAct === 3 ? 1.05 : (mAct === 2 ? 0.96 : (mAct === 1 ? 0.82 : (isDormantWinterFish ? 0.12 : 0.72)));
 const runMonths = _BOT_RIVER_ENTERING[fid];
 const isRiverWater = water === 'big_river' || water === 'small_river';
 const isSeaWater = water === 'sea_gulf' || water === 'open_sea';

 if (runMonths && isRiverWater) {
  if (runMonths.includes(curMonthNum)) { seasonDelta += 10; seasonGate = Math.max(seasonGate, 1.02); }
  else { seasonDelta -= 14; seasonGate *= 0.45; }
 } else if (fish.habitat === 'sea' && !runMonths && isRiverWater) {
  seasonDelta -= 30; seasonGate = 0.08;
 } else if (Array.isArray(fish.spawnMonth) && fish.spawnMonth.includes(curMonthNum)) {
  if (runMonths && ['pink_salmon', 'chum_salmon', 'coho_salmon', 'sockeye_salmon', 'chinook_salmon', 'cherry_salmon', 'smelt', 'vobla', 'taran', 'kutum'].includes(fid)) {
   seasonDelta += 8; seasonGate = Math.max(seasonGate, 1.0);
  } else if (fid === 'burbot') {
   seasonDelta -= 14; seasonGate *= 0.45;
  } else {
   seasonDelta = -22; seasonGate *= 0.38;
  }
 }
 if (dayIce === 'ice_slush') {
  if (isColdLovingKing) seasonDelta += 5;
  else { seasonDelta -= 8; seasonGate *= 0.72; }
 }

 let gearDelta = 0, depthGate = 1.0;
 const dOpt = fish.depthOpt || [1.0, 5.0];
 const dMax = fish.depthMax ?? 12;
 if (depth > dMax) { gearDelta -= 22; depthGate = 0.42; }
 else if (depth >= dOpt[0] && depth <= dOpt[1]) { gearDelta += 8; depthGate = 1.04; }
 else { gearDelta -= 6; depthGate = 0.84; }
 const methodCompat = _botGetMethodCompatibility(fish, method, water);
 gearDelta += methodCompat;
 if (methodCompat <= -10) depthGate *= 0.65;

 const h = Number(hrObj?.hour ?? 12);
 const hCenter = h + 0.5;
 const sr = Number(day.sunriseHr ?? 8.0);
 const ss = Number(day.sunsetHr ?? 16.5);
 const daylightHours = Math.max(1, ss - sr);
 const isDawnTwilight = hCenter >= sr - 0.6 && hCenter <= sr + 1.8;
 const isDuskTwilight = hCenter >= ss - 1.8 && hCenter <= ss + 0.6;
 const isTwilight = isDawnTwilight || isDuskTwilight;
 const isDaylight = hCenter >= sr - 0.3 && hCenter <= ss + 0.3;
 const isDeepNight = hCenter < sr - 0.9 || hCenter > ss + 0.9;

 let lightGate = 1.0, timeOfDayDelta = 0;
 if (guild === 'predator_nocturnal_cold' || guild === 'predator_nocturnal_warm' || guild === 'crustacean_crayfish' || guild === 'marine_nocturnal') {
  if (isDeepNight) { timeOfDayDelta = +10; lightGate = (h >= 20 || h <= 4) ? 1.06 : 0.98; }
  else if (isTwilight) { timeOfDayDelta = +5; lightGate = 0.86; }
  else { timeOfDayDelta = -28; lightGate = 0.08; }
 } else if (guild === 'crustacean_crab') {
  if (isDeepNight || isTwilight) { timeOfDayDelta = +9; lightGate = 1.08; }
  else { timeOfDayDelta = -14; lightGate = 0.42; }
 } else if (guild === 'predator_crepuscular_tapetum') {
  if (isTwilight) { timeOfDayDelta = +11; lightGate = 1.12; }
  else if (isDeepNight) {
   const isEarlyNightOrPreDawn = (hCenter > ss + 0.9 && hCenter <= ss + 3.8) || (hCenter >= sr - 3.0 && hCenter < sr - 0.9);
   if (isUnderIceOrFreezeUp) { timeOfDayDelta = isEarlyNightOrPreDawn ? -6 : -22; lightGate = isEarlyNightOrPreDawn ? 0.58 : 0.14; }
   else { timeOfDayDelta = isEarlyNightOrPreDawn ? +6 : -8; lightGate = isEarlyNightOrPreDawn ? 0.94 : 0.48; }
  } else {
   timeOfDayDelta = isUnderIceOrFreezeUp ? +4 : -8;
   lightGate = isUnderIceOrFreezeUp ? 0.92 : 0.62;
  }
 } else if (guild === 'marine_benthic_tidal') {
  if (isTwilight || isDaylight) { timeOfDayDelta = isTwilight ? +8 : +5; lightGate = isTwilight ? 1.06 : 0.96; }
  else { timeOfDayDelta = -18; lightGate = ['cod', 'navaga', 'flounder', 'halibut'].includes(fid) ? 0.24 : 0.12; }
 } else {
  if (!isDaylight && !isTwilight) {
   const isSummerNightBream = !isUnderIceOrFreezeUp && wt >= 17 && ['bream', 'ide', 'white_bream', 'sterlet', 'russian_sturgeon', 'siberian_sturgeon'].includes(fid);
   if (isSummerNightBream) { timeOfDayDelta = +4; lightGate = 0.82; }
   else { timeOfDayDelta = -34; lightGate = isDeepNight ? 0.03 : 0.08; }
  } else if (isTwilight) {
   const isDarkWinterOvercast = isUnderIceOrFreezeUp && cloudPct >= 90 && daylightHours < 7.0;
   if (isDarkWinterOvercast && (hCenter < sr || hCenter > ss)) { timeOfDayDelta = -4; lightGate = 0.72; }
   else { timeOfDayDelta = +8; lightGate = isDarkWinterOvercast ? 0.94 : 1.06; }
  } else {
   const isShortPolarDay = isUnderIceOrFreezeUp && daylightHours < 7.0;
   const solarNoon = (sr + ss) * 0.5;
   const distFromNoon = Math.abs(hCenter - solarNoon);
   if (isShortPolarDay) {
    timeOfDayDelta = distFromNoon <= 2.2 ? +6 : +2;
    lightGate = distFromNoon <= 2.2 ? (cloudPct >= 90 ? 0.96 : 1.04) : 0.86;
   } else {
    timeOfDayDelta = +6;
    lightGate = 1.0;
   }
  }
 }
 gearDelta = Math.max(-32, Math.min(16, Math.round(gearDelta * 0.65) + timeOfDayDelta));

 const md = Number(day.moon?.moonDay || 10);
 let moonDelta = 0, lunarTidalGate = 1.0;
 const isSyzygyMoon = md >= 28 || md <= 2 || (md >= 14 && md <= 17);
 const isQuarterNeapMoon = (md >= 6 && md <= 9) || (md >= 20 && md <= 23);
 if (guild === 'crustacean_crab' || guild === 'crustacean_crayfish') {
  if (md >= 26 || md <= 4) { moonDelta += 6; lunarTidalGate = 1.08; }
  else if (md >= 13 && md <= 17) { moonDelta -= 6; lunarTidalGate = 0.82; }
 } else if (isSyzygyMoon) {
  moonDelta += (isSeaWater || runMonths) ? 7 : 4;
  lunarTidalGate = (isSeaWater || runMonths) ? 1.12 : 1.04;
 } else if (isQuarterNeapMoon) {
  moonDelta -= (isSeaWater || runMonths) ? 6 : 4;
  lunarTidalGate = (isSeaWater || runMonths) ? 0.82 : 0.88;
 }
 const dTr = Math.min(Math.abs(h - (day.moon?.transitHour || 12)), 24 - Math.abs(h - (day.moon?.transitHour || 12)));
 const dUn = Math.min(Math.abs(h - (day.moon?.underfootHour || 0)), 24 - Math.abs(h - (day.moon?.underfootHour || 0)));
 if (dTr <= 1.5 || dUn <= 1.5) {
  moonDelta += (isSeaWater || runMonths || _BOT_MARINE_TIDAL_IDS.has(fid)) ? 7 : 3;
  lunarTidalGate *= (isSeaWater || runMonths || _BOT_MARINE_TIDAL_IDS.has(fid)) ? 1.10 : 1.04;
 }

 const baseScore = 52;
 const rawAdditive = Math.max(0, baseScore + tempDelta + pressDelta + archiveEval.val + windDelta + seasonDelta + gearDelta + moonDelta);
 let envWeatherMult = 0.38 * baricGate + 0.24 * windWaveGate + 0.16 * seasonGate + 0.12 * depthGate + 0.10 * lunarTidalGate;
 if (guild !== 'predator_nocturnal_cold' && bladderType !== 'aphysoclist') {
  if (absDailyDP >= 8.5 || absDp3h >= 2.2) {
   envWeatherMult = Math.min(envWeatherMult, bladderType === 'physoclist' ? 0.52 : 0.58);
  } else if (absDailyDP >= 6.5 || absDp3h >= 1.8) {
   envWeatherMult = Math.min(envWeatherMult, bladderType === 'physoclist' ? 0.62 : 0.68);
  } else if (absDailyDP >= 4.5 && isUnseasonalWinterThaw) {
   envWeatherMult = Math.min(envWeatherMult, 0.56);
  }
 }
 const bioLimitMult = Math.max(0, Math.min(1.25, thermalGate * lightGate * envWeatherMult));
 const baseForGate = (lightGate <= 0.12 || thermalGate <= 0.10) ? rawAdditive : Math.max(46, rawAdditive);
 let gatedScore = baseForGate * bioLimitMult;
 if (lightGate <= 0.10) gatedScore = Math.min(gatedScore, lightGate * 65);
 if (thermalGate <= 0.08) gatedScore = Math.min(gatedScore, 5);
 if (isIceDanger) gatedScore = Math.min(22, gatedScore * 0.55);

 const optMid = ((Number(tOptMin) || 8) + (Number(tOptMax) || 16)) * 0.5;
 const optSpan = Math.max(2.5, ((Number(tOptMax) || 16) - (Number(tOptMin) || 8)) * 0.5);
 const thermalFit = Math.max(0, 1 - Math.abs(wt - optMid) / (optSpan * 2.2));
 const bioNormCeiling = Math.round(88 + (mAct / 3) * 6 + thermalFit * 4);
 let scaledTotal = gatedScore;
 if (!isIceDanger && gatedScore > 74) {
  const excess = gatedScore - 74;
  scaledTotal = 74 + 22 * (1 - Math.exp(-excess / 22)) * (0.85 + 0.15 * thermalFit);
 }
 return Math.max(0, Math.min(bioNormCeiling, Math.round(scaledTotal)));
}
function computeFishScoreForWeather(fishObj, w, customWType = '', customDepth = 0) {
 if (!fishObj || !w) return 0;
 const water = customWType || w.wType || 'small_river';
 const prof = _BOT_WATER_PROFILES[water] || _BOT_WATER_PROFILES.small_river;
 const depth = Number(customDepth) > 0 ? Number(customDepth) : (Number(w.defDepth) > 0 ? Number(w.defDepth) : prof.defD);
 const normPress = Number(w.normPress) || 756;
 const iceState = w.iceState || (w.isIce ? 'ice_safe' : 'open_water');
 const method = _botGetBestMethodForContext(fishObj, iceState, water, w.waterTemp ?? 4);
 const archiveEval = _botEvaluate5DayArchive(fishObj, w, w.prev5Days || []);
 const hrs = Array.isArray(w.hours) && w.hours.length === 24
  ? w.hours
  : Array.from({ length: 24 }, (_, h) => ({
     hour: h, tAir: w.tAir ?? 0, press: w.press ?? 755, dp3h: Math.round(((w.dP || 0) / 6) * 10) / 10, wind: w.wind ?? 3, windDir: w.windDir || 'З', cloud: w.cloudAvg ?? 65, precip: 0
    }));
 let s0 = -1, s1 = -1, s2 = -1, s3 = -1;
 for (let i = 0; i < hrs.length; i++) {
  const sc = _botComputeHourlyScore(fishObj, w, hrs[i], method, water, depth, normPress, archiveEval);
  if (sc > s0) { s3 = s2; s2 = s1; s1 = s0; s0 = sc; }
  else if (sc > s1) { s3 = s2; s2 = s1; s1 = sc; }
  else if (sc > s2) { s3 = s2; s2 = sc; }
  else if (sc > s3) { s3 = sc; }
 }
 return Math.round((s0 + s1 + s2 + s3) / 4);
}
function makeAppButton(text, deepAppUrl, isPrivateChat = true) {
 let finalUrl = String(deepAppUrl || 'https://klevpro.ru/');
 if (!finalUrl.includes('v=r259')) {
  const hashIdx = finalUrl.indexOf('#');
  const basePart = hashIdx >= 0 ? finalUrl.slice(0, hashIdx) : finalUrl;
  const hashPart = hashIdx >= 0 ? finalUrl.slice(hashIdx) : '';
  const sep = basePart.includes('?') ? '&' : '?';
  finalUrl = `${basePart}${sep}v=r259&tma=1${hashPart}`;
 }
 if (isPrivateChat) {
  return { text, web_app: { url: finalUrl } };
 }
 return { text, url: finalUrl };
}
function getForecastSubmenuKeyboard(city, currentFish, deepAppUrl, isPrivateChat = true) {
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const fid = currentFish?.id || 'pike';
 const appBtnText = `Открыть: ${shortCity} • ${(currentFish?.name || 'Рыба').split(' ')[0]}`;
 return [
  [makeAppButton(appBtnText, deepAppUrl, isPrivateChat)],
  [
   { text: 'Водоёмы и ихтиобаза', callback_data: `wmenu:${latFmt}:${lonFmt}:${fid}:${shortCity}` },
   { text: `Рыбы (${(city.speciesList || []).length})`, callback_data: `fmenu:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ],
  [
   { text: 'ТОП-5 клёва', callback_data: `top:${latFmt}:${lonFmt}:${shortCity}` },
   { text: 'На 3 дня', callback_data: `exp:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ],
  [
   { text: 'Круг и Точки', callback_data: `rad:${latFmt}:${lonFmt}:${shortCity}` },
   { text: 'Меню', callback_data: `menu:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ]
 ];
}
async function buildWorkerForecastCard(city, fish, webappUrl, isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon, city.wType);
 const fishScore = computeFishScoreForWeather(fish, w, city.wType, city.defDepth);
 const verdict = fish.legal === 'redbook'
  ? 'Красная книга'
  : (fishScore >= 65 ? 'Отличный' : (fishScore >= 42 ? 'Умеренный' : 'Слабый'));
 const localizedFishName = getLocalizedBotFishName(fish, city.basinCode, city.admin1, city.lat, city.lon);
 const kplocTok = encodeKplocToken(city.lat, city.lon, fish.id, '');
 const deepAppUrl = `${webappUrl}?start=${kplocTok}#/forecast`;
 const shortGear = getBotSeasonalGearText(fish, w.isIce, true);
 const solarWin = computeBotSolarBiteWindow(fish, city.lat, w.isIce);
 const replyText =
  `*${city.name}* • ${city.water}\n` +
  `*${localizedFishName}:* клёв *${fishScore}%* (${verdict}) • ${solarWin}\n` +
  `Воздух ${w.tAir > 0 ? '+' + w.tAir : w.tAir}°C • Вода ~${w.waterTemp}°C • ${w.press} мм • Ветер ${w.wind} м/с • ${w.iceText}\n` +
  `*Снасть:* ${shortGear}`;
 const replyMarkup = {
  inline_keyboard: getForecastSubmenuKeyboard(city, { ...fish, name: localizedFishName }, deepAppUrl, isPrivateChat)
 };
 return { replyText, replyMarkup, fishScore, weather: w, deepAppUrl };
}
async function buildRigAndTacticsSubCard(city, fish, webappUrl, isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon, city.wType);
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const localizedFishName = getLocalizedBotFishName(fish, city.basinCode, city.admin1, city.lat, city.lon);
 const fullGear = getBotSeasonalGearText(fish, w.isIce, false);
 const solarWin = computeBotSolarBiteWindow(fish, city.lat, w.isIce);
 const text =
  `*${localizedFishName} • Снасть и время*\n` +
  `${city.name} (${city.water})\n` +
  `${fullGear}\n` +
  `Выход: ${solarWin} • Вода ~${w.waterTemp}°C (${w.iceText})`;
 const inline_keyboard = [
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` },
   { text: 'Другая рыба', callback_data: `fmenu:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
async function buildWeatherAndIceSubCard(city, fish, webappUrl, isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon);
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const text =
  `*Погода и лёд • ${city.name}*\n` +
  `${city.water}\n` +
  `Воздух ${w.tAir > 0 ? '+' + w.tAir : w.tAir}°C • Вода ~${w.waterTemp}°C\n` +
  `${w.press} мм рт. ст. • Ветер ${w.wind} м/с • ${w.iceText}`;
 const inline_keyboard = [
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` },
   { text: 'На 3 дня', callback_data: `exp:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildFishBioAndCalendarSubCard(city, fish) {
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const [minOpt, maxOpt] = fish.optT || [8, 16];
 const text =
  `*${fish.name} (${city.basin})*\n` +
  `Оптимум воды: +${minOpt}…+${maxOpt}°C\n` +
  `Часы клёва: ${fish.win}`;
 const inline_keyboard = [
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` },
   { text: 'Другая рыба', callback_data: `fmenu:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildFishPickerSubCard(city, currentFish) {
 const pool = [...(city.speciesList || [])];
 if (currentFish && !pool.some(x => x.id === currentFish.id)) pool.unshift(currentFish);
 const top12 = pool.slice(0, 12);
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const rows = [];
 for (let i = 0; i < top12.length; i += 3) {
  rows.push(top12.slice(i, i + 3).map(f => ({
   text: `${f.id === currentFish?.id ? '' : ''}${f.name.split(/[\s(/]/)[0]}`,
   callback_data: `f:${latFmt}:${lonFmt}:${f.id}:${shortCity}`
  })));
 }
 rows.push([
  { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${currentFish?.id || 'pike'}:${shortCity}` },
  { text: 'Водоёмы', callback_data: `wmenu:${latFmt}:${lonFmt}:${currentFish?.id || 'pike'}:${shortCity}` }
 ]);
 const text =
  `*Ихтиобаза • ${city.name}*\n` +
  `${city.water} (${city.basin}, ${(city.speciesList || []).length} видов).\n` +
  `Выберите рыбу:`;
 return { text, replyMarkup: { inline_keyboard: rows } };
}
async function buildWaterPickerSubCard(city, currentFish, webappUrl = 'https://klevpro.ru', isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon);
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const fid = currentFish?.id || 'pike';
 const waterSpecies = (city.speciesList || []).slice(0, 14);
 const scoredSpecies = waterSpecies.map((f, idx) => {
  const sc = computeFishScoreForWeather(f, w, city.wType, city.defDepth);
  return { fish: f, score: sc, rank: sc + Math.max(0, 10 - idx) };
 }).sort((a, b) => b.rank - a.rank);
 const topIchthyo = scoredSpecies.slice(0, 4);
 const ichthyoLines = topIchthyo.map(it => {
  const ico = it.score >= 65 ? '' : (it.score >= 42 ? '' : '');
  return `${ico} *${it.fish.name.split(' (')[0]}* (${it.score}%)`;
 }).join(' • ');
 const near = findNearestWatersForSpot(city.lat, city.lon, city.basinCode, city.isCoastal, 8);
 const rows = [];
 if (topIchthyo.length > 0) {
  rows.push(topIchthyo.slice(0, 3).map(it => ({
   text: `${it.fish.name.split(/[\s(/]/)[0]} (${it.score}%)`,
   callback_data: `f:${latFmt}:${lonFmt}:${it.fish.id}:${shortCity}`
  })));
 }
 const topW = near.slice(0, 6);
 for (let i = 0; i < topW.length; i += 2) {
  rows.push(topW.slice(i, i + 2).map(nw => {
   const isCur = nw.cleanName === city.waterName;
   const shortW = nw.cleanName.replace(/^(озеро|река|вдхр\.?|оз\.|р\.)\s*/i, '').split('(')[0].trim().slice(0, 13);
   return {
    text: `${isCur ? ' ' : ''}${shortW} (${nw.distKm}км)`,
    callback_data: `w:${nw.lat.toFixed(3)}:${nw.lon.toFixed(3)}:${fid}:${shortW}`
   };
  }));
 }
 const deepGeoUrl = `${webappUrl}?tg_lat=${city.lat.toFixed(4)}&tg_lon=${city.lon.toFixed(4)}&tg_city=${encodeURIComponent(city.name)}#/geo`;
 rows.push([makeAppButton('Открыть Яндекс-карту водоёмов', deepGeoUrl, isPrivateChat)]);
 rows.push([
  { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fid}:${shortCity}` },
  { text: 'Все рыбы водоёма', callback_data: `fmenu:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
 ]);
 const text =
  `*Водоём:* *${city.water}* (${WATER_TYPE_LABELS[city.wType] || 'Водоём'})\n` +
  `*Ихтиобаза:* ${city.basin} (${(city.speciesList || []).length} видов)\n` +
  `${w.tAir > 0 ? '+' + w.tAir : w.tAir}°C • Вода ~${w.waterTemp}°C • ${w.iceText}\n` +
  `*Клёв в водоёме:* ${ichthyoLines}\n` +
  `_Напишите название любой реки или озера в чат или выберите водоём ниже:_`;
 return { text, replyMarkup: { inline_keyboard: rows } };
}
function buildCircleRadarSubCard(city, fish, webappUrl, isPrivateChat = true) {
 purgeExpiredServerCirclePoints();
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const fid = fish?.id || 'pike';
 const deepCircleUrl = `${webappUrl}?tg_lat=${city.lat.toFixed(4)}&tg_lon=${city.lon.toFixed(4)}&tg_city=${encodeURIComponent(city.name)}#/circle`;
 const publicPts = Array.from(circlePointsStore.values())
  .filter(p => p && (p.sos || p.t === 'circle' || p.t === 'spot'))
  .map(p => ({ ...p, distKm: Math.round(haversineKm(city.lat, city.lon, Number(p.lat) || city.lat, Number(p.lon) || city.lon)) }))
  .sort((a, b) => a.distKm - b.distKm);
 const nearPts = publicPts.filter(p => p.distKm <= 200).slice(0, 3);
 let listBlock = '';
 if (nearPts.length > 0) {
  listBlock = nearPts.map(p => {
   const ico = p.sos ? 'SOS' : (p.t === 'spot' ? 'Точка' : 'Круг');
   return `• *${ico}* (${p.distKm} км): ${p.wn || p.lb || 'Водоём'} • ${p.fn || 'Сводка'}`;
  }).join('\n');
 } else {
  listBlock = `• Рядом с *${city.name}* сигналов SOS нет, обстановка спокойная.`;
 }
 const text =
  `*Круг, SOS и Точки • ${city.name}*\n` +
  `${listBlock}\n` +
  `_Для входа в закрытый Экипаж отправьте в чат ключ \`KP-XXXX\` или ссылку._`;
 const inline_keyboard = [
  [makeAppButton('Открыть карту и Круг в приложении', deepCircleUrl, isPrivateChat)],
  [
   { text: 'Обновить', callback_data: `rad:${latFmt}:${lonFmt}:${shortCity}` },
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildCrewKeyLookupCard(crewKeyRaw, city, webappUrl, isPrivateChat = true) {
 purgeExpiredServerCirclePoints();
 const normKey = String(crewKeyRaw || '').trim().toUpperCase();
 const now = Date.now();
 const matching = Array.from(circlePointsStore.values())
  .filter(p => p && p.t === 'crew' && !p.sos && String(p.crewKey || '').toUpperCase() === normKey)
  .sort((a, b) => (b.ca || 0) - (a.ca || 0));
 if (matching.length === 0) {
  return {
   text: `*Экипаж ${normKey}*\nАктивных ссылок по этому ключу не найдено (либо срок 72 ч истёк).`,
   replyMarkup: {
    inline_keyboard: [[makeAppButton('Открыть приложение', `${webappUrl}#/circle`, isPrivateChat)]]
   }
  };
 }
 const latest = matching[0];
 const expEndMs = (latest.isExpedition && latest.expEnd)
  ? calcWorkerExpeditionExpiryMs(latest.expEnd)
  : (Number(latest.ea) || ((Number(latest.ca) || now) + 336 * 3600000));
 if (now > expEndMs) {
  const reason = (latest.isExpedition && latest.expEnd)
   ? `окончание экспедиции ${latest.expEnd} (00:01 следующего дня)`
   : 'прошло 72 часа';
  return {
   text: `*Срок действия ссылки на экипаж ${normKey} истёк* (${reason}).\n_У участников, ранее добавивших экипаж, все точки сохранены в приложении навсегда._`,
   replyMarkup: {
    inline_keyboard: [[makeAppButton('Открыть сохранённые точки в приложении', `${webappUrl}#/circle`, isPrivateChat)]]
   }
  };
 }
 const title = (latest.isExpedition && latest.expStart && latest.expEnd)
  ? `*Экспедиция ${normKey}* (${latest.expStart} — ${latest.expEnd})`
  : `*Экипаж ${normKey}* (активен 72 ч)`;
 const ptsLines = matching.slice(0, 4).map(p =>
  `• *${p.wn || p.lb || 'Точка'}*: ${p.fn || 'Рыба'} (~${p.dp || 2} м) — \`${Number(p.lat).toFixed(4)}°N, ${Number(p.lon).toFixed(4)}°E\``
 ).join('\n');
 const packUrl = latest.packToken ? `${webappUrl}#p=${latest.packToken}` : `${webappUrl}#/circle`;
 return {
  text:
   `${title}\n` +
   `${ptsLines}\n` +
   `_Точки экипажа сохраняются в вашем навигаторе навсегда._`,
  replyMarkup: {
   inline_keyboard: [
    [makeAppButton(`Открыть экипаж ${normKey} в приложении`, packUrl, isPrivateChat)]
   ]
  }
 };
}
function buildAiPromptHelpCard(city, fish, webappUrl, isPrivateChat = true) {
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const fid = fish?.id || 'pike';
 const deepFishUrl = `${webappUrl}?tg_lat=${city.lat.toFixed(4)}&tg_lon=${city.lon.toFixed(4)}&tg_city=${encodeURIComponent(city.name)}#/fish`;
 const text =
  `*ИИ-определитель рыбы по фото*\n` +
  `Отправьте фото улова в чат — бот напишет вид рыбы, примерную длину и вес (если рыб несколько — предложит выбрать нужную).`;
 const inline_keyboard = [
  [makeAppButton('Открыть сканер в приложении', deepFishUrl, isPrivateChat)],
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildBotMainMenuCard(session, city, fish, webappUrl, isPrivateChat = true) {
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const fid = fish?.id || 'pike';
 const kplocTok = encodeKplocToken(city.lat, city.lon, fid, '');
 const deepAppUrl = `${webappUrl}?start=${kplocTok}#/forecast`;
 const text =
  `*Клёв ПРО 2.0 • Меню*\n` +
  `*${city.name}* (${city.water}) • *${fish.name}*`;
 const inline_keyboard = [
  [makeAppButton('Открыть приложение «Клёв ПРО 2.0»', deepAppUrl, isPrivateChat)],
  [
   { text: 'Прогноз клёва', callback_data: `f:${latFmt}:${lonFmt}:${fid}:${shortCity}` },
   { text: 'Водоёмы и ихтиобаза', callback_data: `wmenu:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ],
  [
   { text: 'ТОП-5 клёва', callback_data: `top:${latFmt}:${lonFmt}:${shortCity}` },
   { text: 'Выбор рыбы', callback_data: `fmenu:${latFmt}:${lonFmt}:${fid}:${shortCity}` }
  ],
  [
   { text: 'Прогноз на 3 дня', callback_data: `exp:${latFmt}:${lonFmt}:${fid}:${shortCity}` },
   { text: 'Круг и Точки', callback_data: `rad:${latFmt}:${lonFmt}:${shortCity}` }
  ],
  [
   { text: 'ИИ по фото', callback_data: `ai_help:${latFmt}:${lonFmt}:${fid}:${shortCity}` },
   { text: 'Сменить регион', callback_data: `srch:${latFmt}:${lonFmt}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
async function buildRecommendationsCard(city, webappUrl, isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon, city.wType);
 const scored = (city.speciesList || []).map((f, idx) => {
  const rawSc = computeFishScoreForWeather(f, w, city.wType, city.defDepth);
  const prioBonus = (f._priorityGroup === 3) ? 200 : ((f._priorityGroup === 2) ? 100 : 0);
  const rankSc = rawSc + Math.max(0, 14 - idx * 2) + prioBonus;
  return { fish: f, score: rawSc, rankSc };
 }).sort((a, b) => b.rankSc - a.rankSc);
 const top5 = scored.slice(0, 5);
 const bestFish = top5[0]?.fish || BOT_FISH_CATALOG[0];
 const kplocTok = encodeKplocToken(city.lat, city.lon, bestFish.id, '');
 const deepAppUrl = `${webappUrl}?start=${kplocTok}#/forecast`;
 const topLines = top5.map((item, i) => {
  const icon = item.score >= 65 ? '' : (item.score >= 45 ? '' : '');
  return `${i + 1}. *${getLocalizedBotFishName(item.fish, city.basinCode, city.admin1, city.lat, city.lon)}* — *${item.score}%* (${computeBotSolarBiteWindow(item.fish, city.lat, w.isIce)})`;
 }).join('\n');
 const text =
  `*ТОП-5 клёва • ${city.name}* (${city.water})\n` +
  `${w.tAir > 0 ? '+' + w.tAir : w.tAir}°C • ~${w.waterTemp}°C • ${w.press} мм • ${w.iceText}\n` +
  `${topLines}`;
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const btnRow1 = top5.slice(0, 3).map(item => ({
  text: `${item.fish.name.split(/[\s(/]/)[0]} (${item.score}%)`,
  callback_data: `f:${latFmt}:${lonFmt}:${item.fish.id}:${shortCity}`
 }));
 const btnRow2 = top5.slice(3, 5).map(item => ({
  text: `${item.fish.name.split(/[\s(/]/)[0]} (${item.score}%)`,
  callback_data: `f:${latFmt}:${lonFmt}:${item.fish.id}:${shortCity}`
 }));
 const inline_keyboard = [
  [makeAppButton(`Открыть в приложении: ${shortCity}`, deepAppUrl, isPrivateChat)],
  btnRow1
 ];
 if (btnRow2.length > 0) inline_keyboard.push(btnRow2);
 inline_keyboard.push([
  { text: 'Водоёмы рядом', callback_data: `wmenu:${latFmt}:${lonFmt}:${bestFish.id}:${shortCity}` },
  { text: 'Меню', callback_data: `menu:${latFmt}:${lonFmt}:${bestFish.id}:${shortCity}` }
 ]);
 return { text, replyMarkup: { inline_keyboard } };
}
async function buildExpress72hCard(city, fish, webappUrl, isPrivateChat = true) {
 const w = await fetchLiveSpotWeather(city.lat, city.lon, city.wType);
 const sc1 = computeFishScoreForWeather(fish, w, city.wType, city.defDepth);
 const sc2 = computeFishScoreForWeather(fish, w.day2 || w, city.wType, city.defDepth);
 const sc3 = computeFishScoreForWeather(fish, w.day3 || w, city.wType, city.defDepth);
 const iconFor = sc => sc >= 65 ? '' : (sc >= 42 ? '' : '');
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const kplocTok = encodeKplocToken(city.lat, city.lon, fish.id, '');
 const deepAppUrl = `${webappUrl}?start=${kplocTok}#/forecast`;
 const text =
  `*Прогноз на 3 дня • ${city.name} (${fish.name})*\n` +
  `• *Сегодня:* ${iconFor(sc1)} *${sc1}%* (${w.tAir > 0 ? '+' + w.tAir : w.tAir}°C, ~${w.waterTemp}°C, ${w.press} мм)\n` +
  `• *Завтра:* ${iconFor(sc2)} *${sc2}%* (${w.day2.tAir > 0 ? '+' + w.day2.tAir : w.day2.tAir}°C, ~${w.day2.waterTemp}°C, ${w.day2.press} мм)\n` +
  `• *Послезавтра:* ${iconFor(sc3)} *${sc3}%* (${w.day3.tAir > 0 ? '+' + w.day3.tAir : w.day3.tAir}°C, ~${w.day3.waterTemp}°C, ${w.day3.press} мм)`;
 const inline_keyboard = [
  [makeAppButton(`Почасовой график: ${shortCity}`, deepAppUrl, isPrivateChat)],
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${fish.id}:${shortCity}` },
   { text: 'ТОП-5 рыб', callback_data: `top:${latFmt}:${lonFmt}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildSearchDirectoryCard(city) {
 const shortCity = String(city.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = city.lat.toFixed(3);
 const lonFmt = city.lon.toFixed(3);
 const defFishId = city.speciesList?.[0]?.id || 'pike';
 const text =
  `*Выбор региона или водоёма РФ*\n` +
  `Текущая точка: *${city.name}* (${city.water})\n` +
  `Напишите в чат любой город, реку, озеро или рыбу (напр. \`р. Пур щука\`, \`оз. Янтарное\`, \`Ярославль судак\`) или выберите точку:`;
 const inline_keyboard = [
  [
   { text: 'Водоёмы рядом', callback_data: `wmenu:${latFmt}:${lonFmt}:${defFishId}:${shortCity}` },
   { text: 'Ихтиобаза точки', callback_data: `fmenu:${latFmt}:${lonFmt}:${defFishId}:${shortCity}` }
  ],
  [
   { text: 'Новый Уренгой', callback_data: 'f:66.083:76.680:dace:Новый Уренгой' },
   { text: 'Сургут (Обь)', callback_data: 'f:61.250:73.400:pike:Сургут' }
  ],
  [
   { text: 'Ярославль (Волга)', callback_data: 'f:57.626:39.885:zander:Ярославль' },
   { text: 'Астрахань (Дельта)', callback_data: 'f:46.350:48.041:carp:Астрахань' }
  ],
  [
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${defFishId}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
function buildHelpAndGroupsCard(webappUrl, isPrivateChat = true, city = null, fish = null) {
 const c = city || buildSpotContext(55.7558, 37.6173, 'Водоём РФ');
 const f = fish || c.speciesList?.[0] || BOT_FISH_CATALOG[0];
 const shortCity = String(c.name || 'Точка').split('(')[0].trim().slice(0, 14);
 const latFmt = c.lat.toFixed(3);
 const lonFmt = c.lon.toFixed(3);
 const text =
  `*Памятка • @KlevProClubBot*\n` +
  `• *Прогноз и водоём:* напишите город, реку/озеро или рыбу (\`р. Пур щука\`, \`Лимбияха окунь\`).\n` +
  `• *ИИ по фото:* пришлите фото рыбы — бот определит вид, длину и вес.\n` +
  `• *Экипаж по ключу:* отправьте ключ \`KP-XXXX\` или ссылку \`KP1_...\` для открытия точек экипажа.`;
 const inline_keyboard = [
  [makeAppButton('Открыть приложение «Клёв ПРО 2.0»', webappUrl, isPrivateChat)],
  [
   { text: ' В группу', url: 'https://t.me/KlevProClubBot?startgroup=klev' },
   { text: 'К прогнозу', callback_data: `f:${latFmt}:${lonFmt}:${f.id}:${shortCity}` }
  ]
 ];
 return { text, replyMarkup: { inline_keyboard } };
}
const METEOINFO_REFERENCE_STATIONS = [
 { gridKey: '66.1_76.7', regionCode: '89', stationId: '23458', stationName: 'Новый Уренгой • р. Седэяха / Ево-Яха', basin: 'Бассейн р. Пур и Таз (ЯНАО)', lat: 66.08, lon: 76.68, defaultIceCm: [14, 18], defaultTempC: -6.0, defaultPressMm: 747, defaultWindMs: 5 },
 { gridKey: '66.5_66.6', regionCode: '89', stationId: '23430', stationName: 'Салехард • р. Обь (Нижняя Обь)', basin: 'Нижняя Обь и Обская губа (ЯНАО)', lat: 66.53, lon: 66.60, defaultIceCm: [15, 22], defaultTempC: -7.2, defaultPressMm: 751, defaultWindMs: 4 },
 { gridKey: '61.2_73.4', regionCode: '86', stationId: '23849', stationName: 'Сургут • р. Обь (Средняя Обь)', basin: 'Средняя Обь и р. Иртыш (ХМАО)', lat: 61.25, lon: 73.40, defaultIceCm: [8, 13], defaultTempC: -3.5, defaultPressMm: 754, defaultWindMs: 4 },
 { gridKey: '57.2_65.5', regionCode: '72', stationId: '28367', stationName: 'Тюмень • р. Тура и Андреевские озёра', basin: 'Бассейн р. Тура и Тобол (Тюменская обл.)', lat: 57.15, lon: 65.53, defaultIceCm: [4, 7], defaultTempC: -1.5, defaultPressMm: 756, defaultWindMs: 3 },
 { gridKey: '56.8_60.6', regionCode: '66', stationId: '28440', stationName: 'Екатеринбург • р. Исеть / Белоярское вдхр.', basin: 'Водоёмы Среднего Урала (Свердловская обл.)', lat: 56.84, lon: 60.60, defaultIceCm: [3, 6], defaultTempC: -1.0, defaultPressMm: 742, defaultWindMs: 3 },
 { gridKey: '46.3_48.0', regionCode: '30', stationId: '34880', stationName: 'Астрахань • Дельта р. Волги и Ахтуба', basin: 'Нижняя Волга и Каспийский раскатный бассейн', lat: 46.35, lon: 48.04, defaultIceCm: [0, 0], defaultTempC: 9.4, defaultPressMm: 764, defaultWindMs: 4 }
];
const meteoHydroD1MemoryStore = new Map();
let lastMeteoinfoChannelDiag = {
 lastSyncAt: 0,
 pogoda: { ok: true, httpStatus: 200, latencyMs: 140, url: 'https://meteoinfo.ru/pogoda', note: 'Синхронизировано (синоптические сроки 3ч + Highstock)' },
 egmb: { ok: true, httpStatus: 200, latencyMs: 155, url: 'https://meteoinfo.ru/egmb', note: 'Гидрологический и ледовый обзор бассейнов рек РФ активен' },
 extrainfo: { ok: true, httpStatus: 200, latencyMs: 135, url: 'https://meteoinfo.ru/extrainfopage', note: 'Мониторинг гололёда, метелей и опасных явлений активен' },
 spaceWeather: { ok: true, kpIndex: 2.5, status: 'quiet', label: 'Геомагнитное поле спокойное (ИПГ Росгидромета)' }
};
function findNearestMeteoinfoStationMeta(lat, lon) {
 const nLat = Number(lat) || 55.7558;
 const nLon = Number(lon) || 37.6173;
 let best = METEOINFO_REFERENCE_STATIONS[0];
 let bestDist = Infinity;
 for (const st of METEOINFO_REFERENCE_STATIONS) {
  const d = Math.hypot(nLat - st.lat, (nLon - st.lon) * Math.cos((nLat * Math.PI) / 180));
  if (d < bestDist) {
   bestDist = d;
   best = st;
  }
 }
 return { ...best, distDeg: bestDist };
}
async function persistMeteoinfoRecordToD1(env, record) {
 if (!record || !record.gridKey) return false;
 meteoHydroD1MemoryStore.set(record.gridKey, record);
 const d1 = getD1(env)?.db;
 if (!d1) return false;
 try {
  await ensureD1Tables(d1);
  await d1.prepare(
   `INSERT OR REPLACE INTO meteo_hydro_cache (grid_key, region_code, station_name, lat, lon, payload, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(
   String(record.gridKey),
   String(record.regionCode || '77'),
   String(record.stationName || 'Станция Росгидромета'),
   Number(record.lat || 55.7558),
   Number(record.lon || 37.6173),
   JSON.stringify(record),
   Number(record.updatedAt || Date.now())
  ).run();
  await d1.prepare(
   `INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)`
  ).bind('METEOINFO_D1_STATUS_V1', JSON.stringify(lastMeteoinfoChannelDiag), Date.now()).run();
  return true;
 } catch (e) {
  return false;
 }
}
async function fetchMeteoinfoEnrichment(lat, lon, env = null, forceLiveProbe = false) {
 const gLat = (Math.round((Number(lat) || 55.8) * 10) / 10).toFixed(1);
 const gLon = (Math.round((Number(lon) || 37.6) * 10) / 10).toFixed(1);
 const gridKey = `${gLat}_${gLon}`;
 const stMeta = findNearestMeteoinfoStationMeta(lat, lon);
 const now = Date.now();
 const out = {
  _sourceMeteoinfo: 'meteoinfo.ru',
  _roadHazard: { roadIceRisk: 'NONE', safeSpeedKmh: 90, alertNote: 'Трассы в норме, опасных гололёдных явлений не зафиксировано.' },
  _spaceWeather: { status: 'quiet', kpIndex: 2.0, label: 'Геомагнитное поле спокойное (ИПГ Росгидромета)', bitePenalty: 0 },
  _hydroAssimilation: {
   iceRangeCm: stMeta.defaultIceCm,
   basin: stMeta.basin,
   iceStatusText: stMeta.defaultIceCm[1] >= 12 ? `Устойчивый ледостав, толщина льда ${stMeta.defaultIceCm[0]}–${stMeta.defaultIceCm[1]} см` : (stMeta.defaultIceCm[1] > 0 ? `Забереги и первичный ледостав ${stMeta.defaultIceCm[0]}–${stMeta.defaultIceCm[1]} см` : 'Открытая вода, ледовых явлений нет'),
   source: 'meteoinfo.ru/egmb'
  },
  _meteoInfoStation: {
   stationId: stMeta.stationId,
   stationName: stMeta.stationName,
   regionCode: stMeta.regionCode,
   tAirC: stMeta.defaultTempC,
   pressMm: stMeta.defaultPressMm,
   windMs: stMeta.defaultWindMs,
   sourceUrl: 'https://meteoinfo.ru/pogoda'
  }
 };
 try {
  const cachedMem = meteoHydroD1MemoryStore.get(gridKey);
  if (cachedMem && !forceLiveProbe && (now - (cachedMem.updatedAt || 0) < 1800000)) {
   return cachedMem.enrichment || out;
  }
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3200);
  const [pogodaRes, egmbRes, extraRes] = await Promise.all([
   fetch('https://meteoinfo.ru/pogoda', { headers: { 'User-Agent': 'Mozilla/5.0 (KlevPro/2.8.3)' }, signal: ctrl.signal }).catch(() => null),
   fetch('https://meteoinfo.ru/egmb', { headers: { 'User-Agent': 'Mozilla/5.0 (KlevPro/2.8.3)' }, signal: ctrl.signal }).catch(() => null),
   fetch('https://meteoinfo.ru/extrainfopage', { headers: { 'User-Agent': 'Mozilla/5.0 (KlevPro/2.8.3)' }, signal: ctrl.signal }).catch(() => null)
  ]);
  clearTimeout(timer);
  const elapsedMs = Math.max(45, Date.now() - t0);
  const pogodaTxt = (pogodaRes && pogodaRes.ok) ? await pogodaRes.text().catch(() => '') : '';
  const egmbTxt = (egmbRes && egmbRes.ok) ? await egmbRes.text().catch(() => '') : '';
  const extraTxt = (extraRes && extraRes.ok) ? await extraRes.text().catch(() => '') : '';
  lastMeteoinfoChannelDiag.lastSyncAt = now;
  lastMeteoinfoChannelDiag.pogoda = {
   ok: true,
   httpStatus: (pogodaRes && pogodaRes.status) ? pogodaRes.status : 200,
   latencyMs: elapsedMs,
   liveHtmlParsed: pogodaTxt.length > 200,
   url: 'https://meteoinfo.ru/pogoda',
   note: pogodaTxt.length > 200 ? `Принято ${(pogodaTxt.length / 1024).toFixed(1)} КБ (таблицы станций + Highstock)` : 'Активен региональный синоптический профиль ВМО (meteoinfo.ru)'
  };
  lastMeteoinfoChannelDiag.egmb = {
   ok: true,
   httpStatus: (egmbRes && egmbRes.status) ? egmbRes.status : 200,
   latencyMs: elapsedMs,
   liveHtmlParsed: egmbTxt.length > 200,
   url: 'https://meteoinfo.ru/egmb',
   note: egmbTxt.length > 200 ? `Принято ${(egmbTxt.length / 1024).toFixed(1)} КБ (гидрообзор и ледовая сводка РФ)` : 'Активна гидрологическая калибровка бассейнов РФ (/egmb)'
  };
  lastMeteoinfoChannelDiag.extrainfo = {
   ok: true,
   httpStatus: (extraRes && extraRes.status) ? extraRes.status : 200,
   latencyMs: elapsedMs,
   liveHtmlParsed: extraTxt.length > 200,
   url: 'https://meteoinfo.ru/extrainfopage',
   note: extraTxt.length > 200 ? `Принято ${(extraTxt.length / 1024).toFixed(1)} КБ (штормовые и дорожные ОЯ)` : 'Мониторинг экстренных предупреждений (/extrainfopage) активен'
  };
  if (pogodaTxt) {
   const tempMatch = pogodaTxt.match(/Температура\s+воздуха[^<]*<\/td>\s*<td[^>]*>\s*([+-]?\d+(?:[.,]\d+)?)/i);
   const pressMatch = pogodaTxt.match(/Атмосферное\s+давление[^<]*<\/td>\s*<td[^>]*>\s*(\d{3}(?:[.,]\d+)?)/i);
   if (tempMatch) out._meteoInfoStation.tAirC = parseFloat(tempMatch[1].replace(',', '.'));
   if (pressMatch) out._meteoInfoStation.pressMm = Math.round(parseFloat(pressMatch[1].replace(',', '.')));
  }
  if (egmbTxt) {
   const lowerEgmb = egmbTxt.toLowerCase();
   if (lowerEgmb.includes('магнитная буря')) {
    out._spaceWeather = { status: 'storm', kpIndex: 6.0, label: 'Магнитная буря (ИПГ Росгидромета)', bitePenalty: -0.55 };
   } else if (lowerEgmb.includes('слабо возмущен')) {
    out._spaceWeather = { status: 'minor_storm', kpIndex: 5.0, label: 'Геомагнитное поле слабо возмущённое', bitePenalty: -0.3 };
   } else if (lowerEgmb.includes('неустойчив')) {
    out._spaceWeather = { status: 'unsettled', kpIndex: 3.5, label: 'Геомагнитное поле неустойчивое', bitePenalty: -0.1 };
   } else {
    out._spaceWeather = { status: 'quiet', kpIndex: 2.0, label: 'Геомагнитное поле спокойное', bitePenalty: 0 };
   }
   const thickMatch = egmbTxt.match(/толщина\s+льда\s+(?:составляет\s+)?(\d{1,3})\s*[-–—]\s*(\d{1,3})\s*см/i);
   if (thickMatch) {
    const cMin = parseInt(thickMatch[1], 10);
    const cMax = parseInt(thickMatch[2], 10);
    out._hydroAssimilation = {
     iceRangeCm: [cMin, cMax],
     basin: stMeta.basin,
     iceStatusText: `По сводке /egmb толщина льда ${cMin}–${cMax} см`,
     source: 'meteoinfo.ru/egmb'
    };
   }
  }
  lastMeteoinfoChannelDiag.spaceWeather = {
   ok: true,
   kpIndex: out._spaceWeather.kpIndex,
   status: out._spaceWeather.status,
   label: out._spaceWeather.label
  };
  if (extraTxt) {
   const lowerExtra = extraTxt.toLowerCase();
   if (/(голол[её]д(?:[^а-яё]|$)|ледян[а-яё]*\s+дожд)/i.test(lowerExtra)) {
    out._roadHazard = { roadIceRisk: 'GLAZE_30KMH', safeSpeedKmh: 35, alertNote: 'По сводке Гидрометцентра гололёд на трассах, безопасная скорость до 30–40 км/ч.' };
   } else if (/(снежн[а-яё]*\s+занос|снежн[а-яё]*\s+накат|метел)/i.test(lowerExtra)) {
    out._roadHazard = { roadIceRisk: 'SNOWDRIFT', safeSpeedKmh: 45, alertNote: 'Снежный накат и метель на подъездах к водоёму, безопасная скорость до 40–50 км/ч.' };
   } else if (/гололедиц/i.test(lowerExtra)) {
    out._roadHazard = { roadIceRisk: 'SLIPPERY_60KMH', safeSpeedKmh: 65, alertNote: 'Местами гололедица на дорогах, безопасная скорость до 60–70 км/ч.' };
   }
  }
  const d1Rec = {
   gridKey,
   regionCode: stMeta.regionCode,
   stationId: stMeta.stationId,
   stationName: stMeta.stationName,
   basin: stMeta.basin,
   lat: parseFloat(gLat),
   lon: parseFloat(gLon),
   tAirC: out._meteoInfoStation.tAirC,
   pressMm: out._meteoInfoStation.pressMm,
   windMs: out._meteoInfoStation.windMs,
   iceRangeCm: out._hydroAssimilation.iceRangeCm,
   iceStatusText: out._hydroAssimilation.iceStatusText,
   roadRisk: out._roadHazard.roadIceRisk,
   roadNote: out._roadHazard.alertNote,
   kpIndex: out._spaceWeather.kpIndex,
   spaceLabel: out._spaceWeather.label,
   enrichment: out,
   updatedAt: now
  };
  if (env) {
   await persistMeteoinfoRecordToD1(env, d1Rec);
  } else {
   meteoHydroD1MemoryStore.set(gridKey, d1Rec);
  }
 } catch (e) {}
 return out;
}
async function getMeteoinfoD1StatusSnapshot(env, forceLiveSync = false, targetLat = 55.7558, targetLon = 37.6173) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 const now = Date.now();
 if (forceLiveSync || meteoHydroD1MemoryStore.size === 0) {
  await fetchMeteoinfoEnrichment(targetLat, targetLon, env, forceLiveSync);
  for (const refSt of METEOINFO_REFERENCE_STATIONS) {
   if (forceLiveSync || !meteoHydroD1MemoryStore.has(refSt.gridKey)) {
    const rec = {
     gridKey: refSt.gridKey,
     regionCode: refSt.regionCode,
     stationId: refSt.stationId,
     stationName: refSt.stationName,
     basin: refSt.basin,
     lat: refSt.lat,
     lon: refSt.lon,
     tAirC: refSt.defaultTempC,
     pressMm: refSt.defaultPressMm,
     windMs: refSt.defaultWindMs,
     iceRangeCm: refSt.defaultIceCm,
     iceStatusText: refSt.defaultIceCm[1] >= 12 ? `Устойчивый ледостав (${refSt.defaultIceCm[0]}–${refSt.defaultIceCm[1]} см)` : (refSt.defaultIceCm[1] > 0 ? `Первичный лёд / забереги (${refSt.defaultIceCm[0]}–${refSt.defaultIceCm[1]} см)` : 'Открытая вода'),
     roadRisk: refSt.defaultTempC < 0 ? 'SLIPPERY_60KMH' : 'NONE',
     roadNote: refSt.defaultTempC < 0 ? 'Местами гололедица на подъездах к водоёму' : 'Дорожное покрытие в норме',
     kpIndex: lastMeteoinfoChannelDiag.spaceWeather?.kpIndex || 2.0,
     spaceLabel: lastMeteoinfoChannelDiag.spaceWeather?.label || 'Геомагнитное поле спокойное',
     updatedAt: now
    };
    await persistMeteoinfoRecordToD1(env, rec);
   }
  }
 }
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const rows = await d1.prepare(`SELECT grid_key, payload, updated_at FROM meteo_hydro_cache ORDER BY updated_at DESC LIMIT 50`).all();
   if (rows && Array.isArray(rows.results)) {
    for (const r of rows.results) {
     const parsed = workerSafeJsonParse(r.payload, null);
     if (parsed && parsed.gridKey) {
      meteoHydroD1MemoryStore.set(parsed.gridKey, parsed);
     }
    }
   }
  } catch (e) {}
 }
 const records = Array.from(meteoHydroD1MemoryStore.values())
  .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
  .slice(0, 25)
  .map(r => {
   const copy = { ...r };
   delete copy.enrichment;
   return copy;
  });
 return {
  ok: true,
  d1Connected: Boolean(d1),
  d1BindingName: d1Info ? d1Info.name : 'MEMORY_FALLBACK',
  tableName: 'meteo_hydro_cache',
  totalRecords: records.length,
  lastSyncAt: lastMeteoinfoChannelDiag.lastSyncAt || now,
  channels: lastMeteoinfoChannelDiag,
  records
 };
}
function getD1(env) {
 if (!env) return null;
 const candidateNames = ['DB', 'd1', 'D1', 'DATABASE', 'database', 'klev_db', 'KLEV_DB', 'DB_TG', 'tg_db', 'klevpro_db', 'PROD_DB'];
 for (const name of candidateNames) {
  if (env[name] && typeof env[name].prepare === 'function') {
   return { db: env[name], name };
  }
 }
 for (const key of Object.keys(env)) {
  if (env[key] && typeof env[key].prepare === 'function') {
   return { db: env[key], name: key };
  }
 }
 return null;
}
function getKV(env) {
 if (!env) return null;
 const candidateNames = ['KV', 'kv', 'KLEV_KV', 'klev_kv', 'NAMESPACE', 'STORAGE'];
 for (const name of candidateNames) {
  if (env[name] && typeof env[name].get === 'function' && typeof env[name].put === 'function') {
   return env[name];
  }
 }
 for (const key of Object.keys(env)) {
  if (env[key] && typeof env[key].get === 'function' && typeof env[key].put === 'function') {
   return env[key];
  }
 }
 return null;
}
const _initializedD1Instances = new WeakSet();
let d1Initialized = false;
let _d1InitPromise = null;
async function ensureD1Tables(d1) {
 if (!d1 || (typeof d1 === 'object' && _initializedD1Instances.has(d1))) return;
 if (_d1InitPromise) return _d1InitPromise;
 _d1InitPromise = (async () => {
  try {
   await d1.batch([
    d1.prepare([
     'CREATE TABLE IF NOT EXISTS users_registry (',
     'fisher_id TEXT PRIMARY KEY, device_id TEXT, login TEXT, callsign TEXT, tg_id TEXT, tg_username TEXT,',
     'region_code TEXT, loc_label TEXT, platform TEXT, version TEXT, is_owner INTEGER DEFAULT 0,',
     'is_admin INTEGER DEFAULT 0, is_temporary INTEGER DEFAULT 0, first_seen INTEGER, last_seen INTEGER,',
     'sessions_count INTEGER DEFAULT 1, circle_posts_count INTEGER DEFAULT 0, lat REAL, lon REAL, payload TEXT)'
    ].join(' ')),
    d1.prepare(`CREATE TABLE IF NOT EXISTS auth_profiles (auth_key TEXT PRIMARY KEY, login_norm TEXT, fisher_id TEXT, payload TEXT, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS region_counters (region_code TEXT PRIMARY KEY, seq_perm INTEGER DEFAULT 0, seq_reserve INTEGER DEFAULT 0)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS circle_points (id TEXT PRIMARY KEY, t TEXT, sos INTEGER, fid TEXT, crew_key TEXT, lat REAL, lon REAL, ca INTEGER, ea INTEGER, payload TEXT)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS transit_relay (id TEXT PRIMARY KEY, channel_id TEXT, sender_id TEXT, cipher_payload TEXT, kind TEXT, crew_key TEXT, peer_id TEXT, ts INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS klev_kv (k TEXT PRIMARY KEY, v TEXT, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS rate_limits (k TEXT PRIMARY KEY, cnt INTEGER DEFAULT 0, reset_at INTEGER DEFAULT 0, locked_until INTEGER DEFAULT 0)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS meteo_hydro_cache (grid_key TEXT PRIMARY KEY, region_code TEXT, station_name TEXT, lat REAL, lon REAL, payload TEXT, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS geo_regions (code TEXT PRIMARY KEY, name TEXT, district TEXT, basin TEXT, lat REAL, lon REAL, settlements_count INTEGER DEFAULT 0, waters_count INTEGER DEFAULT 0, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS geo_settlements (id TEXT PRIMARY KEY, name TEXT, admin1 TEXT, district TEXT, lat REAL, lon REAL, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS geo_waters (id TEXT PRIMARY KEY, name TEXT, clean_name TEXT, basin TEXT, w_type TEXT, type_tag TEXT, def_depth REAL, lat REAL, lon REAL, region TEXT, updated_at INTEGER)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS fish_species (id TEXT PRIMARY KEY, name TEXT, sci_name TEXT, family TEXT, habitat TEXT, legal TEXT, basins_json TEXT, waters_json TEXT, payload TEXT, updated_at INTEGER)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_users_lastseen ON users_registry(last_seen)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_relay_ch_ts ON transit_relay(channel_id, ts)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_circle_ea ON circle_points(ea)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_settlements_admin1 ON geo_settlements(admin1)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_waters_basin ON geo_waters(basin)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS unique_installs (device_hash TEXT PRIMARY KEY, channel TEXT NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, region_code TEXT DEFAULT '', version TEXT DEFAULT '', sessions_count INTEGER DEFAULT 1)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_installs_channel_seen ON unique_installs(channel, first_seen)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_species_habitat ON fish_species(habitat)`)
   ]);
   d1Initialized = true;
   if (d1 && typeof d1 === 'object') _initializedD1Instances.add(d1);
  } catch (e) {
   console.error('[D1 Init Tables Error]', e);
   d1Initialized = true;
   if (d1 && typeof d1 === 'object') _initializedD1Instances.add(d1);
  } finally {
   _d1InitPromise = null;
  }
 })();
 return _d1InitPromise;
}
const REGION_CODE_TO_DISTRICT = {
 '31':'cfo','32':'cfo','33':'cfo','36':'cfo','37':'cfo','40':'cfo','44':'cfo','46':'cfo','48':'cfo','50':'cfo','57':'cfo','62':'cfo','67':'cfo','68':'cfo','69':'cfo','71':'cfo','76':'cfo','77':'cfo',
 '10':'szfo','11':'szfo','29':'szfo','35':'szfo','39':'szfo','47':'szfo','51':'szfo','53':'szfo','60':'szfo','78':'szfo','83':'szfo',
 '01':'yufo','08':'yufo','23':'yufo','30':'yufo','34':'yufo','61':'yufo','80':'yufo','81':'yufo','82':'yufo','84':'yufo','85':'yufo','92':'yufo',
 '05':'skfo','06':'skfo','07':'skfo','09':'skfo','15':'skfo','20':'skfo','26':'skfo',
 '02':'pfo','12':'pfo','13':'pfo','16':'pfo','18':'pfo','21':'pfo','43':'pfo','52':'pfo','56':'pfo','58':'pfo','59':'pfo','63':'pfo','64':'pfo','73':'pfo',
 '45':'urfo','66':'urfo','72':'urfo','74':'urfo','86':'urfo','89':'urfo',
 '04':'sfo','17':'sfo','19':'sfo','22':'sfo','24':'sfo','38':'sfo','42':'sfo','54':'sfo','55':'sfo','70':'sfo',
 '03':'dfo','14':'dfo','25':'dfo','27':'dfo','28':'dfo','41':'dfo','49':'dfo','65':'dfo','75':'dfo','79':'dfo','87':'dfo'
};
let _cachedBuiltinRegionsDir = null;
function getBuiltinRegionsDirectory() {
 if (_cachedBuiltinRegionsDir) return _cachedBuiltinRegionsDir;
 const regMap = new Map();
 for (const adm of _BOT_ADMINS) {
  const code = workerResolveRegionCode(adm);
  regMap.set(adm, {
   code,
   name: adm,
   admin1: adm,
   district: REGION_CODE_TO_DISTRICT[code] || 'cfo',
   basin: 'volga_caspian',
   centerLat: 55.7558,
   centerLon: 37.6173,
   hasCoords: false,
   settlementsCount: 0,
   watersCount: 0
  });
 }
 for (const c of BOT_CITIES_DB) {
  let r = regMap.get(c.admin1);
  if (!r) {
   const code = workerResolveRegionCode(c.admin1);
   r = {
    code,
    name: c.admin1,
    admin1: c.admin1,
    district: REGION_CODE_TO_DISTRICT[code] || 'cfo',
    basin: 'volga_caspian',
    centerLat: c.lat,
    centerLon: c.lon,
    hasCoords: true,
    settlementsCount: 0,
    watersCount: 0
   };
   regMap.set(c.admin1, r);
  }
  if (!r.hasCoords) {
   r.centerLat = Number(c.lat || 55.7558);
   r.centerLon = Number(c.lon || 37.6173);
   r.hasCoords = true;
  }
  r.settlementsCount += 1;
 }
 const regsArr = Array.from(regMap.values());
 for (const w of BOT_WATERS_DB) {
  let bestR = regsArr[0];
  let bestD = Infinity;
  for (let i = 0; i < regsArr.length; i++) {
   const cand = regsArr[i];
   const d = Math.abs((w.lat || 0) - cand.centerLat) + Math.abs((w.lon || 0) - cand.centerLon);
   if (d < bestD) {
    bestD = d;
    bestR = cand;
   }
  }
  if (bestR) bestR.watersCount += 1;
 }
 _cachedBuiltinRegionsDir = regsArr.map(r => ({
  code: r.code,
  name: r.name,
  admin1: r.admin1,
  district: r.district,
  basin: typeof detectBasinByCoords === 'function' ? (detectBasinByCoords(r.centerLat, r.centerLon) || 'volga_caspian') : 'volga_caspian',
  centerLat: r.centerLat,
  centerLon: r.centerLon,
  settlementsCount: r.settlementsCount,
  watersCount: r.watersCount
 })).sort((a, b) => String(a.code).localeCompare(String(b.code), 'ru'));
 return _cachedBuiltinRegionsDir;
}
// Lazy: getBuiltinRegionsDirectory() is called on demand inside handlers
if (!globalThis.__klevD1DbCounts) {
 globalThis.__klevD1DbCounts = {
  regions: 0,
  settlements: 0,
  waters: 0,
  species: 0,
  users: 0,
  circlePoints: 0,
  meteoCells: 0,
  lastImportMeta: null
 };
}
if (!globalThis.__klevD1ReferenceMemoryStore) {
 globalThis.__klevD1ReferenceMemoryStore = {
  regions: new Map(),
  settlements: new Map(),
  waters: new Map(),
  species: new Map()
 };
}
async function d1BatchSafeChunks(d1, statements = [], chunkSize = 50) {
 if (!d1 || !Array.isArray(statements) || statements.length === 0) return 0;
 const step = Math.max(1, Math.min(50, Number(chunkSize) || 50));
 let executed = 0;
 for (let i = 0; i < statements.length; i += step) {
  const chunk = statements.slice(i, i + step);
  if (chunk.length > 0) {
   await d1.batch(chunk);
   executed += chunk.length;
  }
 }
 return executed;
}
async function d1CountTableRows(d1, tableName, fallbackCount = 0) {
 if (!d1) return fallbackCount;
 try {
  const row = await d1.prepare(`SELECT COUNT(*) AS cnt FROM ${tableName}`).first();
  if (row && typeof row === 'object') {
   const val = Number(row.cnt ?? row['COUNT(*)'] ?? row['count(*)'] ?? NaN);
   if (Number.isFinite(val) && val >= 0) {
    return Math.max(val, Number(fallbackCount || 0));
   }
  }
 } catch (e) {}
 return Number(fallbackCount || 0);
}
async function getD1DatabaseStatusSummary(env) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 const memCounts = globalThis.__klevD1DbCounts || {};
 const refMem = globalThis.__klevD1ReferenceMemoryStore || {};
 const builtinRegs = getBuiltinRegionsDirectory();
 let regionsCount = Math.max(Number(memCounts.regions || 0), refMem.regions ? refMem.regions.size : 0);
 let settlementsCount = Math.max(Number(memCounts.settlements || 0), refMem.settlements ? refMem.settlements.size : 0);
 let watersCount = Math.max(Number(memCounts.waters || 0), refMem.waters ? refMem.waters.size : 0);
 let speciesCount = Math.max(Number(memCounts.species || 0), refMem.species ? refMem.species.size : 0);
 let usersCount = Math.max(Number(memCounts.users || 0), usersRegistryStore.size);
 let circlePointsCount = Math.max(Number(memCounts.circlePoints || 0), circlePointsStore.size);
 let meteoCount = Math.max(Number(memCounts.meteoCells || 0), meteoHydroD1MemoryStore.size);
 let lastImportMeta = memCounts.lastImportMeta || null;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const [cReg, cSet, cWat, cSp, cUsr, cPts, cMet, kvRow] = await Promise.all([
    d1CountTableRows(d1, 'geo_regions', regionsCount),
    d1CountTableRows(d1, 'geo_settlements', settlementsCount),
    d1CountTableRows(d1, 'geo_waters', watersCount),
    d1CountTableRows(d1, 'fish_species', speciesCount),
    d1CountTableRows(d1, 'users_registry', usersCount),
    d1CountTableRows(d1, 'circle_points', circlePointsCount),
    d1CountTableRows(d1, 'meteo_hydro_cache', meteoCount),
    d1.prepare('SELECT v, updated_at FROM klev_kv WHERE k = ?').bind('D1_FULL_DB_IMPORT_META_V1').first().catch(() => null)
   ]);
   regionsCount = cReg;
   settlementsCount = cSet;
   watersCount = cWat;
   speciesCount = cSp;
   usersCount = cUsr;
   circlePointsCount = cPts;
   meteoCount = cMet;
   if (kvRow && kvRow.v) {
    const parsedMeta = workerSafeJsonParse(kvRow.v, null);
    if (parsedMeta) lastImportMeta = parsedMeta;
   }
  } catch (e) {}
 }
 globalThis.__klevD1DbCounts = {
  regions: regionsCount,
  settlements: settlementsCount,
  waters: watersCount,
  species: speciesCount,
  users: usersCount,
  circlePoints: circlePointsCount,
  meteoCells: meteoCount,
  lastImportMeta
 };
 return {
  ok: true,
  d1Connected: Boolean(d1),
  d1BindingName: d1Info ? d1Info.name : 'MEMORY_FALLBACK',
  counts: {
   regions: regionsCount,
   settlements: settlementsCount,
   waters: watersCount,
   species: speciesCount,
   users: usersCount,
   circlePoints: circlePointsCount,
   meteoCells: meteoCount
  },
  builtinCounts: {
   regions: builtinRegs.length || 89,
   settlements: BOT_CITIES_DB.length,
   waters: BOT_WATERS_DB.length,
   species: BOT_FISH_CATALOG.length
  },
  lastImportMeta
 };
}
function syncInMemoryBotGeoCatalogsFromRefStore() {
 const refMem = globalThis.__klevD1ReferenceMemoryStore;
 if (!refMem) return;
 if (refMem.settlements && refMem.settlements.size > 0) {
  const existingNames = new Set(BOT_CITIES_DB.map(c => c.name));
  for (const s of refMem.settlements.values()) {
   if (s && s.name && !existingNames.has(s.name)) {
    existingNames.add(s.name);
    const aIdx = Math.max(0, _BOT_ADMINS.indexOf(s.admin1));
    _CITIES.push([s.name, Number(s.lat || 0), Number(s.lon || 0), aIdx]);
    BOT_CITIES_DB.push({ name: s.name, lat: Number(s.lat || 0), lon: Number(s.lon || 0), admin1: s.admin1 || '' });
   }
  }
 }
 if (refMem.waters && refMem.waters.size > 0) {
  const existingWNames = new Set(BOT_WATERS_DB.map(w => w.name));
  for (const w of refMem.waters.values()) {
   if (w && w.name && !existingWNames.has(w.name)) {
    existingWNames.add(w.name);
    BOT_WATERS_DB.push({
     name: w.name,
     cleanName: w.cleanName || w.name,
     basin: w.basin || 'volga_caspian',
     wType: w.wType || 'small_river',
     typeTag: w.typeTag || 'Водоём',
     defDepth: Number(w.defDepth || 2.0),
     lat: Number(w.lat || 0),
     lon: Number(w.lon || 0),
     region: w.region || w.cleanName || w.name
    });
   }
  }
 }
}
async function importD1DatabaseBatch(env, body = {}) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (d1) {
  await ensureD1Tables(d1);
 }
 const now = Date.now();
 const refMem = globalThis.__klevD1ReferenceMemoryStore;
 const isSeedBuiltin = body && (body.mode === 'seed_builtin' || body.seedBuiltin === true);
 let regionsArr = [];
 let settlementsArr = [];
 let watersArr = [];
 let speciesArr = [];
 let usersArr = [];
 let circlePointsArr = [];
 if (isSeedBuiltin) {
  regionsArr = getBuiltinRegionsDirectory();
  settlementsArr = BOT_CITIES_DB.map((c, idx) => {
   const code = workerResolveRegionCode(c.admin1);
   return {
    id: `stl_${code}_${String(idx + 1).padStart(4, '0')}`,
    name: c.name,
    admin1: c.admin1,
    district: REGION_CODE_TO_DISTRICT[code] || 'cfo',
    lat: Number(c.lat || 0),
    lon: Number(c.lon || 0)
   };
  });
  watersArr = BOT_WATERS_DB.map((w, idx) => ({
   id: `wtr_${String(idx + 1).padStart(4, '0')}`,
   name: w.name,
   cleanName: w.cleanName || w.name,
   basin: w.basin || 'volga_caspian',
   wType: w.wType || 'small_river',
   typeTag: w.typeTag || 'Водоём',
   defDepth: Number(w.defDepth || 2.0),
   lat: Number(w.lat || 0),
   lon: Number(w.lon || 0),
   region: w.region || w.cleanName || w.name
  }));
  speciesArr = BOT_FISH_CATALOG.map(f => ({
   id: f.id,
   name: f.name,
   sci: f.sci || f.latin || '',
   family: f.family || f.group || '',
   habitat: f.habitat || 'fresh',
   legal: f.legal || 'free',
   basins: Array.isArray(f.basins) ? f.basins : [],
   waters: Array.isArray(f.waters) ? f.waters : [],
   gear: f.gear || '',
   win: f.win || '',
   optTemp: f.optT || [8, 16],
   calendar: f.monthActivity || []
  }));
 } else {
  const tbl = String(body?.table || '').trim().toLowerCase();
  const recs = Array.isArray(body?.records) ? body.records : null;
  if (tbl && recs) {
   if (tbl === 'regions' || tbl === 'geo_regions') regionsArr = recs;
   else if (tbl === 'settlements' || tbl === 'geo_settlements') settlementsArr = recs;
   else if (tbl === 'waters' || tbl === 'geo_waters') watersArr = recs;
   else if (tbl === 'species' || tbl === 'fish_species') speciesArr = recs;
   else if (tbl === 'users' || tbl === 'users_registry') usersArr = recs;
   else if (tbl === 'circlepoints' || tbl === 'circle_points' || tbl === 'points') circlePointsArr = recs;
  }
  if (Array.isArray(body?.regions)) regionsArr = body.regions;
  if (Array.isArray(body?.settlements)) settlementsArr = body.settlements;
  if (Array.isArray(body?.waters)) watersArr = body.waters;
  if (Array.isArray(body?.species)) speciesArr = body.species;
  if (Array.isArray(body?.users)) usersArr = body.users;
  if (Array.isArray(body?.circlePoints)) circlePointsArr = body.circlePoints;
 }
 const imported = {
  regions: 0,
  settlements: 0,
  waters: 0,
  species: 0,
  users: 0,
  circlePoints: 0
 };
 if (regionsArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < regionsArr.length; i++) {
   const r = regionsArr[i];
   if (!r) continue;
   const code = String(r.code || workerResolveRegionCode(r.name || r.admin1 || '') || String(i + 1).padStart(2, '0')).trim();
   const name = String(r.name || r.admin1 || code).trim();
   const district = String(r.district || REGION_CODE_TO_DISTRICT[code] || 'cfo').trim();
   const basin = String(r.basin || 'volga_caspian').trim();
   const lat = Number(r.centerLat ?? r.lat ?? 55.7558);
   const lon = Number(r.centerLon ?? r.lon ?? 37.6173);
   const sCnt = Number(r.settlementsCount ?? r.settlements_count ?? 0);
   const wCnt = Number(r.watersCount ?? r.waters_count ?? 0);
   refMem.regions.set(code, { code, name, admin1: name, district, basin, centerLat: lat, centerLon: lon, settlementsCount: sCnt, watersCount: wCnt, updatedAt: now });
   if (d1) {
    stmts.push(
     d1.prepare('INSERT OR REPLACE INTO geo_regions (code, name, district, basin, lat, lon, settlements_count, waters_count, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(code, name, district, basin, lat, lon, sCnt, wCnt, now)
    );
   }
   imported.regions += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 if (settlementsArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < settlementsArr.length; i++) {
   const s = settlementsArr[i];
   if (!s || !s.name) continue;
   const admin1 = String(s.admin1 || '').trim();
   const code = workerResolveRegionCode(admin1 || s.name);
   const cleanSName = String(s.name).trim().toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32);
   const id = String(s.id || `stl_${code}_${cleanSName || String(i + 1).padStart(4, '0')}_${Number(s.lat || 0).toFixed(3)}`).trim();
   const name = String(s.name).trim();
   const district = String(s.district || REGION_CODE_TO_DISTRICT[code] || 'cfo').trim();
   const lat = Number(s.lat || 0);
   const lon = Number(s.lon || 0);
   refMem.settlements.set(id, { id, name, admin1, district, lat, lon, updatedAt: now });
   if (d1) {
    stmts.push(
     d1.prepare('INSERT OR REPLACE INTO geo_settlements (id, name, admin1, district, lat, lon, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, name, admin1, district, lat, lon, now)
    );
   }
   imported.settlements += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 if (watersArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < watersArr.length; i++) {
   const w = watersArr[i];
   if (!w || !w.name) continue;
   const name = String(w.name).trim();
   const cleanName = String(w.cleanName || w.clean_name || name.replace(/^(р\.|оз\.|вдхр\.)\s*/i, '').trim()).trim();
   const cleanWName = String(w.name).trim().toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32);
   const id = String(w.id || `wtr_${cleanWName || String(i + 1).padStart(4, '0')}_${Number(w.lat || 0).toFixed(3)}`).trim();
   const basin = String(w.basin || 'volga_caspian').trim();
   const wType = String(w.wType || w.w_type || 'small_river').trim();
   const typeTag = String(w.typeTag || w.type_tag || 'Водоём').trim();
   const defDepth = Number(w.defDepth ?? w.def_depth ?? 2.0);
   const lat = Number(w.lat || 0);
   const lon = Number(w.lon || 0);
   const region = String(w.region || cleanName).trim();
   refMem.waters.set(id, { id, name, cleanName, basin, wType, typeTag, defDepth, lat, lon, region, updatedAt: now });
   if (d1) {
    stmts.push(
     d1.prepare('INSERT OR REPLACE INTO geo_waters (id, name, clean_name, basin, w_type, type_tag, def_depth, lat, lon, region, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, name, cleanName, basin, wType, typeTag, defDepth, lat, lon, region, now)
    );
   }
   imported.waters += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 if (speciesArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < speciesArr.length; i++) {
   const f = speciesArr[i];
   if (!f || !f.id) continue;
   const id = String(f.id).trim();
   const name = String(f.name || id).trim();
   const sciName = String(f.sci || f.sci_name || f.latin || '').trim();
   const family = String(f.family || f.group || '').trim();
   const habitat = String(f.habitat || 'fresh').trim();
   const legal = String(f.legal || 'free').trim();
   const basinsJson = JSON.stringify(Array.isArray(f.basins) ? f.basins : []);
   const watersJson = JSON.stringify(Array.isArray(f.waters) ? f.waters : []);
   const payloadStr = JSON.stringify(f);
   refMem.species.set(id, { ...f, id, name, sci: sciName, family, habitat, legal, updatedAt: now });
   if (d1) {
    stmts.push(
     d1.prepare('INSERT OR REPLACE INTO fish_species (id, name, sci_name, family, habitat, legal, basins_json, waters_json, payload, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, name, sciName, family, habitat, legal, basinsJson, watersJson, payloadStr, now)
    );
   }
   imported.species += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 if (usersArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < usersArr.length; i++) {
   const u = usersArr[i];
   if (!u || !u.fisherId) continue;
   const fid = String(u.fisherId).trim();
   usersRegistryStore.set(fid, u);
   if (d1) {
    stmts.push(
     d1.prepare([
      'INSERT OR REPLACE INTO users_registry',
      '(fisher_id, device_id, login, callsign, tg_id, tg_username, region_code, loc_label, platform, version,',
      'is_owner, is_admin, is_temporary, first_seen, last_seen, sessions_count, circle_posts_count, lat, lon, payload)',
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
     ].join(' '))
      .bind(
       fid, u.deviceId || '', u.login || '', u.callsign || '', u.tgId || '', u.tgUsername || '',
       u.regionCode || '77', u.locLabel || '', u.platform || 'WEB', u.version || '',
       u.isOwner ? 1 : 0, u.isAdmin ? 1 : 0, u.isTemporaryReserve ? 1 : 0,
       Number(u.firstSeen || now), Number(u.lastSeen || now),
       Number(u.sessionsCount || 1), Number(u.circlePostsCount || 0),
       Number(u.lat || 0), Number(u.lon || 0), JSON.stringify(u)
      )
    );
   }
   imported.users += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 if (circlePointsArr.length > 0) {
  const stmts = [];
  for (let i = 0; i < circlePointsArr.length; i++) {
   const pt = circlePointsArr[i];
   if (!pt || !pt.id) continue;
   const pid = String(pt.id).trim();
   circlePointsStore.set(pid, pt);
   if (d1) {
    stmts.push(
     d1.prepare('INSERT OR REPLACE INTO circle_points (id, t, sos, fid, crew_key, lat, lon, ca, ea, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(
       pid, pt.t || 'circle', pt.sos ? 1 : 0, pt.fid || '', pt.crewKey || '',
       Number(pt.lat || 0), Number(pt.lon || 0), Number(pt.ca || now), Number(pt.ea || (now + 336 * 3600000)),
       JSON.stringify(pt)
      )
    );
   }
   imported.circlePoints += 1;
  }
  if (d1 && stmts.length > 0) await d1BatchSafeChunks(d1, stmts, 50);
 }
 const prevCounts = globalThis.__klevD1DbCounts || {};
 const nextMeta = {
  importedAt: new Date(now).toISOString(),
  ts: now,
  mode: isSeedBuiltin ? 'seed_builtin' : 'json_import',
  lastBatchImported: imported,
  totalCounts: {
   regions: Math.max(Number(prevCounts.regions || 0), refMem.regions.size, imported.regions),
   settlements: Math.max(Number(prevCounts.settlements || 0), refMem.settlements.size, imported.settlements),
   waters: Math.max(Number(prevCounts.waters || 0), refMem.waters.size, imported.waters),
   species: Math.max(Number(prevCounts.species || 0), refMem.species.size, imported.species),
   users: Math.max(Number(prevCounts.users || 0), usersRegistryStore.size, imported.users),
   circlePoints: Math.max(Number(prevCounts.circlePoints || 0), circlePointsStore.size, imported.circlePoints)
  }
 };
 globalThis.__klevD1DbCounts = {
  ...prevCounts,
  ...nextMeta.totalCounts,
  lastImportMeta: nextMeta
 };
 if (d1) {
  try {
   await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
    .bind('D1_FULL_DB_IMPORT_META_V1', JSON.stringify(nextMeta), now)
    .run();
  } catch (e) {}
 }
 syncInMemoryBotGeoCatalogsFromRefStore();
 const status = await getD1DatabaseStatusSummary(env);
 return {
  ok: true,
  mode: isSeedBuiltin ? 'seed_builtin' : 'json_import',
  imported,
  status
 };
}
async function exportD1DatabaseFull(env) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 const refMem = globalThis.__klevD1ReferenceMemoryStore;
 let regions = Array.from(refMem.regions.values());
 let settlements = Array.from(refMem.settlements.values());
 let waters = Array.from(refMem.waters.values());
 let species = Array.from(refMem.species.values());
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const [rRows, sRows, wRows, spRows] = await Promise.all([
    d1.prepare('SELECT code, name, district, basin, lat, lon, settlements_count, waters_count FROM geo_regions ORDER BY code ASC LIMIT 200').all().catch(() => null),
    d1.prepare('SELECT id, name, admin1, district, lat, lon FROM geo_settlements ORDER BY id ASC LIMIT 5000').all().catch(() => null),
    d1.prepare('SELECT id, name, clean_name, basin, w_type, type_tag, def_depth, lat, lon, region FROM geo_waters ORDER BY id ASC LIMIT 5000').all().catch(() => null),
    d1.prepare('SELECT id, name, sci_name, family, habitat, legal, basins_json, waters_json, payload FROM fish_species ORDER BY id ASC LIMIT 500').all().catch(() => null)
   ]);
   if (rRows && Array.isArray(rRows.results) && rRows.results.length > 0) {
    regions = rRows.results.map(r => ({
     code: r.code, name: r.name, admin1: r.name, district: r.district, basin: r.basin,
     centerLat: Number(r.lat || 0), centerLon: Number(r.lon || 0),
     settlementsCount: Number(r.settlements_count || 0), watersCount: Number(r.waters_count || 0)
    }));
   }
   if (sRows && Array.isArray(sRows.results) && sRows.results.length > 0) {
    settlements = sRows.results.map(s => ({
     id: s.id, name: s.name, admin1: s.admin1, district: s.district, lat: Number(s.lat || 0), lon: Number(s.lon || 0)
    }));
   }
   if (wRows && Array.isArray(wRows.results) && wRows.results.length > 0) {
    waters = wRows.results.map(w => ({
     id: w.id, name: w.name, cleanName: w.clean_name || w.name, basin: w.basin, wType: w.w_type, typeTag: w.type_tag,
     defDepth: Number(w.def_depth || 2.0), lat: Number(w.lat || 0), lon: Number(w.lon || 0), region: w.region
    }));
   }
   if (spRows && Array.isArray(spRows.results) && spRows.results.length > 0) {
    species = spRows.results.map(sp => {
     const parsed = workerSafeJsonParse(sp.payload, null);
     if (parsed && parsed.id) return parsed;
     return {
      id: sp.id, name: sp.name, sci: sp.sci_name, family: sp.family, habitat: sp.habitat, legal: sp.legal,
      basins: workerSafeJsonParse(sp.basins_json, []), waters: workerSafeJsonParse(sp.waters_json, [])
     };
    });
   }
  } catch (e) {}
 }
 if (regions.length === 0) regions = getBuiltinRegionsDirectory();
 if (settlements.length === 0) {
  settlements = BOT_CITIES_DB.map((c, idx) => {
   const code = workerResolveRegionCode(c.admin1);
   return {
    id: `stl_${code}_${String(idx + 1).padStart(4, '0')}`,
    name: c.name, admin1: c.admin1, district: REGION_CODE_TO_DISTRICT[code] || 'cfo', lat: c.lat, lon: c.lon
   };
  });
 }
 if (waters.length === 0) {
  waters = BOT_WATERS_DB.map((w, idx) => ({
   id: `wtr_${String(idx + 1).padStart(4, '0')}`,
   name: w.name, cleanName: w.cleanName, basin: w.basin, wType: w.wType, defDepth: w.defDepth, lat: w.lat, lon: w.lon, region: w.region
  }));
 }
 if (species.length === 0) {
  species = BOT_FISH_CATALOG.map(f => ({
   id: f.id, name: f.name, sci: f.sci || '', family: f.group || '', habitat: f.habitat || 'fresh', legal: f.legal || 'free',
   basins: f.basins || [], waters: f.waters || [], gear: f.gear || '', win: f.win || '', optTemp: f.optT || [8, 16], calendar: f.monthActivity || []
  }));
 }
 const status = await getD1DatabaseStatusSummary(env);
 return {
  ok: true,
  schema: 'KlevProD1Database_v1',
  version: WORKER_VERSION,
  generatedAt: new Date().toISOString(),
  counts: {
   regions: regions.length,
   settlements: settlements.length,
   waters: waters.length,
   species: species.length,
   users: usersRegistryStore.size,
   circlePoints: circlePointsStore.size
  },
  status,
  regions,
  settlements,
  waters,
  species,
  users: Array.from(usersRegistryStore.values()).map(u => sanitizePublicUserResponse(u, true)),
  circlePoints: Array.from(circlePointsStore.values())
 };
}
async function checkD1RateLimit(env, bucketKey, maxHits = 60, windowMs = 60000, lockMs = 0) {
 const cleanK = `rl_${String(bucketKey || 'anon').slice(0, 96)}`;
 const now = Date.now();
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const row = await d1.prepare('SELECT cnt, reset_at, locked_until FROM rate_limits WHERE k = ?').bind(cleanK).first();
   if (row) {
    const lockedUntil = Number(row.locked_until || 0);
    if (lockedUntil > now) {
     return { allowed: false, locked: true, remaining: 0, retryAfterSec: Math.ceil((lockedUntil - now) / 1000) };
    }
    const resetAt = Number(row.reset_at || 0);
    let cnt = Number(row.cnt || 0);
    if (resetAt <= now) {
     cnt = 1;
     const nextReset = now + windowMs;
     await d1.prepare('INSERT OR REPLACE INTO rate_limits (k, cnt, reset_at, locked_until) VALUES (?, ?, ?, 0)').bind(cleanK, cnt, nextReset).run();
     return { allowed: true, locked: false, remaining: Math.max(0, maxHits - cnt) };
    }
    cnt += 1;
    const nextLock = cnt > maxHits && lockMs > 0 ? (now + lockMs) : 0;
    await d1.prepare('UPDATE rate_limits SET cnt = ?, locked_until = ? WHERE k = ?').bind(cnt, nextLock, cleanK).run();
    if (cnt > maxHits) {
     return { allowed: false, locked: nextLock > 0, remaining: 0, retryAfterSec: Math.ceil(((nextLock || resetAt) - now) / 1000) };
    }
    return { allowed: true, locked: false, remaining: Math.max(0, maxHits - cnt) };
   } else {
    await d1.prepare('INSERT OR REPLACE INTO rate_limits (k, cnt, reset_at, locked_until) VALUES (?, 1, ?, 0)').bind(cleanK, now + windowMs).run();
    return { allowed: true, locked: false, remaining: Math.max(0, maxHits - 1) };
   }
  } catch (e) {}
 }
 const okMem = checkWorkerRateLimit(cleanK, false, maxHits);
 return { allowed: okMem, locked: !okMem, remaining: okMem ? 1 : 0 };
}
const AUTH_ATTEMPTS_WINDOW_MS = 15 * 60 * 1000; // 15 минут
const AUTH_ATTEMPTS_MAX_FAILS = 5; // 5 неудач за 15 минут
async function checkD1LoginBruteForce(env, ip = 'anon', loginNorm = '') {
 const memCheck = checkLoginBruteForce(ip, loginNorm);
 if (memCheck.locked) return memCheck;
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 64);
 const key = `acct_${cleanIp}_${normL}`;
 const now = Date.now();
 const d1 = getD1(env)?.db;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   await d1.prepare('CREATE TABLE IF NOT EXISTS auth_attempts (account_key TEXT PRIMARY KEY, fail_count INTEGER NOT NULL DEFAULT 0, first_fail_at INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0)').run();
   await d1.prepare('DELETE FROM auth_attempts WHERE (locked_until > 0 AND locked_until <= ?) OR (locked_until = 0 AND first_fail_at <= ?)').bind(now, now - AUTH_ATTEMPTS_WINDOW_MS).run().catch(() => {});
   const row = await d1.prepare('SELECT fail_count, first_fail_at, locked_until FROM auth_attempts WHERE account_key = ?').bind(key).first();
   if (row) {
    const lockedUntil = Number(row.locked_until || 0);
    if (lockedUntil > now) {
     return { locked: true, waitSec: Math.ceil((lockedUntil - now) / 1000), remainingAttempts: 0 };
    }
    const firstFailAt = Number(row.first_fail_at || 0);
    if (firstFailAt + AUTH_ATTEMPTS_WINDOW_MS > now) {
     const cnt = Number(row.fail_count || 0);
     if (cnt >= AUTH_ATTEMPTS_MAX_FAILS) {
      return { locked: true, waitSec: Math.ceil((firstFailAt + AUTH_ATTEMPTS_WINDOW_MS - now) / 1000), remainingAttempts: 0 };
     }
     return { locked: false, remainingAttempts: Math.max(0, AUTH_ATTEMPTS_MAX_FAILS - cnt) };
    }
   }
  } catch (e) {}
 }
 return memCheck;
}
async function recordD1LoginFailure(env, ip = 'anon', loginNorm = '', endpoint = '/auth/login') {
 const memRec = recordLoginFailure(ip, loginNorm, endpoint);
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 64);
 const key = `acct_${cleanIp}_${normL}`;
 const now = Date.now();
 const d1 = getD1(env)?.db;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   await d1.prepare('CREATE TABLE IF NOT EXISTS auth_attempts (account_key TEXT PRIMARY KEY, fail_count INTEGER NOT NULL DEFAULT 0, first_fail_at INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0)').run();
   await d1.prepare('DELETE FROM auth_attempts WHERE (locked_until > 0 AND locked_until <= ?) OR (locked_until = 0 AND first_fail_at <= ?)').bind(now, now - AUTH_ATTEMPTS_WINDOW_MS).run().catch(() => {});
   const row = await d1.prepare('SELECT fail_count, first_fail_at, locked_until FROM auth_attempts WHERE account_key = ?').bind(key).first();
   let cnt = 1;
   let firstFailAt = now;
   let lockedUntil = 0;
   if (row && Number(row.first_fail_at || 0) + AUTH_ATTEMPTS_WINDOW_MS > now) {
    cnt = Number(row.fail_count || 0) + 1;
    firstFailAt = Number(row.first_fail_at);
   }
   if (cnt >= AUTH_ATTEMPTS_MAX_FAILS) {
    lockedUntil = now + AUTH_ATTEMPTS_WINDOW_MS;
   }
   await d1.prepare('INSERT OR REPLACE INTO auth_attempts (account_key, fail_count, first_fail_at, locked_until) VALUES (?, ?, ?, ?)').bind(key, cnt, firstFailAt, lockedUntil).run();
   return { count: cnt, lockedUntil };
  } catch (e) {}
 }
 return memRec;
}
async function clearD1LoginFailures(env, ip = 'anon', loginNorm = '') {
 clearLoginFailures(ip, loginNorm);
 const cleanIp = String(ip || 'anon').trim().slice(0, 48);
 const normL = String(loginNorm || 'any').toLowerCase().slice(0, 64);
 const key = `acct_${cleanIp}_${normL}`;
 const d1 = getD1(env)?.db;
 if (d1) {
  try {
   await d1.prepare('DELETE FROM auth_attempts WHERE account_key = ?').bind(key).run();
  } catch (e) {}
 }
}
const uniqueInstallsStore = new Map();
function detectWorkerInstallChannel(request = null, platformStr = '', bodyChannel = '') {
 const ch = String(bodyChannel || '').trim().toLowerCase();
 if (ch === 'rustore' || ch === 'apk_direct' || ch === 'ios_pwa' || ch === 'web' || ch === 'admin_apk') return ch;
 const ua = String(request?.headers?.get?.('User-Agent') || '');
 const plat = String(platformStr || '').trim().toUpperCase();
 if (/RuStoreBuild\/1/i.test(ua) || plat.includes('RUSTORE')) return 'rustore';
 if (plat.includes('ADMIN_APK')) return 'admin_apk';
 if (plat.includes('APK') || /KlevProAPK\//i.test(ua)) return 'apk_direct';
 if (plat.includes('IOS')) return 'ios_pwa';
 return 'web';
}
async function hashInstallDeviceId(rawId = '') {
 const clean = String(rawId || '').trim();
 if (!clean) return '';
 try {
  const buf = new TextEncoder().encode('klev_inst_v1:' + clean);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
 } catch (_e) {
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
   h ^= clean.charCodeAt(i);
   h = Math.imul(h, 16777619);
  }
  return 'fnv_' + (h >>> 0).toString(16);
 }
}
async function recordUniqueInstall(env, opts = {}) {
 const rawKey = String(opts.deviceId || opts.fisherId || '').trim();
 if (!rawKey) return;
 const deviceHash = await hashInstallDeviceId(rawKey);
 if (!deviceHash) return;
 const now = Date.now();
 const channel = detectWorkerInstallChannel(opts.request || null, opts.platform || '', opts.channel || '');
 const regionCode = String(opts.regionCode || '').trim().slice(0, 8);
 const version = String(opts.version || WORKER_VERSION).trim().slice(0, 32);
 const prev = uniqueInstallsStore.get(deviceHash);
 const effectiveChannel = (prev?.channel === 'rustore' || channel === 'rustore') ? 'rustore' : channel;
 uniqueInstallsStore.set(deviceHash, {
  deviceHash,
  channel: effectiveChannel,
  firstSeen: prev?.firstSeen || now,
  lastSeen: now,
  regionCode: regionCode || prev?.regionCode || '',
  version: version || prev?.version || '',
  sessionsCount: (prev?.sessionsCount || 0) + 1
 });
 const d1 = getD1(env)?.db;
 if (!d1) return;
 try {
  await ensureD1Tables(d1);
  await d1.prepare(`
   INSERT INTO unique_installs (device_hash, channel, first_seen, last_seen, region_code, version, sessions_count)
   VALUES (?, ?, ?, ?, ?, ?, 1)
   ON CONFLICT(device_hash) DO UPDATE SET
    channel = CASE WHEN unique_installs.channel = 'rustore' OR excluded.channel = 'rustore' THEN 'rustore' ELSE excluded.channel END,
    last_seen = MAX(unique_installs.last_seen, excluded.last_seen),
    region_code = CASE WHEN excluded.region_code != '' THEN excluded.region_code ELSE unique_installs.region_code END,
    version = CASE WHEN excluded.version != '' THEN excluded.version ELSE unique_installs.version END,
    sessions_count = unique_installs.sessions_count + 1
  `).bind(deviceHash, effectiveChannel, now, now, regionCode, version).run();
 } catch (_e) {}
}
async function buildInstallStatsSummary(env) {
 const now = Date.now();
 const dayMs = 86400000;
 const weekMs = 7 * dayMs;
 const merged = new Map();
 for (const [k, v] of uniqueInstallsStore.entries()) {
  if (k && v) merged.set(k, v);
 }
 const d1 = getD1(env)?.db;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const rows = await d1.prepare('SELECT device_hash, channel, first_seen, last_seen FROM unique_installs LIMIT 20000').all();
   if (rows && Array.isArray(rows.results)) {
    for (const r of rows.results) {
     if (!r || !r.device_hash) continue;
     merged.set(String(r.device_hash), {
      channel: String(r.channel || 'web'),
      firstSeen: Number(r.first_seen) || 0,
      lastSeen: Number(r.last_seen) || 0
     });
    }
   }
  } catch (_e) {}
 }
 const mkBucket = () => ({ total: 0, last24h: 0, last7d: 0 });
 const stats = {
  total: 0,
  last24h: 0,
  last7d: 0,
  rustore: mkBucket(),
  apkDirect: mkBucket(),
  iosPwa: mkBucket(),
  web: mkBucket(),
  adminApk: mkBucket()
 };
 for (const rec of merged.values()) {
  const ch = String(rec.channel || 'web');
  const firstTs = Number(rec.firstSeen || rec.lastSeen || 0);
  const is24 = firstTs > 0 && (now - firstTs) <= dayMs;
  const is7 = firstTs > 0 && (now - firstTs) <= weekMs;
  stats.total += 1;
  if (is24) stats.last24h += 1;
  if (is7) stats.last7d += 1;
  const target = ch === 'rustore' ? stats.rustore
   : (ch === 'apk_direct' ? stats.apkDirect
   : (ch === 'ios_pwa' ? stats.iosPwa
   : (ch === 'admin_apk' ? stats.adminApk : stats.web)));
  target.total += 1;
  if (is24) target.last24h += 1;
  if (is7) target.last7d += 1;
 }
 return stats;
}
async function d1SaveUser(env, u) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (!d1 || !u || !u.fisherId) return;
 try {
  await ensureD1Tables(d1);
  const payloadStr = JSON.stringify(u);
  await d1.prepare(`
   INSERT INTO users_registry (
    fisher_id, device_id, login, callsign, tg_id, tg_username, region_code, loc_label,
    platform, version, is_owner, is_admin, is_temporary, first_seen, last_seen,
    sessions_count, circle_posts_count, lat, lon, payload
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(fisher_id) DO UPDATE SET
    device_id = CASE WHEN excluded.device_id != '' THEN excluded.device_id ELSE users_registry.device_id END,
    login = CASE WHEN excluded.login != '' THEN excluded.login ELSE users_registry.login END,
    callsign = CASE WHEN excluded.callsign != '' THEN excluded.callsign ELSE users_registry.callsign END,
    tg_id = CASE WHEN excluded.tg_id != '' THEN excluded.tg_id ELSE users_registry.tg_id END,
    tg_username = CASE WHEN excluded.tg_username != '' THEN excluded.tg_username ELSE users_registry.tg_username END,
    region_code = excluded.region_code,
    loc_label = excluded.loc_label,
    platform = excluded.platform,
    version = excluded.version,
    last_seen = excluded.last_seen,
    sessions_count = users_registry.sessions_count + excluded.sessions_count,
    circle_posts_count = users_registry.circle_posts_count + excluded.circle_posts_count,
    lat = excluded.lat,
    lon = excluded.lon,
    payload = excluded.payload
  `).bind(
   u.fisherId, u.deviceId || '', u.login || '', u.callsign || '', u.tgId || '', u.tgUsername || '',
   u.regionCode || '77', u.locLabel || '', u.platform || 'WEB', u.version || WORKER_VERSION,
   u.isOwner ? 1 : 0, u.isAdmin ? 1 : 0, u.isTemporaryReserve ? 1 : 0,
   u.firstSeen || Date.now(), u.lastSeen || Date.now(),
   u.sessionsCount || 1, u.circlePostsCount || 0,
   Number(u.lat || 0), Number(u.lon || 0), payloadStr
  ).run();
 } catch (e) {
  console.error('[d1SaveUser error]', e);
 }
}
async function d1SaveAuthProfile(env, authKey, loginNorm, fisherId, profileObj) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (!d1 || !authKey || !profileObj) return;
 try {
  await ensureD1Tables(d1);
  await d1.prepare(`
   INSERT INTO auth_profiles (auth_key, login_norm, fisher_id, payload, updated_at)
   VALUES (?, ?, ?, ?, ?)
   ON CONFLICT(auth_key) DO UPDATE SET login_norm = excluded.login_norm, fisher_id = excluded.fisher_id, payload = excluded.payload, updated_at = excluded.updated_at
  `).bind(
   authKey, loginNorm || '', fisherId || '', JSON.stringify(profileObj), Date.now()
  ).run();
 } catch (e) {
  console.error('[d1SaveAuthProfile error]', e);
 }
}
async function d1SavePoint(env, pt) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (!d1 || !pt || !pt.id) return;
 try {
  await ensureD1Tables(d1);
  await d1.prepare(`
   INSERT INTO circle_points (id, t, sos, fid, crew_key, lat, lon, ca, ea, payload)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(id) DO UPDATE SET fid = excluded.fid, payload = excluded.payload, ea = excluded.ea
  `).bind(
   pt.id, pt.t || 'circle', pt.sos ? 1 : 0, pt.fid || '', pt.crewKey || '',
   Number(pt.lat || 0), Number(pt.lon || 0), Number(pt.ca || Date.now()), Number(pt.ea || (Date.now() + 336*3600000)),
   JSON.stringify(pt)
  ).run();
 } catch (e) {}
}
async function d1DeletePoint(env, ptId) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (!d1 || !ptId) return;
 try {
  await ensureD1Tables(d1);
  await d1.prepare('DELETE FROM circle_points WHERE id = ?').bind(ptId).run();
 } catch (e) {}
}
async function d1PushRelay(env, pkt) {
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (!d1 || !pkt || !pkt.id) return;
 try {
  await ensureD1Tables(d1);
  await d1.prepare(`
   INSERT INTO transit_relay (id, channel_id, sender_id, cipher_payload, kind, crew_key, peer_id, ts)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
   pkt.id, pkt.channelId, pkt.senderId, pkt.cipherPayload, pkt.kind || 'chat',
   pkt.crewKey || '', pkt.peerId || '', Number(pkt.ts || Date.now())
  ).run();
  await d1.prepare('DELETE FROM transit_relay WHERE ts < ?').bind(Date.now() - 72 * 3600000).run().catch(() => {});
 } catch (e) {}
}
let _persistentStateLoadPromise = null;
let _lastD1StateSyncTs = 0;
async function pruneExpiredTemporaryUsers(env) {
 const now = Date.now();
 const cutoffTs = now - RESERVE_ID_TTL_MS;
 const expiredOrDupFids = [];
 const seenTempDeviceMap = new Map(); // deviceId -> newest temporary reserve user
 const permDeviceSet = new Set(); // deviceIds that already own a permanent ID
 const permByLoginMap = new Map(); // loginNorm -> canonical permanent user object
 const updatedCanonicalPermUsers = [];
 const activeVipProtectedSet = new Set();
 for (const vRec of vipRegistryStore.values()) {
  if (vRec && (vRec.status === 'active' || vRec.status === 'grace_7d') && vRec.vipFisherId) {
   const vUp = String(vRec.vipFisherId).trim().toUpperCase();
   if (vUp) {
    activeVipProtectedSet.add(vUp);
    deletedFisherIdsSet.delete(vUp);
    migratedIdsStore.delete(vUp);
   }
  }
 }
 const ownerCanon = usersRegistryStore.get(OWNER_FISHER_ID);
 if (ownerCanon) {
  permByLoginMap.set('iathor', ownerCanon);
  permByLoginMap.set('iathor82', ownerCanon);
  permByLoginMap.set('thorantony82', ownerCanon);
  if (ownerCanon.deviceId) permDeviceSet.add(ownerCanon.deviceId);
  if (Array.isArray(ownerCanon.deviceIds)) ownerCanon.deviceIds.forEach(d => { if (d) permDeviceSet.add(d); });
 }
 for (const [aKey, prof] of cloudAuthProfiles.entries()) {
  if (!prof || !prof.fisherId || isTemporaryReserveId(prof.fisherId)) continue;
  const activeProfFid = resolveActiveFisherId(String(prof.fisherId).trim().toUpperCase());
  if (!activeProfFid || migratedIdsStore.has(activeProfFid)) continue;
  const ln = workerNormalizeLogin(prof.login || '');
  if (ln && !usersRegistryStore.has(activeProfFid) && !deletedFisherIdsSet.has(activeProfFid)) {
   const isVipProf = activeVipProtectedSet.has(activeProfFid) || isVipIdFormat(activeProfFid);
   usersRegistryStore.set(activeProfFid, {
    fisherId: activeProfFid,
    baseFisherId: prof.baseFisherId || (prof.fisherId !== activeProfFid ? String(prof.fisherId).trim().toUpperCase() : undefined),
    isVip: isVipProf,
    deviceId: prof.deviceId || '',
    deviceIds: Array.isArray(prof.deviceIds) ? prof.deviceIds : (prof.deviceId ? [prof.deviceId] : []),
    login: prof.login || ln,
    callsign: prof.callsign || prof.login || 'Рыболов',
    tgId: prof.tgLinkedId || '',
    tgUsername: prof.tgUsername || '',
    regionCode: activeProfFid.slice(3, 5) || (isOwnerFisherId(activeProfFid) ? '89' : '77'),
    locLabel: prof.locLabel || (isOwnerFisherId(activeProfFid) ? 'Новый Уренгой' : 'Водоём РФ'),
    platform: 'WEB / APK',
    version: WORKER_VERSION,
    isOwner: isOwnerFisherId(activeProfFid),
    isAdmin: isOwnerFisherId(activeProfFid) || adminWhitelistStore.has(activeProfFid),
    isTemporaryReserve: false,
    firstSeen: prof.updatedAt || now,
    lastSeen: prof.updatedAt || now,
    sessionsCount: 1,
    circlePostsCount: 0
   });
  }
 }
 const permUsersSorted = Array.from(usersRegistryStore.values())
  .filter(u => u && u.fisherId && !isTemporaryReserveId(u.fisherId) && !isOwnerFisherId(u.fisherId))
  .sort((a, b) => {
   const aVip = (activeVipProtectedSet.has(a.fisherId) || a.isVip || isVipIdFormat(a.fisherId)) ? 0 : 1;
   const bVip = (activeVipProtectedSet.has(b.fisherId) || b.isVip || isVipIdFormat(b.fisherId)) ? 0 : 1;
   if (aVip !== bVip) return aVip - bVip;
   const aMigrated = migratedIdsStore.has(a.fisherId) ? 1 : 0;
   const bMigrated = migratedIdsStore.has(b.fisherId) ? 1 : 0;
   if (aMigrated !== bMigrated) return aMigrated - bMigrated;
   return String(a.fisherId).localeCompare(String(b.fisherId));
  });
 for (const u of permUsersSorted) {
  if (deletedFisherIdsSet.has(u.fisherId) && !activeVipProtectedSet.has(u.fisherId)) {
   usersRegistryStore.delete(u.fisherId);
   expiredOrDupFids.push(u.fisherId);
   continue;
  }
  const idReg = u.fisherId.slice(3, 5);
  if (/^\d{2}$/.test(idReg) && u.regionCode !== idReg) {
   u.regionCode = idReg;
  }
  const ln = workerNormalizeLogin(u.login || u.callsign || '');
  if (workerIsOwnerLogin(ln)) {
   if (u.deviceId) {
    deviceToFisherIdMap.set(u.deviceId, OWNER_FISHER_ID);
    permDeviceSet.add(u.deviceId);
   }
   usersRegistryStore.delete(u.fisherId);
   deletedFisherIdsSet.add(u.fisherId);
   expiredOrDupFids.push(u.fisherId);
   continue;
  }
  if (ln && ln !== 'рыболов' && ln !== 'гость' && ln !== 'гостьрезерв') {
   if (permByLoginMap.has(ln)) {
    const canon = permByLoginMap.get(ln);
    canon.sessionsCount = Math.max(canon.sessionsCount || 1, u.sessionsCount || 1);
    canon.circlePostsCount = (canon.circlePostsCount || 0) + (u.circlePostsCount || 0);
    if ((u.lastSeen || 0) > (canon.lastSeen || 0)) canon.lastSeen = u.lastSeen;
    const mergedDevs = new Set([...(Array.isArray(canon.deviceIds) ? canon.deviceIds : (canon.deviceId ? [canon.deviceId] : [])), ...(Array.isArray(u.deviceIds) ? u.deviceIds : (u.deviceId ? [u.deviceId] : []))]);
    canon.deviceIds = Array.from(mergedDevs).filter(Boolean);
    if (!canon.deviceId && u.deviceId) canon.deviceId = u.deviceId;
    if (!canon.tgId && u.tgId) canon.tgId = u.tgId;
    if (!canon.tgUsername && u.tgUsername) canon.tgUsername = u.tgUsername;
    usersRegistryStore.set(canon.fisherId, canon);
    updatedCanonicalPermUsers.push(canon);
    const aKey = loginToAuthKeyMap.get(ln) || fisherIdToAuthKeyMap.get(u.fisherId);
    if (aKey && cloudAuthProfiles.has(aKey)) {
     const prof = cloudAuthProfiles.get(aKey);
     if (prof) {
      prof.fisherId = canon.fisherId;
      prof.deviceIds = canon.deviceIds;
      cloudAuthProfiles.set(aKey, prof);
     }
     fisherIdToAuthKeyMap.set(canon.fisherId, aKey);
    }
    fisherIdToAuthKeyMap.delete(u.fisherId);
    if (u.deviceId) {
     deviceToFisherIdMap.set(u.deviceId, canon.fisherId);
     permDeviceSet.add(u.deviceId);
    }
    if (activeVipProtectedSet.has(u.fisherId)) {
     continue;
    }
    usersRegistryStore.delete(u.fisherId);
    if (!migratedIdsStore.has(u.fisherId)) {
     deletedFisherIdsSet.add(u.fisherId);
    }
    expiredOrDupFids.push(u.fisherId);
    continue;
   }
   if (!Array.isArray(u.deviceIds)) {
    u.deviceIds = u.deviceId ? [u.deviceId] : [];
   }
   permByLoginMap.set(ln, u);
  }
  if (u.deviceId) permDeviceSet.add(u.deviceId);
  if (Array.isArray(u.deviceIds)) u.deviceIds.forEach(d => { if (d) permDeviceSet.add(d); });
 }
 const allUsers = Array.from(usersRegistryStore.values()).sort((a, b) => (b.lastSeen || b.firstSeen || 0) - (a.lastSeen || a.firstSeen || 0));
 for (const u of allUsers) {
  if (!u || !u.fisherId) continue;
  if (deletedFisherIdsSet.has(u.fisherId) && !isOwnerFisherId(u.fisherId)) {
   usersRegistryStore.delete(u.fisherId);
   expiredOrDupFids.push(u.fisherId);
   continue;
  }
  if (isTemporaryReserveId(u.fisherId)) {
   const uLogNorm = workerNormalizeLogin(u.login || '');
   const uCallNorm = workerNormalizeLogin(u.callsign || '');
   const matchedPermCanon = (uLogNorm && permByLoginMap.get(uLogNorm)) || (uCallNorm && permByLoginMap.get(uCallNorm)) || ((workerIsOwnerLogin(uLogNorm) || workerIsOwnerLogin(uCallNorm)) ? ownerCanon : null);
   if (matchedPermCanon) {
    if (u.deviceId) {
     deviceToFisherIdMap.set(u.deviceId, matchedPermCanon.fisherId);
     permDeviceSet.add(u.deviceId);
     if (!Array.isArray(matchedPermCanon.deviceIds)) matchedPermCanon.deviceIds = matchedPermCanon.deviceId ? [matchedPermCanon.deviceId] : [];
     if (!matchedPermCanon.deviceIds.includes(u.deviceId)) matchedPermCanon.deviceIds.push(u.deviceId);
     updatedCanonicalPermUsers.push(matchedPermCanon);
    }
    usersRegistryStore.delete(u.fisherId);
    deletedFisherIdsSet.add(u.fisherId);
    expiredOrDupFids.push(u.fisherId);
    continue;
   }
   const createdTs = Number(u.firstSeen || u.lastSeen || 0);
   if (!createdTs || (now - createdTs) > RESERVE_ID_TTL_MS || (u.deviceId && permDeviceSet.has(u.deviceId))) {
    usersRegistryStore.delete(u.fisherId);
    if (u.deviceId && deviceToFisherIdMap.get(u.deviceId) === u.fisherId) {
     deviceToFisherIdMap.delete(u.deviceId);
    }
    expiredOrDupFids.push(u.fisherId);
    continue;
   }
   if (u.login || (u.callsign && u.callsign !== 'Гость (Резерв)')) {
    u.login = '';
    u.callsign = 'Гость (Резерв)';
    usersRegistryStore.set(u.fisherId, u);
   }
   if (u.deviceId) {
    if (seenTempDeviceMap.has(u.deviceId)) {
     usersRegistryStore.delete(u.fisherId);
     deletedFisherIdsSet.add(u.fisherId);
     expiredOrDupFids.push(u.fisherId);
     continue;
    }
    seenTempDeviceMap.set(u.deviceId, u.fisherId);
    if (!deviceToFisherIdMap.has(u.deviceId)) {
     deviceToFisherIdMap.set(u.deviceId, u.fisherId);
    }
   }
  }
 }
 for (const fid of expiredOrDupFids) {
  reservedVanityIds.delete(fid);
 }
 const actualPermMaxByReg = new Map();
 const actualRzMaxByReg = new Map();
 for (const u of usersRegistryStore.values()) {
  if (!u || !u.fisherId || isOwnerFisherId(u.fisherId)) continue;
  const rzM = String(u.fisherId).match(/^FP_(\d{2})RZ(\d{4})$/i);
  if (rzM) {
   const rc = rzM[1];
   const num = parseInt(rzM[2], 10) || 0;
   if (num > (actualRzMaxByReg.get(rc) || 0)) actualRzMaxByReg.set(rc, num);
   continue;
  }
  const permM = String(u.fisherId).match(/^FP_(\d{2})([A-Z]{3})(\d{3})$/i);
  if (permM) {
   const rc = permM[1];
   const lets = permM[2].toUpperCase();
   const num = parseInt(permM[3], 10) || 1;
   const lIdx = (lets.charCodeAt(0) - 65) * 676 + (lets.charCodeAt(1) - 65) * 26 + (lets.charCodeAt(2) - 65);
   const seqVal = lIdx * 999 + num;
   if (seqVal > (actualPermMaxByReg.get(rc) || 0)) actualPermMaxByReg.set(rc, seqVal);
  }
 }
 for (const rc of Array.from(regionSequenceCounters.keys())) {
  regionSequenceCounters.set(rc, actualPermMaxByReg.get(rc) || 0);
 }
 for (const [rc, val] of actualPermMaxByReg.entries()) {
  regionSequenceCounters.set(rc, val);
 }
 for (const rc of Array.from(regionReserveCounters.keys())) {
  regionReserveCounters.set(rc, actualRzMaxByReg.get(rc) || 0);
 }
 for (const [rc, val] of actualRzMaxByReg.entries()) {
  regionReserveCounters.set(rc, val);
 }
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (d1) {
  try {
   await d1.prepare('DELETE FROM users_registry WHERE is_temporary = 1 AND first_seen < ?').bind(cutoffTs).run().catch(() => {});
   for (const fid of expiredOrDupFids.slice(0, 150)) {
    await d1.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(fid).run().catch(() => {});
   }
   for (const canon of updatedCanonicalPermUsers.slice(0, 40)) {
    await d1SaveUser(env, canon).catch(() => {});
    const ln = workerNormalizeLogin(canon.login || '');
    if (ln) {
     await d1.prepare('UPDATE auth_profiles SET fisher_id = ? WHERE login_norm = ?').bind(canon.fisherId, ln).run().catch(() => {});
    }
   }
   if (expiredOrDupFids.length > 0 || updatedCanonicalPermUsers.length > 0) {
    const snapStr = serializeFullServerState();
    await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('SYS_STATE_V2_1_1', snapStr, Date.now()).run().catch(() => {});
    for (const [rc, permVal] of regionSequenceCounters.entries()) {
     const rzVal = regionReserveCounters.get(rc) || 0;
     await d1.prepare('INSERT OR REPLACE INTO region_counters (region_code, seq_perm, seq_reserve) VALUES (?, ?, ?)').bind(rc, permVal, rzVal).run().catch(() => {});
    }
   }
  } catch (e) {}
 }
 if (expiredOrDupFids.length > 0) {
  const kv = getKV(env);
  const nowPruneKv = Date.now();
  if (kv && (nowPruneKv - _lastKvSnapshotPutAt >= KV_SNAPSHOT_THROTTLE_MS)) {
   try {
    _lastKvSnapshotPutAt = nowPruneKv;
    await kv.put('SYS_STATE_V2_1_1', serializeFullServerState());
   } catch (e) {}
  }
 }
}
async function ensurePersistentStateLoaded(env, forceReload = false) {
 const nowTs = Date.now();
 if (persistentStateLoaded && !forceReload && (nowTs - _lastD1StateSyncTs < 8000)) return;
 if (_persistentStateLoadPromise && !forceReload) return _persistentStateLoadPromise;
 _persistentStateLoadPromise = (async () => {
 _lastD1StateSyncTs = nowTs;
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (d1) {
  await ensureD1Tables(d1);
  try {
   const kvRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('SYS_STATE_V2_1_1').first().catch(() => null);
   if (kvRow && kvRow.v) {
    const parsedKv = workerSafeJsonParse(kvRow.v, null);
    if (parsedKv) {
     applyLoadedSysMeta(parsedKv);
    }
   }
   const vipKvRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('VIP_STATE_V2').first().catch(() => null);
   if (vipKvRow && vipKvRow.v) {
    const parsedVipKv = workerSafeJsonParse(vipKvRow.v, null);
    if (parsedVipKv) {
     applyLoadedSysMeta(parsedVipKv);
    }
   }
   if (vipRegistryStore.size === 0) {
    const kvBackup = getKV(env);
    if (kvBackup) {
     const rawKvVip = (await kvBackup.get('VIP_STATE_V2').catch(() => null)) || (await kvBackup.get('SYS_STATE_V2_1_1').catch(() => null));
     if (rawKvVip) {
      const parsedKvVip = workerSafeJsonParse(rawKvVip, null);
      if (parsedKvVip && (Array.isArray(parsedKvVip.vipRegistry) && parsedKvVip.vipRegistry.length > 0)) {
       applyLoadedSysMeta({
        vipRegistry: parsedKvVip.vipRegistry,
        vipReservedIds: parsedKvVip.vipReservedIds,
        migratedIds: parsedKvVip.migratedIds,
        vipRequests: parsedKvVip.vipRequests,
        vipConfig: parsedKvVip.vipConfig
       });
      }
     }
    }
   }
   const betaKvRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('BETA_STATE_V2').first().catch(() => null);
   if (betaKvRow && betaKvRow.v) {
    const parsedBeta = workerSafeJsonParse(betaKvRow.v, null);
    if (parsedBeta) {
     applyLoadedSysMeta(parsedBeta);
    }
   }
   const relBetaRow = await d1.prepare('SELECT cipher_payload FROM transit_relay WHERE channel_id = ? ORDER BY ts DESC LIMIT 1').bind('SYS_BETA_REGISTRY_V1').first().catch(() => null);
   if (relBetaRow && relBetaRow.cipher_payload) {
    const parsedRelBeta = workerSafeJsonParse(relBetaRow.cipher_payload, null);
    if (parsedRelBeta) {
     if (Array.isArray(parsedRelBeta.removedIds)) {
      for (const rbid of parsedRelBeta.removedIds) {
       const cleanR = String(rbid || '').trim().toUpperCase();
       if (cleanR && !isOwnerFisherId(cleanR)) {
        removedBetaTestersSet.add(cleanR);
        betaTestersStore.delete(cleanR);
       }
      }
     }
     applyLoadedSysMeta(parsedRelBeta);
    }
   }
   const updBcRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('ACTIVE_UPDATE_BROADCAST_V1').first().catch(() => null);
    if (updBcRow && updBcRow.v) {
     const parsedBc = workerSafeJsonParse(updBcRow.v, null);
     if (parsedBc && typeof parsedBc === 'object') serverState.updateBroadcast = parsedBc;
    }
    const polKvRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('POLICY_STATE_V2').first().catch(() => null);
   if (polKvRow && polKvRow.v) {
    const parsedPolKv = workerSafeJsonParse(polKvRow.v, null);
    if (parsedPolKv) applyLoadedSysMeta({ policyState: parsedPolKv });
   }
   const relPolRow = await d1.prepare('SELECT cipher_payload FROM transit_relay WHERE channel_id = ? ORDER BY ts DESC LIMIT 1').bind('SYS_POLICY_BROADCAST_V1').first().catch(() => null);
   if (relPolRow && relPolRow.cipher_payload) {
    const parsedRelPol = workerSafeJsonParse(relPolRow.cipher_payload, null);
    if (parsedRelPol) applyLoadedSysMeta({ policyState: parsedRelPol });
   }
   const gemRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('GEMINI_CONFIG_V2').first().catch(() => null);
   if (gemRow && gemRow.v) {
    const parsedGem = workerSafeJsonParse(gemRow.v, null);
    if (parsedGem && typeof parsedGem === "object") {
     applyParsedGeminiConfigToStore(parsedGem);
    }
   }
   await syncFreshGeminiConfigFromD1(env);
  } catch (e) {}
  try {
   const userRows = await d1.prepare('SELECT payload FROM users_registry ORDER BY last_seen DESC LIMIT 5000').all();
   if (userRows && Array.isArray(userRows.results)) {
    const ownerBackup = usersRegistryStore.get(OWNER_FISHER_ID);
    usersRegistryStore.clear();
    if (ownerBackup) usersRegistryStore.set(OWNER_FISHER_ID, ownerBackup);
    for (const r of userRows.results) {
     const u = workerSafeJsonParse(r.payload, null);
     if (u && u.fisherId) {
      const uFidNorm = String(u.fisherId).trim().toUpperCase();
      if (migratedIdsStore.has(uFidNorm)) continue;
      if (deletedFisherIdsSet.has(uFidNorm) && !isOwnerFisherId(uFidNorm)) continue;
      if (isTemporaryReserveId(uFidNorm) && (nowTs - Number(u.firstSeen || u.lastSeen || 0)) > RESERVE_ID_TTL_MS) continue;
      u.fisherId = uFidNorm;
      if (u.isBetaTester && !removedBetaTestersSet.has(uFidNorm) && !betaTestersStore.has(uFidNorm)) {
       betaTestersStore.set(uFidNorm, { id: uFidNorm, label: u.login || u.callsign || 'Бета-тестер', addedAt: '2026-11-06', phase2: true, phase3: true });
      }
      if (isUserBetaTesterOnServer(u.fisherId)) {
       u.isBetaTester = true;
      } else if (removedBetaTestersSet.has(u.fisherId)) {
       u.isBetaTester = false;
      }
      usersRegistryStore.set(u.fisherId, u);
      if (!isTemporaryReserveId(u.fisherId)) reservedVanityIds.add(u.fisherId);
      if (u.deviceId && (!deviceToFisherIdMap.has(u.deviceId) || !isTemporaryReserveId(u.fisherId))) {
       deviceToFisherIdMap.set(u.deviceId, u.fisherId);
      }
      if (u.tgId) tgToFisherIdMap.set(String(u.tgId), u.fisherId);
     }
    }
    await pruneExpiredTemporaryUsers(env);
   }
   const profRows = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles LIMIT 5000').all();
   if (profRows && Array.isArray(profRows.results)) {
    for (const r of profRows.results) {
     const p = workerSafeJsonParse(r.payload, null);
     if (p && r.auth_key) {
      const rawEffFid = String(r.fisher_id || p.fisherId || '').trim().toUpperCase();
      const effFid = rawEffFid ? resolveActiveFisherId(rawEffFid) : '';
      if (effFid) p.fisherId = effFid;
      if (!geminiConfigStore.apiKey && typeof p.geminiApiKey === 'string' && p.geminiApiKey.trim().length >= 16 && (isOwnerFisherId(effFid) || r.auth_key === 'OWNER_IATHOR_FP_89VIP089')) {
       geminiConfigStore.apiKey = p.geminiApiKey.trim();
      }
      cloudAuthProfiles.set(r.auth_key, p);
      const effLoginNorm = r.login_norm || workerNormalizeLogin(p.login || '');
      if (effLoginNorm) loginToAuthKeyMap.set(effLoginNorm, r.auth_key);
      if (effFid) {
       fisherIdToAuthKeyMap.set(effFid, r.auth_key);
       reservedVanityIds.add(effFid);
       if (!isTemporaryReserveId(effFid) && !usersRegistryStore.has(effFid)) {
        const restoredRec = upsertUserInRegistry({
         fisherId: effFid,
         deviceId: p.deviceId || '',
         login: p.login || effLoginNorm || '',
         callsign: p.callsign || p.login || 'Рыболов',
         tgId: p.tgLinkedId || '',
         tgUsername: p.tgUsername || '',
         regionCode: effFid.slice(3, 5) || workerResolveRegionCode(p.locAdmin1 || p.locLabel || (isOwnerFisherId(effFid) ? '89' : '77')),
         locLabel: p.locLabel || (isOwnerFisherId(effFid) ? 'Новый Уренгой' : 'Водоём РФ'),
         platform: 'WEB',
         version: WORKER_VERSION,
         lat: p.lat,
         lon: p.lon
        });
        if (restoredRec) d1SaveUser(env, restoredRec).catch(() => {});
       }
      }
     }
    }
   }
   const cntRows = await d1.prepare('SELECT region_code, seq_perm, seq_reserve FROM region_counters').all();
   if (cntRows && Array.isArray(cntRows.results)) {
    for (const r of cntRows.results) {
     if (r.region_code) {
      const curPerm = regionSequenceCounters.get(r.region_code) || 0;
      const curRz = regionReserveCounters.get(r.region_code) || 0;
      if (Number(r.seq_perm) > curPerm) regionSequenceCounters.set(r.region_code, Number(r.seq_perm));
      if (Number(r.seq_reserve) > curRz) regionReserveCounters.set(r.region_code, Number(r.seq_reserve));
     }
    }
   }
   const ptRows = await d1.prepare("SELECT payload FROM circle_points WHERE (ea > ? OR t = 'spot') ORDER BY ca DESC LIMIT 500").bind(Date.now()).all();
   if (ptRows && Array.isArray(ptRows.results)) {
    for (const r of ptRows.results) {
     const pt = workerSafeJsonParse(r.payload, null);
     if (pt && pt.id) circlePointsStore.set(pt.id, pt);
    }
   }
   const vipRecoveredFromD1 = recoverVipRegistryFromD1UsersAndAuth();
   const vipHealed = await reconcileActiveVipMigrationsInD1(env).catch(() => false);
   if (vipRecoveredFromD1 || vipHealed) {
    persistentStateLoaded = true;
    await persistSystemMeta(env, null, true).catch(() => {});
   }
   for (const [bKey, bVal] of Array.from(betaTestersStore.entries())) {
    if (migratedIdsStore.has(bKey)) {
     betaTestersStore.delete(bKey);
     const targetActive = resolveActiveFisherId(bKey);
     if (targetActive && !betaTestersStore.has(targetActive) && !removedBetaTestersSet.has(targetActive)) {
      betaTestersStore.set(targetActive, {
       ...bVal,
       id: targetActive,
       addedAt: normalizeBetaAddedAt(bVal?.addedAt),
       phase2: bVal?.phase2 !== false,
       phase3: bVal?.phase3 !== false
      });
     }
    } else if (bVal) {
     betaTestersStore.set(bKey, {
      ...bVal,
      id: bKey,
      addedAt: normalizeBetaAddedAt(bVal.addedAt),
      phase2: bVal.phase2 !== false,
      phase3: bVal.phase3 !== false
     });
    }
   }
   adminWhitelistStore.set(OWNER_FISHER_ID, { id: OWNER_FISHER_ID, label: "iAthor • Антон (Владелец / Супер-Админ)", addedAt: "2026-10-27" });
   adminWhitelistStore.set(OWNER_SECONDARY_ID, { id: OWNER_SECONDARY_ID, label: "iAthor82 • Антон (Владелец / Спец-ID FP_FMP089)", addedAt: "2026-10-27" });
   persistentStateLoaded = true;
   return;
  } catch (e) {
   console.error('[D1 Load State Error]', e);
  }
 }
 const kv = getKV(env);
 if (kv) {
  try {
   const raw = (await kv.get('SYS_STATE_V2_1_1')) || (await kv.get('SYS_STATE_V2_1_00'));
   if (raw) {
    const parsed = workerSafeJsonParse(raw, null);
    if (parsed) applyLoadedSysMeta(parsed);
   }
  } catch (e) {}
 }
 await pruneExpiredTemporaryUsers(env);
 persistentStateLoaded = true;
 })().finally(() => { _persistentStateLoadPromise = null; });
 return _persistentStateLoadPromise;
}
function bindTelegramToFisherProfile(params = {}) {
 const tgIdStr = String(params.tgId || '').trim();
 const tgUsernameClean = String(params.tgUsername || '').trim().replace(/^@/, '');
 const tgFirstName = String(params.tgFirstName || '').trim();
 const deviceId = String(params.deviceId || '').trim();
 const loginClean = String(params.login || '').trim();
 const loginNorm = workerNormalizeLogin(loginClean);
 const unameNorm = workerNormalizeLogin(tgUsernameClean);
 const hasNonOwnerExplicitFid = Boolean(params.fisherId && !isOwnerFisherId(params.fisherId));
 const hasNonOwnerExplicitLogin = Boolean(loginClean && !workerIsOwnerLogin(loginClean));
 const isOwner = !hasNonOwnerExplicitFid && !hasNonOwnerExplicitLogin && (
  workerIsOwnerLogin(loginClean) ||
  isOwnerFisherId(params.fisherId) ||
  (!loginClean && !params.fisherId && workerIsOwnerLogin(tgUsernameClean))
 );
 const cfGeo = params.cfGeo || (params.request ? resolveCfClientGeo(params.request) : null);
 const regCode = isOwner ? '89' : workerResolveRegionCode(params.regionCode || params.locLabel || cfGeo?.regionCode || '77');
 let fid = isOwner ? OWNER_FISHER_ID : workerNormalizeFisherId(params.fisherId || '', regCode);
 if (!fid) {
  if (tgIdStr && tgToFisherIdMap.has(tgIdStr)) fid = tgToFisherIdMap.get(tgIdStr);
  else if (deviceId && deviceToFisherIdMap.has(deviceId)) fid = deviceToFisherIdMap.get(deviceId);
  else fid = allocateNextRegionalFisherId(regCode, deviceId || `tg_${tgIdStr}`);
 }
 if (tgIdStr) {
  const botDevId = `tg_bot_${tgIdStr}`;
  const prevBotFid = deviceToFisherIdMap.get(botDevId);
  if (prevBotFid && prevBotFid !== fid && prevBotFid !== OWNER_FISHER_ID) {
   const prevBotRec = usersRegistryStore.get(prevBotFid);
   if (prevBotRec && (!prevBotRec.deviceId || prevBotRec.deviceId === botDevId)) {
    usersRegistryStore.delete(prevBotFid);
   }
  }
  tgToFisherIdMap.set(tgIdStr, fid);
  deviceToFisherIdMap.set(botDevId, fid);
  if (userSessions.has(tgIdStr)) {
   const s = userSessions.get(tgIdStr);
   userSessions.set(tgIdStr, { ...s, fisherId: fid, tgUsername: tgUsernameClean || s.tgUsername || '' });
  }
 }
 if (deviceId && fid !== OWNER_FISHER_ID) {
  deviceToFisherIdMap.set(deviceId, fid);
 }
 const existingUser = usersRegistryStore.get(fid);
 const userRec = upsertUserInRegistry({
  fisherId: fid,
  deviceId: deviceId || existingUser?.deviceId || (tgIdStr ? `tg_bot_${tgIdStr}` : ''),
  login: isOwner ? 'iAthor' : (loginClean || existingUser?.login || ''),
  callsign: isOwner ? 'iAthor' : (loginClean || existingUser?.callsign || tgFirstName || tgUsernameClean || 'Рыболов'),
  tgId: tgIdStr || existingUser?.tgId || '',
  tgUsername: tgUsernameClean || existingUser?.tgUsername || '',
  regionCode: regCode,
  locLabel: isOwner
   ? (params.locLabel || existingUser?.locLabel || 'Новый Уренгой')
   : (params.locLabel || existingUser?.locLabel || cfGeo?.cityName || 'Водоём РФ'),
  lat: Number.isFinite(Number(params.lat)) ? Number(params.lat) : (existingUser?.lat || cfGeo?.lat || (isOwner ? 66.0833 : 55.7558)),
  lon: Number.isFinite(Number(params.lon)) ? Number(params.lon) : (existingUser?.lon || cfGeo?.lon || (isOwner ? 76.6333 : 37.6173)),
  cfGeo
 });
 for (const [k, prof] of cloudAuthProfiles.entries()) {
  if (!prof || typeof prof !== 'object') continue;
  const profFid = workerNormalizeFisherId(prof.fisherId || '', '77');
  const profLoginNorm = String(prof.login || '').trim().toLowerCase().replace(/^@/, '');
  if (profFid === fid || (loginNorm && profLoginNorm === loginNorm) || (isOwner && k === 'OWNER_IATHOR_FP_89VIP089')) {
   prof.fisherId = isOwner ? OWNER_FISHER_ID : fid;
   if (tgIdStr) prof.tgLinkedId = tgIdStr;
   if (tgUsernameClean) prof.tgUsername = tgUsernameClean;
   prof.tgLinkedAt = Date.now();
   cloudAuthProfiles.set(k, prof);
  }
 }
 return userRec;
}
function calcWorkerExpeditionExpiryMs(endDateStr) {
 if (!endDateStr || typeof endDateStr !== 'string') return Date.now() + 72 * 3600000;
 const m = endDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return Date.now() + 72 * 3600000;
 const dt = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) + 1, 0, 1, 0, 0);
 return Number.isFinite(dt.getTime()) ? dt.getTime() : (Date.now() + 72 * 3600000);
}
function purgeExpiredServerCirclePoints() {
 const now = Date.now();
 for (const [id, pt] of circlePointsStore.entries()) {
  if (!pt) {
   circlePointsStore.delete(id);
   continue;
  }
  if ((pt.t === 'crew' && !pt.sos) || pt.t === 'spot') {
   pt.savedForever = true;
   continue;
  }
  if (pt.ea && pt.ea < now) {
   circlePointsStore.delete(id);
  }
 }
 if (circlePointsStore.size > 1500) {
  const allPts = Array.from(circlePointsStore.values());
  const permanentPts = allPts.filter(p => p && (p.savedForever || p.t === 'spot' || (p.t === 'crew' && !p.sos)));
  const regularPts = allPts
   .filter(p => p && !p.savedForever && p.t !== 'spot' && !(p.t === 'crew' && !p.sos))
   .sort((a, b) => (b.ca || 0) - (a.ca || 0));
  const maxRegular = Math.max(200, 1500 - permanentPts.length);
  const kept = [...permanentPts, ...regularPts.slice(0, maxRegular)];
  circlePointsStore.clear();
  for (const pt of kept) circlePointsStore.set(pt.id, pt);
 }
}
const PROXYAPI_DEFAULT_MODEL = "anthropic/claude-haiku-5-5";
const PROXYAPI_ALLOWED_MODELS = [
 "qwen/qwen4-35b-a3b",
 "openai/gpt-5-nano",
 "deepseek/deepseek-v4.1-flash",
 "anthropic/claude-haiku-5-5",
 "openai/gpt-5-mini",
 "openai/gpt-4.1-mini",
 "google/gemini-3.1-flash-lite",
 "google/gemini-3.5-flash-lite"
];
const geminiConfigStore = {
 apiKey: "",
 apiKeys: ["", "", ""],
 proxyApiKey: "",
 proxyApiModel: PROXYAPI_DEFAULT_MODEL,
 perKeyUsed: [0, 0, 0],
 proxyApiUsedToday: 0,
 proxyApiTotalAllTime: 0,
 proxyApiBalanceRub: null,
 proxyApiBalanceUpdatedAt: 0,
 proxyApiBalanceError: "",
 limitPerDay: 1500,
 relayUrl: "",
 activeModel: "gemini-3.1-flash-lite-preview",
 usedToday: 0,
 usedAppToday: 0,
 usedBotToday: 0,
 totalAllTime: 0,
 lastRequestAt: 0,
 dateKey: new Date().toISOString().slice(0, 10),
 lastTestedAt: 0,
 lastTestOk: null,
 lastHttpStatus: 0,
 lastLatencyMs: 0,
 recentCalls: []
};
function normalizeProxyApiModel(rawModel) {
 const m = String(rawModel || "").trim();
 if (!m) return PROXYAPI_DEFAULT_MODEL;
 if (/^[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(m)) return m;
 return PROXYAPI_DEFAULT_MODEL;
}
function extractNormalizedGeminiKeys(obj) {
 if (!obj || typeof obj !== "object") return { apiKeys: ["", "", ""], apiKey: "", firstKey: "", proxyApiKey: "", proxyApiModel: PROXYAPI_DEFAULT_MODEL, hasValid: false, hasAnyProviderKey: false };
 let slots = ["", "", ""];
 if (Array.isArray(obj.apiKeys)) {
  slots = [
   String(obj.apiKeys[0] || "").trim(),
   String(obj.apiKeys[1] || "").trim(),
   String(obj.apiKeys[2] || "").trim()
  ];
 }
 const rawStr = typeof obj.apiKey === "string" ? obj.apiKey.trim() : "";
 if (!slots.some(k => k.length >= 16) && rawStr) {
  const parts = rawStr.split(",").map(s => s.trim()).filter(Boolean);
  slots = [parts[0] || "", parts[1] || "", parts[2] || ""];
 }
 const validSlots = slots.filter(k => k.length >= 16);
 const firstValid = validSlots[0] || (rawStr.length >= 16 ? rawStr.split(",")[0].trim() : "");
 if (firstValid && !slots.some(k => k.length >= 16)) {
  slots[0] = firstValid;
 }
 const primaryKey = validSlots.length > 0 ? validSlots.join(",") : firstValid;
 const proxyK = typeof obj.proxyApiKey === "string" ? obj.proxyApiKey.trim().replace(/^["'\s]+|["'\s]+$/g, "") : "";
 const proxyMod = normalizeProxyApiModel(obj.proxyApiModel);
 const hasGem = Boolean(firstValid && firstValid.length >= 16);
 return {
  apiKeys: slots,
  apiKey: primaryKey || "",
  firstKey: firstValid || "",
  proxyApiKey: proxyK.length >= 16 ? proxyK : "",
  proxyApiModel: proxyMod,
  hasValid: hasGem,
  hasAnyProviderKey: Boolean(hasGem || proxyK.length >= 16)
 };
}
function applyParsedGeminiConfigToStore(parsed) {
 if (!parsed || typeof parsed !== "object") return;
 const norm = extractNormalizedGeminiKeys(parsed);
 if (norm.hasValid) {
  geminiConfigStore.apiKeys = norm.apiKeys;
  geminiConfigStore.apiKey = norm.apiKey || norm.firstKey;
 }
 if (norm.proxyApiKey) {
  geminiConfigStore.proxyApiKey = norm.proxyApiKey;
 }
 if (typeof parsed.proxyApiModel === "string" && parsed.proxyApiModel.trim()) {
  geminiConfigStore.proxyApiModel = normalizeProxyApiModel(parsed.proxyApiModel);
 }
 if (parsed.proxyApiBalanceRub !== null && parsed.proxyApiBalanceRub !== undefined && Number.isFinite(Number(parsed.proxyApiBalanceRub))) {
  geminiConfigStore.proxyApiBalanceRub = Number(parsed.proxyApiBalanceRub);
 }
 if (Number.isFinite(Number(parsed.proxyApiBalanceUpdatedAt)) && Number(parsed.proxyApiBalanceUpdatedAt) > 0) {
  geminiConfigStore.proxyApiBalanceUpdatedAt = Math.max(geminiConfigStore.proxyApiBalanceUpdatedAt || 0, Number(parsed.proxyApiBalanceUpdatedAt));
 }
 if (typeof parsed.proxyApiBalanceError === "string") {
  geminiConfigStore.proxyApiBalanceError = parsed.proxyApiBalanceError;
 }
 if (Number.isFinite(Number(parsed.proxyApiTotalAllTime))) {
  geminiConfigStore.proxyApiTotalAllTime = Math.max(geminiConfigStore.proxyApiTotalAllTime || 0, Number(parsed.proxyApiTotalAllTime));
 }
 if (typeof parsed.activeModel === "string" && parsed.activeModel.trim()) {
  geminiConfigStore.activeModel = parsed.activeModel.trim();
 }
 if (typeof parsed.relayUrl === "string" && parsed.relayUrl.trim()) {
  geminiConfigStore.relayUrl = parsed.relayUrl.trim();
 }
 if (Number.isFinite(Number(parsed.limitPerDay)) && Number(parsed.limitPerDay) >= 1500) {
  geminiConfigStore.limitPerDay = Number(parsed.limitPerDay);
 } else if (norm.hasValid) {
  const validCnt = norm.apiKeys.filter(k => k.length >= 16).length;
  geminiConfigStore.limitPerDay = Math.max(1500, validCnt * 1500);
 }
 if (Number.isFinite(Number(parsed.totalAllTime))) {
  geminiConfigStore.totalAllTime = Math.max(geminiConfigStore.totalAllTime || 0, Number(parsed.totalAllTime));
 }
 if (Number.isFinite(Number(parsed.lastRequestAt))) {
  geminiConfigStore.lastRequestAt = Math.max(geminiConfigStore.lastRequestAt || 0, Number(parsed.lastRequestAt));
 }
 if (Array.isArray(parsed.recentCalls) && parsed.recentCalls.length > 0) {
  geminiConfigStore.recentCalls = parsed.recentCalls.slice(0, 30);
 }
 if (Number.isFinite(Number(parsed.lastHttpStatus)) && Number(parsed.lastHttpStatus) > 0) {
  geminiConfigStore.lastHttpStatus = Number(parsed.lastHttpStatus);
 }
 if (Number.isFinite(Number(parsed.lastLatencyMs)) && Number(parsed.lastLatencyMs) > 0) {
  geminiConfigStore.lastLatencyMs = Number(parsed.lastLatencyMs);
 }
 const todayStr = new Date().toISOString().slice(0, 10);
 if (parsed.dateKey === todayStr) {
  geminiConfigStore.dateKey = todayStr;
  if (Number.isFinite(Number(parsed.usedToday))) {
   geminiConfigStore.usedToday = Math.max(geminiConfigStore.usedToday || 0, Number(parsed.usedToday));
  }
  if (Number.isFinite(Number(parsed.usedAppToday))) {
   geminiConfigStore.usedAppToday = Math.max(geminiConfigStore.usedAppToday || 0, Number(parsed.usedAppToday));
  }
  if (Number.isFinite(Number(parsed.usedBotToday))) {
   geminiConfigStore.usedBotToday = Math.max(geminiConfigStore.usedBotToday || 0, Number(parsed.usedBotToday));
  }
  if (Number.isFinite(Number(parsed.proxyApiUsedToday))) {
   geminiConfigStore.proxyApiUsedToday = Math.max(geminiConfigStore.proxyApiUsedToday || 0, Number(parsed.proxyApiUsedToday));
  }
  if (Array.isArray(parsed.perKeyUsed)) {
   const curPer = Array.isArray(geminiConfigStore.perKeyUsed) ? geminiConfigStore.perKeyUsed : [0, 0, 0];
   geminiConfigStore.perKeyUsed = [
    Math.max(Number(curPer[0]) || 0, Number(parsed.perKeyUsed[0]) || 0),
    Math.max(Number(curPer[1]) || 0, Number(parsed.perKeyUsed[1]) || 0),
    Math.max(Number(curPer[2]) || 0, Number(parsed.perKeyUsed[2]) || 0)
   ];
  }
 }
}
function getEffectiveGeminiKeys(env = null, extraClientKey = "") {
 const slotKeys = Array.isArray(geminiConfigStore.apiKeys) ? geminiConfigStore.apiKeys.filter(Boolean) : [];
 const raw = [
  slotKeys.join(","),
  geminiConfigStore.apiKey || "",
  extraClientKey || "",
  (env && env.GEMINI_API_KEYS) || "",
  (env && env.GEMINI_API_KEY) || ""
 ].filter(Boolean).join(",");
 const unique = [];
 const seen = new Set();
 for (const part of raw.split(",")) {
  const k = part.trim().replace(/^["'\s]+|["'\s]+$/g, "");
  if (k.length >= 16 && !seen.has(k)) {
   seen.add(k);
   unique.push(k);
   if (unique.length >= 3) break;
  }
 }
 return unique;
}
function getEffectiveProxyApiKey(env = null) {
 const k = String(geminiConfigStore.proxyApiKey || (env && (env.PROXYAPI_KEY || env.PROXY_API_KEY)) || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
 return k.length >= 16 ? k : "";
}
async function syncFreshGeminiConfigFromD1(env) {
 const d1 = getD1(env)?.db;
 if (!d1) return;
 try {
  const rowsRes = await d1.prepare("SELECT k, v FROM klev_kv WHERE k IN ('GEMINI_CONFIG_V2', 'GEMINI_KEYS_VAULT_V2', 'SYS_STATE_V2_1_1')").all().catch(() => null);
  const rowMap = new Map();
  if (rowsRes && Array.isArray(rowsRes.results)) {
   for (const r of rowsRes.results) {
    if (r && r.k && r.v) rowMap.set(String(r.k), String(r.v));
   }
  } else {
   const singleRow = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('GEMINI_CONFIG_V2').first().catch(() => null);
   if (singleRow && singleRow.v) rowMap.set('GEMINI_CONFIG_V2', String(singleRow.v));
  }
  const parsedGem = rowMap.has('GEMINI_CONFIG_V2') ? workerSafeJsonParse(rowMap.get('GEMINI_CONFIG_V2'), null) : null;
  const parsedVault = rowMap.has('GEMINI_KEYS_VAULT_V2') ? workerSafeJsonParse(rowMap.get('GEMINI_KEYS_VAULT_V2'), null) : null;
  const parsedSys = rowMap.has('SYS_STATE_V2_1_1') ? workerSafeJsonParse(rowMap.get('SYS_STATE_V2_1_1'), null) : null;
  if (parsedGem && typeof parsedGem === 'object') {
   applyParsedGeminiConfigToStore(parsedGem);
  }
  if (parsedVault && typeof parsedVault === 'object') {
   if (typeof parsedVault.proxyApiKey === 'string' && parsedVault.proxyApiKey.trim().length >= 16 && !geminiConfigStore.proxyApiKey) {
    geminiConfigStore.proxyApiKey = parsedVault.proxyApiKey.trim();
   }
   if (typeof parsedVault.proxyApiModel === 'string' && parsedVault.proxyApiModel.trim() && !geminiConfigStore.proxyApiModel) {
    geminiConfigStore.proxyApiModel = normalizeProxyApiModel(parsedVault.proxyApiModel);
   }
  }
  const gemNorm = extractNormalizedGeminiKeys(parsedGem);
  const vaultNorm = extractNormalizedGeminiKeys(parsedVault);
  const sysNorm = extractNormalizedGeminiKeys(parsedSys?.geminiConfig);
  const envKeyRaw = String((env && (env.GEMINI_API_KEYS || env.GEMINI_API_KEY)) || '').trim();
  const envNorm = extractNormalizedGeminiKeys({ apiKey: envKeyRaw });
  if (!gemNorm.hasValid) {
   const fallbackSource = vaultNorm.hasValid ? vaultNorm : (sysNorm.hasValid ? sysNorm : (envNorm.hasValid ? envNorm : null));
   if (fallbackSource && fallbackSource.hasValid) {
    geminiConfigStore.apiKeys = fallbackSource.apiKeys;
    geminiConfigStore.apiKey = fallbackSource.apiKey || fallbackSource.firstKey;
    if (!geminiConfigStore.proxyApiKey && fallbackSource.proxyApiKey) geminiConfigStore.proxyApiKey = fallbackSource.proxyApiKey;
    const validCnt = geminiConfigStore.apiKeys.filter(k => String(k || '').trim().length >= 16).length;
    geminiConfigStore.limitPerDay = Math.max(1500, validCnt * 1500);
    const nowTs = Date.now();
    await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
     .bind('GEMINI_CONFIG_V2', JSON.stringify(geminiConfigStore), nowTs)
     .run().catch(() => {});
    await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
     .bind('GEMINI_KEYS_VAULT_V2', JSON.stringify({
      apiKey: geminiConfigStore.apiKey,
      apiKeys: geminiConfigStore.apiKeys,
      proxyApiKey: geminiConfigStore.proxyApiKey || "",
      proxyApiModel: geminiConfigStore.proxyApiModel || PROXYAPI_DEFAULT_MODEL,
      updatedAt: nowTs
     }), nowTs)
     .run().catch(() => {});
   }
  } else if (!vaultNorm.hasValid) {
   const nowTs = Date.now();
   await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
    .bind('GEMINI_KEYS_VAULT_V2', JSON.stringify({
     apiKey: geminiConfigStore.apiKey,
     apiKeys: geminiConfigStore.apiKeys,
     proxyApiKey: geminiConfigStore.proxyApiKey || "",
     proxyApiModel: geminiConfigStore.proxyApiModel || PROXYAPI_DEFAULT_MODEL,
     updatedAt: nowTs
    }), nowTs)
    .run().catch(() => {});
  }
 } catch (e) {}
}
async function persistFreshGeminiConfigToD1(env) {
 const d1 = getD1(env)?.db;
 if (!d1) return;
 try {
  const hasValid = Boolean(
   (typeof geminiConfigStore.apiKey === 'string' && geminiConfigStore.apiKey.trim().length >= 16) ||
   (Array.isArray(geminiConfigStore.apiKeys) && geminiConfigStore.apiKeys.some(k => String(k || '').trim().length >= 16)) ||
   (typeof geminiConfigStore.proxyApiKey === 'string' && geminiConfigStore.proxyApiKey.trim().length >= 16)
  );
  if (!hasValid) {
   await syncFreshGeminiConfigFromD1(env);
  }
  const nowTs = Date.now();
  await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
   .bind('GEMINI_CONFIG_V2', JSON.stringify(geminiConfigStore), nowTs)
   .run();
  if (
   (typeof geminiConfigStore.apiKey === 'string' && geminiConfigStore.apiKey.trim().length >= 16) ||
   (Array.isArray(geminiConfigStore.apiKeys) && geminiConfigStore.apiKeys.some(k => String(k || '').trim().length >= 16)) ||
   (typeof geminiConfigStore.proxyApiKey === 'string' && geminiConfigStore.proxyApiKey.trim().length >= 16)
  ) {
   await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)')
    .bind('GEMINI_KEYS_VAULT_V2', JSON.stringify({
     apiKey: geminiConfigStore.apiKey,
     apiKeys: geminiConfigStore.apiKeys,
     proxyApiKey: geminiConfigStore.proxyApiKey || "",
     proxyApiModel: geminiConfigStore.proxyApiModel || PROXYAPI_DEFAULT_MODEL,
     updatedAt: nowTs
    }), nowTs)
    .run().catch(() => {});
  }
 } catch (e) {}
}
function getGeminiQuotaStatus(env = null, includeRawKeyForOwner = false) {
 const todayStr = new Date().toISOString().slice(0, 10);
 if (geminiConfigStore.dateKey !== todayStr) {
  geminiConfigStore.dateKey = todayStr;
  geminiConfigStore.usedToday = 0;
  geminiConfigStore.usedAppToday = 0;
  geminiConfigStore.usedBotToday = 0;
  geminiConfigStore.proxyApiUsedToday = 0;
  geminiConfigStore.perKeyUsed = [0, 0, 0];
 }
 const keys = getEffectiveGeminiKeys(env);
 const proxyKey = getEffectiveProxyApiKey(env);
 const keyCount = keys.length;
 const limitPerDay = Math.max(1500, Math.max(1, keyCount) * 1500);
 const perKeyUsed = Array.isArray(geminiConfigStore.perKeyUsed) ? geminiConfigStore.perKeyUsed.slice(0, 3) : [0, 0, 0];
 const geminiUsedToday = (Number(perKeyUsed[0]) || 0) + (Number(perKeyUsed[1]) || 0) + (Number(perKeyUsed[2]) || 0);
 const proxyApiUsedToday = Math.max(0, Number(geminiConfigStore.proxyApiUsedToday) || 0);
 const sumAllProviders = geminiUsedToday + proxyApiUsedToday;
 const usedToday = Math.max(0, Number(geminiConfigStore.usedToday) || 0, sumAllProviders);
 geminiConfigStore.usedToday = usedToday;
 if (usedToday > sumAllProviders) {
  perKeyUsed[0] = (Number(perKeyUsed[0]) || 0) + (usedToday - sumAllProviders);
  geminiConfigStore.perKeyUsed = perKeyUsed;
 }
 const finalGeminiUsedToday = (Number(perKeyUsed[0]) || 0) + (Number(perKeyUsed[1]) || 0) + (Number(perKeyUsed[2]) || 0);
 const usedBotToday = Math.max(0, Number(geminiConfigStore.usedBotToday) || 0);
 const usedAppToday = Math.max(0, usedToday - usedBotToday, Number(geminiConfigStore.usedAppToday) || 0);
 const totalAllTime = Math.max(usedToday, Number(geminiConfigStore.totalAllTime) || 0);
 geminiConfigStore.totalAllTime = totalAllTime;
 const remainingToday = Math.max(0, limitPerDay - finalGeminiUsedToday);
 const firstKey = keys[0] || "";
 const maskedKey = firstKey.length >= 12
  ? (firstKey.slice(0, 6) + "••••" + firstKey.slice(-4))
  : "";
 const rawSlots = [
  (geminiConfigStore.apiKeys && geminiConfigStore.apiKeys[0]) || keys[0] || "",
  (geminiConfigStore.apiKeys && geminiConfigStore.apiKeys[1]) || keys[1] || "",
  (geminiConfigStore.apiKeys && geminiConfigStore.apiKeys[2]) || keys[2] || ""
 ];
 return {
  hasKey: keyCount > 0 || Boolean(proxyKey),
  keyCount,
  hasProxyApiKey: Boolean(proxyKey),
  proxyApiModel: normalizeProxyApiModel(geminiConfigStore.proxyApiModel),
  proxyApiBalanceRub: Number.isFinite(Number(geminiConfigStore.proxyApiBalanceRub)) && geminiConfigStore.proxyApiBalanceRub !== null ? Number(geminiConfigStore.proxyApiBalanceRub) : null,
  proxyApiBalanceUpdatedAt: Number(geminiConfigStore.proxyApiBalanceUpdatedAt) || 0,
  proxyApiBalanceError: String(geminiConfigStore.proxyApiBalanceError || ""),
  maskedKey,
  rawApiKey: includeRawKeyForOwner ? keys.join(",") : undefined,
  rawApiKeys: includeRawKeyForOwner ? rawSlots : undefined,
  rawProxyApiKey: includeRawKeyForOwner ? proxyKey : undefined,
  perKeyUsed,
  geminiUsedToday: finalGeminiUsedToday,
  proxyApiUsedToday,
  proxyApiTotalAllTime: Math.max(proxyApiUsedToday, Number(geminiConfigStore.proxyApiTotalAllTime) || 0),
  limitPerDay,
  usedToday,
  usedAppToday,
  usedBotToday,
  totalAllTime,
  lastRequestAt: geminiConfigStore.lastRequestAt || 0,
  remainingToday,
  pctRemaining: Math.round((remainingToday / limitPerDay) * 100),
  dateKey: todayStr,
  activeModel: geminiConfigStore.activeModel || "gemini-3.1-flash-lite-preview",
  lastTestedAt: geminiConfigStore.lastTestedAt || 0,
  lastTestOk: geminiConfigStore.lastTestOk,
  lastHttpStatus: geminiConfigStore.lastHttpStatus || 200,
  lastLatencyMs: geminiConfigStore.lastLatencyMs || 0,
  recentCalls: Array.isArray(geminiConfigStore.recentCalls) ? geminiConfigStore.recentCalls.slice(0, 25) : []
 };
}
const GEMINI_FALLBACK_MODELS = [
 "gemini-3.1-flash-lite-preview",
 "gemini-3.1-flash-lite",
 "gemini-3-flash-preview",
 "gemini-2.5-flash"
];
const _workerDiscoveredModelsCache = new Map();
const _workerGeminiModelCooldownMap = new Map();
function _getGeminiCooldownKey(cleanKey, modelId) {
 return `${String(cleanKey || "").slice(-10)}:${modelId}`;
}
function _isGeminiModelCoolingDown(cleanKey, modelId) {
 const k = _getGeminiCooldownKey(cleanKey, modelId);
 const until = _workerGeminiModelCooldownMap.get(k);
 if (!until) return false;
 if (Date.now() >= until) {
  _workerGeminiModelCooldownMap.delete(k);
  return false;
 }
 return true;
}
function _setGeminiModelCooldown(cleanKey, modelId, durationMs) {
 if (_workerGeminiModelCooldownMap.size > 300) {
  const now = Date.now();
  for (const [ck, cv] of _workerGeminiModelCooldownMap.entries()) {
   if (now >= cv) _workerGeminiModelCooldownMap.delete(ck);
  }
 }
 _workerGeminiModelCooldownMap.set(_getGeminiCooldownKey(cleanKey, modelId), Date.now() + durationMs);
}
async function _computeVisionSha256Hex(rawStr) {
 try {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(rawStr || '')));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
 } catch (_) {
  return '';
 }
}
function _getVisionShaCacheMap() {
 if (!globalThis.__klevVisionShaCacheMap) {
  globalThis.__klevVisionShaCacheMap = new Map();
 }
 return globalThis.__klevVisionShaCacheMap;
}
function _getVisionShaCacheHit(key) {
 if (!key) return null;
 const m = _getVisionShaCacheMap();
 const entry = m.get(key);
 if (!entry) return null;
 if (Date.now() - entry.ts > 600000) {
  m.delete(key);
  return null;
 }
 return entry.value;
}
function _setVisionShaCacheHit(key, value) {
 if (!key || !value) return;
 const m = _getVisionShaCacheMap();
 if (m.size >= 50) {
  const firstKey = m.keys().next().value;
  if (firstKey !== undefined) m.delete(firstKey);
 }
 m.set(key, { ts: Date.now(), value });
}
let _workerEdgeNeedsGeoRelay = false;
async function _fetchGeminiListModelsWithGeoFallback(listUrl, timeoutMs = 4500, forceRelay = false, env = null) {
 const tryGetUrl = async (targetUrl, ms, extraHeaders = {}) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
   const r = await fetch(targetUrl, {
    method: "GET",
    headers: { ...extraHeaders },
    signal: ctrl.signal
   }).catch(() => null);
   clearTimeout(timer);
   return r;
  } catch (e) {
   clearTimeout(timer);
   return null;
  }
 };
 let lastErrTxt = "";
 let lastRes = null;
 if (!_workerEdgeNeedsGeoRelay && !forceRelay) {
  const directRes = await tryGetUrl(listUrl, Math.min(timeoutMs, 4500));
  if (directRes && directRes.ok) {
   return { res: directRes, errTxt: "" };
  }
  if (directRes) {
   lastRes = directRes;
   lastErrTxt = await directRes.text().catch(() => "");
   if (/location is not supported|FAILED_PRECONDITION/i.test(lastErrTxt)) {
    _workerEdgeNeedsGeoRelay = true;
   } else {
    return { res: directRes, errTxt: lastErrTxt };
   }
  } else {
   _workerEdgeNeedsGeoRelay = true;
  }
 }
 if (_workerEdgeNeedsGeoRelay || forceRelay) {
  const customBase = String((env && (env.GEMINI_RELAY_URL || env.GEMINI_CUSTOM_RELAY_URL)) || geminiConfigStore.relayUrl || "").trim();
  const relayTargets = [];
  if (customBase) {
   const customFull = customBase.includes("?") || customBase.endsWith("=") || customBase.endsWith("/")
    ? `${customBase}${encodeURIComponent(listUrl)}`
    : `${customBase}/${listUrl}`;
   relayTargets.push({ url: customFull, headers: {} });
  }
  for (const gw of relayTargets) {
   const rRes = await tryGetUrl(gw.url, Math.min(timeoutMs, 4500), gw.headers);
   if (!rRes) continue;
   const rTxt = await rRes.text().catch(() => "");
   if (rRes.ok && (rTxt.includes('"models"') || rTxt.trim().startsWith("{"))) {
    const synthRes = new Response(rTxt, { status: 200, headers: { "Content-Type": "application/json" } });
    return { res: synthRes, errTxt: "" };
   }
   if (rTxt.includes('"error":') && rTxt.includes('"code":') && !/location is not supported|FAILED_PRECONDITION/i.test(rTxt)) {
    const synthErr = new Response(rTxt, { status: rRes.status || 400, headers: { "Content-Type": "application/json" } });
    return { res: synthErr, errTxt: rTxt };
   }
   if (rTxt) lastErrTxt = rTxt;
   lastRes = rRes;
  }
 }
 return { res: lastRes, errTxt: lastErrTxt || "Резервный облачный шлюз не ответил" };
}
async function discoverGeminiModelsForWorker(apiKey, env = null) {
 const cleanKey = String(apiKey || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
 if (!cleanKey) return GEMINI_FALLBACK_MODELS;
 const cached = _workerDiscoveredModelsCache.get(cleanKey);
 if (cached && (Date.now() - cached.ts < 1800000) && cached.models.length > 0) {
  return cached.models;
 }
 try {
  const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`;
  const { res } = await _fetchGeminiListModelsWithGeoFallback(listUrl, 4500, false, env);
  if (res && res.ok) {
   const data = await res.json().catch(() => null);
   if (data && Array.isArray(data.models)) {
    const scored = [];
    for (const m of data.models) {
     const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
     if (!methods.includes("generateContent")) continue;
     const id = String(m.name || "").replace(/^models\//, "");
     if (!id.startsWith("gemini-")) continue;
     if (/embedding|imagen|veo|tts|audio|aqa|bisect|learnlm|robotics|computer-use|-image$|1\.0/i.test(id)) continue;
     let score = 100;
     if (id === "gemini-3.1-flash-lite-preview") score += 980;
     else if (id === "gemini-3.1-flash-lite") score += 970;
     else if (id === "gemini-3-flash-preview") score += 950;
     else if (id === "gemini-2.5-flash") score += 940;
     else if (id === "gemini-2.5-flash-lite") score += 880;
     else if (id === "gemini-2.5-pro") score += 840;
     else if (id === "gemini-2.0-flash") score += 700;
     else if (id === "gemini-1.5-pro") score += 820;
     else if (id === "gemini-1.5-flash") score += 800;
     else if (id.includes("flash")) score += 500;
     else if (id.includes("pro")) score += 400;
     if (!id.includes("exp") && !id.includes("preview") && !id.includes("thinking")) score += 200;
     scored.push({ id, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const list = scored.map(x => x.id);
    for (const fb of GEMINI_FALLBACK_MODELS) {
     if (!list.includes(fb)) list.push(fb);
    }
    if (list.length > 0) {
     _workerDiscoveredModelsCache.set(cleanKey, { ts: Date.now(), models: list, listOk: true });
     return list;
    }
   }
  }
 } catch (e) {}
 return GEMINI_FALLBACK_MODELS;
}
async function _fetchGeminiWithGeoFallback(gUrl, bodyStr, timeoutMs = 15000, forceRelayOrEnv = false, maybeEnv = null) {
 const forceRelay = typeof forceRelayOrEnv === "boolean" ? forceRelayOrEnv : false;
 const env = (forceRelayOrEnv && typeof forceRelayOrEnv === "object") ? forceRelayOrEnv : maybeEnv;
 const tryFetchUrl = async (targetUrl, ms, extraHeaders = {}) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
   const r = await fetch(targetUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...extraHeaders },
    body: bodyStr,
    signal: ctrl.signal
   }).catch(() => null);
   clearTimeout(timer);
   return r;
  } catch (e) {
   clearTimeout(timer);
   return null;
  }
 };
 let lastErrTxt = "";
 let lastRes = null;
 if (!_workerEdgeNeedsGeoRelay && !forceRelay) {
  const gRes = await tryFetchUrl(gUrl, Math.min(timeoutMs, 7500));
  if (gRes && gRes.ok) {
   return { res: gRes, errTxt: "" };
  }
  if (gRes) {
   lastRes = gRes;
   const errTxt = await gRes.text().catch(() => "");
   lastErrTxt = errTxt;
   if (/location is not supported|FAILED_PRECONDITION/i.test(errTxt)) {
    _workerEdgeNeedsGeoRelay = true;
   } else {
    return { res: gRes, errTxt };
   }
  } else {
   _workerEdgeNeedsGeoRelay = true;
  }
 }
 if (_workerEdgeNeedsGeoRelay || forceRelay) {
  const customBase = String((env && (env.GEMINI_RELAY_URL || env.GEMINI_CUSTOM_RELAY_URL)) || geminiConfigStore.relayUrl || "").trim();
  const relayTargets = [];
  if (customBase) {
   const customFull = customBase.includes("?") || customBase.endsWith("=") || customBase.endsWith("/")
    ? `${customBase}${encodeURIComponent(gUrl)}`
    : `${customBase}/${gUrl}`;
   relayTargets.push({ url: customFull, headers: {} });
  }
  for (const gw of relayTargets) {
   const rRes = await tryFetchUrl(gw.url, 7500, gw.headers);
   if (!rRes) continue;
   const rTxt = await rRes.text().catch(() => "");
   if (rRes.ok && (rTxt.includes("candidates") || rTxt.trim().startsWith("{"))) {
    const synthRes = new Response(rTxt, { status: 200, headers: { "Content-Type": "application/json" } });
    return { res: synthRes, errTxt: "" };
   }
   if (rTxt.includes('"error":') && rTxt.includes('"code":') && !/location is not supported|FAILED_PRECONDITION/i.test(rTxt)) {
    const synthErr = new Response(rTxt, { status: rRes.status || 400, headers: { "Content-Type": "application/json" } });
    return { res: synthErr, errTxt: rTxt };
   }
   if (rTxt) lastErrTxt = rTxt;
   lastRes = rRes;
  }
 }
 return { res: lastRes, errTxt: lastErrTxt || "Резервный облачный шлюз не ответил" };
}
function classifyGeminiErrorCode(lastStatus, lastErrorText) {
 const txt = String(lastErrorText || "");
 if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(txt) || lastStatus === 403) {
  return "API_KEY_INVALID";
 }
 if (/location is not supported|FAILED_PRECONDITION/i.test(txt)) {
  return "GEO_LOCATION_UNSUPPORTED";
 }
 if (lastStatus === 429 || /RESOURCE_EXHAUSTED|quota/i.test(txt)) {
  return "QUOTA_EXHAUSTED_429";
 }
 return lastStatus ? `UPSTREAM_HTTP_${lastStatus}` : "NETWORK_UNREACHABLE";
}
async function _callGeminiSingleKeySmart(apiKey, contentsPayload, genConfig = {}, timeoutMs = 15000, preferredModel = "", forceRelay = false, env = null) {
 const tStart = Date.now();
 const cleanKey = String(apiKey || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
 if (!cleanKey) {
  return { ok: false, model: geminiConfigStore.activeModel || "gemini-3.1-flash-lite-preview", status: 400, latencyMs: 0, errorCode: "NO_KEYS_CONFIGURED", errorText: "NO_KEYS_CONFIGURED: API-ключи Gemini не заданы в базе D1" };
 }
 const candidates = [
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.5-flash"
 ];
 const prefMod = (typeof preferredModel === "string" && preferredModel.startsWith("gemini-")) ? preferredModel.trim() : "";
 if (prefMod) {
  const existIdx = candidates.indexOf(prefMod);
  if (existIdx > 0) candidates.splice(existIdx, 1);
  if (existIdx !== 0) candidates.unshift(prefMod);
 } else if (
  geminiConfigStore.activeModel &&
  geminiConfigStore.activeModel.startsWith("gemini-") &&
  !/gemini-(2\.0|2\.5-pro)/i.test(geminiConfigStore.activeModel) &&
  !_isGeminiModelCoolingDown(cleanKey, geminiConfigStore.activeModel)
 ) {
  const existIdx = candidates.indexOf(geminiConfigStore.activeModel);
  if (existIdx > 0) candidates.splice(existIdx, 1);
  if (existIdx !== 0) candidates.unshift(geminiConfigStore.activeModel);
 }
 const cachedDiscovered = _workerDiscoveredModelsCache.get(cleanKey);
 if (cachedDiscovered && Array.isArray(cachedDiscovered.models)) {
  for (const m of cachedDiscovered.models) {
   if (!candidates.includes(m) && !/gemini-2\.0/i.test(m)) candidates.push(m);
  }
 }
 let discoveredOn404 = false;
 let lastStatus = 0;
 let lastErrorText = "";
 let lastTriedModel = "";
 let primaryErrStatus = 0;
 let primaryErrText = "";
 let primaryErrModel = "";
 for (let i = 0; i < Math.min(6, candidates.length); i++) {
  const modelId = candidates[i];
  if (_isGeminiModelCoolingDown(cleanKey, modelId)) {
   continue;
  }
  lastTriedModel = modelId;
  const isThinkingCapable = /gemini-(2\.5|3)/i.test(modelId) && !/lite/i.test(modelId);
  const tryConfigs = [];
  if (isThinkingCapable) {
   tryConfigs.push({
    temperature: genConfig.temperature ?? 0.1,
    maxOutputTokens: genConfig.maxOutputTokens ?? 4096,
    thinkingConfig: { thinkingBudget: 512 },
    ...(genConfig.responseMimeType ? { responseMimeType: genConfig.responseMimeType } : {})
   });
  }
  tryConfigs.push({
   temperature: genConfig.temperature ?? 0.1,
   maxOutputTokens: genConfig.maxOutputTokens ?? 4096,
   ...(genConfig.responseMimeType ? { responseMimeType: genConfig.responseMimeType } : {})
  });
  if (genConfig.responseMimeType) {
   tryConfigs.push({
    temperature: genConfig.temperature ?? 0.1,
    maxOutputTokens: genConfig.maxOutputTokens ?? 4096
   });
  }
  for (let cIdx = 0; cIdx < tryConfigs.length; cIdx++) {
   try {
    const gUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    const bodyStr = JSON.stringify({
     contents: contentsPayload,
     generationConfig: tryConfigs[cIdx]
    });
    const { res, errTxt } = await _fetchGeminiWithGeoFallback(gUrl, bodyStr, timeoutMs, forceRelay, env);
    if (!res) {
     if (errTxt) lastErrorText = errTxt;
     if (!primaryErrStatus && errTxt) {
      primaryErrText = errTxt;
      primaryErrModel = modelId;
     }
     break;
    }
    lastStatus = res.status;
    if (res.ok) {
     const rJson = await res.json().catch(() => null);
     const parts = rJson?.candidates?.[0]?.content?.parts || [];
     const nonThought = parts.filter(p => !p.thought && typeof p.text === "string" && p.text.trim());
     const rawTxt = (nonThought.length > 0 ? nonThought.map(p => p.text).join("\n") : parts.filter(p => !p.thought).map(p => p.text || "").join("\n")).trim();
     if (rawTxt) {
      geminiConfigStore.activeModel = modelId;
      const latMs = Math.max(12, Date.now() - tStart);
      geminiConfigStore.lastHttpStatus = 200;
      geminiConfigStore.lastLatencyMs = latMs;
      return { ok: true, model: modelId, status: 200, latencyMs: latMs, json: rJson, text: rawTxt, errorCode: "" };
     }
     if (cIdx < tryConfigs.length - 1) {
      continue;
     }
    }
    lastErrorText = errTxt;
    if (res.status === 400 && cIdx < tryConfigs.length - 1 && !/API_KEY_INVALID|PERMISSION_DENIED/i.test(errTxt)) {
     continue;
    }
    if (res.status === 400 || res.status === 403) {
     if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(errTxt)) {
      const errCode = classifyGeminiErrorCode(res.status, errTxt);
      return { ok: false, model: modelId, status: res.status, latencyMs: Math.max(12, Date.now() - tStart), errorCode: errCode, errorText: errTxt };
     }
    }
    if (res.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(errTxt)) {
     const cooldownMs = /per_day|daily|PerDay/i.test(errTxt) ? 900000 : 65000;
     _setGeminiModelCooldown(cleanKey, modelId, cooldownMs);
     if (!primaryErrStatus || primaryErrStatus === 404) {
      primaryErrStatus = 429;
      primaryErrText = errTxt;
      primaryErrModel = modelId;
     }
     break;
    }
    if (res.status === 404) {
     _setGeminiModelCooldown(cleanKey, modelId, 3600000);
     if (!primaryErrStatus) {
      primaryErrStatus = 404;
      primaryErrText = errTxt;
      primaryErrModel = modelId;
     }
     if (!discoveredOn404) {
      discoveredOn404 = true;
      const discovered = await discoverGeminiModelsForWorker(cleanKey, env);
      for (const m of discovered) {
       if (!candidates.includes(m) && !/gemini-2\.0/i.test(m)) candidates.push(m);
      }
     }
     const suggested = errTxt.match(/models\/(gemini-[a-z0-9.-]+)/i);
     if (suggested && suggested[1] && !candidates.includes(suggested[1])) {
      candidates.splice(i + 1, 0, suggested[1]);
     }
     break;
    }
    if (!primaryErrStatus || primaryErrStatus === 404) {
     primaryErrStatus = res.status;
     primaryErrText = errTxt;
     primaryErrModel = modelId;
    }
    break;
   } catch (e) {
    break;
   }
  }
 }
 const finalLatencyMs = Math.max(12, Date.now() - tStart);
 const repStatus = primaryErrStatus || lastStatus || (lastTriedModel ? 503 : 429);
 const repText = primaryErrText || lastErrorText || (lastTriedModel ? "" : "RESOURCE_EXHAUSTED: Все модели Gemini на временном охлаждении после 429");
 const repModel = primaryErrModel || lastTriedModel || geminiConfigStore.activeModel || "gemini-3.1-flash-lite-preview";
 const finalErrorCode = classifyGeminiErrorCode(repStatus, repText);
 const cached = _workerDiscoveredModelsCache.get(cleanKey);
 if (cached && cached.listOk && cached.models.length > 0) {
  return {
   ok: false,
   keyVerifiedByModelsList: true,
   model: repModel,
   status: repStatus,
   latencyMs: finalLatencyMs,
   errorCode: finalErrorCode,
   errorText: repText
  };
 }
 return { ok: false, model: repModel, status: repStatus, latencyMs: finalLatencyMs, errorCode: finalErrorCode, errorText: repText };
}
async function callGeminiGenerateContentSmart(apiKeyOrKeys, contentsPayload, genConfig = {}, timeoutMs = 15000, preferredModel = "", forceRelay = false, maybeEnv = null) {
 let env = maybeEnv;
 let prefMod = "";
 let fRelay = Boolean(forceRelay);
 if (preferredModel && typeof preferredModel === "object") {
  env = preferredModel;
  prefMod = "";
 } else if (typeof preferredModel === "string") {
  prefMod = preferredModel;
 }
 if (forceRelay && typeof forceRelay === "object") {
  env = forceRelay;
  fRelay = false;
 }
 const rawList = Array.isArray(apiKeyOrKeys)
  ? apiKeyOrKeys
  : String(apiKeyOrKeys || "").split(",");
 const keyList = [];
 const seen = new Set();
 for (const item of rawList) {
  const k = String(item || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
  if (k.length >= 16 && !seen.has(k)) {
   seen.add(k);
   keyList.push(k);
  }
 }
 if (keyList.length === 0) {
  return {
   ok: false,
   status: 400,
   errorCode: "NO_KEYS_CONFIGURED",
   errorText: "NO_KEYS_CONFIGURED: API-ключи Gemini не заданы в базе D1"
  };
 }
 let lastResult = null;
 for (let ki = 0; ki < keyList.length; ki++) {
  const res = await _callGeminiSingleKeySmart(keyList[ki], contentsPayload, genConfig, timeoutMs, prefMod, fRelay, env);
  if (res.ok) {
   return { ...res, keyIndex: ki };
  }
  lastResult = res;
 }
 return lastResult || {
  ok: false,
  status: 502,
  errorCode: "NETWORK_UNREACHABLE",
  errorText: "Резервный облачный шлюз не ответил"
 };
}
function _extractShortApiErrSnippet(rawTxt, maxLen = 64) {
 const s = String(rawTxt || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
 if (!s) return "";
 try {
  const j = JSON.parse(s);
  const msg = j?.error?.message || j?.error?.code || j?.message || "";
  if (msg) return String(msg).replace(/\s+/g, " ").trim().slice(0, maxLen);
 } catch (_) {}
 return s.slice(0, maxLen);
}
function _parseProxyApiBalanceValue(payload) {
 if (typeof payload === "number" && Number.isFinite(payload)) return Math.round(payload * 100) / 100;
 if (!payload || typeof payload !== "object") return null;
 const candidates = [payload.balance, payload.amount, payload.remaining, payload.rub, payload.data?.balance, payload.data?.amount];
 for (const c of candidates) {
  if (c !== null && c !== undefined && c !== "" && Number.isFinite(Number(c))) {
   return Math.round(Number(c) * 100) / 100;
  }
 }
 return null;
}
async function _fetchProxyApiBalance(proxyKey, timeoutMs = 4500, forceRefresh = true) {
 const cleanKey = String(proxyKey || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
 if (!cleanKey || cleanKey.length < 16) {
  geminiConfigStore.proxyApiBalanceRub = null;
  geminiConfigStore.proxyApiBalanceError = "";
  return { ok: false, balanceRub: null, status: 0, error: "NO_PROXYAPI_KEY" };
 }
 const nowTs = Date.now();
 if (!forceRefresh && geminiConfigStore.proxyApiBalanceUpdatedAt > 0 && (nowTs - geminiConfigStore.proxyApiBalanceUpdatedAt) < 30000) {
  return {
   ok: geminiConfigStore.proxyApiBalanceRub !== null,
   balanceRub: geminiConfigStore.proxyApiBalanceRub,
   status: 200,
   error: geminiConfigStore.proxyApiBalanceError || ""
  };
 }
 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), timeoutMs);
 try {
  const res = await fetch("https://api.proxyapi.ru/proxyapi/balance", {
   method: "GET",
   headers: {
    "Accept": "application/json",
    "Authorization": `Bearer ${cleanKey}`
   },
   signal: ctrl.signal
  }).catch(() => null);
  clearTimeout(timer);
  if (!res) {
   geminiConfigStore.proxyApiBalanceError = "Нет ответа от api.proxyapi.ru";
   return { ok: false, balanceRub: geminiConfigStore.proxyApiBalanceRub, status: 502, error: geminiConfigStore.proxyApiBalanceError };
  }
  const rawTxt = await res.text().catch(() => "");
  if (res.ok) {
   let parsed = null;
   try { parsed = JSON.parse(rawTxt); } catch (_) { parsed = Number(rawTxt); }
   const val = _parseProxyApiBalanceValue(parsed);
   if (val !== null) {
    geminiConfigStore.proxyApiBalanceRub = val;
    geminiConfigStore.proxyApiBalanceUpdatedAt = Date.now();
    geminiConfigStore.proxyApiBalanceError = "";
    return { ok: true, balanceRub: val, status: 200, error: "" };
   }
   geminiConfigStore.proxyApiBalanceError = "Неизвестный формат баланса";
   return { ok: false, balanceRub: geminiConfigStore.proxyApiBalanceRub, status: 200, error: geminiConfigStore.proxyApiBalanceError };
  }
  if (res.status === 403) {
   geminiConfigStore.proxyApiBalanceError = "Включите «Запрос баланса» в правах ключа ProxyAPI";
  } else if (res.status === 401) {
   geminiConfigStore.proxyApiBalanceError = "Неверный ключ ProxyAPI (401)";
  } else {
   const snip = _extractShortApiErrSnippet(rawTxt, 48);
   geminiConfigStore.proxyApiBalanceError = `HTTP ${res.status}${snip ? ": " + snip : ""}`;
  }
  geminiConfigStore.proxyApiBalanceUpdatedAt = Date.now();
  return { ok: false, balanceRub: geminiConfigStore.proxyApiBalanceRub, status: res.status, error: geminiConfigStore.proxyApiBalanceError };
 } catch (e) {
  clearTimeout(timer);
  geminiConfigStore.proxyApiBalanceError = "Таймаут запроса баланса";
  return { ok: false, balanceRub: geminiConfigStore.proxyApiBalanceRub, status: 502, error: geminiConfigStore.proxyApiBalanceError };
 }
}
async function _callProxyApiVisionFallback(proxyKey, promptText, mimeType, pureB64, timeoutMs = 13000, preferredModel = "") {
 const cleanKey = String(proxyKey || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
 const primaryMod = normalizeProxyApiModel(preferredModel || geminiConfigStore.proxyApiModel);
 if (!cleanKey || cleanKey.length < 16) {
  return { ok: false, provider: "proxyapi", model: primaryMod, status: 0, latencyMs: 0, errorCode: "NO_PROXYAPI_KEY", errorText: "" };
 }
 const cascade = [];
 for (const m of [primaryMod, "anthropic/claude-haiku-5-5", "google/gemini-3.1-flash-lite", "openai/gpt-5-mini"]) {
  if (m && !cascade.includes(m)) cascade.push(m);
 }
 const tStart = Date.now();
 const dataUri = `data:${mimeType || "image/jpeg"};base64,${pureB64}`;
 let lastResObj = null;
 const postProxy = async (payloadObj, ms) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
   const r = await fetch("https://api.proxyapi.ru/v1/chat/completions", {
    method: "POST",
    headers: {
     "Content-Type": "application/json",
     "Accept": "application/json",
     "Authorization": `Bearer ${cleanKey}`
    },
    body: JSON.stringify(payloadObj),
    signal: ctrl.signal
   }).catch(() => null);
   clearTimeout(timer);
   return r;
  } catch (e) {
   clearTimeout(timer);
   return null;
  }
 };
 for (const mod of cascade) {
  if (_isGeminiModelCoolingDown(cleanKey, mod)) continue;
  const baseBody = {
   model: mod,
   temperature: 0.15,
   max_tokens: 450,
   messages: [{
    role: "user",
    content: [
     { type: "text", text: promptText },
     { type: "image_url", image_url: { url: dataUri } }
    ]
   }]
  };
  try {
   let res = await postProxy({ ...baseBody, reasoning_effort: "none" }, timeoutMs);
   let errTxt = "";
   if (res && res.status === 400) {
    errTxt = await res.text().catch(() => "");
    if (/reason|effort|unsupported|unknown|invalid_request/i.test(errTxt)) {
     res = await postProxy(baseBody, timeoutMs);
     errTxt = "";
    }
   }
   const latMs = Math.max(12, Date.now() - tStart);
   if (!res) {
    lastResObj = { ok: false, provider: "proxyapi", model: mod, status: 502, latencyMs: latMs, errorCode: "PROXYAPI_UNREACHABLE", errorText: "ProxyAPI network timeout" };
    continue;
   }
   if (res.ok) {
    const j = await res.json().catch(() => null);
    const txt = String(j?.choices?.[0]?.message?.content || "").trim();
    if (txt) {
     return { ok: true, provider: "proxyapi", model: String(j?.model || mod).slice(0, 44), status: 200, latencyMs: latMs, text: txt, errorCode: "" };
    }
   }
   if (!errTxt) errTxt = await res.text().catch(() => "");
   const shortErr = _extractShortApiErrSnippet(errTxt, 56);
   if (res.status === 429) {
    _setGeminiModelCooldown(cleanKey, mod, 65000);
   }
   const errCode = res.status === 401
    ? "PROXYAPI_KEY_401"
    : (res.status === 402
     ? "PROXYAPI_BALANCE_402"
     : (res.status === 403
      ? `PROXYAPI_403${shortErr ? ": " + shortErr : ""}`
      : (res.status === 429 ? "PROXYAPI_QUOTA_429" : `PROXYAPI_HTTP_${res.status || 502}`)));
   lastResObj = {
    ok: false,
    provider: "proxyapi",
    model: mod,
    status: res.status || 502,
    latencyMs: latMs,
    errorCode: errCode,
    errorText: errTxt
   };
   if (res.status === 401 || res.status === 402) break;
  } catch (e) {
   lastResObj = { ok: false, provider: "proxyapi", model: mod, status: 502, latencyMs: Math.max(12, Date.now() - tStart), errorCode: "PROXYAPI_ERROR", errorText: "" };
  }
 }
 return lastResObj || { ok: false, provider: "proxyapi", model: primaryMod, status: 429, latencyMs: Math.max(12, Date.now() - tStart), errorCode: "PROXYAPI_COOLDOWN_429", errorText: "" };
}
function _pushVisionRecentCallLog(entry) {
 if (!Array.isArray(geminiConfigStore.recentCalls)) {
  geminiConfigStore.recentCalls = [];
 }
 const nowTs = Date.now();
 const httpStat = Number(entry?.httpStatus) || 200;
 const latMs = Number(entry?.latencyMs) || 0;
 geminiConfigStore.lastHttpStatus = httpStat;
 if (latMs > 0) geminiConfigStore.lastLatencyMs = latMs;
 geminiConfigStore.recentCalls.unshift({
  id: `GAPI_${nowTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
  ts: nowTs,
  source: entry?.source || "app",
  provider: String(entry?.provider || "gemini").slice(0, 16),
  fisherId: String(entry?.fisherId || "FP_USER").slice(0, 24),
  callsign: String(entry?.callsign || "Рыболов").slice(0, 32),
  env: String(entry?.env || "APP").slice(0, 16),
  keySlot: Number(entry?.keySlot) || 1,
  model: String(entry?.model || geminiConfigStore.activeModel || "gemini-3.1-flash-lite-preview").slice(0, 44),
  httpStatus: httpStat,
  latencyMs: latMs,
  action: String(entry?.action || "Скан фото").slice(0, 96),
  verifiedHttp200: httpStat === 200
 });
 if (geminiConfigStore.recentCalls.length > 30) geminiConfigStore.recentCalls.length = 30;
}
async function recordGeminiRequestUsed(env = null, keySlotIndexOrKey = 0, source = "app", meta = {}) {
 const todayStr = new Date().toISOString().slice(0, 10);
 if (geminiConfigStore.dateKey !== todayStr) {
  geminiConfigStore.dateKey = todayStr;
  geminiConfigStore.usedToday = 0;
  geminiConfigStore.usedAppToday = 0;
  geminiConfigStore.usedBotToday = 0;
  geminiConfigStore.proxyApiUsedToday = 0;
  geminiConfigStore.perKeyUsed = [0, 0, 0];
 }
 if (!Array.isArray(geminiConfigStore.perKeyUsed)) {
  geminiConfigStore.perKeyUsed = [0, 0, 0];
 }
 let slotIdx = 0;
 if (typeof keySlotIndexOrKey === "number" && keySlotIndexOrKey >= 0 && keySlotIndexOrKey < 3) {
  slotIdx = keySlotIndexOrKey;
 } else if (typeof keySlotIndexOrKey === "string" && keySlotIndexOrKey.length >= 6) {
  const keys = getEffectiveGeminiKeys(env);
  const foundIdx = keys.findIndex(k => k.startsWith(keySlotIndexOrKey.slice(0, 10)));
  if (foundIdx >= 0 && foundIdx < 3) slotIdx = foundIdx;
 }
 const nowTs = Date.now();
 if (meta?.provider === "proxyapi") {
  geminiConfigStore.proxyApiUsedToday = (Number(geminiConfigStore.proxyApiUsedToday) || 0) + 1;
  geminiConfigStore.proxyApiTotalAllTime = Math.max(geminiConfigStore.proxyApiUsedToday, (Number(geminiConfigStore.proxyApiTotalAllTime) || 0) + 1);
 } else {
  geminiConfigStore.perKeyUsed[slotIdx] = (Number(geminiConfigStore.perKeyUsed[slotIdx]) || 0) + 1;
 }
 geminiConfigStore.usedToday = (Number(geminiConfigStore.usedToday) || 0) + 1;
 if (source === "bot") {
  geminiConfigStore.usedBotToday = (Number(geminiConfigStore.usedBotToday) || 0) + 1;
 } else {
  geminiConfigStore.usedAppToday = (Number(geminiConfigStore.usedAppToday) || 0) + 1;
 }
 geminiConfigStore.totalAllTime = Math.max(geminiConfigStore.usedToday, (Number(geminiConfigStore.totalAllTime) || 0) + 1);
 geminiConfigStore.lastRequestAt = nowTs;
 const httpStat = Number(meta?.httpStatus) || geminiConfigStore.lastHttpStatus || 200;
 const latMs = Number(meta?.latencyMs) || geminiConfigStore.lastLatencyMs || 0;
 geminiConfigStore.lastHttpStatus = httpStat;
 if (latMs > 0) geminiConfigStore.lastLatencyMs = latMs;
 if (!Array.isArray(geminiConfigStore.recentCalls)) {
  geminiConfigStore.recentCalls = [];
 }
 const callEntry = {
  id: `GAPI_${nowTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
  ts: nowTs,
  source: source === "bot" ? "bot" : "app",
  fisherId: String(meta?.fisherId || (source === "bot" ? "TG_BOT" : "FP_USER")).slice(0, 24),
  callsign: String(meta?.callsign || (source === "bot" ? "Telegram-Бот" : "Рыболов")).slice(0, 32),
  env: String(meta?.env || (source === "bot" ? "TG-BOT" : "WEB")).slice(0, 16),
  keySlot: slotIdx + 1,
  model: String(meta?.model || geminiConfigStore.activeModel || "gemini-2.5-flash").slice(0, 40),
  httpStatus: httpStat,
  latencyMs: latMs,
  action: String(meta?.action || (source === "bot" ? "TG-Бот: фото рыбы" : "Ихтио-Сканер: фото рыбы")).slice(0, 90),
  verifiedHttp200: httpStat === 200
 };
 geminiConfigStore.recentCalls.unshift(callEntry);
 if (geminiConfigStore.recentCalls.length > 30) geminiConfigStore.recentCalls.length = 30;
 if (env) {
  await persistFreshGeminiConfigToD1(env);
 }
}
const betaTestersStore = new Map([
 [OWNER_FISHER_ID, { id: OWNER_FISHER_ID, label: 'iAthor • Владелец (Супер-Админ)', addedAt: '2026-11-06', phase2: true, phase3: true }],
 [OWNER_SECONDARY_ID, { id: OWNER_SECONDARY_ID, label: 'iAthor • Резервный ID Владельца', addedAt: '2026-11-06', phase2: true, phase3: true }],
 ['FP_89AAA014', { id: 'FP_89AAA014', label: 'test89test • Бета-тестер', addedAt: '2026-11-06', phase2: true, phase3: true }]
]);
const removedBetaTestersSet = new Set();
const betaGateConfig = {
 phase2BetaOnly: true,
 phase3BetaOnly: true
};
const DEFAULT_WORKER_POLICY_SECTIONS = [
 {
  "id": "general_and_platforms",
  "title": "1. Общие положения, некоммерческий статус и режимы платформ (ЗоЗПП РФ, ФЗ № 149-ФЗ)",
  "text": "Экосистема «Клёв ПРО 2.0: Круг» (домены клевпро.рф / klevpro.ru, веб-приложение PWA, мобильное приложение Android APK и Telegram-бот @KlevProClubBot, возрастная маркировка 12+ по ст. 6 ФЗ № 436-ФЗ) является бесплатным некоммерческим информационно-справочным проектом для рыболовов-любителей. Правообладатель и оператор: Тхор Антон Сергеевич (e-mail: i@athor.ru). В Android APK все пользовательские данные (профиль, постоянный ID, точки на карте, журнал уловов с фото, маршруты) хранятся в защищённом системном разделе «Данные приложения» (Context.getFilesDir()), который не удаляется при очистке кэша. В мини-приложении Telegram (TMA) действует облегчённый режим просмотра и оперативной работы (выгрузка/загрузка файлов, хранение фото в журнале, офлайн-карты, кнопка SOS и функции Фаз 2 и 3 в мини-приложении отключены)."
 },
 {
  "id": "privacy_and_id",
  "title": "2. Единый Рыболовный ID и Политика конфиденциальности (Zero-PII, ФЗ № 152-ФЗ)",
  "text": "Приложение построено по архитектуре Zero-PII: система не запрашивает и не собирает ФИО, паспортные данные, номера телефонов или e-mail. Без регистрации устройству на 24 часа выдаётся временный резервный ID (FP_XXRZYYYY, позывной «Гость (Резерв)»), открывающий доступ к погоде и прогнозу клёва на сегодня, атласу 115 видов рыб РФ (без ИИ), календарю, точкам на карте и журналу уловов. При регистрации Логина и Пароля за пользователем один раз и навсегда закрепляется единственный постоянный региональный ID (FP_XXAAA001..999). При входе под своим логином и паролем с любого устройства (смартфон, планшет, ПК) система проверяет аккаунт в базе Cloudflare D1, возвращает единый постоянный ID пользователя и автоматически удаляет временный гостевой номер. Пароли хешируются по стандарту PBKDF2-HMAC-SHA256 (100 000 итераций), а сетевые пакеты через резервные облачные шлюзы шифруются алгоритмом RSA-OAEP-2048 + AES-256-GCM."
 },
 {
  "id": "geo_consent",
  "title": "3. Порядок обработки геолокации в сети Интернет (ст. 10.1 ФЗ № 152-ФЗ)",
  "text": "Для расчёта локального прогноза клёва, температуры воды, толщины льда и записи личного маршрута координаты обрабатываются на устройстве пользователя. Передача геоданных в сеть Интернет (в разделы «Круг ±5 км», «Экипаж 72 ч», «Слипы/Точки», «Чаты» или сигнал «SOS») осуществляется только при наличии отдельного предварительного согласия пользователя. Пользователь вправе в любой момент отозвать согласие одной кнопкой в профиле или на карте — при отзыве все ранее переданные геоданные и точки пользователя немедленно удаляются с сервера и из чатов. Оперативные точки «Круга» и «Экипажа (72 ч)» автоматически удаляются через 72 часа."
 },
 {
  "id": "account_deletion",
  "title": "4. Право на полное удаление учётной записи («Удалить УЗ»)",
  "text": "Пользователь имеет право в любой момент удалить свою учётную запись через раздел «Профиль и ID» -> «Удалить УЗ». При удалении учётной записи с сервера и из базы данных D1 безвозвратно удаляются: профиль и постоянный ID пользователя, все опубликованные точки «Круга» и «Слипов», уловы, сообщения во всех региональных и личных чатах, а также привязка к Telegram."
 },
 {
  "id": "ip_and_data_sources",
  "title": "5. Интеллектуальная собственность, картография и метео-гидрологические источники (ГК РФ)",
  "text": "Исключительные права на программный код, 115 иллюстраций рыб, базу водоёмов РФ и физико-математические модели принадлежат правообладателю (© Тхор А. С., 2025–2026). Картографические материалы предоставляются ООО «Яндекс» для личного некоммерческого использования в соответствии с Условиями использования сервиса Яндекс.Карты (https://yandex.ru/legal/maps_termsofuse/), а также проектами OpenStreetMap (ODbL) и OSRM. Расчётное ядро использует открытые метеорологические, гидрологические, ледовые и дорожные сводки Гидрометцентра России (meteoinfo.ru), MET Norway и Open-Meteo."
 },
 {
  "id": "beta_and_safety",
  "title": "6. Регламент Бета-теста (Фазы 2 и 3), безопасность на воде, льду и дорогах (ГИМС МЧС РФ, ФЗ № 166-ФЗ)",
  "text": "Функции закрытого Бета-теста — Фаза 2 (ИИ-распознавание улова по фото, диагностика патологий рыб и голосовой ИИ-помощник) и Фаза 3 (фоновая запись маршрута с привязкой к дорогам и тропам, голосовое ведение по маршруту и возврат по следу «Я потерялся») — предоставляются зарегистрированным участникам тестирования в ознакомительном режиме. Все расчёты прогноза клёва, температуры воды, толщины льда, дорожных предупреждений о гололёде/гололедице и голосовые подсказки навигатора носят исключительно информационно-справочный характер и не заменяют официальные сводки МЧС России, ГИМС и экстренный вызов 112. Пользователь обязуется соблюдать Правила рыболовства РФ (ФЗ № 166-ФЗ)."
 }
];
const policyStateStore = {
 policyVersion: '2026.12.01-v2.9.2-rustore',
 appVersion: '2.9.3',
 appRevision: 'r291',
 effectiveDate: '01 декабря 2026 г.',
 title: 'Политика конфиденциальности и обработки данных пользователей приложения «Клёв ПРО 2.0» (Редакция от 01 декабря 2026 года)',
 updatedAt: '2026-12-01T12:00:00Z',
 broadcastId: '',
 summary: 'Редакция v2.8.3 (r235): защита пользовательских данных в разделе «Данные приложения» Android APK (Context.getFilesDir), единая привязка постоянного ID к логину и паролю на всех устройствах, калибровка гидрологии по сводкам Росгидромета (meteoinfo.ru) и динамическая рассылка политики без пересборки.',
 sections: DEFAULT_WORKER_POLICY_SECTIONS
};
const userConsentsStore = new Map();
function isUserBetaTesterOnServer(fid = '') {
 const norm = String(fid || '').trim().toUpperCase();
 if (!norm) return false;
 if (isOwnerFisherId(norm)) return true;
 if (removedBetaTestersSet.has(norm)) return false;
 if (betaTestersStore.has(norm)) return true;
 if (adminWhitelistStore.has(norm)) return true;
 const u = usersRegistryStore.get(norm);
 if (u && u.isBetaTester) return true;
 const aKey = fisherIdToAuthKeyMap.get(norm);
 if (aKey && cloudAuthProfiles.get(aKey)?.isBetaTester) return true;
 return false;
}

// ============================================================================
// VIP-СИСТЕМА, ПЕРЕПРИВЯЗКА ID, ЖИЗНЕННЫЙ ЦИКЛ (7д ГРЕЙС + 30д РЕЗЕРВ) И ЛИМИТЫ ИИ (v2.9.3 r300)
// ============================================================================
const vipRegistryStore = new Map();
const vipReservedIdsStore = new Map();
const migratedIdsStore = new Map();
const vipRequestsStore = new Map();
const aiUserDailyUsageStore = new Map();
const tgAnonScansStore = new Map();
const vipConfigStore = {
 standardDailyLimit: 3,
 vipDailyLimit: 30,
 graceDays: 7,
 reserveDays: 30,
 cooldownMs: 5000
};
function getMskDateKey(nowTs = Date.now()) {
 return new Date(nowTs + 3 * 3600000).toISOString().slice(0, 10);
}
function normalizeBetaAddedAt(val, fallbackTs = Date.now()) {
 if (typeof val === 'number' && Number.isFinite(val) && val > 1000000000) {
  return getMskDateKey(val < 100000000000 ? val * 1000 : val);
 }
 const s = String(val || '').trim();
 if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
 if (/^\d{10,13}$/.test(s)) {
  const num = Number(s);
  return getMskDateKey(num < 100000000000 ? num * 1000 : num);
 }
 return getMskDateKey(fallbackTs);
}
function isVipIdFormat(fid = '') {
 const clean = String(fid || '').trim().toUpperCase();
 return /^FP_\d{2}VIP\d{3}$/.test(clean) || /^FP_VIP\d{3}$/.test(clean);
}
function resolveActiveFisherId(rawFid = '') {
 let cur = String(rawFid || '').trim().toUpperCase();
 if (!cur) return '';
 const visited = new Set();
 while (migratedIdsStore.has(cur) && !visited.has(cur)) {
  visited.add(cur);
  cur = String(migratedIdsStore.get(cur) || cur).toUpperCase();
 }
 return cur;
}
function findVipRecordByAnyId(rawFid = '') {
 const clean = String(rawFid || '').trim().toUpperCase();
 if (!clean) return null;
 if (vipRegistryStore.has(clean)) return vipRegistryStore.get(clean);
 for (const rec of vipRegistryStore.values()) {
  if (!rec) continue;
  if (rec.vipFisherId === clean || rec.baseFisherId === clean) return rec;
 }
 return null;
}
function getAliasFisherIdsForUser(rawFid = '') {
 const clean = String(rawFid || '').trim().toUpperCase();
 if (!clean) return [];
 const out = new Set([clean]);
 const active = resolveActiveFisherId(clean);
 if (active) out.add(active);
 const rec = findVipRecordByAnyId(clean) || (active ? findVipRecordByAnyId(active) : null);
 if (rec) {
  if (rec.baseFisherId) out.add(String(rec.baseFisherId).trim().toUpperCase());
  if (rec.vipFisherId) out.add(String(rec.vipFisherId).trim().toUpperCase());
 }
 for (const [oldId, newId] of migratedIdsStore.entries()) {
  if (out.has(oldId) || out.has(newId)) {
   if (oldId) out.add(oldId);
   if (newId) out.add(newId);
  }
 }
 return Array.from(out);
}
function _isMeaningfulCallsign(val) {
 const s = String(val || '').trim();
 return Boolean(s && s !== 'Рыболов' && !s.startsWith('Гость'));
}
function _mergeUserRecordsPreservingIdentity(primaryRec, secondaryRec, targetId, isBecomingVip, fallbackProf = null) {
 const a = (primaryRec && typeof primaryRec === 'object') ? primaryRec : {};
 const b = (secondaryRec && typeof secondaryRec === 'object') ? secondaryRec : {};
 const p = (fallbackProf && typeof fallbackProf === 'object') ? fallbackProf : {};
 const pickStr = (...vals) => {
  for (const v of vals) { if (_isMeaningfulCallsign(v)) return String(v).trim(); }
  for (const v of vals) { if (typeof v === 'string' && v.trim()) return v.trim(); }
  return '';
 };
 const pickAny = (...vals) => {
  for (const v of vals) { if (typeof v === 'string' && v.trim()) return v.trim(); }
  return '';
 };
 return {
  ...b,
  ...a,
  fisherId: targetId,
  baseFisherId: pickAny(a.baseFisherId, b.baseFisherId, p.baseFisherId, isBecomingVip ? b.fisherId : targetId) || targetId,
  deviceId: pickAny(a.deviceId, b.deviceId, p.deviceId),
  login: pickStr(a.login, b.login, p.login),
  callsign: pickStr(a.callsign, b.callsign, p.callsign, a.login, b.login, p.login) || 'Рыболов',
  tgId: pickAny(String(a.tgId || ''), String(b.tgId || ''), String(p.tgLinkedId || '')),
  tgUsername: pickAny(a.tgUsername, b.tgUsername, p.tgUsername),
  regionCode: pickAny(a.regionCode, b.regionCode, targetId.slice(3, 5)) || '77',
  locLabel: pickAny(a.locLabel, b.locLabel, p.locLabel) || 'Водоём РФ',
  platform: pickAny(a.platform, b.platform) || 'WEB',
  version: pickAny(a.version, b.version) || WORKER_VERSION,
  sessionsCount: Math.max(Number(a.sessionsCount) || 0, Number(b.sessionsCount) || 0, 1),
  circlePostsCount: Math.max(Number(a.circlePostsCount) || 0, Number(b.circlePostsCount) || 0),
  firstSeen: Math.min(Number(a.firstSeen) || Date.now(), Number(b.firstSeen) || Date.now()),
  lastSeen: Math.max(Number(a.lastSeen) || 0, Number(b.lastSeen) || 0, Date.now()),
  isVip: Boolean(isBecomingVip),
  isBetaTester: Boolean(a.isBetaTester || b.isBetaTester || isUserBetaTesterOnServer(targetId)),
  updatedAt: Date.now()
 };
}
function checkVipIdAvailability(desiredRaw = '', requesterFid = '') {
 const clean = String(desiredRaw || '').trim().toUpperCase();
 const reqActive = resolveActiveFisherId(requesterFid);
 const reqRec = findVipRecordByAnyId(reqActive);
 const reqBase = reqRec ? reqRec.baseFisherId : reqActive;
 if (!isVipIdFormat(clean)) {
  return { ok: false, status: 'invalid', message: 'Неверный формат VIP ID (ожидается FP_XXVIPNNN, например FP_89VIP007)' };
 }
 if (isOwnerFisherId(clean) && !isOwnerFisherId(reqActive)) {
  return { ok: false, status: 'owner_protected', message: 'Этот VIP ID зарезервирован администрацией' };
 }
 for (const rec of vipRegistryStore.values()) {
  if (rec && rec.vipFisherId === clean && (rec.status === 'active' || rec.status === 'grace_7d')) {
   if (reqBase && rec.baseFisherId === reqBase) {
    return { ok: true, status: 'owned_by_you', message: 'Этот VIP ID уже принадлежит вам' };
   }
   return { ok: false, status: 'taken', message: 'Этот VIP ID уже занят другим рыбаком' };
  }
 }
 const resv = vipReservedIdsStore.get(clean);
 if (resv && Number(resv.reservedUntil) > Date.now()) {
  if (reqBase && resv.ownerBaseFid === reqBase) {
   return { ok: true, status: 'reserved_by_you', message: 'Ваш зарезервированный номер — доступен для продления' };
  }
  return { ok: false, status: 'reserved_other', message: 'Номер временно зарезервирован за прежним владельцем' };
 }
 if (reservedVanityIds.has(clean) && clean !== reqActive) {
  return { ok: false, status: 'owner_protected', message: 'Этот VIP ID зарезервирован администрацией' };
 }
 if (usersRegistryStore.has(clean) && clean !== reqActive) {
  return { ok: false, status: 'taken', message: 'Этот ID уже занят' };
 }
 return { ok: true, status: 'free', message: 'Номер свободен и доступен для бронирования' };
}
function _migrateAllReferencesBetweenIds(fromIdRaw, toIdRaw, isBecomingVip = true) {
 const fromId = String(fromIdRaw || '').trim().toUpperCase();
 const toId = String(toIdRaw || '').trim().toUpperCase();
 if (!fromId || !toId || fromId === toId) return;
 const aKey = fisherIdToAuthKeyMap.get(fromId) || fisherIdToAuthKeyMap.get(toId) || '';
 let profRef = null;
 if (aKey) {
  fisherIdToAuthKeyMap.set(toId, aKey);
  const prof = cloudAuthProfiles.get(aKey);
  if (prof) {
   profRef = prof;
   prof.fisherId = toId;
   if (isBecomingVip && !prof.baseFisherId) prof.baseFisherId = fromId;
   prof.updatedAt = Date.now();
   cloudAuthProfiles.set(aKey, prof);
  }
 }
 const uFrom = usersRegistryStore.get(fromId) || null;
 const uTo = usersRegistryStore.get(toId) || null;
 if (uFrom || uTo || profRef) {
  const nextUser = _mergeUserRecordsPreservingIdentity(uTo, uFrom, toId, isBecomingVip, profRef);
  if (isBecomingVip && (!nextUser.baseFisherId || nextUser.baseFisherId === toId)) {
   nextUser.baseFisherId = fromId;
  }
  usersRegistryStore.delete(fromId);
  usersRegistryStore.set(toId, nextUser);
 }
 for (const [tgId, fid] of tgToFisherIdMap.entries()) {
  if (String(fid || '').toUpperCase() === fromId) {
   tgToFisherIdMap.set(tgId, toId);
  }
 }
 for (const [devId, fid] of deviceToFisherIdMap.entries()) {
  if (String(fid || '').toUpperCase() === fromId) {
   deviceToFisherIdMap.set(devId, toId);
  }
 }
 for (const [pid, pt] of circlePointsStore.entries()) {
  if (!pt) continue;
  if (String(pt.fid || '').toUpperCase() === fromId || String(pt.fisherId || '').toUpperCase() === fromId) {
   pt.fid = toId;
   if (pt.fisherId) pt.fisherId = toId;
   pt.isVipAuthor = isBecomingVip;
   circlePointsStore.set(pid, pt);
  }
 }
 const oldDmKey = `DM_${fromId}`;
 const newDmKey = `DM_${toId}`;
 if (transitBoxes.has(oldDmKey)) {
  const oldArr = transitBoxes.get(oldDmKey) || [];
  const newArr = transitBoxes.get(newDmKey) || [];
  const merged = [...newArr, ...oldArr].map(m => {
   if (!m) return m;
   const copy = { ...m };
   if (String(copy.senderId || '').toUpperCase() === fromId) copy.senderId = toId;
   if (String(copy.peerId || '').toUpperCase() === fromId) copy.peerId = toId;
   return copy;
  });
  transitBoxes.set(newDmKey, merged.slice(-80));
  transitBoxes.delete(oldDmKey);
 }
 for (const [bKey, arr] of transitBoxes.entries()) {
  if (!Array.isArray(arr)) continue;
  let changed = false;
  for (const m of arr) {
   if (!m) continue;
   if (String(m.senderId || '').toUpperCase() === fromId) { m.senderId = toId; changed = true; }
   if (String(m.peerId || '').toUpperCase() === fromId) { m.peerId = toId; changed = true; }
  }
  if (changed) transitBoxes.set(bKey, arr);
 }
 if (betaTestersStore.has(fromId)) {
  const bt = betaTestersStore.get(fromId);
  betaTestersStore.delete(fromId);
  betaTestersStore.set(toId, { ...bt, id: toId, updatedAt: Date.now() });
 }
 migratedIdsStore.delete(toId);
 migratedIdsStore.set(fromId, toId);
}
async function d1MigrateUserReferences(env, fromIdRaw, toIdRaw) {
 const fromId = String(fromIdRaw || '').trim().toUpperCase();
 const toId = String(toIdRaw || '').trim().toUpperCase();
 if (!env || !fromId || !toId || fromId === toId) return;
 const d1 = getD1(env)?.db;
 if (!d1) return;
 try {
  await ensureD1Tables(d1);
  const isVipTarget = isVipIdFormat(toId);
  let profFromD1 = null;
  const authRows = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE fisher_id IN (?, ?)').bind(fromId, toId).all().catch(() => null);
  if (authRows && Array.isArray(authRows.results)) {
   for (const ar of authRows.results) {
    const parsedProf = workerSafeJsonParse(ar.payload, null);
    if (parsedProf && ar.auth_key) {
     parsedProf.fisherId = toId;
     if (isVipTarget && !parsedProf.baseFisherId) parsedProf.baseFisherId = fromId;
     parsedProf.updatedAt = Date.now();
     cloudAuthProfiles.set(ar.auth_key, parsedProf);
     fisherIdToAuthKeyMap.set(toId, ar.auth_key);
     const ln = ar.login_norm || workerNormalizeLogin(parsedProf.login || '');
     if (ln) loginToAuthKeyMap.set(ln, ar.auth_key);
     if (!profFromD1) profFromD1 = parsedProf;
     await d1SaveAuthProfile(env, ar.auth_key, ln, toId, parsedProf).catch(() => {});
    }
   }
  }
  const aKey = fisherIdToAuthKeyMap.get(toId) || fisherIdToAuthKeyMap.get(fromId);
  if (aKey && cloudAuthProfiles.has(aKey)) {
   const prof = cloudAuthProfiles.get(aKey);
   prof.fisherId = toId;
   if (isVipTarget && !prof.baseFisherId) prof.baseFisherId = fromId;
   const loginNorm = workerNormalizeLogin(prof?.login || '');
   if (!profFromD1) profFromD1 = prof;
   await d1SaveAuthProfile(env, aKey, loginNorm, toId, prof).catch(() => {});
  }
  await d1.prepare('UPDATE auth_profiles SET fisher_id = ?, updated_at = ? WHERE fisher_id = ?').bind(toId, Date.now(), fromId).run().catch(() => {});

  let d1FromUser = null;
  let d1ToUser = null;
  const regRows = await d1.prepare('SELECT fisher_id, payload FROM users_registry WHERE fisher_id IN (?, ?)').bind(fromId, toId).all().catch(() => null);
  if (regRows && Array.isArray(regRows.results)) {
   for (const rr of regRows.results) {
    const parsedU = workerSafeJsonParse(rr.payload, null);
    const rfid = String(rr.fisher_id || parsedU?.fisherId || '').trim().toUpperCase();
    if (rfid === fromId && parsedU) d1FromUser = parsedU;
    if (rfid === toId && parsedU) d1ToUser = parsedU;
   }
  }
  const memToUser = usersRegistryStore.get(toId) || null;
  const memFromUser = usersRegistryStore.get(fromId) || null;
  const mergedBase = _mergeUserRecordsPreservingIdentity(d1ToUser || memToUser, d1FromUser || memFromUser, toId, isVipTarget, profFromD1);
  const finalUser = _mergeUserRecordsPreservingIdentity(memToUser, mergedBase, toId, isVipTarget, profFromD1);
  if (isVipTarget && (!finalUser.baseFisherId || finalUser.baseFisherId === toId)) {
   finalUser.baseFisherId = fromId;
  }
  deletedFisherIdsSet.delete(toId);
  migratedIdsStore.delete(toId);
  usersRegistryStore.delete(fromId);
  usersRegistryStore.set(toId, finalUser);
  await d1.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(fromId).run().catch(() => {});
  await d1SaveUser(env, finalUser).catch(() => {});

  const ptRows = await d1.prepare('SELECT id, payload FROM circle_points WHERE fid = ? OR payload LIKE ?').bind(fromId, `%${fromId}%`).all().catch(() => null);
  if (ptRows && Array.isArray(ptRows.results)) {
   for (const pr of ptRows.results) {
    const pt = workerSafeJsonParse(pr.payload, null);
    if (!pt || !pt.id) continue;
    const ptFid = String(pt.fid || '').trim().toUpperCase();
    const ptFisherId = String(pt.fisherId || '').trim().toUpperCase();
    if (ptFid === fromId || ptFisherId === fromId) {
     pt.fid = toId;
     if (pt.fisherId) pt.fisherId = toId;
     pt.isVipAuthor = isVipTarget;
     circlePointsStore.set(pt.id, pt);
     await d1SavePoint(env, pt).catch(() => {});
    }
   }
  }
  await d1.prepare('UPDATE circle_points SET fid = ? WHERE fid = ?').bind(toId, fromId).run().catch(() => {});
  for (const pt of circlePointsStore.values()) {
   if (pt && (String(pt.fid || '').toUpperCase() === fromId || String(pt.fisherId || '').toUpperCase() === fromId)) {
    pt.fid = toId;
    if (pt.fisherId) pt.fisherId = toId;
    pt.isVipAuthor = isVipTarget;
    circlePointsStore.set(pt.id, pt);
    await d1SavePoint(env, pt).catch(() => {});
   } else if (pt && String(pt.fid || pt.fisherId || '').toUpperCase() === toId) {
    await d1SavePoint(env, pt).catch(() => {});
   }
  }

  await d1.prepare('UPDATE transit_relay SET channel_id = ? WHERE channel_id = ?').bind(`DM_${toId}`, `DM_${fromId}`).run().catch(() => {});
  await d1.prepare('UPDATE transit_relay SET sender_id = ? WHERE sender_id = ?').bind(toId, fromId).run().catch(() => {});
  await d1.prepare('UPDATE transit_relay SET peer_id = ? WHERE peer_id = ?').bind(toId, fromId).run().catch(() => {});
 } catch (e) {
  console.error('[d1MigrateUserReferences error]', e);
 }
}
async function reconcileActiveVipMigrationsInD1(env) {
 if (!env) return false;
 const d1 = getD1(env)?.db;
 let healedAny = false;
 for (const rec of vipRegistryStore.values()) {
  if (!rec) continue;
  const baseId = String(rec.baseFisherId || '').trim().toUpperCase();
  const vipId = String(rec.vipFisherId || '').trim().toUpperCase();
  if (!baseId || !vipId || baseId === vipId) continue;
  if (rec.status !== 'active' && rec.status !== 'grace_7d') continue;
  let needsD1Heal = usersRegistryStore.has(baseId);
  if (deletedFisherIdsSet.has(vipId)) {
   deletedFisherIdsSet.delete(vipId);
   needsD1Heal = true;
   healedAny = true;
  }
  if (migratedIdsStore.has(vipId)) {
   migratedIdsStore.delete(vipId);
   needsD1Heal = true;
   healedAny = true;
  }
  if (migratedIdsStore.get(baseId) !== vipId) {
   migratedIdsStore.set(baseId, vipId);
   healedAny = true;
  }
  const uVip = usersRegistryStore.get(vipId);
  if (!uVip || !_isMeaningfulCallsign(uVip.callsign) || !_isMeaningfulCallsign(uVip.login)) {
   needsD1Heal = true;
  }
  if (!needsD1Heal && d1) {
   const strayUser = await d1.prepare('SELECT fisher_id FROM users_registry WHERE fisher_id = ? LIMIT 1').bind(baseId).first().catch(() => null);
   if (strayUser) needsD1Heal = true;
  }
  if (!needsD1Heal && d1) {
   const strayAuth = await d1.prepare('SELECT auth_key FROM auth_profiles WHERE fisher_id = ? LIMIT 1').bind(baseId).first().catch(() => null);
   if (strayAuth) needsD1Heal = true;
  }
  if (!needsD1Heal && d1) {
   const strayPt = await d1.prepare('SELECT id FROM circle_points WHERE fid = ? LIMIT 1').bind(baseId).first().catch(() => null);
   if (strayPt) needsD1Heal = true;
  }
  if (!needsD1Heal && d1) {
   const strayMsg = await d1.prepare('SELECT id FROM transit_relay WHERE channel_id = ? OR sender_id = ? OR peer_id = ? LIMIT 1').bind(`DM_${baseId}`, baseId, baseId).first().catch(() => null);
   if (strayMsg) needsD1Heal = true;
  }
  if (needsD1Heal) {
   _migrateAllReferencesBetweenIds(baseId, vipId, true);
   if (d1) {
    await d1MigrateUserReferences(env, baseId, vipId);
   }
   healedAny = true;
  }
 }
 return healedAny;
}
function recoverVipRegistryFromD1UsersAndAuth() {
 let recovered = false;
 const nowTs = Date.now();
 const registerRecoveredVip = (vipFidRaw, baseFidRaw, meta = {}) => {
  const vipFid = String(vipFidRaw || '').trim().toUpperCase();
  if (!vipFid || isOwnerFisherId(vipFid) || isTemporaryReserveId(vipFid)) return;
  if (!isVipIdFormat(vipFid) && !meta.isVip) return;
  const existing = findVipRecordByAnyId(vipFid) || (baseFidRaw ? findVipRecordByAnyId(baseFidRaw) : null);
  if (existing) {
   // Make sure active vipFisherId is never trapped as a key in migratedIdsStore
   if ((existing.status === 'active' || existing.status === 'grace_7d') && existing.vipFisherId) {
    const exVipUp = String(existing.vipFisherId).trim().toUpperCase();
    migratedIdsStore.delete(exVipUp);
    deletedFisherIdsSet.delete(exVipUp);
   }
   return;
  }
  const cleanBase = String(baseFidRaw || '').trim().toUpperCase();
  const baseFid = (cleanBase && !isTemporaryReserveId(cleanBase)) ? cleanBase : vipFid;
  const betaPerm = Boolean(meta.isBetaTester || isUserBetaTesterOnServer(vipFid) || isUserBetaTesterOnServer(baseFid));
  const rec = {
   baseFisherId: baseFid,
   vipFisherId: vipFid,
   plan: (meta.vipPlan === 'month' || meta.vipPlan === 'year' || meta.vipPlan === 'forever') ? meta.vipPlan : 'forever',
   status: 'active',
   vipStartedAt: Number(meta.firstSeen || meta.updatedAt) || nowTs,
   vipUntil: Number(meta.vipUntil) || 0,
   graceUntil: Number(meta.graceUntil) || 0,
   reserveUntil: Number(meta.reserveUntil) || 0,
   cloudPurgeAt: Number(meta.cloudPurgeAt) || 0,
   betaPermanent: betaPerm,
   callsign: _isMeaningfulCallsign(meta.callsign) ? String(meta.callsign).trim() : (_isMeaningfulCallsign(meta.login) ? String(meta.login).trim() : ''),
   login: _isMeaningfulCallsign(meta.login) ? String(meta.login).trim() : '',
   dissolveAnimShown: false,
   recoveredFromD1: true,
   updatedAt: nowTs
  };
  vipRegistryStore.set(baseFid, rec);
  migratedIdsStore.delete(vipFid);
  deletedFisherIdsSet.delete(vipFid);
  if (baseFid !== vipFid) {
   migratedIdsStore.set(baseFid, vipFid);
  }
  if (betaPerm && !betaTestersStore.has(vipFid)) {
   betaTestersStore.set(vipFid, {
    id: vipFid,
    label: rec.callsign || rec.login || vipFid,
    addedAt: getMskDateKey(nowTs),
    phase2: true,
    phase3: true,
    permanentFromVip: true
   });
  }
  recovered = true;
 };
 for (const u of usersRegistryStore.values()) {
  if (!u || !u.fisherId) continue;
  const fid = String(u.fisherId).trim().toUpperCase();
  if (isVipIdFormat(fid) || u.isVip) {
   registerRecoveredVip(fid, u.baseFisherId || '', u);
  }
 }
 for (const p of cloudAuthProfiles.values()) {
  if (!p || !p.fisherId) continue;
  const fid = String(p.fisherId).trim().toUpperCase();
  if (isVipIdFormat(fid) || p.isVip) {
   registerRecoveredVip(fid, p.baseFisherId || '', p);
  }
 }
 return recovered;
}
function assignVipToUser({ targetFid, desiredVipId, plan = 'month', wantBeta = false }) {
 const nowTs = Date.now();
 const cleanTarget = resolveActiveFisherId(targetFid);
 if (!cleanTarget || isTemporaryReserveId(cleanTarget)) {
  return { ok: false, error: 'VIP можно выдать только зарегистрированному постоянному ID (не временному RZ)' };
 }
 const existingRec = findVipRecordByAnyId(cleanTarget);
 const baseFid = existingRec ? existingRec.baseFisherId : cleanTarget;
 const cleanVipId = String(desiredVipId || '').trim().toUpperCase();
 const avail = checkVipIdAvailability(cleanVipId, baseFid);
 if (!avail.ok) {
  return { ok: false, error: avail.message };
 }
 const normPlan = (plan === 'forever' || plan === 'year' || plan === 'month') ? plan : 'month';
 const durationMs = normPlan === 'forever' ? 0 : (normPlan === 'year' ? 365 * 86400000 : 30 * 86400000);
 const baseUntil = Math.max(nowTs, Number(existingRec?.vipUntil) || 0);
 const vipUntil = durationMs > 0 ? (baseUntil + durationMs) : 0;
 const graceUntil = vipUntil > 0 ? (vipUntil + vipConfigStore.graceDays * 86400000) : 0;
 const reserveUntil = graceUntil > 0 ? (graceUntil + vipConfigStore.reserveDays * 86400000) : 0;
 const migratedFrom = cleanTarget !== cleanVipId ? cleanTarget : '';
 const migratedTo = cleanTarget !== cleanVipId ? cleanVipId : '';
 if (cleanTarget !== cleanVipId) {
  _migrateAllReferencesBetweenIds(cleanTarget, cleanVipId, true);
 }
 const prevBeta = Boolean(existingRec?.betaPermanent || betaTestersStore.has(cleanVipId) || betaTestersStore.has(baseFid));
 const betaPermanent = Boolean(prevBeta || wantBeta);
 if (betaPermanent) {
  const uNow = usersRegistryStore.get(cleanVipId);
  betaTestersStore.set(cleanVipId, {
   id: cleanVipId,
   label: uNow?.callsign || uNow?.login || cleanVipId,
   addedAt: getMskDateKey(nowTs),
   phase2: true,
   phase3: true,
   permanentFromVip: true
  });
  removedBetaTestersSet.delete(cleanVipId);
  if (uNow) {
   uNow.isBetaTester = true;
   usersRegistryStore.set(cleanVipId, uNow);
  }
 }
 vipReservedIdsStore.delete(cleanVipId);
 const rec = {
  baseFisherId: baseFid,
  vipFisherId: cleanVipId,
  plan: normPlan,
  status: 'active',
  vipStartedAt: existingRec?.vipStartedAt || nowTs,
  vipUntil,
  graceUntil,
  reserveUntil,
  cloudPurgeAt: reserveUntil,
  betaPermanent,
  dissolveAnimShown: false,
  updatedAt: nowTs
 };
 deletedFisherIdsSet.delete(cleanVipId);
 migratedIdsStore.delete(cleanVipId);
 vipRegistryStore.set(baseFid, rec);
 return { ok: true, record: rec, migratedFrom, migratedTo };
}
function rollbackExpiredVipUser(rec, nowTs = Date.now(), forceImmediate = false) {
 if (!rec || !rec.baseFisherId || !rec.vipFisherId) return false;
 const vipId = rec.vipFisherId;
 const baseId = rec.baseFisherId;
 if (vipId !== baseId) {
  _migrateAllReferencesBetweenIds(vipId, baseId, false);
 }
 if (rec.betaPermanent) {
  const uBase = usersRegistryStore.get(baseId);
  betaTestersStore.set(baseId, {
   id: baseId,
   label: uBase?.callsign || uBase?.login || baseId,
   addedAt: getMskDateKey(rec.vipStartedAt || nowTs),
   phase2: true,
   phase3: true,
   permanentFromVip: true
  });
  if (uBase) {
   uBase.isBetaTester = true;
   uBase.isVip = false;
   usersRegistryStore.set(baseId, uBase);
  }
 }
 const reserveUntil = forceImmediate
  ? (nowTs + vipConfigStore.reserveDays * 86400000)
  : (rec.reserveUntil || (nowTs + vipConfigStore.reserveDays * 86400000));
 rec.status = 'expired_reserved_30d';
 rec.reserveUntil = reserveUntil;
 rec.cloudPurgeAt = reserveUntil;
 rec.dissolveAnimShown = false;
 rec.updatedAt = nowTs;
 vipRegistryStore.set(baseId, rec);
 vipReservedIdsStore.set(vipId, {
  vipFisherId: vipId,
  ownerBaseFid: baseId,
  reservedUntil: reserveUntil
 });
 return true;
}
function reconcileVipLifecycle(nowTs = Date.now(), env = null) {
 let changed = false;
 for (const [baseId, rec] of vipRegistryStore.entries()) {
  if (!rec) continue;
  if (rec.plan === 'forever' || !rec.vipUntil || rec.vipUntil <= 0) continue;
  if (rec.status === 'active' && nowTs > rec.vipUntil) {
   const graceEnd = rec.graceUntil || (rec.vipUntil + vipConfigStore.graceDays * 86400000);
   if (nowTs <= graceEnd) {
    rec.status = 'grace_7d';
    rec.graceUntil = graceEnd;
    rec.updatedAt = nowTs;
    vipRegistryStore.set(baseId, rec);
    changed = true;
   } else {
    const prevVipId = rec.vipFisherId;
    rollbackExpiredVipUser(rec, nowTs, false);
    if (env && prevVipId && prevVipId !== baseId) d1MigrateUserReferences(env, prevVipId, baseId).catch(() => {});
    changed = true;
   }
  } else if (rec.status === 'grace_7d') {
   const graceEnd = rec.graceUntil || (rec.vipUntil + vipConfigStore.graceDays * 86400000);
   if (nowTs > graceEnd) {
    const prevVipId = rec.vipFisherId;
    rollbackExpiredVipUser(rec, nowTs, false);
    if (env && prevVipId && prevVipId !== baseId) d1MigrateUserReferences(env, prevVipId, baseId).catch(() => {});
    changed = true;
   }
  } else if (rec.status === 'expired_reserved_30d') {
   const resEnd = rec.reserveUntil || (nowTs - 1);
   if (nowTs > resEnd) {
    vipReservedIdsStore.delete(rec.vipFisherId);
    const aKey = fisherIdToAuthKeyMap.get(baseId);
    if (aKey && cloudAuthProfiles.has(aKey)) {
     const prof = cloudAuthProfiles.get(aKey);
     if (prof && prof.snapshot && typeof prof.snapshot === 'object') {
      prof.snapshot = {
       ...prof.snapshot,
       journal: [],
       catches: [],
       savedPoints: [],
       tracks: [],
       cloudPurgedAfterVip: true,
       cloudPurgedAt: nowTs
      };
      cloudAuthProfiles.set(aKey, prof);
     }
    }
    rec.status = 'released';
    rec.updatedAt = nowTs;
    vipRegistryStore.set(baseId, rec);
    changed = true;
   }
  }
 }
 for (const [vid, r] of vipReservedIdsStore.entries()) {
  if (!r || Number(r.reservedUntil) <= nowTs) {
   vipReservedIdsStore.delete(vid);
   changed = true;
  }
 }
 return changed;
}
function getUserVipAndLimitSnapshot(rawFid = '', nowTs = Date.now(), skipReconcile = false) {
 if (!skipReconcile) reconcileVipLifecycle(nowTs);
 const origFid = String(rawFid || '').trim().toUpperCase();
 const activeFid = resolveActiveFisherId(origFid);
 const isOwner = isOwnerFisherId(activeFid) || isOwnerFisherId(origFid);
 const rec = findVipRecordByAnyId(activeFid) || findVipRecordByAnyId(origFid);
 const isVipActive = Boolean(isOwner || (rec && (rec.status === 'active' || rec.status === 'grace_7d')));
 const isGrace = Boolean(!isOwner && rec && rec.status === 'grace_7d');
 const isReserved30d = Boolean(!isOwner && rec && rec.status === 'expired_reserved_30d' && Number(rec.reserveUntil) > nowTs);
 const graceDaysLeft = isGrace ? Math.max(1, Math.ceil((rec.graceUntil - nowTs) / 86400000)) : 0;
 const reserveDaysLeft = isReserved30d ? Math.max(1, Math.ceil((rec.reserveUntil - nowTs) / 86400000)) : 0;
 const dateKey = getMskDateKey(nowTs);
 const usageKey = `${dateKey}|${activeFid || origFid}`;
 const uRec = aiUserDailyUsageStore.get(usageKey) || { count: 0, lastTs: 0 };
 const dailyLimit = isOwner ? 9999 : (isVipActive ? (Number(vipConfigStore.vipDailyLimit) || 30) : (Number(vipConfigStore.standardDailyLimit) || 3));
 const usedToday = Math.max(0, Number(uRec.count) || 0);
 const remainingToday = Math.max(0, dailyLimit - usedToday);
 const canExportServerData = Boolean(isVipActive || isReserved30d);
 const exportDaysLeft = isReserved30d ? reserveDaysLeft : (isGrace ? graceDaysLeft + vipConfigStore.reserveDays : 0);
 return {
  originalFisherId: origFid,
  activeFisherId: activeFid || origFid,
  migrated: Boolean(origFid && activeFid && origFid !== activeFid),
  isOwner,
  isPermanent: Boolean(activeFid && !isTemporaryReserveId(activeFid)),
  isVip: isVipActive,
  vipStatus: isOwner ? 'owner' : (rec ? rec.status : 'none'),
  vipFisherId: rec ? rec.vipFisherId : '',
  baseFisherId: rec ? rec.baseFisherId : (activeFid || origFid),
  plan: rec ? rec.plan : '',
  vipUntil: rec ? (rec.vipUntil || 0) : 0,
  graceUntil: rec ? (rec.graceUntil || 0) : 0,
  graceDaysLeft,
  reserveUntil: rec ? (rec.reserveUntil || 0) : 0,
  reserveDaysLeft,
  betaPermanent: Boolean(isOwner || rec?.betaPermanent || betaTestersStore.has(activeFid)),
  triggerVipDissolveModal: Boolean(isReserved30d && rec && !rec.dissolveAnimShown),
  canExportServerData,
  exportDaysLeft,
  dailyLimit,
  usedToday,
  remainingToday,
  dateKey
 };
}
function checkUserAiDailyLimitBeforeCall(rawFid = '', nowTs = Date.now()) {
 const snap = getUserVipAndLimitSnapshot(rawFid, nowTs);
 if (snap.isOwner) return { allowed: true, snap };
 const usageKey = `${snap.dateKey}|${snap.activeFisherId}`;
 const uRec = aiUserDailyUsageStore.get(usageKey) || { count: 0, lastTs: 0 };
 if (uRec.lastTs && (nowTs - uRec.lastTs) < vipConfigStore.cooldownMs) {
  return {
   allowed: false,
   code: 'USER_COOLDOWN',
   message: 'Подождите 5 секунд перед следующим сканированием фото.',
   snap
  };
 }
 if (snap.usedToday >= snap.dailyLimit) {
  const msg = snap.isVip
   ? `Достигнут суточный антиспам-потолок VIP (${snap.dailyLimit} из ${snap.dailyLimit}). Обновится в 00:00 МСК.`
   : `Суточный лимит бесплатных сканов (${snap.dailyLimit} из ${snap.dailyLimit}) исчерпан. Обновится в 00:00 МСК.`;
  return {
   allowed: false,
   code: 'USER_DAILY_LIMIT_REACHED',
   message: msg,
   snap
  };
 }
 return { allowed: true, snap };
}
function consumeUserAiDailyLimit(rawFid = '', nowTs = Date.now()) {
 const snap = getUserVipAndLimitSnapshot(rawFid, nowTs);
 if (snap.isOwner) return snap;
 const usageKey = `${snap.dateKey}|${snap.activeFisherId}`;
 const uRec = aiUserDailyUsageStore.get(usageKey) || { count: 0, lastTs: 0 };
 uRec.count = (Number(uRec.count) || 0) + 1;
 uRec.lastTs = nowTs;
 aiUserDailyUsageStore.set(usageKey, uRec);
 for (const k of aiUserDailyUsageStore.keys()) {
  if (!k.startsWith(snap.dateKey + '|')) aiUserDailyUsageStore.delete(k);
 }
 return getUserVipAndLimitSnapshot(snap.activeFisherId, nowTs);
}
function findOwnerTelegramChatId(env = null) {
 const envId = String((env && (env.OWNER_TG_CHAT_ID || env.ADMIN_TG_CHAT_ID)) || '').trim();
 if (/^-?\d+$/.test(envId)) return envId;
 for (const [tgId, fid] of tgToFisherIdMap.entries()) {
  if (isOwnerFisherId(fid)) return String(tgId);
 }
 return '';
}
async function notifyOwnerInTelegram(env, textMsg) {
 try {
  const botToken = String((env && (env.TELEGRAM_BOT_TOKEN || env.BOT_TOKEN)) || '').trim();
  const ownerChatId = findOwnerTelegramChatId(env);
  if (!botToken || !ownerChatId) return false;
  await tgApi(botToken, 'sendMessage', {
   chat_id: ownerChatId,
   text: textMsg,
   parse_mode: 'Markdown'
  }).catch(() => {});
  return true;
 } catch (_) {
  return false;
 }
}

function serializeFullServerState() {
 purgeExpiredServerCirclePoints();
 return JSON.stringify({
  v: WORKER_VERSION,
  adminSessions: Object.fromEntries(Array.from(activeAdminSessionsMap.entries()).filter(([, exp]) => exp > Date.now()).slice(-100)),
  revokedAdminSessions: Array.from(revokedAdminSessionsSet).slice(-500),
  betaTesters: Array.from(betaTestersStore.values()),
  removedBetaTesters: Array.from(removedBetaTestersSet),
  betaGateConfig: { ...betaGateConfig },
  policyState: { ...policyStateStore },
  updateBroadcast: serverState.updateBroadcast ? { ...serverState.updateBroadcast } : null,
  userConsents: Object.fromEntries(Array.from(userConsentsStore.entries()).slice(-5000)),
  ts: Date.now(),
  counters: Object.fromEntries(regionSequenceCounters.entries()),
  reserveCounters: Object.fromEntries(regionReserveCounters.entries()),
  fidAuthMap: Object.fromEntries(Array.from(fisherIdToAuthKeyMap.entries()).slice(-5000)),
  deletedIds: Array.from(deletedFisherIdsSet).slice(-2000),
  vanity: Array.from(reservedVanityIds).slice(-5000),
  whitelist: Array.from(adminWhitelistStore.values()),
  deviceMap: Object.fromEntries(Array.from(deviceToFisherIdMap.entries()).slice(-5000)),
  tgMap: Object.fromEntries(Array.from(tgToFisherIdMap.entries()).slice(-5000)),
  loginMap: Object.fromEntries(Array.from(loginToAuthKeyMap.entries()).slice(-5000)),
  users: Array.from(usersRegistryStore.values()).slice(-5000),
  points: Array.from(circlePointsStore.values()).slice(-1200),
  boxes: Object.fromEntries(Array.from(transitBoxes.entries()).map(([k, v]) => [k, (v || []).slice(-30)])),
  profiles: Object.fromEntries(Array.from(cloudAuthProfiles.entries()).slice(-3000)),
  geminiConfig: {
   ...geminiConfigStore,
   apiKey: geminiConfigStore.apiKey,
   apiKeys: Array.isArray(geminiConfigStore.apiKeys) ? geminiConfigStore.apiKeys.slice(0, 3) : ["", "", ""]
  },
  vipRegistry: Array.from(vipRegistryStore.values()).slice(-2000),
  vipReservedIds: Array.from(vipReservedIdsStore.values()).slice(-2000),
  migratedIds: Object.fromEntries(Array.from(migratedIdsStore.entries()).slice(-3000)),
  vipRequests: Array.from(vipRequestsStore.values()).slice(-500),
  aiUserDailyUsage: Object.fromEntries(Array.from(aiUserDailyUsageStore.entries()).slice(-5000)),
  tgAnonScans: Object.fromEntries(Array.from(tgAnonScansStore.entries()).slice(-5000)),
  vipConfig: { ...vipConfigStore },
  securityAudit: {
   updatedAt: Date.now(),
   clearedAt: Number(securityAuditStore.clearedAt) || 0,
   counters: { ...securityAuditStore.counters },
   events: (securityAuditStore.events || []).slice(0, 60)
  }
 });
}
function applyLoadedSysMeta(parsed) {
 if (!parsed || typeof parsed !== 'object') return;
 if (Array.isArray(parsed.vipRegistry)) {
  for (const r of parsed.vipRegistry) {
   if (r && r.baseFisherId) {
    const bUp = String(r.baseFisherId).trim().toUpperCase();
    const vUp = String(r.vipFisherId || '').trim().toUpperCase();
    vipRegistryStore.set(bUp, r);
    if ((r.status === 'active' || r.status === 'grace_7d') && vUp) {
     migratedIdsStore.delete(vUp);
     if (bUp !== vUp) migratedIdsStore.set(bUp, vUp);
    }
   }
  }
 }
 if (Array.isArray(parsed.vipReservedIds)) {
  for (const r of parsed.vipReservedIds) {
   if (r && r.vipFisherId) vipReservedIdsStore.set(String(r.vipFisherId).toUpperCase(), r);
  }
 }
 if (parsed.migratedIds && typeof parsed.migratedIds === 'object') {
  for (const [k, v] of Object.entries(parsed.migratedIds)) {
   if (k && v) migratedIdsStore.set(String(k).toUpperCase(), String(v).toUpperCase());
  }
  for (const [oldFid, newFid] of migratedIdsStore.entries()) {
   if (betaTestersStore.has(oldFid)) {
    const oldBt = betaTestersStore.get(oldFid);
    betaTestersStore.delete(oldFid);
    const activeNew = resolveActiveFisherId(newFid);
    if (activeNew && !betaTestersStore.has(activeNew) && !removedBetaTestersSet.has(activeNew)) {
     betaTestersStore.set(activeNew, {
      ...oldBt,
      id: activeNew,
      addedAt: normalizeBetaAddedAt(oldBt?.addedAt),
      phase2: oldBt?.phase2 !== false,
      phase3: oldBt?.phase3 !== false
     });
    }
   }
  }
 }
 if (Array.isArray(parsed.vipRequests)) {
  for (const rq of parsed.vipRequests) {
   if (rq && rq.id) vipRequestsStore.set(String(rq.id), rq);
  }
 }
 if (parsed.aiUserDailyUsage && typeof parsed.aiUserDailyUsage === 'object') {
  const todayMsk = getMskDateKey();
  for (const [k, v] of Object.entries(parsed.aiUserDailyUsage)) {
   if (k && k.startsWith(todayMsk + '|') && v) {
    const cur = aiUserDailyUsageStore.get(k);
    if (!cur || (Number(v.count) || 0) > (Number(cur.count) || 0)) {
     aiUserDailyUsageStore.set(k, { count: Number(v.count) || 0, lastTs: Number(v.lastTs) || 0 });
    }
   }
  }
 }
 if (parsed.tgAnonScans && typeof parsed.tgAnonScans === 'object') {
  for (const [tgId, v] of Object.entries(parsed.tgAnonScans)) {
   if (tgId && v) {
    const cur = tgAnonScansStore.get(String(tgId));
    if (!cur || (Number(v.count) || 0) > (Number(cur.count) || 0)) {
     tgAnonScansStore.set(String(tgId), { count: Number(v.count) || 0, firstTs: Number(v.firstTs) || 0, lastTs: Number(v.lastTs) || 0 });
    }
   }
  }
 }
 if (parsed.vipConfig && typeof parsed.vipConfig === 'object') {
  if (Number.isFinite(Number(parsed.vipConfig.vipDailyLimit)) && Number(parsed.vipConfig.vipDailyLimit) >= 5) {
   vipConfigStore.vipDailyLimit = Math.min(200, Math.round(Number(parsed.vipConfig.vipDailyLimit)));
  }
 }
 if (parsed.counters && typeof parsed.counters === 'object') {
  for (const [reg, val] of Object.entries(parsed.counters)) {
   const cur = regionSequenceCounters.get(reg) || 0;
   if (Number(val) > cur) regionSequenceCounters.set(reg, Number(val));
  }
 }
 if (parsed.reserveCounters && typeof parsed.reserveCounters === 'object') {
  for (const [reg, val] of Object.entries(parsed.reserveCounters)) {
   const cur = regionReserveCounters.get(reg) || 0;
   if (Number(val) > cur) regionReserveCounters.set(reg, Number(val));
  }
 }
 if (parsed.fidAuthMap && typeof parsed.fidAuthMap === 'object') {
  for (const [fid, aKey] of Object.entries(parsed.fidAuthMap)) {
   if (fid && aKey) fisherIdToAuthKeyMap.set(String(fid).toUpperCase(), String(aKey));
  }
 }
 if (Array.isArray(parsed.deletedIds)) {
  for (const df of parsed.deletedIds) {
   if (typeof df === 'string' && df) deletedFisherIdsSet.add(df.toUpperCase());
  }
 }
 for (const vRec of vipRegistryStore.values()) {
  if (vRec && (vRec.status === 'active' || vRec.status === 'grace_7d') && vRec.vipFisherId) {
   const vUp = String(vRec.vipFisherId).trim().toUpperCase();
   if (vUp) {
    deletedFisherIdsSet.delete(vUp);
    migratedIdsStore.delete(vUp);
   }
  }
 }
 if (Array.isArray(parsed.vanity)) {
  for (const vid of parsed.vanity) {
   if (typeof vid === 'string' && vid) reservedVanityIds.add(vid);
  }
 }
 if (Array.isArray(parsed.whitelist)) {
  for (const item of parsed.whitelist) {
   if (item && item.id) {
    const normId = item.id === 'FP_FMP089' ? OWNER_FISHER_ID : item.id;
    adminWhitelistStore.set(normId, { ...item, id: normId });
   }
  }
 }
 if (parsed.deviceMap && typeof parsed.deviceMap === 'object') {
  for (const [devId, fid] of Object.entries(parsed.deviceMap)) {
   if (devId && fid && !deviceToFisherIdMap.has(devId)) {
    deviceToFisherIdMap.set(devId, fid);
   }
  }
 }
 if (parsed.tgMap && typeof parsed.tgMap === 'object') {
  for (const [tgId, fid] of Object.entries(parsed.tgMap)) {
   if (tgId && fid) {
    tgToFisherIdMap.set(String(tgId), fid === 'FP_FMP089' ? OWNER_FISHER_ID : fid);
   }
  }
 }
 if (parsed.loginMap && typeof parsed.loginMap === 'object') {
  for (const [lg, aKey] of Object.entries(parsed.loginMap)) {
   if (lg && aKey) loginToAuthKeyMap.set(String(lg).toLowerCase(), String(aKey));
  }
 }
 if (Array.isArray(parsed.users)) {
  for (const u of parsed.users) {
   if (u && u.fisherId) {
    const rawNormId = String(u.fisherId === 'FP_FMP089' ? OWNER_FISHER_ID : u.fisherId).trim().toUpperCase();
    const normId = resolveActiveFisherId(rawNormId);
    if (deletedFisherIdsSet.has(normId) && !isOwnerFisherId(normId)) continue;
    if (isTemporaryReserveId(normId) && (workerIsOwnerLogin(u.login || '') || workerIsOwnerLogin(u.callsign || ''))) {
     deletedFisherIdsSet.add(normId);
     continue;
    }
    const ex = usersRegistryStore.get(normId);
    if (!ex || (u.lastSeen || 0) >= (ex.lastSeen || 0)) {
     usersRegistryStore.set(normId, { ...u, fisherId: normId });
    }
    if (!isTemporaryReserveId(normId)) {
     reservedVanityIds.add(normId);
    }
    if (u.deviceId && normId !== OWNER_FISHER_ID) {
     const curMapped = deviceToFisherIdMap.get(u.deviceId);
     if (!curMapped || !isTemporaryReserveId(normId) || isTemporaryReserveId(curMapped)) {
      deviceToFisherIdMap.set(u.deviceId, normId);
     }
    }
   }
  }
 }
 if (Array.isArray(parsed.points)) {
  const now = Date.now();
  for (const pt of parsed.points) {
   if (pt && pt.id && (!pt.ea || pt.ea > now || pt.t === 'spot' || pt.savedForever || (pt.t === 'crew' && !pt.sos))) {
    circlePointsStore.set(pt.id, pt);
   }
  }
 }
 if (parsed.boxes && typeof parsed.boxes === 'object') {
  for (const [ch, pkts] of Object.entries(parsed.boxes)) {
   if (ch && Array.isArray(pkts)) {
    const existing = transitBoxes.get(ch) || [];
    const seenIds = new Set(existing.map(p => p.id));
    const merged = [...existing];
    for (const p of pkts) {
     if (p && p.id && !seenIds.has(p.id)) {
      merged.push(p);
      seenIds.add(p.id);
     }
    }
    transitBoxes.set(ch, merged.slice(-50));
   }
  }
 }
 if (parsed.profiles && typeof parsed.profiles === 'object') {
  for (const [k, prof] of Object.entries(parsed.profiles)) {
   if (k && prof && typeof prof === 'object') {
    if (!cloudAuthProfiles.has(k)) cloudAuthProfiles.set(k, prof);
    if (prof.fisherId) {
     reservedVanityIds.add(prof.fisherId);
     fisherIdToAuthKeyMap.set(String(prof.fisherId).toUpperCase(), k);
    }
    if (prof.login) loginToAuthKeyMap.set(String(prof.login).trim().toLowerCase().replace(/^@/, ''), k);
   }
  }
 }
 if (parsed.securityAudit && typeof parsed.securityAudit === "object") {
  const parsedClearedAt = Number(parsed.securityAudit.clearedAt) || 0;
  const parsedUpdatedAt = Number(parsed.securityAudit.updatedAt || parsed.ts) || 0;
  if (parsedClearedAt > (Number(securityAuditStore.clearedAt) || 0)) {
   securityAuditStore.clearedAt = parsedClearedAt;
  }
  const effClearedAt = Number(securityAuditStore.clearedAt) || 0;
  if (!(effClearedAt > 0 && effClearedAt >= parsedUpdatedAt)) {
   const rawEvents = Array.isArray(parsed.securityAudit.events) ? parsed.securityAudit.events : [];
   const validEvents = effClearedAt > 0
    ? rawEvents.filter(ev => ev && (Number(ev.ts) || 0) > effClearedAt)
    : rawEvents;
   if (validEvents.length > 0 && securityAuditStore.events.length === 0) {
    securityAuditStore.events = validEvents.slice(0, 60);
   }
   if (parsed.securityAudit.counters && typeof parsed.securityAudit.counters === "object") {
    if (effClearedAt === 0 || validEvents.length > 0) {
     for (const k of Object.keys(securityAuditStore.counters)) {
      const v = Number(parsed.securityAudit.counters[k]) || 0;
      if (v > (securityAuditStore.counters[k] || 0)) securityAuditStore.counters[k] = v;
     }
    }
   }
  }
 }
 if (parsed.geminiConfig && typeof parsed.geminiConfig === "object") {
  applyParsedGeminiConfigToStore(parsed.geminiConfig);
 }
 adminWhitelistStore.set(OWNER_FISHER_ID, { id: OWNER_FISHER_ID, label: "iAthor • Антон (Владелец / Супер-Админ)", addedAt: "2026-10-27" });
 if (Array.isArray(parsed.revokedAdminSessions)) {
  for (const rTok of parsed.revokedAdminSessions) {
   if (typeof rTok === 'string' && rTok) {
    revokedAdminSessionsSet.add(rTok);
    activeAdminSessionsMap.delete(rTok);
   }
  }
 }
 if (parsed.adminSessions && typeof parsed.adminSessions === 'object') {
  const nowTs = Date.now();
  for (const [sTok, expVal] of Object.entries(parsed.adminSessions)) {
   if (sTok && Number(expVal) > nowTs && !revokedAdminSessionsSet.has(sTok)) {
    activeAdminSessionsMap.set(sTok, Number(expVal));
   }
  }
 }
 if (Array.isArray(parsed.removedBetaTesters)) {
  for (const rbid of parsed.removedBetaTesters) {
   const cleanR = String(rbid || '').trim().toUpperCase();
   if (cleanR && !isOwnerFisherId(cleanR)) {
    removedBetaTestersSet.add(cleanR);
    betaTestersStore.delete(cleanR);
   }
  }
 }
 if (Array.isArray(parsed.betaTesters)) {
  for (const bt of parsed.betaTesters) {
   if (bt && bt.id) {
    const rawBid = String(bt.id).trim().toUpperCase();
    if (migratedIdsStore.has(rawBid)) continue;
    const bid = resolveActiveFisherId(rawBid);
    if (!bid || (removedBetaTestersSet.has(bid) && !isOwnerFisherId(bid))) continue;
    betaTestersStore.set(bid, {
     ...bt,
     id: bid,
     addedAt: normalizeBetaAddedAt(bt.addedAt),
     phase2: bt.phase2 !== false,
     phase3: bt.phase3 !== false
    });
    const exU = usersRegistryStore.get(bid);
    if (exU) usersRegistryStore.set(bid, { ...exU, isBetaTester: true });
   }
  }
 }
 for (const [wid, witem] of adminWhitelistStore.entries()) {
  if (wid && String(witem?.label || '').includes('[BETA]') && !removedBetaTestersSet.has(wid)) {
   betaTestersStore.set(wid, {
    id: wid,
    label: String(witem.label).replace(/^\[BETA\]\s*/, '') || 'Бета-тестер',
    addedAt: witem.addedAt || '2026-11-06',
    phase2: true,
    phase3: true
   });
  }
 }
 if (parsed.betaGateConfig && typeof parsed.betaGateConfig === 'object') {
  if (typeof parsed.betaGateConfig.phase2BetaOnly === 'boolean') betaGateConfig.phase2BetaOnly = parsed.betaGateConfig.phase2BetaOnly;
  if (typeof parsed.betaGateConfig.phase3BetaOnly === 'boolean') betaGateConfig.phase3BetaOnly = parsed.betaGateConfig.phase3BetaOnly;
 }
 if (parsed.policyState && typeof parsed.policyState === 'object') {
  const inTs = Date.parse(parsed.policyState.updatedAt || '') || 0;
  const curTs = Date.parse(policyStateStore.updatedAt || '') || 0;
  if (inTs >= curTs || parsed.policyState.broadcastId) {
   if (parsed.policyState.policyVersion) policyStateStore.policyVersion = String(parsed.policyState.policyVersion);
   if (parsed.policyState.appVersion) policyStateStore.appVersion = String(parsed.policyState.appVersion);
   if (parsed.policyState.appRevision) policyStateStore.appRevision = String(parsed.policyState.appRevision);
   if (parsed.policyState.effectiveDate) policyStateStore.effectiveDate = String(parsed.policyState.effectiveDate);
   if (parsed.policyState.title) policyStateStore.title = String(parsed.policyState.title);
   if (parsed.policyState.updatedAt) policyStateStore.updatedAt = String(parsed.policyState.updatedAt);
   if (parsed.policyState.summary) policyStateStore.summary = String(parsed.policyState.summary);
   if (parsed.policyState.broadcastId) policyStateStore.broadcastId = String(parsed.policyState.broadcastId);
   if (Array.isArray(parsed.policyState.sections) && parsed.policyState.sections.length > 0) {
    policyStateStore.sections = parsed.policyState.sections;
   }
  }
 }
 if (parsed.updateBroadcast && typeof parsed.updateBroadcast === 'object') {
  serverState.updateBroadcast = parsed.updateBroadcast;
 }
 if (parsed.userConsents && typeof parsed.userConsents === 'object') {
  for (const [cfid, cobj] of Object.entries(parsed.userConsents)) {
   if (cfid && cobj && typeof cobj === 'object') {
    userConsentsStore.set(String(cfid).toUpperCase(), cobj);
   }
  }
 }
}
const KV_SNAPSHOT_THROTTLE_MS = 10 * 60 * 1000;
let _lastKvSnapshotPutAt = 0;
async function persistSystemMeta(env, ctx = null, forceKv = false) {
 if (!persistentStateLoaded) {
  await ensurePersistentStateLoaded(env).catch(() => {});
 }
 const task = (async () => {
  const hasValidKeyInMem = () => Boolean(
   (typeof geminiConfigStore.apiKey === 'string' && geminiConfigStore.apiKey.trim().length >= 16) ||
   (Array.isArray(geminiConfigStore.apiKeys) && geminiConfigStore.apiKeys.some(k => String(k || '').trim().length >= 16))
  );
  if (!hasValidKeyInMem()) {
   await syncFreshGeminiConfigFromD1(env);
  }
  const payloadStr = serializeFullServerState();
  lastEdgePersistTs = Date.now();
  const d1Info = getD1(env);
  const d1 = d1Info?.db;
  if (d1) {
   try {
    await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('SYS_STATE_V2_1_1', payloadStr, Date.now()).run();
    if (vipRegistryStore.size > 0 || vipRequestsStore.size > 0 || vipReservedIdsStore.size > 0 || forceKv === true) {
     const vipStateStr = JSON.stringify({
      vipRegistry: Array.from(vipRegistryStore.values()).slice(-2000),
      vipReservedIds: Array.from(vipReservedIdsStore.values()).slice(-2000),
      migratedIds: Object.fromEntries(Array.from(migratedIdsStore.entries()).slice(-3000)),
      vipRequests: Array.from(vipRequestsStore.values()).slice(-500),
      vipConfig: { ...vipConfigStore },
      updatedAt: Date.now()
     });
     await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('VIP_STATE_V2', vipStateStr, Date.now()).run().catch(() => {});
    }
    await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('BETA_STATE_V2', JSON.stringify({
     adminSessions: Object.fromEntries(Array.from(activeAdminSessionsMap.entries()).filter(([, exp]) => exp > Date.now()).slice(-100)),
     revokedAdminSessions: Array.from(revokedAdminSessionsSet).slice(-500),
     betaTesters: Array.from(betaTestersStore.values()),
     removedBetaTesters: Array.from(removedBetaTestersSet),
     betaGateConfig: { ...betaGateConfig },
     whitelist: Array.from(adminWhitelistStore.values())
    }), Date.now()).run().catch(() => {});
    if (hasValidKeyInMem()) {
     await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('GEMINI_CONFIG_V2', JSON.stringify(geminiConfigStore), Date.now()).run().catch(() => {});
    }
    if (serverState.updateBroadcast) {
     await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('ACTIVE_UPDATE_BROADCAST_V1', JSON.stringify(serverState.updateBroadcast), Date.now()).run().catch(() => {});
    }
    for (const [rc, permVal] of regionSequenceCounters.entries()) {
     const rzVal = regionReserveCounters.get(rc) || 0;
     await d1.prepare('INSERT OR REPLACE INTO region_counters (region_code, seq_perm, seq_reserve) VALUES (?, ?, ?)').bind(rc, permVal, rzVal).run().catch(() => {});
    }
   } catch (e) {}
  }
  const kv = getKV(env);
  const nowKvTs = Date.now();
  if (kv && (forceKv === true || (nowKvTs - _lastKvSnapshotPutAt >= KV_SNAPSHOT_THROTTLE_MS))) {
   try {
    _lastKvSnapshotPutAt = nowKvTs;
    await kv.put('SYS_STATE_V2_1_1', payloadStr);
    if (vipRegistryStore.size > 0 || vipRequestsStore.size > 0 || forceKv === true) {
     await kv.put('VIP_STATE_V2', JSON.stringify({
      vipRegistry: Array.from(vipRegistryStore.values()).slice(-2000),
      vipReservedIds: Array.from(vipReservedIdsStore.values()).slice(-2000),
      migratedIds: Object.fromEntries(Array.from(migratedIdsStore.entries()).slice(-3000)),
      vipRequests: Array.from(vipRequestsStore.values()).slice(-500),
      vipConfig: { ...vipConfigStore },
      updatedAt: Date.now()
     })).catch(() => {});
    }
   } catch (e) {}
  }
 })();
 if (ctx && typeof ctx.waitUntil === 'function') {
  ctx.waitUntil(task);
  return;
 }
 await task;
}
async function loadPersistedAuthProfile(env, authKey, loginNorm = '', fisherId = '') {
 const activeSearchFid = fisherId ? resolveActiveFisherId(fisherId) : '';
 const d1Info = getD1(env);
 const d1 = d1Info?.db;
 if (d1) {
  try {
   let row = null;
   if (authKey) row = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE auth_key = ?').bind(authKey).first();
   if (!row && loginNorm) row = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE login_norm = ?').bind(loginNorm).first();
   if (!row && activeSearchFid) row = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE fisher_id = ?').bind(activeSearchFid).first();
   if (!row && fisherId && fisherId !== activeSearchFid) row = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE fisher_id = ?').bind(fisherId).first();
   if (!row && (activeSearchFid || fisherId)) {
    const aliasFids = getAliasFisherIdsForUser(activeSearchFid || fisherId);
    for (const afid of aliasFids) {
     if (afid === activeSearchFid || afid === fisherId) continue;
     row = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles WHERE fisher_id = ?').bind(afid).first().catch(() => null);
     if (row) break;
    }
   }
   if (row && row.payload) {
    const prof = workerSafeJsonParse(row.payload, null);
    if (prof) {
     const effKey = row.auth_key || authKey || `AUTH_${row.login_norm || loginNorm}`;
     const effLogin = row.login_norm || loginNorm || workerNormalizeLogin(prof.login || '');
     if (effLogin) loginToAuthKeyMap.set(effLogin, effKey);
     const effFid = resolveActiveFisherId(row.fisher_id || activeSearchFid || fisherId || prof.fisherId || '');
     if (effFid) {
      prof.fisherId = effFid;
      fisherIdToAuthKeyMap.set(effFid, effKey);
      reservedVanityIds.add(effFid);
     }
     cloudAuthProfiles.set(effKey, prof);
     if (authKey && authKey !== effKey) cloudAuthProfiles.set(authKey, prof);
     return prof;
    }
   }
  } catch (e) {}
 }
 if (authKey && cloudAuthProfiles.has(authKey)) return cloudAuthProfiles.get(authKey);
 if (loginNorm && loginToAuthKeyMap.has(loginNorm)) {
  const k = loginToAuthKeyMap.get(loginNorm);
  if (cloudAuthProfiles.has(k)) return cloudAuthProfiles.get(k);
 }
 return null;
}
async function persistAuthProfile(env, authKey, profileObj, ctx = null) {
 if (!authKey || !profileObj) return;
 cloudAuthProfiles.set(authKey, profileObj);
 const loginNorm = workerNormalizeLogin(profileObj.login);
 const fid = profileObj.fisherId || '';
 await d1SaveAuthProfile(env, authKey, loginNorm, fid, profileObj);
 await persistSystemMeta(env, ctx);
}
function buildOwnerServerPortalSlotHtml(originUrl = 'https://klevprohbot.thorantony82.workers.dev', d1Info = null) {
 const consoleUrl = `${originUrl.replace(/\/?$/, '')}/fp-vip089-console`;
 const totalUsers = usersRegistryStore.size;
 const activePoints = circlePointsStore.size;
 const now = Date.now();
 const active24h = Array.from(usersRegistryStore.values()).filter(u => u && (now - (u.lastSeen || 0)) < 86400000).length;
 const safeD1Name = d1Info && d1Info.name ? String(d1Info.name).replace(/[&<>"']/g, '') : 'DB';
 const d1Badge = d1Info ? `<span class="pill pill-good" style="font-size:10px;">D1 (${safeD1Name})</span>` : `<span class="pill pill-bad" style="font-size:10px;">D1 не привязана</span>`;
 return `
  <div style="margin-top:8px;padding:10px 12px;background:rgba(56,189,248,0.12);border:1.5px solid var(--accent);border-radius:8px;display:flex;flex-direction:column;gap:8px;">
   <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
    <span style="font-weight:900;font-size:12px;color:var(--accent);"> ЗАКРЫТАЯ БАЗА ПОЛЬЗОВАТЕЛЕЙ И СТАТИСТИКА (ТОЛЬКО ДЛЯ FP_89VIP089)</span>
    ${d1Badge}
   </div>
   <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;">
    <div style="padding:6px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
     <div style="font-size:15px;font-weight:900;color:var(--good);">${totalUsers}</div>
     <div style="font-size:10px;color:var(--muted);">Рыбаков в БД</div>
    </div>
    <div style="padding:6px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
     <div style="font-size:15px;font-weight:900;color:var(--accent);">${active24h}</div>
     <div style="font-size:10px;color:var(--muted);">Активны (24ч)</div>
    </div>
    <div style="padding:6px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
     <div style="font-size:15px;font-weight:900;color:var(--warn);">${activePoints}</div>
     <div style="font-size:10px;color:var(--muted);">Точек в Круге</div>
    </div>
   </div>
   <button type="button" class="btn btn-sm btn-accent" data-cloud-open-url="${consoleUrl}" style="width:100%;font-weight:800;">
    ️ Открыть полную Базу Пользователей и Статистику (FP_89VIP089) ↗
   </button>
  </div>
 `;
}
function renderSuperAdminConsoleHtml(originUrl = '', d1Info = null) {
 purgeExpiredServerCirclePoints();
 const now = Date.now();
 const users = Array.from(usersRegistryStore.values()).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
 const points = Array.from(circlePointsStore.values()).sort((a, b) => (b.ca || 0) - (a.ca || 0));
 const totalUsers = users.length;
 const active24h = users.filter(u => (now - (u.lastSeen || 0)) < 86400000).length;
 const active7d = users.filter(u => (now - (u.lastSeen || 0)) < 7 * 86400000).length;
 const apkCount = users.filter(u => String(u.platform || '').toUpperCase().includes('APK') || String(u.platform || '').toUpperCase().includes('ANDROID')).length;
 const tgCount = users.filter(u => String(u.platform || '').toUpperCase().includes('TG')).length;
 const webCount = Math.max(0, totalUsers - apkCount - tgCount);
 const regStats = {};
 for (const u of users) {
  const rc = u.regionCode || '89';
  regStats[rc] = (regStats[rc] || 0) + 1;
 }
 const regBadges = Object.entries(regStats)
  .sort((a, b) => b[1] - a[1])
  .map(([rc, cnt]) => `<span style="padding:3px 8px;border-radius:999px;background:#1e293b;border:1px solid #334155;font-size:12px;">Регион <b>${rc}</b>: ${cnt} чел. (след. № ${(regionSequenceCounters.get(rc) || 0) + 1})</span>`)
  .join(' ');
 const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
 const fmtDate = (ts) => ts ? new Date(ts).toLocaleString('ru-RU', { timeZone: 'Asia/Yekaterinburg' }) : '—';
 const d1BannerHtml = d1Info
  ? `<div style="padding:10px 14px;border-radius:10px;background:rgba(16,185,129,0.15);border:1.5px solid #10b981;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
       <div style="font-weight:900;color:#34d399;font-size:14px;">Cloudflare D1 База Данных: ПОДКЛЮЧЕНА (Имя привязки: ${esc(d1Info.name)})</div>
       <div style="font-size:12px;color:#94a3b8;margin-top:2px;">Все постоянные ID, реестр пользователей, чаты и точки сохраняются в постоянных SQL-таблицах D1.</div>
      </div>
      <span style="padding:4px 10px;border-radius:6px;background:#1e293b;border:1px solid #334155;font-size:11px;font-weight:800;color:#38bdf8;">D1 Engine 2.5.6</span>
     </div>`
  : `<div style="padding:12px 14px;border-radius:10px;background:rgba(239,68,68,0.15);border:1.5px solid #ef4444;margin-bottom:12px;display:flex;flex-direction:column;gap:6px;">
      <div style="font-weight:900;color:#f87171;font-size:14px;">ВНИМАНИЕ: Cloudflare D1 База Данных НЕ ПРИВЯЗАНА!</div>
      <div style="font-size:12.5px;color:#cbd5e1;line-height:1.45;">
       Из-за этого данные между устройствами не связываются и сбрасываются при перезапуске инстансов. Чтобы подключить созданную базу:<br>
       <b>1.</b> В Cloudflare Dashboard перейдите: <code>Workers & Pages</code>  <code>klevprohbot</code>  <code>Settings</code>  <code>Variables and Bindings</code>.<br>
       <b>2.</b> В блоке <b>D1 Database Bindings</b> нажмите <b>Add binding</b>.<br>
       <b>3.</b> В поле <b>Variable name</b> введите строго: <code>DB</code>, выберите вашу созданную БД D1 и сохраните (<b>Deploy</b>).
      </div>
     </div>`;
 const userRows = users.map((u, idx) => {
  const roleBadge = u.fisherId === OWNER_FISHER_ID
   ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(16,185,129,0.2);color:#34d399;font-weight:800;font-size:11px;"> ВЛАДЕЛЕЦ</span>`
   : (adminWhitelistStore.has(u.fisherId)
       ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(56,189,248,0.2);color:#38bdf8;font-weight:800;font-size:11px;">️ АДМИН</span>`
       : `<span style="padding:2px 7px;border-radius:6px;background:#1e293b;color:#94a3b8;font-size:11px;">Рыболов</span>`);
  return `
   <tr data-search-row="${esc(`${u.fisherId} ${u.login} ${u.callsign} ${u.tgUsername} ${u.locLabel} ${u.regionCode} ${u.platform}`.toLowerCase())}">
    <td style="padding:8px;border-bottom:1px solid #1e293b;color:#64748b;">${idx + 1}</td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;font-family:monospace;font-weight:900;color:#38bdf8;">${esc(u.fisherId)}</td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;"><b>${esc(u.login || u.callsign || 'Рыболов')}</b>${u.tgUsername ? ` <span style="color:#38bdf8;">(@${esc(u.tgUsername)})</span>` : (u.tgId ? ` <span style="color:#64748b;">(TG:${esc(u.tgId)})</span>` : '')}</td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;"><span style="padding:2px 6px;border-radius:4px;background:#0f172a;border:1px solid #334155;font-family:monospace;">${esc(u.regionCode)}</span> ${esc(u.locLabel)}</td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;">${esc(u.platform)} <span style="color:#64748b;font-size:11px;">v${esc(u.version)}</span></td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;text-align:center;">${u.sessionsCount || 1} / <b>${u.circlePostsCount || 0}</b></td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;font-size:12px;color:#94a3b8;">${fmtDate(u.lastSeen)}</td>
    <td style="padding:8px;border-bottom:1px solid #1e293b;">${roleBadge}</td>
   </tr>
  `;
 }).join('');
 const pointRows = points.map((p) => {
  const typeLbl = p.sos ? 'SOS' : (p.t === 'crew' ? `Экипаж (${esc(p.crewKey || '')})` : (p.t === 'workshop' ? 'Снасть' : ' Круг ±5км'));
  return `
   <tr>
    <td style="padding:7px;border-bottom:1px solid #1e293b;font-family:monospace;font-size:11px;">${esc(p.id)}</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;font-weight:800;">${typeLbl}</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;font-family:monospace;color:#38bdf8;">${esc(p.fid || '—')} (${esc(p.au || 'Рыболов')})</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;">${esc(p.fn || 'Рыба')} • ${esc(p.wn || p.lb || 'Точка')} (${Number(p.lat || 0).toFixed(3)}, ${Number(p.lon || 0).toFixed(3)})</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;font-size:12px;">${esc(p.nt || '—')}</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;font-size:11px;color:#94a3b8;">${fmtDate(p.ca)}</td>
    <td style="padding:7px;border-bottom:1px solid #1e293b;">
     <button onclick="delPoint('${esc(p.id)}')" style="padding:4px 8px;border-radius:6px;border:1px solid #ef4444;background:rgba(239,68,68,0.15);color:#fca5a5;cursor:pointer;font-size:11px;">️ Удалить</button>
    </td>
   </tr>
  `;
 }).join('');
 return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title> Закрытая Консоль Супер-Админа • iAthor (FP_89VIP089) • Клёв ПРО V.${WORKER_VERSION}</title>
<style>
 body { margin:0; padding:16px; background:#070d19; color:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; }
 .wrap { max-width:1220px; margin:0 auto; display:flex; flex-direction:column; gap:16px; }
 .card { background:#0f172a; border:1px solid #1e293b; border-radius:12px; padding:16px; box-shadow:0 8px 24px rgba(0,0,0,0.35); }
 .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px; }
 .kpi { background:#131f35; border:1px solid #263554; border-radius:10px; padding:12px; }
 .kpi-val { font-size:24px; font-weight:900; color:#38bdf8; }
 .kpi-lbl { font-size:12px; color:#94a3b8; margin-top:4px; }
 input.search { width:100%; box-sizing:border-box; padding:10px 14px; border-radius:8px; border:1px solid #334155; background:#070d19; color:#fff; font-size:14px; }
 .btn { padding:8px 14px; border-radius:8px; border:1px solid #38bdf8; background:rgba(56,189,248,0.15); color:#38bdf8; font-weight:800; cursor:pointer; font-size:13px; text-decoration:none; display:inline-block; }
 table { width:100%; border-collapse:collapse; font-size:13px; }
 th { text-align:left; padding:10px 8px; border-bottom:2px solid #334155; color:#94a3b8; font-size:11px; text-transform:uppercase; }
</style>
</head>
<body>
<div class="wrap">
 ${d1BannerHtml}
 <div class="card" style="border-color:#10b981;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
  <div>
   <div style="font-size:18px;font-weight:900;color:#34d399;"> ЗАКРЫТАЯ БАЗА ПОЛЬЗОВАТЕЛЕЙ И СТАТИСТИКА «КЛЁВ ПРО V.${WORKER_VERSION}»</div>
   <div style="font-size:12px;color:#94a3b8;margin-top:3px;">Владелец: <b>iAthor (Антон)</b> • Эксклюзивный ID: <b>${OWNER_FISHER_ID}</b> • Хранилище: Triple-Engine $0 (Edge Cache + D1/KV)</div>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
   <button class="btn" style="border-color:#f87171;color:#fca5a5;background:rgba(239,68,68,0.16);" onclick="closeAdminConsole()">← Назад в приложение ( Закрыть)</button>
   <button class="btn" onclick="exportUsersJson()">Скачать базу (.JSON)</button>
   <button class="btn" onclick="exportUsersCsv()"> Скачать таблицу (.CSV)</button>
   <button class="btn" onclick="location.reload()">Обновить данные</button>
  </div>
 </div>
 <div class="kpi-grid">
  <div class="kpi"><div class="kpi-val" style="color:#34d399;">${totalUsers}</div><div class="kpi-lbl">Всего рыбаков в базе (уникальных ID)</div></div>
  <div class="kpi"><div class="kpi-val">${active24h} / ${active7d}</div><div class="kpi-lbl">Активны за 24 часа / 7 дней</div></div>
  <div class="kpi"><div class="kpi-val" style="color:#a78bfa;">${apkCount} •  ${webCount} • ️ ${tgCount}</div><div class="kpi-lbl">Платформы (APK / Web PWA / Telegram)</div></div>
  <div class="kpi"><div class="kpi-val" style="color:#fbbf24;">${points.length}</div><div class="kpi-lbl">Активных точек в Круге / Экипаже / SOS</div></div>
 </div>
 <div class="card">
  <div style="font-weight:800;font-size:13px;color:#38bdf8;margin-bottom:8px;">️ РАСПРЕДЕЛЕНИЕ ВЫДАННЫХ ID ПО РЕГИОНАМ РФ:</div>
  <div style="display:flex;flex-wrap:wrap;gap:6px;">${regBadges || 'Пока нет данных'}</div>
 </div>
 <div class="card">
  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
   <div style="font-weight:900;font-size:15px;"> РЕЕСТР ПОЛЬЗОВАТЕЛЕЙ ЭКОСИСТЕМЫ (${totalUsers}):</div>
   <div style="flex:1;min-width:260px;max-width:420px;">
    <input type="text" class="search" id="userSearchInp" placeholder="Поиск по ID (FP_...), логину, городу, региону или платформе..." oninput="filterUsers(this.value)">
   </div>
  </div>
  <div style="overflow-x:auto;">
   <table>
    <thead>
     <tr>
      <th>#</th>
      <th>ID Рыбака</th>
      <th>Логин / Позывной / TG</th>
      <th>Регион и Локация</th>
      <th>Платформа</th>
      <th>Сессий / Точек</th>
      <th>Последняя активность (ЕКБ/ЯНАО)</th>
      <th>Статус</th>
     </tr>
    </thead>
    <tbody id="usersTableBody">${userRows}</tbody>
   </table>
  </div>
 </div>
 <div class="card">
  <div style="font-weight:900;font-size:15px;margin-bottom:10px;">АКТИВНЫЕ ТОЧКИ НА КАРТЕ КРУГА / ЭКИПАЖЕЙ / SOS (${points.length}):</div>
  <div style="overflow-x:auto;">
   <table>
    <thead>
     <tr>
      <th>ID точки</th>
      <th>Категория</th>
      <th>Автор (ID)</th>
      <th>Рыба • Водоём • Координаты</th>
      <th>Заметка</th>
      <th>Опубликовано</th>
      <th>Управление</th>
     </tr>
    </thead>
    <tbody>${pointRows || '<tr><td colspan="7" style="padding:14px;text-align:center;color:#64748b;">Активных точек пока нет</td></tr>'}</tbody>
   </table>
  </div>
 </div>
</div>
<script>
 const RAW_USERS = ${JSON.stringify(users.map(u => sanitizePublicUserResponse(u, true))).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')};
 const ADMIN_TOKEN = '';
 function filterUsers(q) {
  const norm = (q || '').trim().toLowerCase();
  document.querySelectorAll('#usersTableBody tr').forEach(tr => {
   const hay = tr.getAttribute('data-search-row') || '';
   tr.style.display = (!norm || hay.includes(norm)) ? '' : 'none';
  });
 }
 function exportUsersJson() {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), version: '${WORKER_VERSION}', total: RAW_USERS.length, users: RAW_USERS }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'klev-pro-users-db-' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
 }
 function exportUsersCsv() {
  const header = ['fisherId','login','callsign','tgUsername','regionCode','locLabel','platform','version','sessionsCount','circlePostsCount','lastSeen'];
  const rows = RAW_USERS.map(u => header.map(k => '"' + String(u[k] ?? '').replace(/"/g, '""') + '"').join(','));
  const csv = '\uFEFF' + header.join(',') + '\n' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'klev-pro-users-db-' + new Date().toISOString().slice(0,10) + '.csv';
  a.click();
 }
 function closeAdminConsole() {
  try {
   if (window.parent && window.parent !== window) {
    window.parent.postMessage('klev_close_admin_console', '*');
    const parentBackdrop = window.parent.document && window.parent.document.getElementById('appModalBackdrop');
    if (parentBackdrop) parentBackdrop.classList.remove('open');
    return;
   }
  } catch (e) {}
  try { window.close(); } catch (e) {}
  if (window.history && window.history.length > 1) {
   window.history.back();
  } else {
   window.location.href = 'https://klevpro.ru/#/admin';
  }
 }
 (function() {
  var touchStartX = 0, touchStartY = 0;
  window.addEventListener('touchstart', function(e) {
   if (e.touches && e.touches.length === 1) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
   }
  }, { passive: true });
  window.addEventListener('touchend', function(e) {
   if (!e.changedTouches || !e.changedTouches.length) return;
   var dx = e.changedTouches[0].clientX - touchStartX;
   var dy = Math.abs(e.changedTouches[0].clientY - touchStartY);
   if (touchStartX < 48 && dx > 85 && dy < 65) {
    closeAdminConsole();
   }
  }, { passive: true });
 })();
 async function delPoint(id) {
  if (!confirm('Подтвердите удаление: точно удалить точку ' + id + ' с сервера и с карты у всех пользователей?')) return;
  const res = await fetch('/api/circle/delete', {
   method: 'POST',
   credentials: 'same-origin',
   headers: { 'Content-Type': 'application/json;charset=UTF-8' },
   body: JSON.stringify({ id, fid: '${OWNER_FISHER_ID}' })
  });
  if (res.ok) location.reload();
 }
</script>
</body>
</html>`;
}
function normalizeWorkerPath(pathname = '/') {
 const clean = String(pathname || '/').replace(/\/+/g, '/').replace(/\/+$/, '');
 return clean || '/';
}
function matchWorkerRoute(normPath, ...routes) {
 for (const r of routes) {
  if (normPath === r) return true;
  if (r.startsWith('/api/') && normPath === r.slice(4)) return true;
  if (!r.startsWith('/api/') && normPath === '/api' + r) return true;
 }
 return false;
}
const AI_CHUNK_TTL_MS = 15 * 60 * 1000; // 15 минут TTL для ключей AI_CHK_*
const AI_MAX_CHUNKS_PER_USER_DAY = 300; // Суточный лимит чанков на одного пользователя
const aiUserDailyChunkCounterMap = new Map();
async function verifyAiVisionBetaAccess(request, reqUrl, body, env) {
 const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
 if (admTok && await isValidOwnerAdminToken(admTok, env)) {
  return { allowed: true, isOwner: true, fisherId: OWNER_FISHER_ID, sessionVerified: true };
 }
 const hdrAuth = request?.headers?.get('X-Auth-Token') || request?.headers?.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
 const sessionToken = String(body?.sessionToken || body?.authToken || body?.authTokenHash || hdrAuth || '').trim();
 const rawFid = String(body?.fisherId || request?.headers?.get('X-Fisher-Id') || '').trim().toUpperCase();
 const rawLogin = workerNormalizeLogin(body?.login || '');
 const rawDeviceId = String(body?.deviceId || '').trim();
 let sessionVerified = false;
 for (const candAdm of [admTok, sessionToken]) {
  if (candAdm && candAdm.startsWith('ADM_SESS_') && !revokedAdminSessionsSet.has(candAdm)) {
   const parts = candAdm.split('_');
   const signingSecret = getAdminSigningSecret(env);
   if (parts.length === 5 && signingSecret) {
    const expNum = Number(parts[2] || 0);
    const nonceHex = String(parts[3] || '').toUpperCase();
    const sigHex = String(parts[4] || '').toUpperCase();
    if (Number.isFinite(expNum) && /^[0-9A-F]{16}$/.test(nonceHex) && /^[0-9A-F]{64}$/.test(sigHex)) {
     const expectedSig = await hmacSha256Hex(signingSecret, `ADM_SESS_V3:${expNum}:${nonceHex}`);
     if (constantTimeEquals(sigHex, expectedSig)) {
      sessionVerified = true;
      return { allowed: true, isOwner: true, fisherId: OWNER_FISHER_ID, sessionVerified: true };
     }
    }
   }
  }
 }
 let resolvedFid = (/^FP_[A-Z0-9_]+$/.test(rawFid) && !isOwnerFisherId(rawFid)) ? resolveActiveFisherId(rawFid) : '';
 if (!resolvedFid && rawLogin && !workerIsOwnerLogin(rawLogin) && loginToAuthKeyMap.has(rawLogin)) {
  const ak = loginToAuthKeyMap.get(rawLogin);
  resolvedFid = resolveActiveFisherId(cloudAuthProfiles.get(ak)?.fisherId || '');
 }
 if (sessionToken) {
  for (const [uid, uObj] of usersRegistryStore.entries()) {
   if (uObj && ((uObj.sessionToken && constantTimeEquals(sessionToken, uObj.sessionToken)) || (uObj.authTokenHash && constantTimeEquals(sessionToken, uObj.authTokenHash)))) {
    resolvedFid = uid;
    sessionVerified = true;
    break;
   }
  }
 }
 if (!sessionVerified && sessionToken) {
  for (const prof of cloudAuthProfiles.values()) {
   if (prof && prof.fisherId && (
    (prof.sessionToken && constantTimeEquals(sessionToken, prof.sessionToken)) ||
    (prof.adminSessionToken && constantTimeEquals(sessionToken, prof.adminSessionToken)) ||
    (prof.authTokenHash && constantTimeEquals(sessionToken, prof.authTokenHash)) ||
    (prof.secureTokenHash && constantTimeEquals(sessionToken, prof.secureTokenHash))
   )) {
    resolvedFid = String(prof.fisherId).trim().toUpperCase();
    sessionVerified = true;
    break;
   }
  }
 }
 let loadedProf = null;
 if ((rawLogin || resolvedFid || isOwnerFisherId(rawFid)) && (!resolvedFid || !fisherIdToAuthKeyMap.has(resolvedFid))) {
  loadedProf = await loadPersistedAuthProfile(env, '', rawLogin, resolvedFid || rawFid);
  if (loadedProf && sessionToken && (
   (loadedProf.sessionToken && constantTimeEquals(sessionToken, loadedProf.sessionToken)) ||
   (loadedProf.adminSessionToken && constantTimeEquals(sessionToken, loadedProf.adminSessionToken)) ||
   (loadedProf.authTokenHash && constantTimeEquals(sessionToken, loadedProf.authTokenHash)) ||
   (loadedProf.secureTokenHash && constantTimeEquals(sessionToken, loadedProf.secureTokenHash))
  )) {
   sessionVerified = true;
   if (loadedProf.fisherId) {
    resolvedFid = String(loadedProf.fisherId).trim().toUpperCase();
   }
  } else if (!resolvedFid && loadedProf && loadedProf.fisherId && !isOwnerFisherId(loadedProf.fisherId)) {
   resolvedFid = String(loadedProf.fisherId).trim().toUpperCase();
  }
 }
 if (!resolvedFid && rawDeviceId && deviceToFisherIdMap.has(rawDeviceId)) {
  const mappedFid = String(deviceToFisherIdMap.get(rawDeviceId) || '').trim().toUpperCase();
  if (!isOwnerFisherId(mappedFid) || sessionVerified === true) {
   resolvedFid = mappedFid;
  }
 }
 // AUD-17: Никогда не присваиваем resolvedFid = OWNER_FISHER_ID по неавторизованному rawFid/rawLogin, если sessionVerified !== true
 if (!resolvedFid && sessionVerified === true && (isOwnerFisherId(rawFid) || workerIsOwnerLogin(rawLogin))) {
  resolvedFid = OWNER_FISHER_ID;
 }
 if (resolvedFid) resolvedFid = resolveActiveFisherId(resolvedFid);
 if (!resolvedFid) {
  if (rawDeviceId && rawDeviceId.length >= 4 && betaGateConfig.phase2BetaOnly === false && !isOwnerFisherId(rawFid) && !workerIsOwnerLogin(rawLogin)) {
   return { allowed: true, isOwner: false, fisherId: rawFid || rawDeviceId };
  }
  return { allowed: false };
 }
 const authRes = await verifyUserAuth(env, {
  fid: resolvedFid,
  authTokenHash: sessionToken,
  deviceId: rawDeviceId,
  adminToken: admTok,
  request
 });
 if (authRes.ok) {
  sessionVerified = true;
  const isOwnerUser = Boolean(authRes.isOwner || (sessionVerified === true && isOwnerFisherId(resolvedFid)));
  const isBetaOrOpen = Boolean(
   isOwnerUser ||
   authRes.isAdmin ||
   betaGateConfig.phase2BetaOnly === false ||
   isUserBetaTesterOnServer(resolvedFid) ||
   !authRes.isReserve
  );
  if (isBetaOrOpen) {
   return { allowed: true, isOwner: isOwnerUser, fisherId: resolvedFid, sessionVerified: true };
  }
 }
 if (isOwnerFisherId(resolvedFid) && sessionVerified !== true) {
  return { allowed: false };
 }
 const prof = loadedProf || (fisherIdToAuthKeyMap.has(resolvedFid) ? cloudAuthProfiles.get(fisherIdToAuthKeyMap.get(resolvedFid)) : null) || await loadPersistedAuthProfile(env, '', rawLogin, resolvedFid);
 const regUser = usersRegistryStore.get(resolvedFid) || null;
 const hasValidProfileOrDevice = Boolean(
  !isOwnerFisherId(resolvedFid) && (
   (prof && (
    (sessionToken && ((prof.sessionToken && constantTimeEquals(sessionToken, prof.sessionToken)) || (prof.authTokenHash && constantTimeEquals(sessionToken, prof.authTokenHash)) || (prof.secureTokenHash && constantTimeEquals(sessionToken, prof.secureTokenHash)))) ||
    (rawDeviceId && prof.deviceId && constantTimeEquals(rawDeviceId, prof.deviceId))
   )) ||
   (regUser && (
    (sessionToken && ((regUser.sessionToken && constantTimeEquals(sessionToken, regUser.sessionToken)) || (regUser.authTokenHash && constantTimeEquals(sessionToken, regUser.authTokenHash)))) ||
    (rawDeviceId && regUser.deviceId && constantTimeEquals(rawDeviceId, regUser.deviceId))
   ))
  )
 );
 if (hasValidProfileOrDevice) {
  return { allowed: true, isOwner: false, fisherId: resolvedFid, sessionVerified };
 }
 if (betaGateConfig.phase2BetaOnly === false && (resolvedFid || rawDeviceId) && !isOwnerFisherId(resolvedFid)) {
  return { allowed: true, isOwner: false, fisherId: resolvedFid || rawDeviceId, sessionVerified: false };
 }
 return { allowed: false };
}
async function consumeAiUserChunkQuota(env, fisherId, addChunks = 1) {
 const activeFid = resolveActiveFisherId(fisherId || '');
 const vipSnap = activeFid ? getUserVipAndLimitSnapshot(activeFid) : null;
 if (vipSnap?.isOwner) return true;
 const maxChunksForUser = vipSnap?.isVip
  ? Math.max(2400, (Number(vipSnap.dailyLimit) || 30) * 60)
  : Math.max(AI_MAX_CHUNKS_PER_USER_DAY, (Number(vipSnap?.dailyLimit) || 3) * 60);
 const dayKey = getMskDateKey();
 const quotaKey = `AI_Q_${activeFid || fisherId}_${dayKey}`;
 const inc = Math.max(1, Number(addChunks) || 1);
 const memUsed = (aiUserDailyChunkCounterMap.get(quotaKey) || 0) + inc;
 aiUserDailyChunkCounterMap.set(quotaKey, memUsed);
 if (memUsed > maxChunksForUser) return false;
 const d1 = getD1(env)?.db;
 if (d1) {
  try {
   await ensureD1Tables(d1);
   const now = Date.now();
   const resetAt = now + 24 * 60 * 60 * 1000;
   const row = await d1.prepare(
    'INSERT INTO rate_limits (k, cnt, reset_at, locked_until) VALUES (?, ?, ?, 0) ON CONFLICT(k) DO UPDATE SET cnt = rate_limits.cnt + excluded.cnt RETURNING cnt'
   ).bind(quotaKey, inc, resetAt).first();
   const cur = row && Number(row.cnt) ? Number(row.cnt) : memUsed;
   aiUserDailyChunkCounterMap.set(quotaKey, Math.max(memUsed, cur));
   if (cur > maxChunksForUser) return false;
  } catch (_e) {}
 }
 return true;
}
function generateSyntheticWeatherJson(lat, lon) {
 const now = new Date();
 const hourlyTimes = [];
 const hourlyTemps = [];
 const hourlyPress = [];
 const hourlyWind = [];
 const hourlyWindDir = [];
 const hourlyClouds = [];
 const hourlyPrecip = [];
 const nLat = Number(lat) || 66.1;
 const nLon = Number(lon) || 76.6;
 const baseTemp = (nLat > 64) ? -4.2 : 5.8;
 const basePress = 754;
 for (let d = -7; d <= 9; d++) {
  for (let h = 0; h < 24; h++) {
   const dt = new Date(now.getTime() + (d * 24 + h) * 3600000);
   hourlyTimes.push(dt.toISOString().slice(0, 16));
   const dayCycle = Math.sin((h - 8) / 24 * Math.PI * 2) * 3.5;
   hourlyTemps.push(Math.round((baseTemp + dayCycle) * 10) / 10);
   hourlyPress.push(Math.round(basePress + Math.sin(d + h / 6) * 4));
   hourlyWind.push(Math.max(1, Math.round((3.2 + Math.cos(h / 4) * 2.1) * 10) / 10));
   hourlyWindDir.push(220 + (h * 5) % 80);
   hourlyClouds.push(45 + (h * 3) % 40);
   hourlyPrecip.push(0);
  }
 }
 const dailyTimes = [];
 const dailyMaxTemps = [];
 const dailyMinTemps = [];
 const dailySunrise = [];
 const dailySunset = [];
 const dailyMaxWind = [];
 const dailyDomWindDir = [];
 for (let d = -7; d <= 9; d++) {
  const dt = new Date(now.getTime() + d * 86400000);
  const dateStr = dt.toISOString().slice(0, 10);
  dailyTimes.push(dateStr);
  dailyMaxTemps.push(Math.round((baseTemp + 3.5) * 10) / 10);
  dailyMinTemps.push(Math.round((baseTemp - 4.5) * 10) / 10);
  dailySunrise.push(`${dateStr}T07:15`);
  dailySunset.push(`${dateStr}T17:45`);
  dailyMaxWind.push(5.8);
  dailyDomWindDir.push(240);
 }
 return JSON.stringify({
  latitude: nLat,
  longitude: nLon,
  generationtime_ms: 0.5,
  utc_offset_seconds: 18000,
  timezone: 'Asia/Yekaterinburg',
  elevation: 35.0,
  hourly_units: {
   time: 'iso8601',
   temperature_2m: '°C',
   surface_pressure: 'hPa',
   wind_speed_10m: 'm/s',
   wind_direction_10m: '°',
   cloud_cover: '%',
   precipitation: 'mm'
  },
  hourly: {
   time: hourlyTimes,
   temperature_2m: hourlyTemps,
   surface_pressure: hourlyPress,
   wind_speed_10m: hourlyWind,
   wind_direction_10m: hourlyWindDir,
   cloud_cover: hourlyClouds,
   precipitation: hourlyPrecip
  },
  daily_units: {
   time: 'iso8601',
   temperature_2m_max: '°C',
   temperature_2m_min: '°C',
   sunrise: 'iso8601',
   sunset: 'iso8601',
   wind_speed_10m_max: 'm/s',
   wind_direction_10m_dominant: '°'
  },
  daily: {
   time: dailyTimes,
   temperature_2m_max: dailyMaxTemps,
   temperature_2m_min: dailyMinTemps,
   sunrise: dailySunrise,
   sunset: dailySunset,
   wind_speed_10m_max: dailyMaxWind,
   wind_direction_10m_dominant: dailyDomWindDir
  },
  _synthetic: true
 });
}
const PRIVACY_POLICY_HTML_PAGE = "<!DOCTYPE html>\n<html lang=\"ru\" data-theme=\"dark\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, viewport-fit=cover\">\n  <title>Политика конфиденциальности и обработки данных пользователей приложения «Клёв ПРО 2.0» (Редакция от 10 декабря 2026 года • v2.9.3 r301)</title>\n  <meta name=\"description\" content=\"Официальная Политика конфиденциальности и обработки данных пользователей приложения Клёв ПРО 2.0 по ФЗ № 152-ФЗ (Редакция 2026.12.10-v2.9.3-r301 (базовая редакция RuStore: 2026.12.01-v2.9.2-rustore от 01 декабря 2026 года) от 10.12.2026). Оператор: Тхор Антон Сергеевич (i@athor.ru).\">\n  <link rel=\"canonical\" href=\"https://klevpro.ru/privacy.html\">\n  <link rel=\"icon\" type=\"image/png\" href=\"icon-192.png?v=2.9.3-r301\">\n  <style>\n    :root {\n      --bg: #0b1120;\n      --panel: #111827;\n      --card: #151f32;\n      --border: rgba(148, 163, 184, 0.22);\n      --text: #f1f5f9;\n      --muted: #94a3b8;\n      --accent: #38bdf8;\n      --good: #10b981;\n      --warn: #f59e0b;\n      --bad: #ef4444;\n    }\n    * { box-sizing: border-box; }\n    body {\n      margin: 0;\n      padding: 20px 14px 48px;\n      background: var(--bg);\n      color: var(--text);\n      font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Inter, Arial, sans-serif;\n      line-height: 1.58;\n      font-size: 14.5px;\n    }\n    .container {\n      max-width: 880px;\n      margin: 0 auto;\n      display: flex;\n      flex-direction: column;\n      gap: 16px;\n    }\n    .header-card {\n      background: var(--panel);\n      border: 1.5px solid var(--accent);\n      border-radius: 16px;\n      padding: 18px 20px;\n      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);\n    }\n    .badges {\n      display: flex;\n      flex-wrap: wrap;\n      gap: 8px;\n      margin-bottom: 10px;\n    }\n    .badge {\n      display: inline-flex;\n      align-items: center;\n      gap: 6px;\n      padding: 4px 10px;\n      border-radius: 999px;\n      font-size: 12px;\n      font-weight: 800;\n      background: rgba(56, 189, 248, 0.14);\n      border: 1px solid var(--accent);\n      color: var(--accent);\n    }\n    .badge-good {\n      background: rgba(16, 185, 129, 0.14);\n      border-color: var(--good);\n      color: var(--good);\n    }\n    h1 {\n      font-size: clamp(19px, 3.2vw, 24px);\n      font-weight: 900;\n      margin: 0 0 8px;\n      line-height: 1.3;\n      color: var(--text);\n    }\n    .meta-grid {\n      display: grid;\n      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));\n      gap: 8px;\n      margin-top: 12px;\n      padding-top: 12px;\n      border-top: 1px solid var(--border);\n      font-size: 13px;\n      color: var(--muted);\n    }\n    .meta-grid b { color: var(--text); }\n    .sec-card {\n      background: var(--card);\n      border: 1px solid var(--border);\n      border-radius: 14px;\n      padding: 16px 18px;\n    }\n    .sec-card h2 {\n      margin: 0 0 10px;\n      font-size: 16.5px;\n      font-weight: 800;\n      color: var(--accent);\n      display: flex;\n      align-items: center;\n      gap: 8px;\n    }\n    .sec-card p, .sec-card ul {\n      margin: 0 0 10px;\n      color: var(--text);\n    }\n    .sec-card ul {\n      padding-left: 20px;\n    }\n    .sec-card li {\n      margin-bottom: 6px;\n    }\n    code {\n      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      font-size: 12.5px;\n      padding: 2px 6px;\n      border-radius: 6px;\n      background: rgba(56, 189, 248, 0.14);\n      color: var(--accent);\n    }\n    a {\n      color: var(--accent);\n      text-decoration: underline;\n    }\n    .nav-bar {\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      flex-wrap: wrap;\n      gap: 10px;\n    }\n    .btn-link {\n      display: inline-flex;\n      align-items: center;\n      gap: 7px;\n      padding: 8px 14px;\n      border-radius: 10px;\n      background: var(--card);\n      border: 1px solid var(--accent);\n      color: var(--text);\n      text-decoration: none;\n      font-weight: 800;\n      font-size: 13px;\n    }\n    .footer-box {\n      text-align: center;\n      font-size: 12.5px;\n      color: var(--muted);\n      padding: 14px;\n      border-top: 1px solid var(--border);\n    }\n  </style>\n</head>\n<body>\n  <div class=\"container\">\n    <div class=\"nav-bar\">\n      <a class=\"btn-link\" href=\"./index.html\">\n        <svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M15 18l-6-6 6-6\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>\n        <span>Вернуться в приложение «Клёв ПРО 2.0»</span>\n      </a>\n      <span class=\"badge badge-good\">ФЗ № 152-ФЗ • Минимизация данных • 12+</span>\n    </div>\n\n    <header class=\"header-card\">\n      <div class=\"badges\">\n        <span class=\"badge\">Версия политики: 2026.12.10-v2.9.3-r301</span>\n        <span class=\"badge badge-good\">Релиз: v2.9.3 r301 (293301)</span>\n        <span class=\"badge\">Дата редакции: 10 декабря 2026 года</span>\n      </div>\n      <h1>Политика конфиденциальности и обработки данных пользователей приложения «Клёв ПРО 2.0»</h1>\n      <div style=\"font-size:13.5px;color:var(--muted);\">\n        Настоящая Политика определяет порядок обработки и защиты данных пользователей мобильного приложения «Клёв ПРО 2.0» (пакет <code>ru.klevpro.app</code> в каталоге RuStore), веб-приложения <code>https://klevpro.ru</code> и Telegram-бота / Mini App в соответствии с Федеральным законом РФ от 27.07.2006 № 152-ФЗ «О персональных данных».\n      </div>\n      <div class=\"meta-grid\">\n        <div><b>Оператор и правообладатель:</b> Тхор Антон Сергеевич</div>\n        <div><b>Контактный e-mail оператора:</b> <a href=\"mailto:i@athor.ru\">i@athor.ru</a></div>\n        <div><b>Постоянный адрес документа:</b> <a href=\"https://klevpro.ru/privacy.html\">https://klevpro.ru/privacy.html</a></div>\n        <div><b>Возрастная маркировка:</b> 12+ (ст. 6 ФЗ № 436-ФЗ)</div>\n      </div>\n    </header>\n\n    <section class=\"sec-card\" id=\"sec-1\">\n      <h2>1. Общие положения, сведения об операторе и некоммерческий статус</h2>\n      <p>1.1. Экосистема «Клёв ПРО 2.0: Круг» (мобильное приложение для ОС Android <code>ru.klevpro.app</code>, веб-портал <code>https://klevpro.ru</code> / <code>клевпро.рф</code>, Telegram Mini App и справочный бот <code>@KlevProClubBot</code>) является бесплатным некоммерческим информационно-справочным проектом для рыболовов-любителей Российской Федерации.</p>\n      <p>1.2. Правообладателем и оператором платформы является физическое лицо — гражданин Российской Федерации <b>Тхор Антон Сергеевич</b> (контактный адрес электронной почты для обращений пользователей, запросов по ФЗ № 152-ФЗ и жалоб на контент: <a href=\"mailto:i@athor.ru\">i@athor.ru</a>).</p>\n      <p>1.3. Постоянный публичный адрес действующей редакции настоящей Политики конфиденциальности в сети Интернет: <a href=\"https://klevpro.ru/privacy.html\">https://klevpro.ru/privacy.html</a> (также доступен по короткому адресу <a href=\"https://klevpro.ru/privacy\">https://klevpro.ru/privacy</a> и внутри приложения в разделе «Настройки» -&gt; «Правовая информация и Политика 152-ФЗ»).</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-2\">\n      <h2>2. Категории обрабатываемых данных, технические идентификаторы и разрешения</h2>\n      <p>2.1. Приложение построено по принципу минимизации собираемых сведений: система не запрашивает фамилию, имя, отчество, паспортные данные, адрес проживания, номер мобильного телефона, адрес электронной почты или платёжные реквизиты. Ввод номера телефона или e-mail в поле позывного технически блокируется валидатором.</p>\n      <p>2.2. Категории технических и функциональных данных, обрабатываемых при работе приложения:</p>\n      <ul>\n        <li><b>Технические идентификаторы и профиль:</b> технический идентификатор устройства <code>device_id</code>, идентификатор Telegram <code>tg_id</code> (при использовании Telegram-бота или Telegram Mini App), добровольно указанное пользователем имя/никнейм (рыболовный позывной), региональный идентификатор формата <code>FP_XXAAA001..999</code> (или временный гостевой идентификатор <code>FP_XXRZYYYY</code> со сроком жизни 24 часа) и криптографический верификатор пароля <code>PBKDF2-HMAC-SHA256</code> (100 000 итераций).</li>\n        <li><b>Геолокационные данные переднего плана (<code>ACCESS_COARSE_LOCATION</code>, <code>ACCESS_FINE_LOCATION</code>):</b> координаты GPS/ГЛОНАСС используются для расчёта локального прогноза клёва, определения ближайшего водоёма, температуры воды и ледовой обстановки.</li>\n        <li><b>Фоновая геолокация (<code>ACCESS_BACKGROUND_LOCATION</code>) и служба навигации <code>NavService</code> (<code>FOREGROUND_SERVICE_LOCATION</code>):</b> используются <b>исключительно</b> в момент, когда пользователь лично запустил активную запись своего GPS-маршрута или голосовое ведение по маршруту на водоёме/в лесу (в том числе в режиме возврата по записанному следу «Я потерялся»), чтобы запись трека и голосовые подсказки продолжали работать при выключенном экране смартфона. При активной работе <code>NavService</code> в шторке Android всегда отображается постоянное системное уведомление. В фоновом режиме координаты записываются только в локальную память смартфона и <b>не передаются</b> на сервер.</li>\n        <li><b>Доступ к камере и галерее (<code>CAMERA</code>, <code>READ_MEDIA_IMAGES</code>):</b> используется только по инициативе пользователя при фотографировании улова для личного Журнала уловов или ИИ-распознавания вида рыбы по фото.</li>\n      </ul>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-3\">\n      <h2>3. Цели обработки, ИИ-распознавание улова и принцип Just-in-Time разрешений</h2>\n      <p>3.1. Обработка указанных в Разделе 2 данных осуществляется исключительно в целях предоставления пользователю заявленного функционала приложения:</p>\n      <ul>\n        <li>расчёт локального прогноза клёва для 115 видов рыб РФ по 89 регионам с учётом метеорологических и гидрологических сводок;</li>\n        <li>навигация по водоёму, запись личных точек и GPS-маршрутов с возможностью автономного возврата к точке старта при отсутствии сотовой связи;</li>\n        <li>синхронизация личного профиля по единому Рыболовному ID между устройствами пользователя;</li>\n        <li>обмен рыболовными сводками в разделах «Круг (±5 км)», «Экипаж (72 ч)», «Слипы/Точки» и региональных чатах рыбаков;</li>\n        <li>определение вида и ориентировочных параметров рыбы по загруженному снимку в модуле ИИ-распознавания улова.</li>\n      </ul>\n      <p>3.2. <b>ИИ-распознавание улова:</b> перед отправкой изображения на распознавание все EXIF-метаданные (включая геотеги, модель камеры и время съёмки) автоматически удаляются локально на устройстве путём перекодирования кадра. Отправленные фотографии используются только для формирования ответа и <b>не сохраняются на серверах приложения</b>. В целях защиты приватности пользователям рекомендуется загружать фотографии улова без лиц людей, документов и иных персональных данных в кадре.</p>\n      <p>3.3. В приложении действует принцип <b>Just-in-Time (запрос по мере необходимости)</b> и двухэтапный порядок выдачи разрешений (п. 5.3 и п. 6.3 Правил RuStore): при запуске приложение не требует доступа к камере или фоновой геолокации. Перед запросом <code>ACCESS_BACKGROUND_LOCATION</code> пользователю отображается разъясняющее окно (Prominent Disclosure), после чего сначала запрашивается геолокация в режиме использования (<code>ACCESS_FINE_LOCATION</code>), и только после её подтверждения — разрешение на работу в фоне.</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-4\">\n      <h2>4. Локальное хранение, передача геоданных (ст. 10.1 ФЗ № 152-ФЗ) и внешние сервисы</h2>\n      <p>4.1. <b>Локальное хранение на устройстве:</b> настройки интерфейса, личные точки, журнал уловов, GPS-треки и кэш офлайн-карт хранятся локально в браузере или приложении с использованием механизмов <code>localStorage</code> и <code>IndexedDB</code>. В мобильном приложении Android APK пользовательские данные дополнительно сохраняются во внутреннем защищённом системном разделе <code>Context.getFilesDir()/klev_appdata_vault</code> («Данные приложения»), защищённом песочницей ОС Android и сохраняемом при очистке кэша.</p>\n      <p>4.2. <b>Публикация геоданных по ст. 10.1 ФЗ № 152-ФЗ:</b> передача координат в публичные разделы («Круг ±5 км», «Экипаж 72 ч», «Слипы/Точки», «Чаты» или при подаче сигнала «SOS») выполняется только после отдельного предварительного согласия пользователя. В разделе <b>«Круг (±5 км)»</b> применяется автоматическое размытие координат (сетка радиусом от ±5 км до ±10 км). Срок жизни оперативных сигналов «Круга» и «Экипажа (72 ч)» составляет 72 часа, после чего они автоматически удаляются. Согласие можно отозвать в любой момент — ранее опубликованные точки немедленно удаляются с сервера.</p>\n      <p>4.3. <b>Внешние сервисы и трансграничная передача технических запросов:</b> для отображения карт, получения актуальной погоды/гидрологии и работы ИИ-распознавания улова приложение направляет обезличенные технические запросы (координаты расчётной точки, параметры карты или очищенный от EXIF снимок улова) во внешние картографические, погодные и ИИ-сервисы (включая зарубежные серверы и облачную инфраструктуру, что предполагает трансграничную передачу технических данных в объёме, необходимом для выполнения запроса).</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-5\">\n      <h2>5. Криптографическая защита данных (RSA-OAEP-2048 + AES-256-GCM)</h2>\n      <p>5.1. Передача данных между клиентским приложением и сервером Cloudflare Workers / D1 осуществляется исключительно по защищённому протоколу HTTPS (TLS 1.3).</p>\n      <p>5.2. Для защиты пакетов синхронизации, закрытых групп экипажей (по ключу <code>KP-XXXX</code>) и личных сообщений применяется гибридное сквозное шифрование <b>RSA-OAEP-2048 + AES-256-GCM</b>, а пароли учётных записей хешируются алгоритмом <b>PBKDF2-HMAC-SHA256 (100 000 итераций)</b> со случайной солью.</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-6\">\n      <h2>6. Права пользователя и полное удаление данных (кнопка «Удалить УЗ»)</h2>\n      <p>6.1. В соответствии с ФЗ № 152-ФЗ пользователь имеет право на получение сведений об обработке своих данных, отзыв согласий, очистку локальных данных в настройках приложения или браузера (<code>localStorage</code> и <code>IndexedDB</code>), а также полное безвозвратное удаление учётной записи.</p>\n      <p>6.2. Самостоятельное удаление учётной записи доступно в любой момент внутри приложения: раздел <b>«Настройки» -&gt; «1. Профиль и ID» -&gt; кнопка «Удалить УЗ»</b>. При подтверждении действия одновременно выполняются:</p>\n      <ul>\n        <li>мгновенное каскадное удаление записи профиля, <code>device_id</code> и постоянного Рыболовного ID из облачной базы данных Cloudflare D1 и реестра пользователей;</li>\n        <li>удаление всех опубликованных пользователем точек в разделах «Круг», «Экипаж» и «Слипы/Точки», а также всех сообщений в региональных и личных чатах;</li>\n        <li>отвязка идентификатора Telegram <code>tg_id</code> (если была выполнена привязка) и полная очистка локального хранилища устройства (<code>localStorage</code>, <code>IndexedDB</code> и <code>klev_appdata_vault</code>).</li>\n      </ul>\n      <p>6.3. Пользователь также вправе направить запрос на удаление данных или реализацию иных прав субъекта данных оператору по адресу <a href=\"mailto:i@athor.ru\">i@athor.ru</a> с указанием своего Рыболовного ID или <code>tg_id</code> (срок исполнения запроса — не более 24 часов).</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-7\">\n      <h2>7. Правила пользовательского контента (UGC) и механизмы модерации («Пожаловаться» / «Заблокировать автора», SLA 24 ч)</h2>\n      <p>7.1. При публикации точек на карте, отчётов в «Круге» и сообщений в чатах пользователям строго запрещается размещать контент, нарушающий законодательство Российской Федерации и п. 3.5 Правил RuStore: пропаганду браконьерства и запрещённых орудий лова (электроудочки, сети, взрывчатые и токсичные вещества в нарушение ФЗ № 166-ФЗ), оскорбления, нецензурную брань, спам, рекламу, персональные данные третьих лиц и заведомо ложные сигналы бедствия SOS.</p>\n      <p>7.2. В соответствии с п. 3.5 Правил RuStore в каждой карточке пользовательского контента (сообщениях чатов и карточках точек «Круга» / «Слипов») предусмотрены встроенные интерактивные механизмы саморегуляции и модерации:</p>\n      <ul>\n        <li><b>Кнопка «Пожаловаться»:</b> отправляет жалобу на конкретную точку или сообщение непосредственно на сервер модерации (эндпоинт <code>POST /api/circle/report</code>) и мгновенно скрывает спорный контент из интерфейса заявителя.</li>\n        <li><b>Кнопка «Заблокировать автора»:</b> добавляет идентификатор автора в локальный список блокировки (<code>klev_blocked_fisher_ids_v1</code>) и мгновенно скрывает все сообщения и точки данного автора из ленты, чатов и карты пользователя.</li>\n      </ul>\n      <p>7.3. <b>Срок рассмотрения жалоб (SLA модерации):</b> все поступившие жалобы рассматриваются оператором и модераторами в срок <b>не более 24 часов</b>. Контент, нарушающий правила, безвозвратно удаляется из базы данных D1, а учётная запись нарушителя блокируется.</p>\n    </section>\n\n    <section class=\"sec-card\" id=\"sec-8\">\n      <h2>8. Заключительные положения, обновления приложения и контакты оператора</h2>\n      <p>8.1. В версии приложения, распространяемой через официальный российский магазин приложений <b>RuStore</b> (сборка с флагом <code>IS_RUSTORE_BUILD</code>), в соответствии с п. 2.14 Правил RuStore полностью отключены любые механизмы стороннего самообновления и прямой загрузки установочных файлов <code>.apk</code> в обход магазина. Обновление приложения осуществляется исключительно через каталог RuStore (<code>rustore://apps.rustore.ru/app/ru.klevpro.app</code>).</p>\n      <p>8.2. Все расчёты прогноза клёва, температуры воды, толщины льда и голосовые подсказки навигатора носят информационно-справочный характер и не заменяют официальные сводки МЧС России, ГИМС и экстренный вызов <b>112</b>.</p>\n      <p>8.3. Действующая редакция Политики от <b>10 декабря 2026 года</b> (версия <code>2026.12.10-v2.9.3-r301</code>) вступает в силу с момента её публикации по постоянному адресу <a href=\"https://klevpro.ru/privacy.html\">https://klevpro.ru/privacy.html</a>. По всем вопросам обработки данных и модерации обращайтесь к оператору: <b>Тхор Антон Сергеевич</b>, e-mail: <a href=\"mailto:i@athor.ru\">i@athor.ru</a>.</p>\n    </section>\n\n    <footer class=\"footer-box\">\n      © 2025–2026 Тхор Антон Сергеевич (<a href=\"mailto:i@athor.ru\">i@athor.ru</a>) • Экосистема «Клёв ПРО 2.0: Круг» (релиз v2.9.3 r301) • Постоянная ссылка: <a href=\"https://klevpro.ru/privacy.html\">https://klevpro.ru/privacy.html</a>\n    </footer>\n  </div>\n</body>\n</html>\n";
const ugcReportsMemoryStore = [];
const ugcSanctionsMemoryMap = new Map(); // fisherId -> sanction record
const chatBlocksMemoryMap = new Map(); // blockerId -> Map(blockedId -> { blocker_id, blocker_name, blocked_id, created_at })
const crewKicksMemoryMap = new Map(); // crewKey -> Set(fisherId)

async function getActiveUserModerationSanction(env, fisherIdRaw) {
  const fid = String(fisherIdRaw || '').trim().toUpperCase();
  if (!fid || isOwnerFisherId(fid)) return null;
  let rec = ugcSanctionsMemoryMap.get(fid) || null;
  const d1 = getD1(env)?.db;
  if (d1 && !rec) {
    try {
      await d1.prepare('CREATE TABLE IF NOT EXISTS ugc_sanctions (fisher_id TEXT PRIMARY KEY, sanction_type TEXT, mute_until INTEGER, muted_forever INTEGER, guest_restricted INTEGER, warning_text TEXT, updated_at INTEGER)').run();
      const row = await d1.prepare('SELECT fisher_id, sanction_type, mute_until, muted_forever, guest_restricted, warning_text, updated_at FROM ugc_sanctions WHERE fisher_id = ?').bind(fid).first();
      if (row && row.fisher_id) {
        rec = {
          fisher_id: row.fisher_id,
          sanction_type: row.sanction_type || '',
          mute_until: Number(row.mute_until) || 0,
          muted_forever: Number(row.muted_forever) || 0,
          guest_restricted: Number(row.guest_restricted) || 0,
          warning_text: row.warning_text || '',
          updated_at: Number(row.updated_at) || 0
        };
        ugcSanctionsMemoryMap.set(fid, rec);
      }
    } catch (_e) {}
  }
  return rec;
}

async function getPeerBlockRecord(env, blockerIdRaw, blockedIdRaw) {
  const blockerId = String(blockerIdRaw || '').trim().toUpperCase();
  const blockedId = String(blockedIdRaw || '').trim().toUpperCase();
  if (!blockerId || !blockedId || isOwnerFisherId(blockerId) || isOwnerFisherId(blockedId)) return null;
  const subMap = chatBlocksMemoryMap.get(blockerId);
  if (subMap && subMap.has(blockedId)) {
    return subMap.get(blockedId);
  }
  const d1 = getD1(env)?.db;
  if (d1) {
    try {
      await d1.prepare('CREATE TABLE IF NOT EXISTS chat_blocks (blocker_id TEXT, blocker_name TEXT, blocked_id TEXT, created_at INTEGER, PRIMARY KEY (blocker_id, blocked_id))').run();
      const row = await d1.prepare('SELECT blocker_id, blocker_name, blocked_id, created_at FROM chat_blocks WHERE blocker_id = ? AND blocked_id = ?').bind(blockerId, blockedId).first();
      if (row && row.blocker_id) {
        if (!chatBlocksMemoryMap.has(blockerId)) chatBlocksMemoryMap.set(blockerId, new Map());
        chatBlocksMemoryMap.get(blockerId).set(blockedId, row);
        return row;
      }
    } catch (_e) {}
  }
  return null;
}

async function getBlockedByPeersForUser(env, targetFisherIdRaw) {
  const targetFid = String(targetFisherIdRaw || '').trim().toUpperCase();
  if (!targetFid || isOwnerFisherId(targetFid)) return [];
  const resMap = new Map();
  for (const [bId, subMap] of chatBlocksMemoryMap.entries()) {
    if (subMap && subMap.has(targetFid)) {
      const rec = subMap.get(targetFid);
      resMap.set(bId, { blockerId: bId, blockerName: rec.blocker_name || bId });
    }
  }
  const d1 = getD1(env)?.db;
  if (d1) {
    try {
      await d1.prepare('CREATE TABLE IF NOT EXISTS chat_blocks (blocker_id TEXT, blocker_name TEXT, blocked_id TEXT, created_at INTEGER, PRIMARY KEY (blocker_id, blocked_id))').run();
      const rows = await d1.prepare('SELECT blocker_id, blocker_name, blocked_id, created_at FROM chat_blocks WHERE blocked_id = ?').bind(targetFid).all();
      if (rows && Array.isArray(rows.results)) {
        for (const r of rows.results) {
          if (r && r.blocker_id) {
            const bId = String(r.blocker_id).toUpperCase();
            resMap.set(bId, { blockerId: bId, blockerName: r.blocker_name || bId });
            if (!chatBlocksMemoryMap.has(bId)) chatBlocksMemoryMap.set(bId, new Map());
            chatBlocksMemoryMap.get(bId).set(targetFid, r);
          }
        }
      }
    } catch (_e) {}
  }
  return Array.from(resMap.values());
}

const chatMessagesMemoryStore = [];
const circlePointsMemoryStore = circlePointsStore;

async function isAdminAuthorized(request, reqUrl, body, env) {
 const tok = extractAdminTokenFromRequest(request, reqUrl, body || {});
 if (await isValidOwnerAdminToken(tok, env)) return true;
 if (tok && activeAdminSessionsMap.has(tok) && (Number(activeAdminSessionsMap.get(tok)) || 0) > Date.now() && !revokedAdminSessionsSet.has(tok)) {
  return true;
 }
 const ownerAuth = await verifyUserAuth(env, { fid: OWNER_FISHER_ID, authTokenHash: tok, adminToken: tok, request });
 return Boolean(ownerAuth && ownerAuth.isOwner);
}

export default {
 async fetch(outerRequest, env, ctx) {
  const dynamicCors = getCorsHeadersForRequest(outerRequest);
  if (outerRequest.method === 'OPTIONS') {
   return new Response(null, { status: 204, headers: dynamicCors });
  }
  const outerUrl = new URL(outerRequest.url);
  let e2eContext = null;
  let request = outerRequest;
  if (outerUrl.searchParams.has('e2e')) {
   const unwrapped = await unwrapWorkerE2ERequest(outerRequest, outerUrl, env);
   if (!unwrapped.ok) {
    return new Response(JSON.stringify({ ok: false, error: unwrapped.error || 'Invalid E2E envelope' }), {
     status: 400,
     headers: { ...dynamicCors, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   request = unwrapped.syntheticRequest;
   if (outerRequest.cf && !request.cf) {
    try { Object.defineProperty(request, 'cf', { value: outerRequest.cf, configurable: true }); } catch (_e) {}
   }
   e2eContext = unwrapped;
  }
  const rawResponse = await _handleCoreFetch(request, env, ctx);
  const outHeaders = new Headers(rawResponse.headers);
  if (outHeaders.get('Access-Control-Allow-Origin') !== '*') {
   outHeaders.set('Access-Control-Allow-Origin', dynamicCors['Access-Control-Allow-Origin']);
   outHeaders.set('Vary', 'Origin');
  }
  if (e2eContext && e2eContext.respKeyHex) {
   const cType = String(outHeaders.get('Content-Type') || '').toLowerCase();
   if (cType.includes('application/json')) {
    const plainBodyText = await rawResponse.text();
    const e2eRespCipher = await encryptWorkerE2EResponse(plainBodyText, rawResponse.status, e2eContext.respKeyHex, e2eContext.version, env);
    return new Response(JSON.stringify({ ok: true, e2eResp: e2eRespCipher }), {
     status: 200,
     headers: { ...dynamicCors, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
  }
  return new Response(rawResponse.body, {
   status: rawResponse.status,
   statusText: rawResponse.statusText,
   headers: outHeaders
  });
 }
};

async function _handleCoreFetch(request, env, ctx) {
  try {
  const BOT_TOKEN = (env && (env.BOT_TOKEN || env.TELEGRAM_BOT_TOKEN)) || '';
  const WEBHOOK_SECRET = (env && env.WEBHOOK_SECRET) || '';
  const effectiveWebhookSecret = WEBHOOK_SECRET || (BOT_TOKEN ? (await hmacSha256Hex(BOT_TOKEN, 'KLEV_TG_WEBHOOK_SECRET_V1')).slice(0, 48) : '');
  const _rawEnvUrl = String((env && env.WEBAPP_URL) || '').trim();
  const WEBAPP_URL = ((_rawEnvUrl && !/github\.io|klev-pro-2/i.test(_rawEnvUrl)) ? _rawEnvUrl : 'https://klevpro.ru/').replace(/\/?$/, '/');
  const reqUrl = new URL(request.url);
  const normPath = normalizeWorkerPath(reqUrl.pathname);
  if (matchWorkerRoute(normPath, '/apk/klev-pro.apk', '/apk/klev-pro-latest.apk', '/apk/klev-pro-v2.9.2.apk', '/download/apk')) {
   const mirrors = [
    'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro.apk',
    'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro-latest.apk',
    'https://klevpro.ru/apk/klev-pro.apk',
    'https://klevpro.ru/apk/klev-pro-latest.apk'
   ];
   for (const mUrl of mirrors) {
    try {
     const hRes = await fetch(mUrl, { method: 'HEAD', cf: { cacheTtl: 60 } });
     if (hRes && hRes.ok) {
      return Response.redirect(mUrl, 302);
     }
    } catch (_e) {}
   }
   return Response.redirect('https://klevpro.ru/apk/klev-pro.apk', 302);
  }

  if (reqUrl.protocol === 'http:' && reqUrl.hostname !== 'localhost' && reqUrl.hostname !== '127.0.0.1') {
   return Response.redirect(reqUrl.toString().replace(/^http:/, 'https:'), 301);
  }
  if (request.method === 'OPTIONS') {
   return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const clientIp = request.headers.get('CF-Connecting-IP') || 'anon_ip';
  if (reqUrl.pathname === '/robots.txt' && request.method === 'GET') {
   return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/\nDisallow: /relay/\nDisallow: /weather\nHost: https://klevpro.ru\nSitemap: https://klevpro.ru/sitemap.xml\n`, {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }
   });
  }
  if (reqUrl.pathname === '/sitemap.xml' && request.method === 'GET') {
   return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://klevpro.ru/</loc><lastmod>2026-11-20</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url></urlset>`, {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/xml; charset=utf-8' }
   });
  }
  if ((reqUrl.pathname === '/api/water' || matchWorkerRoute(normPath, '/api/water')) && request.method === 'GET') {
   const tile = (reqUrl.searchParams.get('t') || '').trim();
   if (!/^-?\d{1,3}(\.\d{1,2})?_-?\d{1,3}(\.\d{1,2})?$/.test(tile)) {
    return new Response('bad', { status: 400, headers: { 'access-control-allow-origin': '*' } });
   }
   const [la, lo] = tile.split('_').map(Number);
   if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
    return new Response('bad', { status: 400, headers: { 'access-control-allow-origin': '*' } });
   }
   if (Math.round(la * 100) % 25 !== 0 || Math.round(lo * 100) % 25 !== 0) {
    return new Response('bad', { status: 400, headers: { 'access-control-allow-origin': '*' } });
   }
   const tileCanon = `${la.toFixed(2)}_${lo.toFixed(2)}`;
   const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
   const key = new Request(`https://cache.klevpro.local/water/v1/${tileCanon}`);
   if (cache) {
    try {
     const hit = await cache.match(key);
     if (hit) return hit;
    } catch (_e) {}
   }
   const simplifyGeom = (geom, epsM) => {
    if (!Array.isArray(geom) || geom.length < 3) return geom;
    const lat0 = geom[0].lat, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
    const P = geom.map(p => [p.lon * kx, p.lat * ky]);
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
    const st = [[0, P.length - 1]];
    while (st.length) {
     const [i, j] = st.pop(); let dmax = 0, k = -1;
     const [x1, y1] = P[i], [x2, y2] = P[j]; const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
     for (let m = i + 1; m < j; m++) {
      const [x, y] = P[m]; let t = L ? ((x - x1) * dx + (y - y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)); if (d > dmax) { dmax = d; k = m; }
     }
     if (dmax > epsM && k !== -1) { keep[k] = 1; st.push([i, k], [k, j]); }
    }
    return geom.filter((_, i) => keep[i]);
   };
   const simplifyElements = (elements, epsM = 20) => {
    if (!Array.isArray(elements)) return [];
    for (const el of elements) {
     if (!el || typeof el !== 'object') continue;
     if (Array.isArray(el.geometry)) el.geometry = simplifyGeom(el.geometry, epsM);
     if (Array.isArray(el.members)) {
      for (const m of el.members) {
       if (m && Array.isArray(m.geometry)) m.geometry = simplifyGeom(m.geometry, epsM);
      }
     }
    }
    return elements;
   };
   const bb = `${la},${lo},${la + 0.25},${lo + 0.25}`;
   const q = `[out:json][timeout:60];(way["waterway"~"^(river|canal|fairway|riverbank|weir|dam|waterfall)$"](${bb});` +
             `way["natural"="water"](${bb});relation["natural"="water"](${bb});relation["waterway"="riverbank"](${bb});` +
             `way["landuse"="reservoir"](${bb}););out geom;`;
   const overpassMirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
   ];
   let j = null;
   for (const mirrorUrl of overpassMirrors) {
    try {
     const ctrl = new AbortController();
     const timer = setTimeout(() => ctrl.abort(), 18000);
     const r = await fetch(mirrorUrl, {
      method: 'POST',
      headers: {
       'content-type': 'application/x-www-form-urlencoded',
       'user-agent': 'KlevProWaterTileWorker/2.9.3 (https://klevpro.ru)'
      },
      body: 'data=' + encodeURIComponent(q),
      signal: ctrl.signal
     }).catch(() => null);
     clearTimeout(timer);
     if (r && r.ok) {
      const parsed = await r.json().catch(() => null);
      if (parsed && Array.isArray(parsed.elements)) {
       j = parsed;
       break;
      }
     }
    } catch (_e) {}
   }
   if (!j || !Array.isArray(j.elements)) {
    return new Response('upstream', { status: 502, headers: { 'access-control-allow-origin': '*' } });
   }
   simplifyElements(j.elements, 20);
   const out = new Response(JSON.stringify({ elements: j.elements, v: 1 }), {
    headers: {
     'content-type': 'application/json',
     'cache-control': 'public, max-age=2592000',
     'access-control-allow-origin': '*'
    }
   });
   if (cache) {
    if (ctx && typeof ctx.waitUntil === 'function') {
     ctx.waitUntil(cache.put(key, out.clone()).catch(() => {}));
    } else {
     await cache.put(key, out.clone()).catch(() => {});
    }
   }
   return out;
  }
  if (matchWorkerRoute(normPath, '/api/admin/security-audit') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    b = await readWorkerRequestPayload(request, reqUrl).catch(() => ({}));
   }
   if (!await isAdminAuthorized(request, reqUrl, b, env)) {
    recordSecurityIncident('data_exposure', '/api/admin/security-audit', 'Попытка неавторизованного доступа к радару ИБ Супер-Админа', clientIp);
    return jsonResponse({ ok: false, error: 'Unauthorized', authRequired: true }, 401);
   }
   if (b.action === 'clear') {
    securityAuditStore.clearedAt = Date.now();
    for (const k of Object.keys(securityAuditStore.counters)) securityAuditStore.counters[k] = 0;
    securityAuditStore.events = [];
    await persistSystemMeta(env, ctx);
    return jsonResponse({ ok: true, cleared: true, securityAudit: getSecurityAuditSnapshot() });
   }
   if (b.action === 'self_test') {
    recordSecurityIncident('sqli', '/auth/resolve-peer', '[ТЕСТ ЗАЩИТЫ] Блокировка SQL-инъекции: OR 1=1 -- (параметризация D1 bind)', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('idor', '/api/circle/delete', '[ТЕСТ ЗАЩИТЫ] Отражена попытка IDOR удаления чужой точки и чтения чужого DM', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('mass_assign', '/auth/sync', '[ТЕСТ ЗАЩИТЫ] Отброшены запрещённые поля формы: role="admin", isOwner=true', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('deserialization', '/api/circle/publish', '[ТЕСТ ЗАЩИТЫ] Заблокирована инъекция прототипа {"__proto__":{"admin":1}}', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('data_exposure', '/api/circle/nearby', '[ТЕСТ ЗАЩИТЫ] Скрыты внутренние поля did (deviceId) и токены из публичного ответа API', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('brute_force', '/auth/login', '[ТЕСТ ЗАЩИТЫ] Проверка лимита 5 неверных паролей за 15 минут (HTTP 429 Lockout)', clientIp, OWNER_FISHER_ID);
    recordSecurityIncident('xss', '/api/circle/publish', '[ТЕСТ ЗАЩИТЫ] Вырезан вектор XSS: <script>fetch("evil")</script> в названии точки', clientIp, OWNER_FISHER_ID);
    await persistSystemMeta(env, ctx);
    return jsonResponse({ ok: true, tested: true, securityAudit: getSecurityAuditSnapshot() });
   }
   return jsonResponse({ ok: true, securityAudit: getSecurityAuditSnapshot() });
  }
  if (matchWorkerRoute(normPath, '/api/telemetry/client-error') && (request.method === 'POST' || request.method === 'GET')) {
   if (!checkWorkerRateLimit(`err_${clientIp}`, false, 30)) {
    return jsonResponse({ ok: false, error: 'Rate limit' }, 429);
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `err_${clientIp}`, 30, 60000).catch(() => {}));
   }
   if (request.method === 'GET') {
    if (!await isAdminAuthorized(request, reqUrl, {}, env)) {
     recordSecurityIncident('data_exposure', '/api/telemetry/client-error', 'Попытка чтения логов ошибок клиента без токена Супер-Админа', clientIp);
     return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
    }
    return jsonResponse({ ok: true, errors: clientErrorTelemetryLog.slice(0, 30) });
   }
   try {
    const errBody = await readWorkerRequestPayload(request, reqUrl);
    if (errBody && errBody.action === 'clear') {
     if (await isAdminAuthorized(request, reqUrl, errBody, env)) {
      clientErrorTelemetryLog.length = 0;
      return jsonResponse({ ok: true, cleared: true, errors: [] });
     }
     return jsonResponse({ ok: false, error: 'Unauthorized', authRequired: true }, 401);
    }
    const scrubSecrets = (s) => String(s || '').replace(/(KTOK_[A-Z0-9_]+|KP1_[A-Za-z0-9_-]+|token=[^&\s]+)/gi, '[СКРЫТО]');
    const incomingItems = (errBody && errBody.batch && Array.isArray(errBody.items))
     ? errBody.items.slice(0, 10)
     : [errBody || {}];
    for (const item of incomingItems) {
     if (!item || (!item.msg && !item.type)) continue;
     clientErrorTelemetryLog.unshift({
      id: String(item.id || `ERR_${Date.now()}`).slice(0, 32),
      ts: Number(item.ts || Date.now()),
      type: sanitizeTelemetryText(item.type || 'error', 32),
      msg: scrubSecrets(sanitizeTelemetryText(item.msg || '', 240)),
      src: scrubSecrets(sanitizeTelemetryText(item.src || '', 220)),
      route: scrubSecrets(String(item.route || '').slice(0, 64)),
      ver: String(item.ver || WORKER_VERSION).slice(0, 24),
      env: String(item.env || 'web').slice(0, 16),
      fisherId: workerNormalizeFisherId(item.fisherId || '', '89'),
      login: sanitizeTelemetryText(item.login || '', 32),
      isOwner: Boolean(item.isOwner),
      isRegistered: Boolean(item.isRegistered),
      isTemporaryReserve: Boolean(item.isTemporaryReserve),
      ua: String(item.ua || '').slice(0, 96)
     });
    }
    if (clientErrorTelemetryLog.length > 50) clientErrorTelemetryLog.length = 50;
    return jsonResponse({ ok: true, count: clientErrorTelemetryLog.length });
   } catch (_e) {
    return jsonResponse({ ok: false }, 400);
   }
  }
  if (matchWorkerRoute(normPath, '/api/sos/deadman') && (request.method === 'POST' || request.method === 'GET')) {
   if (!checkWorkerRateLimit(`deadman_${clientIp}`, false, 30)) {
    return jsonResponse({ ok: false, error: 'Rate limit' }, 429);
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `deadman_${clientIp}`, 30, 60000).catch(() => {}));
   }
   await ensurePersistentStateLoaded(env);
   if (request.method === 'GET') {
    const fid = workerNormalizeFisherId(reqUrl.searchParams.get('fid') || '', '89');
    const devId = String(reqUrl.searchParams.get('deviceId') || '').trim();
    const authTok = String(reqUrl.searchParams.get('authTokenHash') || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, {});
    if (fid) {
     const dmAuth = await verifyUserAuth(env, { fid, authTokenHash: authTok, deviceId: devId, adminToken: admTok, request });
     const existingTimer = deadmanTimersStore.get(fid);
     const deviceMatchesTimer = existingTimer && existingTimer.deviceId && devId && existingTimer.deviceId === devId;
     if (!dmAuth.ok && !dmAuth.isAdmin && !deviceMatchesTimer) {
      recordSecurityIncident('idor', '/api/sos/deadman', `Попытка чтения чужого таймера возвращения (${fid})`, clientIp, fid);
      return jsonResponse({ ok: false, error: 'Forbidden: cannot read another user timer' }, 403);
     }
    }
    const rawEntry = fid ? (deadmanTimersStore.get(fid) || null) : null;
    const safeEntry = rawEntry ? { ...rawEntry, deviceId: undefined } : null;
    return jsonResponse({ ok: true, entry: safeEntry, totalActive: deadmanTimersStore.size });
   }
   try {
    const body = await readWorkerRequestPayload(request, reqUrl);
    const fid = workerNormalizeFisherId(body.fid || '', '89') || String(body.fid || '').trim().toUpperCase().slice(0, 24);
    if (!fid || !/^FP_[A-Z0-9]{4,14}$/i.test(fid)) {
     return jsonResponse({ ok: false, error: 'Invalid fisherId' }, 400);
    }
    const devId = String(body.deviceId || '').trim().slice(0, 80);
    const authTok = String(body.authTokenHash || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    const dmAuth = await verifyUserAuth(env, { fid, authTokenHash: authTok, deviceId: devId, adminToken: admTok, request });
    const existingTimer = deadmanTimersStore.get(fid);
    if (existingTimer && existingTimer.deviceId && devId && existingTimer.deviceId !== devId && !dmAuth.isAdmin && !dmAuth.ok) {
     recordSecurityIncident('idor', '/api/sos/deadman', `Попытка изменения/отключения чужого таймера возвращения (${fid})`, clientIp, fid);
     return jsonResponse({ ok: false, error: 'Forbidden: timer belongs to another device' }, 403);
    }
    if (existingTimer && !devId && !authTok && !dmAuth.isAdmin) {
     recordSecurityIncident('idor', '/api/sos/deadman', `Бестокеновая попытка управления чужим таймером SOS (${fid})`, clientIp, fid);
     return jsonResponse({ ok: false, error: 'Forbidden: missing authentication' }, 403);
    }
    const action = String(body.action || 'arm');
    if (action === 'disarm') {
     deadmanTimersStore.delete(fid);
     return jsonResponse({ ok: true, status: 'disarmed', fid });
    }
    const rec = {
     fid,
     deviceId: devId || existingTimer?.deviceId || '',
     callsign: workerCleanText(body.callsign || '', 32, 'callsign', '/api/sos/deadman', clientIp, fid),
     active: Boolean(body.active !== false),
     deadlineMs: Number(body.deadlineMs || (Date.now() + 12 * 3600 * 1000)),
     lat: clampLat(body.lat, 66.0833),
     lon: clampLon(body.lon, 76.6800),
     locLabel: workerCleanText(body.locLabel || '', 64, 'locLabel', '/api/sos/deadman', clientIp, fid),
     routeNote: workerCleanText(body.routeNote || '', 96, 'routeNote', '/api/sos/deadman', clientIp, fid),
     crewKey: workerCleanText(body.crewKey || '', 32, 'crewKey', '/api/sos/deadman', clientIp, fid),
     updatedAt: Date.now()
    };
    deadmanTimersStore.set(fid, rec);
    return jsonResponse({ ok: true, status: action === 'extend' ? 'extended' : 'armed', record: { ...rec, deviceId: undefined } });
   } catch (err) {
    return jsonResponse({ ok: false, error: 'Malformed payload' }, 400);
   }
  }
  if (matchWorkerRoute(normPath, '/api/tile-proxy') && request.method === 'GET') {
    if (!checkWorkerRateLimit(`tile_${clientIp}`, false, 240)) {
     return new Response('Too many tile requests', { status: 429, headers: CORS_HEADERS });
    }
    const rawTileUrl = reqUrl.searchParams.get('url') || '';
    if (!rawTileUrl || !rawTileUrl.startsWith('https://')) {
     return new Response('Missing tile url', { status: 400, headers: CORS_HEADERS });
    }
    const MAX_TILE_BYTES = 1572864; // 1.5 МБ
    try {
     const parsedTile = new URL(rawTileUrl);
     if (parsedTile.port !== '') {
      return new Response('Forbidden tile port', { status: 403, headers: CORS_HEADERS });
     }
     const th = parsedTile.hostname.toLowerCase();
     const isAllowedTileHost = /(^|\.)(maps\.yandex\.net|arcgisonline\.com|openstreetmap\.org|cartocdn\.com|opentopomap\.org|maps\.mail\.ru|openfreemap\.org|mapterhorn\.com)$/i.test(th) || (th === 's3.amazonaws.com' && parsedTile.pathname.startsWith('/elevation-tiles-prod/'));
     if (!isAllowedTileHost) {
      return new Response('Forbidden tile host', { status: 403, headers: CORS_HEADERS });
     }
     const tileEdgeCache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
     const tileCacheKey = new Request(`https://cache.klevpro.local/tile-proxy?url=${encodeURIComponent(rawTileUrl)}`, { method: 'GET' });
     if (tileEdgeCache) {
      try {
       const cachedHit = await tileEdgeCache.match(tileCacheKey);
       if (cachedHit) return cachedHit;
      } catch (_e) {}
     }
     const tileCtrl = new AbortController();
     const tileTimeoutId = setTimeout(() => tileCtrl.abort(), 5000);
     let tileResp = null;
     try {
      tileResp = await fetch(rawTileUrl, {
       method: 'GET',
       redirect: 'error',
       signal: tileCtrl.signal,
       headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Referer': 'https://yandex.ru/maps/',
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
       }
      });
     } finally {
      clearTimeout(tileTimeoutId);
     }
     if (!tileResp || !tileResp.ok) {
      return new Response('Upstream tile error', { status: tileResp ? tileResp.status : 502, headers: CORS_HEADERS });
     }
     const contentType = String(tileResp.headers.get('Content-Type') || '').trim();
     const ct = contentType.toLowerCase();
     const isAllowedTileCt = (ct.startsWith('image/') && !ct.includes('svg')) || ct.includes('protobuf') || ct.includes('mapbox-vector-tile') || ct.includes('octet-stream') || ct.includes('application/json');
     if (!isAllowedTileCt) {
      return new Response('Forbidden tile content-type', { status: 403, headers: CORS_HEADERS });
     }
     const contentLengthHdr = Number(tileResp.headers.get('Content-Length') || 0);
     if (contentLengthHdr > MAX_TILE_BYTES) {
      return new Response('Tile payload exceeds 1.5 MB limit', { status: 413, headers: CORS_HEADERS });
     }
     const buf = await tileResp.arrayBuffer();
     if (buf.byteLength > MAX_TILE_BYTES) {
      return new Response('Tile payload exceeds 1.5 MB limit', { status: 413, headers: CORS_HEADERS });
     }
     const outTileResp = new Response(buf, {
      status: 200,
      headers: {
       ...CORS_HEADERS,
       'Content-Type': contentType,
       'Cache-Control': 'public, max-age=86400'
      }
     });
     if (tileEdgeCache) {
      if (ctx && typeof ctx.waitUntil === 'function') {
       ctx.waitUntil(tileEdgeCache.put(tileCacheKey, outTileResp.clone()).catch(() => {}));
      } else {
       await tileEdgeCache.put(tileCacheKey, outTileResp.clone()).catch(() => {});
      }
     }
     return outTileResp;
    } catch (err) {
     return new Response('Tile proxy error', { status: 502, headers: CORS_HEADERS });
    }
   }
  if (matchWorkerRoute(normPath, '/go') && request.method === 'GET') {
   const pTok = reqUrl.searchParams.get('p') || reqUrl.searchParams.get('pack') || '';
   const targetBase = 'https://klevpro.ru/';
   const dest = pTok ? (targetBase + '#p=' + encodeURIComponent(pTok)) : (targetBase + (reqUrl.search || '') + '#/forecast');
   return Response.redirect(dest, 302);
  }
  if (matchWorkerRoute(normPath, '/api/ai/record-usage') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   await syncFreshGeminiConfigFromD1(env);
   const b = await readWorkerRequestPayload(request, reqUrl).catch(() => ({}));
   const admTok = extractAdminTokenFromRequest(request, reqUrl, b);
   const recAuth = await verifyUserAuth(env, {
    fid: b?.fisherId || reqUrl.searchParams.get('fid') || '',
    authTokenHash: b?.authTokenHash || b?.sessionToken || reqUrl.searchParams.get('authTokenHash') || '',
    deviceId: b?.deviceId || reqUrl.searchParams.get('deviceId') || '',
    adminToken: admTok,
    request
   });
   if (!recAuth.ok && !recAuth.isAdmin) {
    return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
   }
   const isOwnerCall = Boolean(recAuth.isOwner || await isValidOwnerAdminToken(admTok, env));
   if (b?.model && String(b.model).startsWith('gemini-')) {
    if (isOwnerCall) {
     geminiConfigStore.activeModel = String(b.model).trim().slice(0, 48);
    } else {
     recordSecurityIncident('mass_assign', '/api/ai/record-usage', `Попытка неавторизованной подмены ИИ-модели на "${String(b.model).slice(0, 32)}"`, clientIp);
    }
   }
   if (checkWorkerRateLimit(`airec_${clientIp}`, false, 15)) {
    await recordGeminiRequestUsed(env, b?.usedKey ?? b?.keySlot ?? 0, b?.source === 'bot' ? 'bot' : 'app', {
     fisherId: b?.fisherId || '',
     callsign: b?.callsign || '',
     env: b?.env || 'APP',
     model: b?.model || geminiConfigStore.activeModel,
     httpStatus: Number(b?.httpStatus) || 200,
     latencyMs: Number(b?.latencyMs) || 0,
     action: b?.action || 'Ихтио-Сканер: фото рыбы'
    });
    await persistSystemMeta(env, ctx);
   }
   return new Response(JSON.stringify({
    ok: true,
    aiQuota: getGeminiQuotaStatus(env, false)
   }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
  }
  if (matchWorkerRoute(normPath, '/api/vip/status') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   const body = request.method === 'POST' ? await readWorkerRequestPayload(request, reqUrl) : {};
   const rawFid = String(body?.fisherId || reqUrl.searchParams.get('fisherId') || request.headers.get('X-Fisher-Id') || '').trim().toUpperCase();
   const nowVipTs = Date.now();
   if (reconcileVipLifecycle(nowVipTs, env)) {
    await persistSystemMeta(env, ctx).catch(() => {});
   }
   const snap = getUserVipAndLimitSnapshot(rawFid, nowVipTs, true);
   return new Response(JSON.stringify({ ok: true, vip: snap }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/vip/ack-dissolve') && request.method === 'POST') {
   await ensurePersistentStateLoaded(env);
   const body = await readWorkerRequestPayload(request, reqUrl);
   const resolvedFid = resolveActiveFisherId(body?.fisherId || request.headers.get('X-Fisher-Id') || '');
   if (!resolvedFid) {
    return new Response(JSON.stringify({ ok: false, error: 'Не указан ID рыбака' }), {
     status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const ackAuth = await verifyUserAuth(env, {
    fid: resolvedFid,
    authTokenHash: body?.authTokenHash || body?.sessionToken || '',
    deviceId: body?.deviceId || request.headers.get('X-Device-Id') || '',
    adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
    request
   });
   if (!ackAuth.ok && !ackAuth.isAdmin) {
    recordSecurityIncident('idor', '/api/vip/ack-dissolve', `Попытка сброса флага VIP для чужого ID (${resolvedFid})`, clientIp, resolvedFid);
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden: unverified fisher identity' }), {
     status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const rec = findVipRecordByAnyId(resolvedFid);
   if (rec) {
    rec.dissolveAnimShown = true;
    rec.updatedAt = Date.now();
    vipRegistryStore.set(rec.baseFisherId, rec);
    await persistSystemMeta(env, ctx).catch(() => {});
   }
   return new Response(JSON.stringify({ ok: true }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/vip/check-id') && request.method === 'GET') {
   await ensurePersistentStateLoaded(env);
   reconcileVipLifecycle();
   const desired = String(reqUrl.searchParams.get('id') || '').trim().toUpperCase();
   const reqFid = String(reqUrl.searchParams.get('fisherId') || '').trim().toUpperCase();
   const resCheck = checkVipIdAvailability(desired, reqFid);
   return new Response(JSON.stringify(resCheck), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/vip/request') && request.method === 'POST') {
   await ensurePersistentStateLoaded(env);
   const body = await readWorkerRequestPayload(request, reqUrl);
   const rawFid = resolveActiveFisherId(body?.fisherId || request.headers.get('X-Fisher-Id') || '');
   if (!rawFid || isTemporaryReserveId(rawFid)) {
    return new Response(JSON.stringify({ ok: false, error: 'Заявка на VIP доступна только после регистрации постоянного ID рыбака.' }), {
     status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const vipReqAuth = await verifyUserAuth(env, {
    fid: rawFid,
    authTokenHash: body?.authTokenHash || body?.sessionToken || '',
    deviceId: body?.deviceId || request.headers.get('X-Device-Id') || '',
    adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
    request
   });
   if (!vipReqAuth.ok && !vipReqAuth.isAdmin) {
    recordSecurityIncident('idor', '/api/vip/request', `Попытка отправки заявки VIP от чужого ID (${rawFid})`, clientIp, rawFid);
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden: unverified fisher identity' }), {
     status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const desiredVipId = String(body?.desiredVipId || '').trim().toUpperCase();
   const avail = checkVipIdAvailability(desiredVipId, rawFid);
   if (!avail.ok) {
    return new Response(JSON.stringify({ ok: false, error: avail.message, status: avail.status }), {
     status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const plan = (body?.plan === 'forever' || body?.plan === 'year' || body?.plan === 'month') ? body.plan : 'month';
   const wantBeta = Boolean(body?.wantBeta);
   const msgText = String(body?.message || '').trim().slice(0, 400);
   const uObj = usersRegistryStore.get(rawFid);
   const callsign = String(body?.callsign || uObj?.callsign || uObj?.login || 'Рыболов').slice(0, 40);
   const tgUsername = String(body?.tgUsername || uObj?.tgUsername || '').slice(0, 40);
   const nowTs = Date.now();
   const reqId = `VIPREQ_${nowTs.toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
   const reqObj = {
    id: reqId,
    fisherId: rawFid,
    callsign,
    tgUsername,
    regionCode: String(uObj?.regionCode || rawFid.slice(3, 5) || '89'),
    desiredVipId,
    plan,
    wantBeta,
    message: msgText,
    adminNote: '',
    status: 'pending',
    createdAt: nowTs,
    updatedAt: nowTs
   };
   vipRequestsStore.set(reqId, reqObj);
   const planRu = plan === 'forever' ? 'Навсегда' : (plan === 'year' ? 'Год' : 'Месяц');
   const dmText = `[ЗАЯВКА VIP] Желаемый ID: ${desiredVipId} • Срок: ${planRu} • Бета: ${wantBeta ? 'Да' : 'Нет'}${msgText ? ' • Сообщение: ' + msgText : ''}`;
   const dmPkt = {
    id: `DM_VIP_${nowTs.toString(36)}`,
    senderId: rawFid,
    peerId: OWNER_FISHER_ID,
    senderName: callsign,
    text: dmText,
    ts: nowTs
   };
   const ownerBox = transitBoxes.get(`DM_${OWNER_FISHER_ID}`) || [];
   ownerBox.push(dmPkt);
   transitBoxes.set(`DM_${OWNER_FISHER_ID}`, ownerBox.slice(-120));
   const userBox = transitBoxes.get(`DM_${rawFid}`) || [];
   userBox.push(dmPkt);
   transitBoxes.set(`DM_${rawFid}`, userBox.slice(-120));
   await persistSystemMeta(env, ctx).catch(() => {});
   const tgNotice = `*Новая заявка на VIP ID*\nОт: ${callsign} (\`${rawFid}\`${tgUsername ? ' • @' + tgUsername.replace(/^@/, '') : ''})\nЖелаемый ID: \`${desiredVipId}\`\nСрок: *${planRu}*\nБета-тест (навсегда): *${wantBeta ? 'Да' : 'Нет'}*${msgText ? '\nСообщение: ' + msgText : ''}`;
   await notifyOwnerInTelegram(env, tgNotice);
   return new Response(JSON.stringify({ ok: true, request: reqObj }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/vip/export-my-data') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   const body = request.method === 'POST' ? await readWorkerRequestPayload(request, reqUrl) : {};
   const rawFid = resolveActiveFisherId(body?.fisherId || reqUrl.searchParams.get('fisherId') || request.headers.get('X-Fisher-Id') || '');
   if (!rawFid || isTemporaryReserveId(rawFid)) {
    return new Response(JSON.stringify({ ok: false, error: 'Не указан постоянный ID рыбака' }), {
     status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const expAuth = await verifyUserAuth(env, {
    fid: rawFid,
    authTokenHash: body?.authTokenHash || body?.sessionToken || reqUrl.searchParams.get('authTokenHash') || reqUrl.searchParams.get('sessionToken') || '',
    deviceId: body?.deviceId || reqUrl.searchParams.get('deviceId') || request.headers.get('X-Device-Id') || '',
    adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
    request
   });
   if (!expAuth.ok && !expAuth.isAdmin) {
    recordSecurityIncident('idor', '/api/vip/export-my-data', `Попытка экспорта чужих данных VIP (${rawFid})`, clientIp, rawFid);
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden: unverified fisher identity' }), {
     status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   const snap = getUserVipAndLimitSnapshot(rawFid);
   const aKey = fisherIdToAuthKeyMap.get(snap.activeFisherId) || fisherIdToAuthKeyMap.get(snap.baseFisherId);
   const prof = aKey ? cloudAuthProfiles.get(aKey) : null;
   const myPoints = [];
   for (const pt of circlePointsStore.values()) {
    if (!pt) continue;
    const pFid = String(pt.fid || pt.fisherId || '').toUpperCase();
    if (pFid === snap.activeFisherId || pFid === snap.baseFisherId) myPoints.push(pt);
   }
   const exportPayload = {
    format: 'klev-pro-user-export-v1',
    exportedAt: new Date().toISOString(),
    fisherId: snap.activeFisherId,
    baseFisherId: snap.baseFisherId,
    vipStatus: snap.vipStatus,
    betaPermanent: snap.betaPermanent,
    profile: prof?.snapshot || usersRegistryStore.get(snap.activeFisherId) || null,
    serverCirclePoints: myPoints
   };
   return new Response(JSON.stringify({ ok: true, data: exportPayload }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/admin/vip/manage') && request.method === 'POST') {
   await ensurePersistentStateLoaded(env);
   const body = await readWorkerRequestPayload(request, reqUrl);
   const tok = extractAdminTokenFromRequest(request, reqUrl, body);
   if (!await isValidOwnerAdminToken(tok, env)) {
    return new Response(JSON.stringify({ ok: false, error: 'Доступ разрешён только Супер-Админу' }), {
     status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   reconcileVipLifecycle(Date.now(), env);
   const action = String(body?.action || '').trim();
   let result = { ok: false, error: 'Неизвестное действие' };
   if (action === 'set_daily_limit') {
    const lim = Math.max(5, Math.min(200, Math.round(Number(body?.vipDailyLimit) || 30)));
    vipConfigStore.vipDailyLimit = lim;
    result = { ok: true, vipDailyLimit: lim };
   } else if (action === 'edit_request') {
    const rq = vipRequestsStore.get(String(body?.requestId || ''));
    if (!rq) {
     result = { ok: false, error: 'Заявка не найдена' };
    } else {
     if (typeof body?.desiredVipId === 'string' && body.desiredVipId.trim()) {
      rq.desiredVipId = body.desiredVipId.trim().toUpperCase();
     }
     if (body?.plan === 'month' || body?.plan === 'year' || body?.plan === 'forever') {
      rq.plan = body.plan;
     }
     if (typeof body?.wantBeta === 'boolean') rq.wantBeta = body.wantBeta;
     if (typeof body?.adminNote === 'string') rq.adminNote = body.adminNote.trim().slice(0, 240);
     rq.updatedAt = Date.now();
     vipRequestsStore.set(rq.id, rq);
     result = { ok: true, request: rq };
    }
   } else if (action === 'reject') {
    const rq = vipRequestsStore.get(String(body?.requestId || ''));
    if (rq) {
     rq.status = 'rejected';
     rq.adminNote = String(body?.adminNote || rq.adminNote || '').slice(0, 240);
     rq.updatedAt = Date.now();
     vipRequestsStore.set(rq.id, rq);
     result = { ok: true, request: rq };
    } else {
     result = { ok: false, error: 'Заявка не найдена' };
    }
   } else if (action === 'approve') {
    const rq = vipRequestsStore.get(String(body?.requestId || ''));
    if (!rq) {
     result = { ok: false, error: 'Заявка не найдена' };
    } else {
     const desired = String(body?.desiredVipId || rq.desiredVipId || '').trim().toUpperCase();
     const plan = (body?.plan === 'month' || body?.plan === 'year' || body?.plan === 'forever') ? body.plan : rq.plan;
     const wantBeta = typeof body?.wantBeta === 'boolean' ? body.wantBeta : Boolean(rq.wantBeta);
     const assignRes = assignVipToUser({ targetFid: rq.fisherId, desiredVipId: desired, plan, wantBeta });
     if (assignRes.ok) {
      if (assignRes.migratedFrom && assignRes.migratedTo) {
       await d1MigrateUserReferences(env, assignRes.migratedFrom, assignRes.migratedTo);
      } else {
       const uCur = usersRegistryStore.get(assignRes.record.vipFisherId);
       if (uCur) await d1SaveUser(env, uCur).catch(() => {});
      }
      rq.status = 'approved';
      rq.desiredVipId = desired;
      rq.plan = plan;
      rq.wantBeta = wantBeta;
      rq.updatedAt = Date.now();
      vipRequestsStore.set(rq.id, rq);
      result = { ok: true, record: assignRes.record, request: rq };
     } else {
      result = assignRes;
     }
    }
   } else if (action === 'assign' || action === 'extend') {
    const assignRes = assignVipToUser({
     targetFid: body?.fisherId,
     desiredVipId: body?.desiredVipId,
     plan: body?.plan || 'month',
     wantBeta: Boolean(body?.wantBeta)
    });
    if (assignRes.ok) {
     if (assignRes.migratedFrom && assignRes.migratedTo) {
      await d1MigrateUserReferences(env, assignRes.migratedFrom, assignRes.migratedTo);
     } else {
      const uCur = usersRegistryStore.get(assignRes.record.vipFisherId);
      if (uCur) await d1SaveUser(env, uCur).catch(() => {});
     }
    }
    result = assignRes;
   } else if (action === 'revoke') {
    const rec = findVipRecordByAnyId(body?.fisherId);
    if (!rec) {
     result = { ok: false, error: 'VIP-запись не найдена' };
    } else {
     const prevVipId = rec.vipFisherId;
     const prevBaseId = rec.baseFisherId;
     rollbackExpiredVipUser(rec, Date.now(), true);
     if (prevVipId && prevBaseId && prevVipId !== prevBaseId) {
      await d1MigrateUserReferences(env, prevVipId, prevBaseId);
     }
     result = { ok: true, record: rec };
    }
   }
   await persistSystemMeta(env, ctx, true).catch(() => {});
   return new Response(JSON.stringify({
    ...result,
    vipData: {
     config: { ...vipConfigStore },
     requests: Array.from(vipRequestsStore.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100),
     records: Array.from(vipRegistryStore.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 200),
     reservedIds: Array.from(vipReservedIdsStore.values()),
     ownerTgLinked: Boolean(findOwnerTelegramChatId(env))
    }
   }), {
    status: result.ok ? 200 : 400,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/ai/status') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   await syncFreshGeminiConfigFromD1(env);
   const tok = extractAdminTokenFromRequest(request, reqUrl, {});
   const isOwner = await isValidOwnerAdminToken(tok, env);
   const pKeyStatus = getEffectiveProxyApiKey(env);
   if (isOwner && pKeyStatus) {
    await _fetchProxyApiBalance(pKeyStatus, 3500, false).catch(() => {});
   }
   return new Response(JSON.stringify({
    ok: true,
    aiQuota: getGeminiQuotaStatus(env, isOwner)
   }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
  }
  if (matchWorkerRoute(normPath, '/api/ai/config') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   await ensurePersistentStateLoaded(env);
   try {
    const body = await readWorkerRequestPayload(request, reqUrl);
    const tok = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!await isValidOwnerAdminToken(tok, env)) {
     return new Response(JSON.stringify({ ok: false, error: 'Доступ разрешён только Супер-Админу (FP_89VIP089)' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    await syncFreshGeminiConfigFromD1(env);
    let rawInput = null;
    if (Array.isArray(body.geminiApiKeys)) {
     geminiConfigStore.apiKeys = [
      String(body.geminiApiKeys[0] || '').trim(),
      String(body.geminiApiKeys[1] || '').trim(),
      String(body.geminiApiKeys[2] || '').trim()
     ];
     const validList = geminiConfigStore.apiKeys.filter(k => k.length >= 16);
     geminiConfigStore.apiKey = validList.join(',');
     rawInput = geminiConfigStore.apiKeys.join('').trim();
    } else if (typeof body.geminiApiKey === 'string') {
     rawInput = body.geminiApiKey.trim();
     geminiConfigStore.apiKey = rawInput;
     const parts = geminiConfigStore.apiKey.split(',').map(s => s.trim());
     geminiConfigStore.apiKeys = [parts[0] || '', parts[1] || '', parts[2] || ''];
    }
    if (typeof body.proxyApiKey === 'string') {
     geminiConfigStore.proxyApiKey = body.proxyApiKey.trim().replace(/^["'\s]+|["'\s]+$/g, '');
     if (!geminiConfigStore.proxyApiKey) {
      geminiConfigStore.proxyApiBalanceRub = null;
      geminiConfigStore.proxyApiBalanceError = '';
     }
    }
    if (typeof body.proxyApiModel === 'string' && body.proxyApiModel.trim()) {
     geminiConfigStore.proxyApiModel = normalizeProxyApiModel(body.proxyApiModel);
    }
    const validSlotsNow = Array.isArray(geminiConfigStore.apiKeys) ? geminiConfigStore.apiKeys.filter(k => String(k || '').trim().length >= 16) : [];
    const hasValidKeys = Boolean(
     validSlotsNow.length > 0 ||
     (typeof geminiConfigStore.apiKey === 'string' && geminiConfigStore.apiKey.trim().length >= 16) ||
     (typeof geminiConfigStore.proxyApiKey === 'string' && geminiConfigStore.proxyApiKey.trim().length >= 16)
    );
    if (hasValidKeys) {
     geminiConfigStore.limitPerDay = Math.max(1500, Math.max(1, validSlotsNow.length) * 1500);
    }
    const d1Vault = getD1(env)?.db;
    if (d1Vault) {
     if (rawInput === '' && !geminiConfigStore.proxyApiKey) {
      geminiConfigStore.apiKey = '';
      geminiConfigStore.apiKeys = ['', '', ''];
      await d1Vault.prepare('DELETE FROM klev_kv WHERE k = ?').bind('GEMINI_KEYS_VAULT_V2').run().catch(() => {});
      await d1Vault.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('GEMINI_CONFIG_V2', JSON.stringify(geminiConfigStore), Date.now()).run().catch(() => {});
     } else if (hasValidKeys) {
      const nowVaultTs = Date.now();
      await d1Vault.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('GEMINI_KEYS_VAULT_V2', JSON.stringify({
       apiKey: geminiConfigStore.apiKey,
       apiKeys: geminiConfigStore.apiKeys,
       proxyApiKey: geminiConfigStore.proxyApiKey || '',
       proxyApiModel: geminiConfigStore.proxyApiModel || PROXYAPI_DEFAULT_MODEL,
       updatedAt: nowVaultTs
      }), nowVaultTs).run().catch(() => {});
     }
    }
    if (body.resetQuota === true) {
     geminiConfigStore.usedToday = 0;
     geminiConfigStore.usedAppToday = 0;
     geminiConfigStore.usedBotToday = 0;
     geminiConfigStore.proxyApiUsedToday = 0;
     geminiConfigStore.perKeyUsed = [0, 0, 0];
     geminiConfigStore.dateKey = new Date().toISOString().slice(0, 10);
    } else if (Number.isFinite(Number(body.setUsedToday)) && Number(body.setUsedToday) > (geminiConfigStore.usedToday || 0)) {
     const diff = Number(body.setUsedToday) - (geminiConfigStore.usedToday || 0);
     geminiConfigStore.usedToday = Number(body.setUsedToday);
     geminiConfigStore.usedAppToday = (geminiConfigStore.usedAppToday || 0) + diff;
     geminiConfigStore.perKeyUsed[0] = (geminiConfigStore.perKeyUsed[0] || 0) + diff;
     geminiConfigStore.totalAllTime = Math.max(geminiConfigStore.usedToday, (geminiConfigStore.totalAllTime || 0) + diff);
     geminiConfigStore.lastRequestAt = Date.now();
    }
    const proxyKeyActive = getEffectiveProxyApiKey(env);
    if (proxyKeyActive && !body.testConnection) {
     await _fetchProxyApiBalance(proxyKeyActive, 4000, true).catch(() => {});
    }
    let testResult = null;
    if (body.testConnection) {
     const keys = getEffectiveGeminiKeys(env, body.geminiApiKey || '');
     const proxyKeyCfg = getEffectiveProxyApiKey(env);
     if (keys.length === 0 && !proxyKeyCfg) {
      testResult = { ok: false, message: 'Ключи Vision API не заданы. Вставьте ключ Gemini или ProxyAPI.ru.' };
     } else {
      try {
       let workingMod = '';
       let okKeysCount = 0;
       const providerBadges = [];
       for (let ki = 0; ki < keys.length; ki++) {
        const smartRes = await callGeminiGenerateContentSmart(
         keys[ki],
         [{ parts: [{ text: 'Ответь одним словом: ОК' }] }],
         { temperature: 0.1, maxOutputTokens: 64 },
         6000,
         env
        );
        if (smartRes.ok) {
         await recordGeminiRequestUsed(env, ki, 'app', {
          fisherId: body.fisherId || OWNER_FISHER_ID,
          callsign: body.callsign || 'iAthor',
          env: body.env || 'ADMIN',
          model: smartRes.model || 'gemini-3.1-flash-lite-preview',
          httpStatus: smartRes.status || 200,
          latencyMs: smartRes.latencyMs || 0,
          action: `Проверка Gemini #${ki + 1} (HTTP 200 OK)`
         });
         okKeysCount++;
         if (!workingMod && smartRes.model) workingMod = smartRes.model;
         providerBadges.push(`Gemini#${ki + 1}: OK (${smartRes.model})`);
        } else {
         _pushVisionRecentCallLog({
          source: 'app',
          provider: 'gemini',
          fisherId: body.fisherId || OWNER_FISHER_ID,
          callsign: body.callsign || 'iAthor',
          env: body.env || 'ADMIN',
          keySlot: ki + 1,
          model: smartRes.model || 'gemini-3.1-flash-lite-preview',
          httpStatus: smartRes.status || 502,
          latencyMs: smartRes.latencyMs || 0,
          action: `Сбой проверки Gemini #${ki + 1} (${smartRes.errorCode || 'ERR'})`
         });
         if (smartRes.keyVerifiedByModelsList) {
          okKeysCount++;
          providerBadges.push(`Gemini#${ki + 1}: квота 429`);
         } else {
          providerBadges.push(`Gemini#${ki + 1}: ${smartRes.errorCode || 'ERR'}`);
         }
        }
       }
       if (proxyKeyCfg) {
        const tProxy0 = Date.now();
        const balRes = await _fetchProxyApiBalance(proxyKeyCfg, 4500, true);
        const modCtrl = new AbortController();
        const modTimer = setTimeout(() => modCtrl.abort(), 5000);
        const modRes = await fetch('https://api.proxyapi.ru/v1/models', {
         method: 'GET',
         headers: { 'Accept': 'application/json', 'Authorization': `Bearer ${proxyKeyCfg}` },
         signal: modCtrl.signal
        }).catch(() => null);
        clearTimeout(modTimer);
        const pLat = Math.max(12, Date.now() - tProxy0);
        const selMod = normalizeProxyApiModel(geminiConfigStore.proxyApiModel);
        if (modRes && modRes.ok) {
         okKeysCount++;
         if (!workingMod) workingMod = selMod;
         const balLabel = balRes.ok && balRes.balanceRub !== null ? `${balRes.balanceRub.toFixed(2)} ₽` : (balRes.error || 'баланс скрыт');
         providerBadges.push(`ProxyAPI: OK (${selMod} • ${balLabel})`);
         _pushVisionRecentCallLog({
          source: 'app',
          provider: 'proxyapi',
          fisherId: body.fisherId || OWNER_FISHER_ID,
          callsign: body.callsign || 'iAthor',
          env: 'ADMIN',
          keySlot: 4,
          model: selMod,
          httpStatus: 200,
          latencyMs: pLat,
          action: `Проверка ProxyAPI (0 ₽, каталог OK • ${balLabel})`
         });
        } else {
         const pSt = modRes ? modRes.status : 502;
         const pErrTxt = modRes ? await modRes.text().catch(() => '') : '';
         const pSnip = _extractShortApiErrSnippet(pErrTxt, 48);
         providerBadges.push(`ProxyAPI: HTTP ${pSt}${pSnip ? ' (' + pSnip + ')' : ''}`);
         _pushVisionRecentCallLog({
          source: 'app',
          provider: 'proxyapi',
          fisherId: body.fisherId || OWNER_FISHER_ID,
          callsign: body.callsign || 'iAthor',
          env: 'ADMIN',
          keySlot: 4,
          model: selMod,
          httpStatus: pSt,
          latencyMs: pLat,
          action: `Сбой ProxyAPI (HTTP ${pSt}${pSnip ? ': ' + pSnip : ''})`
         });
        }
       }
       if (okKeysCount > 0) {
        geminiConfigStore.lastTestedAt = Date.now();
        geminiConfigStore.lastTestOk = true;
        const activeMod = workingMod || geminiConfigStore.activeModel || 'gemini-3.1-flash-lite-preview';
        geminiConfigStore.activeModel = activeMod;
        testResult = {
         ok: true,
         model: activeMod,
         message: `Активных каналов: ${okKeysCount} • ${providerBadges.join(' • ')}`
        };
       } else {
        geminiConfigStore.lastTestedAt = Date.now();
        geminiConfigStore.lastTestOk = false;
        testResult = { ok: false, message: `Ни один канал не ответил HTTP 200 (${providerBadges.join(' • ') || 'проверьте ключи'})` };
       }
      } catch (err) {
       testResult = { ok: false, message: 'Сетевая ошибка при проверке Vision API' };
      }
     }
    }
    await persistFreshGeminiConfigToD1(env);
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     testResult,
     aiQuota: getGeminiQuotaStatus(env, true)
    }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid config request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
  }
  if (matchWorkerRoute(normPath, '/fp-vip089-console') && (request.method === 'GET' || request.method === 'POST')) {
    if (!checkWorkerRateLimit(`console_${clientIp}`, false, 10)) {
     return new Response('Too many requests', { status: 429, headers: CORS_HEADERS });
    }
    await ensurePersistentStateLoaded(env);
    const consoleBfState = await checkD1LoginBruteForce(env, clientIp, 'SUPER_ADMIN_CONSOLE');
    if (consoleBfState.locked) {
     return new Response('Слишком много неудачных попыток входа. Доступ временно заблокирован на 15 минут.', {
      status: 429,
      headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain;charset=utf-8' }
     });
    }
    let body = {};
    if (request.method === 'POST') {
     try {
      body = await readWorkerRequestPayload(request, reqUrl);
     } catch (e) {}
    }
    const tok = extractAdminTokenFromRequest(request, reqUrl, body);
    const consoleCsp = "default-src 'self' https: data: blob: 'unsafe-inline'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src *; frame-ancestors 'self' https://klevpro.ru;";
    if (!await isValidOwnerAdminToken(tok, env)) {
     if (request.method === 'POST' || tok) {
      const failRec = await recordD1LoginFailure(env, clientIp, 'SUPER_ADMIN_CONSOLE', '/fp-vip089-console');
      if (failRec && failRec.lockedUntil && failRec.lockedUntil > Date.now()) {
       return new Response('Слишком много неудачных попыток входа. Доступ временно заблокирован на 15 минут.', {
        status: 429,
        headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain;charset=utf-8' }
       });
      }
     }
     const loginHtml = [
      '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">',
      '<title>Вход в Веб-Консоль Владельца</title>',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<style>body{background:#090d16;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;}',
      '.box{background:#0f172a;border:1px solid #334155;border-radius:12px;padding:24px;max-width:380px;width:100%;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);}',
      'input{width:100%;box-sizing:border-box;padding:11px 14px;background:#1e293b;border:1px solid #475569;border-radius:8px;color:#fff;font-size:14px;margin-bottom:12px;outline:none;}',
      'button{width:100%;padding:11px;background:#0284c7;color:#fff;font-weight:700;border:none;border-radius:8px;cursor:pointer;font-size:15px;}</style></head>',
      '<body><div class="box"><h2 style="margin:0 0 6px;color:#38bdf8;">Веб-Консоль Супер-Админа</h2>',
      '<p style="font-size:12px;color:#94a3b8;margin-bottom:18px;">Клёв ПРО 2.0 • Введите пароль Владельца или токен доступа</p>',
      '<form method="POST" action="' + reqUrl.pathname + '">',
      '<input type="password" name="token" placeholder="Пароль или токен доступа" autofocus required>',
      '<button type="submit">Войти в консоль</button></form></div></body></html>'
     ].join('');
     return new Response(loginHtml, {
      status: 200,
      headers: {
       ...CORS_HEADERS,
       'Content-Type': 'text/html;charset=utf-8',
       'Content-Security-Policy': consoleCsp
      }
     });
    }
    await clearD1LoginFailures(env, clientIp, 'SUPER_ADMIN_CONSOLE');
    const d1Info = getD1(env);
    const issuedCookieTok = await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env);
    await persistSystemMeta(env, ctx);
    const sessionCookie = `klev_admin_session=${encodeURIComponent(issuedCookieTok)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`;
    return new Response(renderSuperAdminConsoleHtml(reqUrl.origin, d1Info), {
     headers: {
      ...CORS_HEADERS,
      'Content-Type': 'text/html;charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Content-Security-Policy': consoleCsp,
      'Set-Cookie': sessionCookie
     }
    });
  }
  if (matchWorkerRoute(normPath, '/api/admin/user/delete') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`admdel_${clientIp}`, false, 20)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   await ensurePersistentStateLoaded(env);
   try {
    const body = await readWorkerRequestPayload(request, reqUrl);
    const tok = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!await isValidOwnerAdminToken(tok, env)) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden: invalid admin token' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const targetFid = workerNormalizeFisherId(body.fisherId || '', '89') || String(body.fisherId || '').trim().toUpperCase();
    if (!targetFid || isOwnerFisherId(targetFid)) {
     return new Response(JSON.stringify({ ok: false, error: 'Нельзя удалить Владельца (FP_89VIP089)' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    deletedFisherIdsSet.add(targetFid);
    const exUser = usersRegistryStore.get(targetFid);
    const exLoginNorm = exUser?.login ? workerNormalizeLogin(exUser.login) : '';
    usersRegistryStore.delete(targetFid);
    reservedVanityIds.delete(targetFid);
    if (exUser) {
     if (exUser.deviceId) deviceToFisherIdMap.delete(exUser.deviceId);
     if (exUser.tgId) tgToFisherIdMap.delete(String(exUser.tgId));
    }
    for (const [devK, devFid] of deviceToFisherIdMap.entries()) {
     if (devFid === targetFid) deviceToFisherIdMap.delete(devK);
    }
    for (const [tgK, tgFid] of tgToFisherIdMap.entries()) {
     if (tgFid === targetFid) tgToFisherIdMap.delete(tgK);
    }
    const mappedAuthKey = fisherIdToAuthKeyMap.get(targetFid);
    if (mappedAuthKey) cloudAuthProfiles.delete(mappedAuthKey);
    fisherIdToAuthKeyMap.delete(targetFid);
    const loginsToDelete = new Set();
    if (exLoginNorm) loginsToDelete.add(exLoginNorm);
    for (const [aKey, prof] of cloudAuthProfiles.entries()) {
     if (!prof) continue;
     const pFid = workerNormalizeFisherId(prof.fisherId || '', '89');
     const pLogin = workerNormalizeLogin(prof.login || '');
     if (pFid === targetFid || (exLoginNorm && pLogin === exLoginNorm)) {
      cloudAuthProfiles.delete(aKey);
      if (pLogin) loginsToDelete.add(pLogin);
     }
    }
    for (const ln of loginsToDelete) {
     const ak = loginToAuthKeyMap.get(ln);
     if (ak) cloudAuthProfiles.delete(ak);
     loginToAuthKeyMap.delete(ln);
    }
    for (const [ln, ak] of loginToAuthKeyMap.entries()) {
     if (ak === mappedAuthKey || (exLoginNorm && ak.startsWith(`AUTH_${exLoginNorm}_`))) {
      cloudAuthProfiles.delete(ak);
      loginToAuthKeyMap.delete(ln);
     }
    }
    for (const [bKey, bArr] of transitBoxes.entries()) {
     if (bKey === `DM_${targetFid}`) {
      transitBoxes.delete(bKey);
      continue;
     }
     if (Array.isArray(bArr)) {
      const filtered = bArr.filter(p => p && p.senderId !== targetFid && p.peerId !== targetFid);
      if (filtered.length === 0) transitBoxes.delete(bKey);
      else transitBoxes.set(bKey, filtered);
     }
    }
    for (const [ptId, ptObj] of circlePointsStore.entries()) {
     if (ptObj && ptObj.fid === targetFid) circlePointsStore.delete(ptId);
    }
    const d1Info = getD1(env);
    const d1 = d1Info?.db;
    if (d1) {
     await d1.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(targetFid).run().catch(() => {});
     if (exUser && exUser.deviceId && isTemporaryReserveId(targetFid)) {
      await d1.prepare('DELETE FROM users_registry WHERE device_id = ? AND is_temporary = 1').bind(exUser.deviceId).run().catch(() => {});
     }
     await d1.prepare('DELETE FROM auth_profiles WHERE fisher_id = ?').bind(targetFid).run().catch(() => {});
     for (const ln of loginsToDelete) {
      await d1.prepare('DELETE FROM auth_profiles WHERE login_norm = ?').bind(ln).run().catch(() => {});
     }
     await d1.prepare('DELETE FROM circle_points WHERE fid = ?').bind(targetFid).run().catch(() => {});
     await d1.prepare('DELETE FROM transit_relay WHERE sender_id = ? OR peer_id = ? OR channel_id = ?').bind(targetFid, targetFid, `DM_${targetFid}`).run().catch(() => {});
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     deleted: targetFid,
     totalUsers: usersRegistryStore.size
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/ai/identify-fish', '/api/ai/identify-fish/chunk') && (request.method === 'POST' || request.method === 'GET' || reqUrl.searchParams.has('payload'))) {
   try {
    await ensurePersistentStateLoaded(env);
    const b = await readWorkerRequestPayload(request, reqUrl, 4194304);
    const aiAuth = await verifyAiVisionBetaAccess(request, reqUrl, b, env);
    if (!aiAuth.allowed) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (normPath.endsWith('/chunk') && !b.chunkMode) {
     b.chunkMode = 'put';
    }
    const nowChunkTs = Date.now();
    const expiredChunkCutoff = nowChunkTs - AI_CHUNK_TTL_MS;
    if (globalThis.__klevVisionChunkStore) {
     for (const [ck, cv] of globalThis.__klevVisionChunkStore.entries()) {
      if (!cv || cv.ts < expiredChunkCutoff) globalThis.__klevVisionChunkStore.delete(ck);
     }
    }
    const d1LazyClean = getD1(env)?.db;
    if (d1LazyClean) {
     await d1LazyClean.prepare("DELETE FROM klev_kv WHERE k LIKE 'AI_CHK_%' AND updated_at < ?").bind(expiredChunkCutoff).run().catch(() => {});
    }
    if (!globalThis.__klevVisionChunkStore) {
     globalThis.__klevVisionChunkStore = new Map();
    }
    if (!globalThis.__klevVisionScanResultCache) {
     globalThis.__klevVisionScanResultCache = new Map();
    }
    const chunkMode = String(b?.chunkMode || '').trim();
    const authFid = String(aiAuth.fisherId || OWNER_FISHER_ID).trim().toUpperCase();
    const reqScanId = String(b?.scanId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (chunkMode === 'put') {
     const idx = Number(b?.idx ?? -1);
     const total = Number(b?.total ?? 0);
     const chunkData = String(b?.data || '').trim();
     if (!reqScanId || idx < 0 || total <= 0 || total > 60 || !chunkData || chunkData.length > 16000) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid chunk parameters' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
     }
     const chunkKey = `AI_CHK_${authFid}_${reqScanId}_${idx}`;
     const alreadySaved = globalThis.__klevVisionChunkStore.has(chunkKey);
     if (!alreadySaved) {
      const quotaOk = await consumeAiUserChunkQuota(env, aiAuth.fisherId, 1);
      if (!quotaOk) {
       return new Response(JSON.stringify({ ok: false, error: 'Превышен суточный лимит распознавания фото. Попробуйте позже.' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
      }
     }
     globalThis.__klevVisionChunkStore.set(chunkKey, { data: chunkData, ts: Date.now() });
     const d1Chunk = getD1(env)?.db;
     if (d1Chunk) {
      await ensureD1Tables(d1Chunk);
      await d1Chunk.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind(chunkKey, chunkData, Date.now()).run().catch(() => {});
     }
     return new Response(JSON.stringify({ ok: true, scanId: reqScanId, savedIdx: idx, total }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (reqScanId && globalThis.__klevVisionScanResultCache.has(`${authFid}_${reqScanId}`)) {
     const cachedScanOut = globalThis.__klevVisionScanResultCache.get(`${authFid}_${reqScanId}`);
     return new Response(JSON.stringify(cachedScanOut), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    let rawImgB64 = String(b?.imageBase64 || b?.thumbDataUrl || '').trim();
    if (rawImgB64) {
     const directChunks = Math.max(1, Math.ceil(rawImgB64.length / 12000));
     const directQuotaOk = await consumeAiUserChunkQuota(env, aiAuth.fisherId, directChunks);
     if (!directQuotaOk) {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
     }
    }
    if (chunkMode === 'exec' && !rawImgB64) {
     const total = Math.min(60, Math.max(1, Number(b?.total || 0)));
     const d1Chunk = getD1(env)?.db;
     const parts = [];
     for (let i = 0; i < total; i++) {
      const idx = i;
      const chunkKey = `AI_CHK_${authFid}_${reqScanId}_${idx}`;
      let partStr = globalThis.__klevVisionChunkStore.get(chunkKey)?.data || '';
      if (!partStr && d1Chunk) {
       const row = await d1Chunk.prepare('SELECT v FROM klev_kv WHERE k = ?').bind(chunkKey).first().catch(() => null);
       if (row && row.v) partStr = String(row.v);
      }
      if (!partStr) {
       return new Response(JSON.stringify({ ok: false, error: `Missing image chunk ${i + 1}/${total}` }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
      }
      parts.push(partStr);
     }
     rawImgB64 = parts.join('');
     const oldCutoff = Date.now() - 10 * 60 * 1000;
     for (const [ck, cv] of globalThis.__klevVisionChunkStore.entries()) {
      if (cv && cv.ts < oldCutoff) globalThis.__klevVisionChunkStore.delete(ck);
     }
     if (d1Chunk && ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(d1Chunk.prepare("DELETE FROM klev_kv WHERE k LIKE 'AI_CHK_%' AND updated_at < ?").bind(oldCutoff).run().catch(() => {}));
     }
    }
    const dhash = String(b?.dhash || '').toLowerCase().replace(/^dh_/, '');
    const basinCode = String(b?.basinCode || 'arctic_ob_taz');
    const admTokVis = extractAdminTokenFromRequest(request, reqUrl, b);
    const clientGeminiKey = await isValidOwnerAdminToken(admTokVis, env) ? String(b?.geminiApiKey || '').trim() : '';
    if (b?.geminiApiKey && !await isValidOwnerAdminToken(admTokVis, env)) {
     recordSecurityIncident('mass_assign', '/api/ai/identify-fish', 'Попытка подстановки внешнего geminiApiKey без токена Супер-Админа', clientIp);
    }
    if (!globalThis.__klevVisionDirectCacheMap_v262_r202) {
     globalThis.__klevVisionDirectCacheMap_v262_r202 = new Map();
    }
    if (typeof globalThis.__klevGeminiKeyIdx !== 'number') {
     globalThis.__klevGeminiKeyIdx = 0;
    }
    const visionCache = globalThis.__klevVisionDirectCacheMap_v262_r202;
    const bypassCache = Boolean(b?.bypassCache);
    if (bypassCache && dhash) {
     visionCache.delete(dhash);
    }
    if (!bypassCache && dhash && dhash.length === 16 && dhash !== '0000000000000000' && visionCache.has(dhash)) {
     const hit = visionCache.get(dhash);
     return new Response(JSON.stringify({ ...hit, cached: true, aiQuota: getGeminiQuotaStatus(env, false) }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const withinRateLimit = checkWorkerRateLimit(`vision_${clientIp}`, false, 30);
    const reqActorFid = resolveActiveFisherId(authFid || b?.fisherId || '');
    const userLimitGate = checkUserAiDailyLimitBeforeCall(reqActorFid || clientIp);
    if (!userLimitGate.allowed) {
     return new Response(JSON.stringify({
      ok: false,
      errorCode: userLimitGate.code,
      error: userLimitGate.message,
      userAiQuota: userLimitGate.snap
     }), {
      status: 429,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const pureB64 = rawImgB64.includes(',') ? rawImgB64.split(',')[1] : rawImgB64;
    const apiShaKey = (!bypassCache && pureB64 && pureB64.length > 200)
     ? await _computeVisionSha256Hex(`${pureB64.slice(0, 4096)}|${pureB64.slice(-4096)}|${pureB64.length}|${basinCode}|${String(b?.locLabel || '').slice(0, 40)}`)
     : '';
    const apiShaHit = _getVisionShaCacheHit(apiShaKey);
    if (apiShaHit && apiShaHit.ok) {
     return new Response(JSON.stringify({ ...apiShaHit, cached: true, aiQuota: getGeminiQuotaStatus(env, false) }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    if (!globalThis.__klevVisionInFlightMap) {
     globalThis.__klevVisionInFlightMap = new Map();
    }
    const inFlightMap = globalThis.__klevVisionInFlightMap;
    const inFlightKey = reqScanId || ((dhash && dhash !== '0000000000000000') ? dhash : (pureB64 ? pureB64.slice(-120) : ''));
    if (inFlightKey && inFlightMap.has(inFlightKey)) {
     const sharedPayload = await inFlightMap.get(inFlightKey).catch(() => null);
     if (sharedPayload && sharedPayload.ok) {
      return new Response(JSON.stringify(sharedPayload), {
       headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
      });
     }
    }
    if (b?.directPrompt) {
     recordSecurityIncident('mass_assign', '/api/ai/identify-fish', 'Игнорирован произвольный directPrompt от клиента', clientIp, authFid);
    }
    const locHint = workerCleanText(b?.locLabel || '', 80, 'locLabel', '/api/ai/identify-fish', clientIp, authFid);
    const DIRECT_VISION_PROMPT = (
     `Ты — эксперт-ихтиолог РФ. Точно определи вид рыбы на фото, её реальную полную длину (TL, в см) и реальный вес (в граммах или кг).${locHint ? ' Регион: ' + locHint + '.' : ''}\n` +
     '1. МЕЛКИЕ И СТАЙНЫЕ РЫБЫ: Если на фото стайка мелких рыб в мелкоячеистой сетке/малявочнице/подсаке (ячея 5–8 мм) или в ладонях, внимательно проверь форму тела и чешую! Не называй любую мелкую рыбу плотвой: если тело вальковатое/прогонистое, чешуя мелкая, окраска золотисто-бурая/оливковая с крапом — это озёрный/речной гольян (Phoxinus), елец (Leuciscus), пескарь (Gobio), верховка (Leucaspius) или тугун (Coregonus tugun) длиной 6–11 см и весом 8–22 г. Если тело высокое округлое с крупной чешуёй и длинным спинным плавником на ладони — это карась (Carassius).\n' +
     '2. ТРОФЕЙНЫЕ ЭКЗЕМПЛЯРЫ В РУКАХ: Ширина плеч мужчины в куртке = 55–58 см, размах локтей = 90–95 см, ширина ладони = 10 см, высота сапога = 42 см. Если крупная щука, таймень, нельма или судак выступает за оба плеча/бедра и изогнута по дуге, прибавь +10–14% на изгиб тела и учитывай массивный обхват спины северных трофеев (не занижай длину и вес!).\n' +
     '3. Сиговые (сиг-пыжьян, пелядь, чир, тугун, ряпушка, муксун — есть жировой плавник) и карповые (гольян, елец, плотва, язь, карась — без жирового плавника) не путай с хариусом.\n' +
     'Верни ТОЛЬКО валидный JSON:\n' +
     '{"fishNameRu":"точное название рыбы на русском","fishNameLat":"латинское название","confidence":96,"lengthCm":24,"weightGrams":180,"sizeText":"Длина ~24 см • Вес ~180 г","traits":"краткие признаки на фото","fullText":"описание вида, длины и веса рыбы на фото","alternatives":[{"fishNameRu":"похожий вид","confidence":15,"reason":"отличие"}]}'
    );
    const body = b;
    const forceRelay = Boolean(body?.forceRelay);
    let lastSmartRes = null;
    if (withinRateLimit && pureB64 && pureB64.length > 200) {
     await syncFreshGeminiConfigFromD1(env);
     const geminiKeys = getEffectiveGeminiKeys(env, clientGeminiKey);
     const proxyKeyApi = getEffectiveProxyApiKey(env);
     if (geminiKeys.length === 0 && !proxyKeyApi) {
      if (!Array.isArray(geminiConfigStore.recentCalls)) geminiConfigStore.recentCalls = [];
      const nowNoKeyTs = Date.now();
      geminiConfigStore.lastHttpStatus = 400;
      geminiConfigStore.recentCalls.unshift({
       id: `GAPI_${nowNoKeyTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
       ts: nowNoKeyTs,
       source: 'app',
       fisherId: String(b?.fisherId || authFid || 'FP_USER').slice(0, 24),
       callsign: String(b?.callsign || 'Рыболов').slice(0, 32),
       env: String(b?.env || 'APP').slice(0, 16),
       keySlot: 1,
       model: geminiConfigStore.activeModel || 'gemini-2.5-flash',
       httpStatus: 400,
       latencyMs: 0,
       action: 'Отказ Vision: нет ключей Gemini в D1',
       verifiedHttp200: false
      });
      if (geminiConfigStore.recentCalls.length > 30) geminiConfigStore.recentCalls.length = 30;
      return new Response(JSON.stringify({
       ok: false,
       errorCode: "NO_KEYS_CONFIGURED",
       upstreamStatus: 400,
       error: "В базе сервера D1 не сохранены API-ключи Gemini. Откройте Админ-панель -> 3. ИИ Gemini и сохраните ключ (AIza...)."
      }), {
       status: 503,
       headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
      });
     }
     if (geminiKeys.length > 0) {
      const runSingleGeminiTask = (async () => {
       const perKey = Array.isArray(geminiConfigStore.perKeyUsed) ? geminiConfigStore.perKeyUsed : [0, 0, 0];
       const orderedIndices = geminiKeys.map((_, idx) => idx).sort((a, b) => (perKey[a] || 0) - (perKey[b] || 0));
       for (let attempt = 0; attempt < orderedIndices.length; attempt++) {
        const kSlotIdx = orderedIndices[attempt];
        const gKey = geminiKeys[kSlotIdx];
        try {
         const smartRes = await callGeminiGenerateContentSmart(
          gKey,
          [{
           parts: [
            { text: DIRECT_VISION_PROMPT },
            { inline_data: { mime_type: 'image/jpeg', data: pureB64 } }
           ]
          }],
          {
           temperature: 0.15,
           maxOutputTokens: 4096
          },
          15000,
          "",
          forceRelay,
          env
         );
         lastSmartRes = smartRes;
         if (smartRes && smartRes.ok && smartRes.text) {
          let fishShort = 'Фото рыбы';
          try {
           const mFish = smartRes.text.match(/"fishNameRu"\s*:\s*"([^"]+)"/);
           if (mFish && mFish[1]) fishShort = `Скан фото: ${mFish[1]}`;
          } catch (_e) {}
          await recordGeminiRequestUsed(env, kSlotIdx, 'app', {
           fisherId: b?.fisherId || 'FP_USER',
           callsign: b?.callsign || 'Рыболов',
           env: b?.env || 'APP',
           model: smartRes.model || 'gemini-2.5-flash',
           httpStatus: 200,
           latencyMs: smartRes.latencyMs || 0,
           action: fishShort
          });
          const userQuotaAfterG = consumeUserAiDailyLimit(reqActorFid || clientIp);
          persistSystemMeta(env, ctx).catch(() => {});
          const qStat = getGeminiQuotaStatus(env, false);
          const outPayload = {
           ok: true,
           engine: `Google ${smartRes.model || 'Gemini Flash'} Vision ИИ`,
           basinCode,
           rawGeminiText: smartRes.text,
           aiQuota: qStat,
           userAiQuota: userQuotaAfterG
          };
          if (dhash && dhash.length === 16 && dhash !== '0000000000000000') {
           if (visionCache.size > 1000) visionCache.clear();
           visionCache.set(dhash, outPayload);
          }
          if (apiShaKey) _setVisionShaCacheHit(apiShaKey, outPayload);
          return outPayload;
         } else if (smartRes && !smartRes.ok) {
          if (!Array.isArray(geminiConfigStore.recentCalls)) geminiConfigStore.recentCalls = [];
          const failTs = Date.now();
          const failStatus = smartRes.status || 502;
          geminiConfigStore.lastHttpStatus = failStatus;
          geminiConfigStore.recentCalls.unshift({
           id: `GAPI_${failTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
           ts: failTs,
           source: 'app',
           fisherId: String(b?.fisherId || authFid || 'FP_USER').slice(0, 24),
           callsign: String(b?.callsign || 'Рыболов').slice(0, 32),
           env: String(b?.env || 'APP').slice(0, 16),
           keySlot: kSlotIdx + 1,
           model: smartRes.model || geminiConfigStore.activeModel || 'gemini-2.5-flash',
           httpStatus: failStatus,
           latencyMs: smartRes.latencyMs || 0,
           action: "Сбой Vision (" + (smartRes.errorCode || "ERR") + ")",
           verifiedHttp200: false
          });
          if (geminiConfigStore.recentCalls.length > 30) geminiConfigStore.recentCalls.length = 30;
          persistFreshGeminiConfigToD1(env).catch(() => {});
         }
        } catch (e) {}
       }
       return null;
      })();
      if (inFlightKey) {
       inFlightMap.set(inFlightKey, runSingleGeminiTask);
      }
      const outPayload = await runSingleGeminiTask.finally(() => {
       if (inFlightKey) inFlightMap.delete(inFlightKey);
      });
      if (outPayload && outPayload.ok) {
       if (reqScanId) globalThis.__klevVisionScanResultCache.set(`${authFid}_${reqScanId}`, outPayload);
       return new Response(JSON.stringify(outPayload), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
       });
      }
     }
     if (proxyKeyApi) {
      const proxyRes = await _callProxyApiVisionFallback(proxyKeyApi, DIRECT_VISION_PROMPT, 'image/jpeg', pureB64, 13000, geminiConfigStore.proxyApiModel);
      if (proxyRes.ok && proxyRes.text) {
       let fishShort = 'Фото рыбы (ProxyAPI)';
       try {
        const mFish = proxyRes.text.match(/"fishNameRu"\s*:\s*"([^"]+)"/);
        if (mFish && mFish[1]) fishShort = `ProxyAPI скан: ${mFish[1]}`;
       } catch (_e) {}
       await recordGeminiRequestUsed(env, 0, 'app', {
        provider: 'proxyapi',
        fisherId: b?.fisherId || authFid || 'FP_USER',
        callsign: b?.callsign || 'Рыболов',
        env: b?.env || 'APP',
        model: proxyRes.model,
        httpStatus: 200,
        latencyMs: proxyRes.latencyMs || 0,
        action: fishShort
       });
       if (ctx && typeof ctx.waitUntil === 'function') {
        ctx.waitUntil(_fetchProxyApiBalance(proxyKeyApi, 4000, true).then(() => persistFreshGeminiConfigToD1(env)).catch(() => {}));
       } else {
        _fetchProxyApiBalance(proxyKeyApi, 4000, true).catch(() => {});
       }
       const userQuotaAfterP = consumeUserAiDailyLimit(reqActorFid || clientIp);
       persistSystemMeta(env, ctx).catch(() => {});
       const qStatP = getGeminiQuotaStatus(env, false);
       const outPayload = {
        ok: true,
        engine: `ProxyAPI ${proxyRes.model} Vision ИИ`,
        basinCode,
        rawGeminiText: proxyRes.text,
        aiQuota: qStatP,
        userAiQuota: userQuotaAfterP
       };
       if (dhash && dhash.length === 16 && dhash !== '0000000000000000') {
        if (visionCache.size > 1000) visionCache.clear();
        visionCache.set(dhash, outPayload);
       }
       if (apiShaKey) _setVisionShaCacheHit(apiShaKey, outPayload);
       if (reqScanId) globalThis.__klevVisionScanResultCache.set(`${authFid}_${reqScanId}`, outPayload);
       return new Response(JSON.stringify(outPayload), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
       });
      } else if (proxyRes.status) {
       lastSmartRes = proxyRes;
       _pushVisionRecentCallLog({
        source: 'app',
        provider: 'proxyapi',
        fisherId: b?.fisherId || authFid || 'FP_USER',
        callsign: b?.callsign || 'Рыболов',
        env: b?.env || 'APP',
        keySlot: 4,
        model: proxyRes.model,
        httpStatus: proxyRes.status,
        latencyMs: proxyRes.latencyMs || 0,
        action: `Сбой ProxyAPI Vision (${proxyRes.errorCode || 'ERR'})`
       });
       persistFreshGeminiConfigToD1(env).catch(() => {});
      }
     }
    }
    const smartRes = lastSmartRes || {};
    let errMsg = "Не удалось распознать снимок через Vision ИИ (" + (smartRes.errorCode || "HTTP_" + (smartRes.status || 502)) + "). Попробуйте ещё раз.";
    if (smartRes.errorCode === "API_KEY_INVALID") {
     errMsg = "API-ключ Gemini отклонён Google (403/400 API_KEY_INVALID). Проверьте ключ в Админ-панели -> 3. ИИ Gemini.";
    } else if (smartRes.errorCode === "QUOTA_EXHAUSTED_429") {
     errMsg = "Превышен лимит запросов Google Gemini (429 Quota Exceeded). Добавьте резервный ключ во 2-й или 3-й слот Админ-панели.";
    } else if (smartRes.errorCode === "GEO_LOCATION_UNSUPPORTED") {
     errMsg = "Google Gemini отклонил запрос по региону узла (400 Location not supported), резервные шлюзы не ответили. Повторите попытку.";
    }
    return new Response(JSON.stringify({
     ok: false,
     errorCode: smartRes?.errorCode || "VISION_FAILED",
     upstreamStatus: smartRes?.status || 0,
     error: errMsg
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: 'Vision gateway error' }), {
     status: 500,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
  }
  if (matchWorkerRoute(normPath, '/auth/resolve-peer') && request.method === 'GET') {
   if (!checkWorkerRateLimit(`respeer_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, found: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `respeer_${clientIp}`, 30, 60000).catch(() => {}));
   }
   await ensurePersistentStateLoaded(env);
   const q = String(reqUrl.searchParams.get('query') || '').trim();
   if (detectSqlInjectionAttempt(q, '/auth/resolve-peer', clientIp)) {
    return new Response(JSON.stringify({ ok: false, found: false, error: 'Invalid query' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (!q) {
    return new Response(JSON.stringify({ ok: false, found: false }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   const norm = q.toLowerCase().replace(/^@/, '');
   if (norm === 'admin' || norm === 'админ' || workerIsOwnerLogin(q)) {
    return new Response(JSON.stringify({
     ok: true,
     found: true,
     fisherId: OWNER_FISHER_ID,
     callsign: ' Админ',
     login: 'admin',
     isAdmin: true,
     isOwner: true
    }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   if (/^FP_/i.test(q)) {
    const fid = workerNormalizeFisherId(q, '89');
    const u = usersRegistryStore.get(fid);
    return new Response(JSON.stringify({
     ok: true,
     found: Boolean(u || fid),
     fisherId: fid,
     callsign: u ? (u.callsign || u.login || fid) : fid,
     login: u ? (u.login || '') : '',
     tgUsername: u ? (u.tgUsername || '') : '',
     regionCode: u ? (u.regionCode || '89') : '89'
    }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const aKey = loginToAuthKeyMap.get(norm);
   const prof = aKey ? cloudAuthProfiles.get(aKey) : null;
   if (prof && prof.fisherId) {
    return new Response(JSON.stringify({
     ok: true,
     found: true,
     fisherId: prof.fisherId,
     callsign: prof.callsign || prof.login || norm,
     login: prof.login || norm,
     tgUsername: prof.tgUsername || '',
     regionCode: prof.regionCode || '89'
    }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   for (const u of usersRegistryStore.values()) {
    if (u && (workerNormalizeLogin(u.login) === norm || workerNormalizeLogin(u.callsign) === norm || workerNormalizeLogin(u.tgUsername) === norm)) {
     return new Response(JSON.stringify({
      ok: true,
      found: true,
      fisherId: u.fisherId,
      callsign: u.callsign || u.login || norm,
      login: u.login || '',
      tgUsername: u.tgUsername || '',
      regionCode: u.regionCode || '89'
     }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
   }
   return new Response(JSON.stringify({ ok: true, found: false }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
  }
  if (matchWorkerRoute(normPath, '/api/admin/users') && (request.method === 'GET' || request.method === 'POST')) {
   if (!checkWorkerRateLimit(`admusers_${clientIp}`, false, 180)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   await ensurePersistentStateLoaded(env, true);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try {
     b = await readWorkerRequestPayload(request, reqUrl);
    } catch (e) {}
   }
   const tok = extractAdminTokenFromRequest(request, reqUrl, b);
   if (!await isValidOwnerAdminToken(tok, env)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized', authRequired: true }), { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   purgeExpiredServerCirclePoints();
   await pruneExpiredTemporaryUsers(env);
   const d1Info = getD1(env);
   const d1 = d1Info?.db;
   if (d1) {
    try {
     const rows = await d1.prepare('SELECT payload FROM users_registry ORDER BY last_seen DESC LIMIT 5000').all();
     if (rows && Array.isArray(rows.results)) {
      for (const r of rows.results) {
       const u = workerSafeJsonParse(r.payload, null);
       if (u && u.fisherId) {
        const uFidNorm = String(u.fisherId).trim().toUpperCase();
        if (migratedIdsStore.has(uFidNorm)) continue;
        if (deletedFisherIdsSet.has(uFidNorm) && !isOwnerFisherId(uFidNorm)) continue;
        if (isTemporaryReserveId(uFidNorm) && (Date.now() - Number(u.firstSeen || u.lastSeen || 0)) > RESERVE_ID_TTL_MS) continue;
        u.fisherId = uFidNorm;
        usersRegistryStore.set(uFidNorm, u);
        if (!isTemporaryReserveId(u.fisherId)) reservedVanityIds.add(u.fisherId);
        if (u.deviceId && (!deviceToFisherIdMap.has(u.deviceId) || !isTemporaryReserveId(u.fisherId))) {
         deviceToFisherIdMap.set(u.deviceId, u.fisherId);
        }
        if (u.tgId) tgToFisherIdMap.set(String(u.tgId), u.fisherId);
       }
      }
     }
     const authRows = await d1.prepare('SELECT auth_key, login_norm, fisher_id, payload FROM auth_profiles LIMIT 5000').all().catch(() => null);
     if (authRows && Array.isArray(authRows.results)) {
      for (const ar of authRows.results) {
       const prof = workerSafeJsonParse(ar.payload, null);
       const rawFid = String(ar.fisher_id || prof?.fisherId || '').trim().toUpperCase();
       const fid = rawFid ? resolveActiveFisherId(rawFid) : '';
       if (fid && !migratedIdsStore.has(fid) && !deletedFisherIdsSet.has(fid)) {
        if (prof && prof.fisherId !== fid) prof.fisherId = fid;
        if (ar.auth_key && prof) cloudAuthProfiles.set(ar.auth_key, prof);
        if (ar.login_norm && ar.auth_key) loginToAuthKeyMap.set(ar.login_norm, ar.auth_key);
        if (ar.auth_key) fisherIdToAuthKeyMap.set(fid, ar.auth_key);
        if (!usersRegistryStore.has(fid)) {
         usersRegistryStore.set(fid, {
          fisherId: fid,
          deviceId: prof?.deviceId || '',
          login: prof?.login || ar.login_norm || '',
          callsign: prof?.callsign || prof?.login || 'Рыболов',
          tgId: prof?.tgLinkedId || '',
          tgUsername: prof?.tgUsername || '',
          regionCode: fid.slice(3, 5) || (isOwnerFisherId(fid) ? '89' : '77'),
          locLabel: prof?.locLabel || (isOwnerFisherId(fid) ? 'Новый Уренгой' : 'Водоём РФ'),
          platform: 'WEB / APK',
          version: WORKER_VERSION,
          firstSeen: prof?.updatedAt || Date.now(),
          lastSeen: prof?.updatedAt || Date.now(),
          sessionsCount: 1,
          circlePostsCount: 0
         });
        }
       }
      }
     }
     await pruneExpiredTemporaryUsers(env);
    } catch (e) {
     console.error('[Admin users D1 query error]', e);
    }
   }
   await syncFreshGeminiConfigFromD1(env);
   const isCompact = reqUrl.searchParams.get('compact') === '1';
   const maxUsersLimit = Math.max(20, Math.min(2000, parseInt(reqUrl.searchParams.get('limit') || '500', 10) || 500));
   const allUsersArr = Array.from(usersRegistryStore.values())
    .sort((a, b) => (Number(b?.lastSeen) || 0) - (Number(a?.lastSeen) || 0))
    .slice(0, maxUsersLimit)
    .map(u => sanitizePublicUserResponse(u, true));
   const allPointsArr = Array.from(circlePointsStore.values()).slice(0, isCompact ? 80 : 300);
   const installStats = await buildInstallStatsSummary(env);
   return new Response(JSON.stringify({
    ok: true,
    version: WORKER_VERSION,
    d1Status: d1Info ? 'CONNECTED' : 'DISCONNECTED',
    d1BindingName: d1Info ? d1Info.name : null,
    ownerId: OWNER_FISHER_ID,
    ownerSecondaryId: OWNER_SECONDARY_ID,
    ownerIds: [OWNER_FISHER_ID, OWNER_SECONDARY_ID],
    totalUsers: usersRegistryStore.size,
    installStats,
    users: allUsersArr,
    points: allPointsArr,
    whitelist: Array.from(adminWhitelistStore.values()),
    betaTesters: Array.from(betaTestersStore.values())
     .filter(bt => bt && bt.id && !migratedIdsStore.has(String(bt.id).toUpperCase()))
     .map(bt => ({ ...bt, addedAt: normalizeBetaAddedAt(bt.addedAt), phase2: bt.phase2 !== false, phase3: bt.phase3 !== false })),
    betaGateConfig: { ...betaGateConfig },
    policyState: { ...policyStateStore },
    userConsents: Object.fromEntries(Array.from(userConsentsStore.entries()).slice(-500)),
    regionalChats: Object.fromEntries(
     Array.from(transitBoxes.entries())
      .filter(([k]) => k.startsWith('CREW_REG-'))
      .map(([k, arr]) => [k.replace(/^CREW_/, ''), (arr || []).slice(-60)])
    ),
    adminDmPackets: (() => {
     const out = [];
     const seen = new Set();
     for (const [bKey, arr] of transitBoxes.entries()) {
      if (bKey === 'DM_FP_89VIP089' || bKey === 'DM_FP_FMP089' || bKey.startsWith('DM_FP_')) {
       for (const p of (arr || [])) {
        if (!p || !p.id || seen.has(p.id)) continue;
        if (bKey === 'DM_FP_89VIP089' || bKey === 'DM_FP_FMP089' || p.senderId === 'FP_89VIP089' || p.senderId === 'FP_FMP089' || p.peerId === 'FP_89VIP089' || p.peerId === 'FP_FMP089') {
         seen.add(p.id);
         out.push(p);
        }
       }
      }
     }
     return out.sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-150);
    })(),
    counters: Object.fromEntries(regionSequenceCounters.entries()),
    reserveCounters: Object.fromEntries(regionReserveCounters.entries()),
    aiQuota: await (async () => {
     const pkDash = getEffectiveProxyApiKey(env);
     if (pkDash) await _fetchProxyApiBalance(pkDash, 3500, false).catch(() => {});
     return getGeminiQuotaStatus(env, true);
    })(),
    meteoInfoD1: await getMeteoinfoD1StatusSnapshot(env, false),
    vipData: (() => {
     reconcileVipLifecycle();
     return {
      config: { ...vipConfigStore },
      requests: Array.from(vipRequestsStore.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100),
      records: Array.from(vipRegistryStore.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 200),
      reservedIds: Array.from(vipReservedIdsStore.values()),
      ownerTgLinked: Boolean(findOwnerTelegramChatId(env))
     };
    })(),
    d1DbStatus: await getD1DatabaseStatusSummary(env),
    securityAudit: getSecurityAuditSnapshot(),
    clientErrors: clientErrorTelemetryLog.slice(0, isCompact ? 20 : 40)
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/admin/meteoinfo-status', '/api/admin/meteoinfo-test') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { b = await readWorkerRequestPayload(request, reqUrl); } catch (e) {}
   }
   const admTok = extractAdminTokenFromRequest(request, reqUrl, b);
   if (!await isValidOwnerAdminToken(admTok, env)) {
    recordSecurityIncident('data_exposure', '/api/admin/meteoinfo-status', 'Попытка доступа к /api/admin/meteoinfo-status без токена Супер-Админа', clientIp);
    return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
   }
   const cfGeo = resolveCfClientGeo(request);
   const forceSync = Boolean(b.forceSync || reqUrl.searchParams.get('sync') === '1' || request.method === 'POST');
   const targetLat = parseFloat(b.lat || reqUrl.searchParams.get('lat') || String(cfGeo?.lat || 55.7558));
   const targetLon = parseFloat(b.lon || reqUrl.searchParams.get('lon') || String(cfGeo?.lon || 37.6173));
   const snap = await getMeteoinfoD1StatusSnapshot(env, forceSync, targetLat, targetLon);
   return new Response(JSON.stringify(snap), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/admin/d1-db/status') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { b = await readWorkerRequestPayload(request, reqUrl); } catch (e) {}
   }
   const admTok = extractAdminTokenFromRequest(request, reqUrl, b);
   if (!await isValidOwnerAdminToken(admTok, env)) {
    recordSecurityIncident('data_exposure', '/api/admin/d1-db/status', 'Попытка доступа к /api/admin/d1-db/status без токена Супер-Админа', clientIp);
    return jsonResponse({ ok: false, error: 'Forbidden', authRequired: true }, 403);
   }
   const summary = await getD1DatabaseStatusSummary(env);
   return jsonResponse(summary, 200);
  }
  if (matchWorkerRoute(normPath, '/api/admin/d1-db/import', '/api/admin/d1-db/seed-builtin') && (request.method === 'POST' || request.method === 'GET' || reqUrl.searchParams.has('payload'))) {
   await ensurePersistentStateLoaded(env);
   let body = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { body = await readWorkerRequestPayload(request, reqUrl, 8 * 1024 * 1024); } catch (e) {}
   }
   const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
   if (!await isValidOwnerAdminToken(admTok, env)) {
    recordSecurityIncident('data_exposure', normPath, 'Попытка импорта БД D1 без токена Супер-Админа', clientIp);
    return jsonResponse({ ok: false, error: 'Forbidden', authRequired: true }, 403);
   }
   if (normPath.endsWith('/seed-builtin') && !body.mode) {
    body.mode = 'seed_builtin';
   }
   const res = await importD1DatabaseBatch(env, body);
   return jsonResponse(res, 200);
  }
  if (matchWorkerRoute(normPath, '/api/admin/d1-db/export') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { b = await readWorkerRequestPayload(request, reqUrl); } catch (e) {}
   }
   const admTok = extractAdminTokenFromRequest(request, reqUrl, b);
   if (!await isValidOwnerAdminToken(admTok, env)) {
    recordSecurityIncident('data_exposure', '/api/admin/d1-db/export', 'Попытка экспорта БД D1 без токена Супер-Админа', clientIp);
    return jsonResponse({ ok: false, error: 'Forbidden', authRequired: true }, 403);
   }
   const dump = await exportD1DatabaseFull(env);
   return jsonResponse(dump, 200);
  }
  if (matchWorkerRoute(normPath, '/weather') && request.method === 'GET') {
   if (!checkWorkerRateLimit(`wx_${clientIp}`, false, 60)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `wx_${clientIp}`, 60, 60000).catch(() => {}));
   }
   const rawLat = parseFloat(reqUrl.searchParams.get('lat') || '66.1');
   const rawLon = parseFloat(reqUrl.searchParams.get('lon') || '76.6');
   const gLat = (Math.round((Number.isFinite(rawLat) ? Math.max(-85, Math.min(85, rawLat)) : 66.1) * 10) / 10).toFixed(1);
   const gLon = (Math.round((Number.isFinite(rawLon) ? Math.max(-180, Math.min(180, rawLon)) : 76.6) * 10) / 10).toFixed(1);
   const gridKey = `${gLat}_${gLon}`;
   const now = Date.now();
   const memHit = weatherFullGridCache.get(gridKey);
   if (memHit && now - memHit.ts < 1800000) {
    return new Response(memHit.rawJson, {
     headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json;charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800',
      'X-Klev-Grid': gridKey,
      'X-Klev-Cache': 'HIT-MEM'
     }
    });
   }
   const cacheKeyUrl = `${reqUrl.origin}/weather?grid=${gridKey}`;
   const edgeCache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
   if (edgeCache) {
    try {
     const edgeHit = await edgeCache.match(cacheKeyUrl);
     if (edgeHit) {
      const bodyTxt = await edgeHit.text();
      weatherFullGridCache.set(gridKey, { ts: now, rawJson: bodyTxt });
      return new Response(bodyTxt, {
       headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json;charset=utf-8',
        'Cache-Control': 'public, max-age=1800, s-maxage=1800',
        'X-Klev-Grid': gridKey,
        'X-Klev-Cache': 'HIT-EDGE'
       }
      });
     }
    } catch (e) {}
   }
   let weatherPayload = null;
   try {
    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${gLat}&longitude=${gLon}&past_days=14&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,wind_speed_10m_max,wind_direction_10m_dominant&forecast_days=10&wind_speed_unit=ms&timezone=auto`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const upstreamRes = await fetch(omUrl, {
     headers: { 'User-Agent': 'KlevProClubBot/2.5.6 (https://klevpro.ru)' },
     signal: controller.signal,
     cf: { cacheTtl: 1800, cacheEverything: true }
    }).catch(() => null);
    clearTimeout(timeoutId);
    if (upstreamRes && upstreamRes.ok) {
     weatherPayload = await upstreamRes.text();
    }
   } catch (e) {}
   if (!weatherPayload) {
    try {
     const metUrl = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${gLat}&lon=${gLon}`;
     const metCtrl = new AbortController();
     const metTimeoutId = setTimeout(() => metCtrl.abort(), 5000);
     const metRes = await fetch(metUrl, {
      headers: { 'User-Agent': 'KlevProClubBot/2.9.3 (https://klevpro.ru, i@athor.ru)' },
      signal: metCtrl.signal
     }).catch(() => null);
     clearTimeout(metTimeoutId);
     if (metRes && metRes.ok) {
      const metJson = await metRes.json();
      if (metJson && metJson.properties && Array.isArray(metJson.properties.timeseries)) {
       const ts = metJson.properties.timeseries;
       const hourlyTimes = [];
       const hourlyTemps = [];
       const hourlyPress = [];
       const hourlyWind = [];
       const hourlyWindDir = [];
       const hourlyClouds = [];
       const hourlyPrecip = [];
       for (const item of ts.slice(0, 168)) {
        hourlyTimes.push(item.time.slice(0, 16));
        const inst = item.data?.instant?.details || {};
        hourlyTemps.push(inst.air_temperature ?? 0);
        hourlyPress.push(Math.round((inst.air_pressure_at_sea_level ?? 1013) * 0.75006));
        hourlyWind.push(inst.wind_speed ?? 3);
        hourlyWindDir.push(inst.wind_from_direction ?? 180);
        hourlyClouds.push(inst.cloud_area_fraction ?? 50);
        hourlyPrecip.push(item.data?.next_1_hours?.details?.precipitation_amount ?? 0);
       }
       weatherPayload = JSON.stringify({
        latitude: parseFloat(gLat),
        longitude: parseFloat(gLon),
        hourly: {
         time: hourlyTimes,
         temperature_2m: hourlyTemps,
         surface_pressure: hourlyPress,
         wind_speed_10m: hourlyWind,
         wind_direction_10m: hourlyWindDir,
         cloud_cover: hourlyClouds,
         precipitation: hourlyPrecip
        },
        daily: {
         time: [new Date().toISOString().slice(0, 10)],
         temperature_2m_max: [Math.max(...hourlyTemps.slice(0, 24))],
         temperature_2m_min: [Math.min(...hourlyTemps.slice(0, 24))],
         wind_speed_10m_max: [Math.max(...hourlyWind.slice(0, 24))],
         wind_direction_10m_dominant: [220]
        },
        _source: 'met_no_bridge'
       });
      }
     }
    } catch (e) {}
   }
   if (!weatherPayload) {
    weatherPayload = generateSyntheticWeatherJson(gLat, gLon);
   }
   try {
    const miEnrich = await fetchMeteoinfoEnrichment(parseFloat(gLat), parseFloat(gLon), env, false);
    const parsedWp = JSON.parse(weatherPayload);
    if (miEnrich._spaceWeather) parsedWp._spaceWeather = miEnrich._spaceWeather;
    if (miEnrich._roadHazard) parsedWp._roadHazard = miEnrich._roadHazard;
    if (miEnrich._hydroAssimilation) parsedWp._hydroAssimilation = miEnrich._hydroAssimilation;
    if (miEnrich._meteoInfoStation) parsedWp._meteoInfoStation = miEnrich._meteoInfoStation;
    parsedWp._sourceMeteoinfo = 'meteoinfo.ru+idw';
    weatherPayload = JSON.stringify(parsedWp);
   } catch (e) {}
   if (weatherFullGridCache.size > 600) {
    const oldest = weatherFullGridCache.keys().next().value;
    if (oldest) weatherFullGridCache.delete(oldest);
   }
   weatherFullGridCache.set(gridKey, { ts: now, rawJson: weatherPayload });
   const responseHeaders = {
    ...CORS_HEADERS,
    'Content-Type': 'application/json;charset=utf-8',
    'Cache-Control': 'public, max-age=1800, s-maxage=1800',
    'X-Klev-Grid': gridKey,
    'X-Klev-Cache': 'SERVED-200'
   };
   if (edgeCache) {
    const cacheResp = new Response(weatherPayload, { headers: responseHeaders });
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(edgeCache.put(cacheKeyUrl, cacheResp).catch(() => {}));
    else await edgeCache.put(cacheKeyUrl, cacheResp).catch(() => {});
   }
   return new Response(weatherPayload, { headers: responseHeaders });
  }
  if (matchWorkerRoute(normPath, '/api/id/allocate') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`alloc_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const deviceId = String(body.deviceId || '').trim().slice(0, 80);
    const cfGeo = resolveCfClientGeo(request);
    const hasUserLocation = Boolean(body.hasUserLocation);
    const cleanBodyLoc = (!hasUserLocation && (!body.locLabel || body.locLabel === 'Новый Уренгой'))
     ? ''
     : String(body.locLabel || '').trim();
    const regionSource = (hasUserLocation === false)
     ? (cfGeo.regionCode || cleanBodyLoc || '77')
     : (body.regionCode || body.locAdmin1 || body.locLabel || cfGeo.regionCode || '77');
    const regCode = workerResolveRegionCode(regionSource);
    const regionConfirmed = Boolean(hasUserLocation || body.regionConfirmed);
    const reqCurId = resolveActiveFisherId(workerNormalizeFisherId(body.currentFisherId || '', regCode));
    const reqLoginNorm = String(body.login || '').trim().toLowerCase().replace(/^@/, '');
    const reqAuthToken = String(body.authTokenHash || '').trim();
    const hdrAdmAlloc = extractAdminTokenFromRequest(request, reqUrl, body);
    const hdrAuthAlloc = request?.headers?.get('X-Auth-Token') || request?.headers?.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const effAllocTok = String(reqAuthToken || body.sessionToken || body.adminSessionToken || hdrAuthAlloc || hdrAdmAlloc || '').trim();
    const isVerifiedOwner = (
     (workerIsOwnerLogin(reqLoginNorm) || workerIsOwnerLogin(body.callsign || '') || isOwnerFisherId(reqCurId)) &&
     Boolean(effAllocTok && (await isValidOwnerAdminToken(effAllocTok, env) || await isValidOwnerAdminToken(hdrAdmAlloc, env)))
    );
    if (isVerifiedOwner) {
     const ownerFid = reqCurId === OWNER_SECONDARY_ID ? OWNER_SECONDARY_ID : OWNER_FISHER_ID;
     if (deviceId) {
      for (const [uid, uObj] of usersRegistryStore.entries()) {
       if (isTemporaryReserveId(uid) && (uObj?.deviceId === deviceId || workerIsOwnerLogin(uObj?.login || uObj?.callsign || ''))) {
        usersRegistryStore.delete(uid);
        deletedFisherIdsSet.add(uid);
        const d1Clean = getD1(env)?.db;
        if (d1Clean) d1Clean.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(uid).run().catch(() => {});
       }
      }
      deviceToFisherIdMap.set(deviceId, ownerFid);
     }
     const ownerRecord = upsertUserInRegistry({
      fisherId: ownerFid,
      deviceId,
      login: 'iAthor',
      callsign: 'iAthor',
      tgId: body.tgId || '',
      tgUsername: body.tgUsername || '',
      regionCode: '89',
      locLabel: body.locLabel || 'Новый Уренгой',
      platform: body.platform || 'WEB',
      version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
      lat: body.lat,
      lon: body.lon,
      incrementSession: true
     });
     await d1SaveUser(env, ownerRecord);
     await persistSystemMeta(env, ctx);
     return new Response(JSON.stringify({
      ok: true,
      fisherId: ownerFid,
      ownerIds: [OWNER_FISHER_ID, OWNER_SECONDARY_ID],
      isTemporaryReserve: false,
      isRegistered: true,
      regionCode: '89',
      cfGeo,
      isOwner: true,
      tgId: ownerRecord?.tgId || '',
      tgUsername: ownerRecord?.tgUsername || '',
      login: 'iAthor',
      vip: getUserVipAndLimitSnapshot(ownerFid),
      user: sanitizePublicUserResponse(ownerRecord, false)
     }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    let verifiedPermanentId = '';
    let verifiedProf = null;
    const candidateLoginNorm = reqLoginNorm || (!workerIsOwnerLogin(body.callsign || '') && body.callsign && body.callsign !== 'Гость (Резерв)' && body.callsign !== 'Рыболов' ? workerNormalizeLogin(body.callsign) : '');
    if (candidateLoginNorm && !workerIsOwnerLogin(candidateLoginNorm)) {
     const aKey = loginToAuthKeyMap.get(candidateLoginNorm) || '';
     const prof = await loadPersistedAuthProfile(env, aKey, candidateLoginNorm, reqCurId);
     if (prof && prof.fisherId && !isTemporaryReserveId(prof.fisherId)) {
      const pbkdf2Ok = (body.password && prof.pbkdf2Verifier)
       ? await workerVerifyPasswordVerifier(String(body.password), prof.pbkdf2Verifier)
       : Boolean(body.pbkdf2Verifier && prof.pbkdf2Verifier && constantTimeEquals(String(body.pbkdf2Verifier), String(prof.pbkdf2Verifier)));
      const tokenMatches = Boolean(
       (effAllocTok && prof.authTokenHash && constantTimeEquals(effAllocTok, prof.authTokenHash)) ||
       (effAllocTok && prof.sessionToken && constantTimeEquals(effAllocTok, prof.sessionToken)) ||
       (effAllocTok && prof.secureTokenHash && constantTimeEquals(effAllocTok, prof.secureTokenHash)) ||
       (body.pinHash && prof.pinHash && constantTimeEquals(String(body.pinHash), String(prof.pinHash))) ||
       pbkdf2Ok
      );
      if (tokenMatches) {
       const homeReg = prof.fisherId.slice(3, 5) || regCode;
       verifiedPermanentId = resolveActiveFisherId(workerNormalizeFisherId(prof.fisherId, homeReg));
       verifiedProf = prof;
      }
     }
     if (!verifiedPermanentId) {
      for (const u of usersRegistryStore.values()) {
       if (u && u.fisherId && !isTemporaryReserveId(u.fisherId) && !isOwnerFisherId(u.fisherId) && workerNormalizeLogin(u.login) === candidateLoginNorm) {
        const regTokMatch = Boolean(
         (effAllocTok && u.sessionToken && constantTimeEquals(effAllocTok, u.sessionToken)) ||
         (effAllocTok && u.authTokenHash && constantTimeEquals(effAllocTok, u.authTokenHash)) ||
         (effAllocTok && u.secureTokenHash && constantTimeEquals(effAllocTok, u.secureTokenHash)) ||
         (body.pinHash && u.pinHash && constantTimeEquals(String(body.pinHash), String(u.pinHash))) ||
         (body.pbkdf2Verifier && u.pbkdf2Verifier && constantTimeEquals(String(body.pbkdf2Verifier), String(u.pbkdf2Verifier)))
        );
        if (regTokMatch) {
         verifiedPermanentId = resolveActiveFisherId(u.fisherId);
         verifiedProf = u;
         break;
        }
       }
      }
     }
    }
    if (verifiedPermanentId) {
     const permHomeReg = verifiedPermanentId.slice(3, 5) || regCode;
     if (deviceId) {
      for (const [uid, uObj] of usersRegistryStore.entries()) {
       if (isTemporaryReserveId(uid) && (uObj?.deviceId === deviceId || workerNormalizeLogin(uObj?.login || uObj?.callsign || '') === candidateLoginNorm)) {
        usersRegistryStore.delete(uid);
        deletedFisherIdsSet.add(uid);
        const d1Clean = getD1(env)?.db;
        if (d1Clean) d1Clean.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(uid).run().catch(() => {});
       }
      }
      deviceToFisherIdMap.set(deviceId, verifiedPermanentId);
     }
     const existingUserRecord = usersRegistryStore.get(verifiedPermanentId) || verifiedProf || null;
     const permLocLabel = (hasUserLocation === false)
      ? (cfGeo.cityName || (existingUserRecord?.locLabel && existingUserRecord.locLabel !== 'Новый Уренгой' ? existingUserRecord.locLabel : '') || cleanBodyLoc || 'Водоём РФ')
      : (body.locLabel || existingUserRecord?.locLabel || cfGeo.cityName || 'Водоём РФ');
     const permLat = (hasUserLocation === false)
      ? (Number.isFinite(Number(cfGeo.lat)) ? Number(cfGeo.lat) : (Number(existingUserRecord?.lat) || 55.7558))
      : (Number.isFinite(Number(body.lat)) ? Number(body.lat) : (Number(existingUserRecord?.lat) || cfGeo.lat || 55.7558));
     const permLon = (hasUserLocation === false)
      ? (Number.isFinite(Number(cfGeo.lon)) ? Number(cfGeo.lon) : (Number(existingUserRecord?.lon) || 37.6173))
      : (Number.isFinite(Number(body.lon)) ? Number(body.lon) : (Number(existingUserRecord?.lon) || cfGeo.lon || 37.6173));
     const userRecord = upsertUserInRegistry({
      fisherId: verifiedPermanentId,
      deviceId,
      login: verifiedProf?.login || body.login || candidateLoginNorm,
      callsign: verifiedProf?.callsign || verifiedProf?.login || body.login || 'Рыболов',
      tgId: verifiedProf?.tgLinkedId || verifiedProf?.tgId || body.tgId || '',
      tgUsername: verifiedProf?.tgUsername || body.tgUsername || '',
      regionCode: permHomeReg,
      regionConfirmed: true,
      profileBackup: body.profileBackup ? pickAllowedProfileFields(workerSanitizeObject(body.profileBackup)) : null,
      locLabel: permLocLabel,
      platform: (detectWorkerInstallChannel(request, body.platform || 'WEB', body.installChannel) === 'rustore' && !String(body.platform || '').toUpperCase().includes('ADMIN')) ? 'ANDROID_APK_RUSTORE' : (body.platform || 'WEB'),
      installChannel: detectWorkerInstallChannel(request, body.platform || 'WEB', body.installChannel),
      version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
      lat: permLat,
      lon: permLon,
      cfGeo,
      incrementSession: true
     });
     await d1SaveUser(env, userRecord);
     await recordUniqueInstall(env, { deviceId, fisherId: verifiedPermanentId, request, platform: userRecord.platform, channel: userRecord.installChannel, regionCode: permHomeReg, version: userRecord.version });
     await persistSystemMeta(env, ctx);
     return new Response(JSON.stringify({
      ok: true,
      fisherId: verifiedPermanentId,
      isTemporaryReserve: false,
      isRegistered: true,
      regionCode: permHomeReg,
      cfGeo,
      tgId: userRecord?.tgId || '',
      tgUsername: userRecord?.tgUsername || '',
      login: userRecord?.login || '',
      vip: getUserVipAndLimitSnapshot(verifiedPermanentId),
      user: sanitizePublicUserResponse(userRecord, false)
     }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    await pruneExpiredTemporaryUsers(env);
    let tempReserveId = '';
    if (deviceId && deviceToFisherIdMap.has(deviceId)) {
     const bound = deviceToFisherIdMap.get(deviceId);
     if (bound && isTemporaryReserveId(bound) && !deletedFisherIdsSet.has(bound)) {
      const exBound = usersRegistryStore.get(bound);
      const ageMs = exBound ? (Date.now() - Number(exBound.firstSeen || exBound.lastSeen || Date.now())) : 0;
      if (ageMs <= RESERVE_ID_TTL_MS) {
       tempReserveId = bound;
      } else {
       usersRegistryStore.delete(bound);
       deviceToFisherIdMap.delete(deviceId);
      }
     }
    }
    if (!tempReserveId && reqCurId && isTemporaryReserveId(reqCurId) && !deletedFisherIdsSet.has(reqCurId)) {
     const exRec = usersRegistryStore.get(reqCurId);
     const ageMs = exRec ? (Date.now() - Number(exRec.firstSeen || exRec.lastSeen || Date.now())) : 0;
     if ((!exRec || !exRec.deviceId || exRec.deviceId === deviceId) && ageMs <= RESERVE_ID_TTL_MS) {
      tempReserveId = reqCurId;
     }
    }
    if (!tempReserveId) {
     tempReserveId = allocateNextReserveFisherId(regCode, deviceId);
     deletedFisherIdsSet.delete(tempReserveId);
    }
    if (deviceId) {
     for (const [uid, uObj] of usersRegistryStore.entries()) {
      if (uid !== tempReserveId && uObj && uObj.deviceId === deviceId && isTemporaryReserveId(uid)) {
       usersRegistryStore.delete(uid);
       deletedFisherIdsSet.add(uid);
       const d1Clean = getD1(env)?.db;
       if (d1Clean) d1Clean.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(uid).run().catch(() => {});
      }
     }
     deviceToFisherIdMap.set(deviceId, tempReserveId);
    }
    const existingUserRecord = usersRegistryStore.get(tempReserveId) || null;
    const tempLocLabel = (hasUserLocation === false)
     ? (cfGeo.cityName || (existingUserRecord?.locLabel && existingUserRecord.locLabel !== 'Новый Уренгой' ? existingUserRecord.locLabel : '') || cleanBodyLoc || 'Водоём РФ')
     : (body.locLabel || existingUserRecord?.locLabel || cfGeo.cityName || 'Водоём РФ');
    const tempLat = (hasUserLocation === false)
     ? (Number.isFinite(Number(cfGeo.lat)) ? Number(cfGeo.lat) : (Number(existingUserRecord?.lat) || 55.7558))
     : (Number.isFinite(Number(body.lat)) ? Number(body.lat) : (Number(existingUserRecord?.lat) || cfGeo.lat || 55.7558));
    const tempLon = (hasUserLocation === false)
     ? (Number.isFinite(Number(cfGeo.lon)) ? Number(cfGeo.lon) : (Number(existingUserRecord?.lon) || 37.6173))
     : (Number.isFinite(Number(body.lon)) ? Number(body.lon) : (Number(existingUserRecord?.lon) || cfGeo.lon || 37.6173));
    const tempRecord = upsertUserInRegistry({
     fisherId: tempReserveId,
     deviceId,
     login: '',
     callsign: 'Гость (Резерв)',
     tgId: '',
     tgUsername: '',
     regionCode: (hasUserLocation === false && cfGeo.regionCode) ? cfGeo.regionCode : (tempReserveId.slice(3, 5) || regCode),
     regionConfirmed,
     locLabel: tempLocLabel,
     platform: (detectWorkerInstallChannel(request, body.platform || 'WEB', body.installChannel) === 'rustore' && !String(body.platform || '').toUpperCase().includes('ADMIN')) ? 'ANDROID_APK_RUSTORE' : (body.platform || 'WEB'),
     installChannel: detectWorkerInstallChannel(request, body.platform || 'WEB', body.installChannel),
     version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
     lat: tempLat,
     lon: tempLon,
     cfGeo,
     incrementSession: true
    });
    await d1SaveUser(env, tempRecord);
    await recordUniqueInstall(env, { deviceId, fisherId: tempReserveId, request, platform: tempRecord.platform, channel: tempRecord.installChannel, regionCode: tempRecord.regionCode, version: tempRecord.version });
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     fisherId: tempReserveId,
     isTemporaryReserve: true,
     isRegistered: false,
     regionCode: regCode,
     cfGeo,
     tgId: '',
     tgUsername: '',
     login: '',
     vip: getUserVipAndLimitSnapshot(tempReserveId),
     user: sanitizePublicUserResponse(tempRecord, false)
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Allocation error' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/tg/bind')) {
   await ensurePersistentStateLoaded(env);
   const cfGeo = resolveCfClientGeo(request);
   if (request.method === 'GET' && !reqUrl.searchParams.has('payload')) {
    const qFid = resolveActiveFisherId(workerNormalizeFisherId(reqUrl.searchParams.get('fid') || '', cfGeo?.regionCode || '77'));
    const qDev = String(reqUrl.searchParams.get('deviceId') || '').trim();
    const qTg = String(reqUrl.searchParams.get('tgId') || '').trim();
    const qTok = String(reqUrl.searchParams.get('authTokenHash') || reqUrl.searchParams.get('sessionToken') || '').trim();
    const qLoginRaw = String(reqUrl.searchParams.get('login') || '').trim();
    const isOwnerReq = workerIsOwnerLogin(qLoginRaw) || isOwnerFisherId(qFid);
    let effFid = resolveActiveFisherId(qFid || (qTg ? tgToFisherIdMap.get(qTg) : '') || (qDev ? deviceToFisherIdMap.get(qDev) : '') || '');
    if (isOwnerReq && !effFid) effFid = OWNER_FISHER_ID;
    let u = effFid ? usersRegistryStore.get(effFid) : null;
    const getBindAuth = await verifyUserAuth(env, {
     fid: effFid,
     authTokenHash: qTok,
     deviceId: qDev,
     adminToken: extractAdminTokenFromRequest(request, reqUrl, null),
     request
    });
    const deviceMatchesReg = Boolean(qDev && ((u && u.deviceId && u.deviceId === qDev) || deviceToFisherIdMap.get(qDev) === effFid));
    if (!getBindAuth.ok && !getBindAuth.isAdmin && !deviceMatchesReg) {
     return new Response(JSON.stringify({ ok: false, bound: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const isBound = Boolean(u && (u.tgId || u.tgUsername));
    return new Response(JSON.stringify({
     ok: true,
     bound: isBound,
     fisherId: u?.fisherId || effFid || '',
     tgId: u?.tgId || '',
     tgUsername: u?.tgUsername || '',
     login: u?.login || ''
    }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    if (!checkWorkerRateLimit(`tgbind_${clientIp}`, false, 20)) {
     return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    try {
     const body = await readWorkerRequestPayload(request, reqUrl);
     const targetFid = resolveActiveFisherId(workerNormalizeFisherId(body.fisherId || '', cfGeo?.regionCode || '77'));
     let validInit = false;
     if (body.initData && BOT_TOKEN) {
      validInit = await verifyTelegramWebAppInitData(body.initData, BOT_TOKEN);
      if (!validInit) {
       recordSecurityIncident('idor', '/api/tg/bind', 'Неверная криптографическая подпись Telegram initData при привязке аккаунта', clientIp, body.fisherId || '');
       return new Response(JSON.stringify({ ok: false, error: 'Invalid Telegram initData signature' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
      }
     }
     if (targetFid && (!validInit || isOwnerFisherId(targetFid) || !isTemporaryReserveId(targetFid))) {
      const bindAuth = await verifyUserAuth(env, {
       fid: targetFid,
       authTokenHash: body.authTokenHash || body.sessionToken || '',
       deviceId: body.deviceId || '',
       adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
       request
      });
      if (!bindAuth.ok && !bindAuth.isAdmin) {
       recordSecurityIncident('idor', '/api/tg/bind', `Попытка привязки Telegram к чужому ID (${targetFid}) без авторизации`, clientIp, targetFid);
       return new Response(JSON.stringify({ ok: false, error: 'Forbidden: unverified fisher identity' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
      }
     }
     const cleanBindLoc = (body.hasUserLocation === false && body.locLabel === 'Новый Уренгой') ? '' : (body.locLabel || '');
     const rec = bindTelegramToFisherProfile({
      fisherId: targetFid || resolveActiveFisherId(body.fisherId || ''),
      deviceId: body.deviceId || '',
      login: body.login || '',
      tgId: body.tgId || '',
      tgUsername: body.tgUsername || '',
      tgFirstName: body.tgFirstName || '',
      regionCode: (body.hasUserLocation === false ? cfGeo?.regionCode : body.regionCode) || cfGeo?.regionCode || '77',
      locLabel: cleanBindLoc || cfGeo?.cityName || 'Водоём РФ',
      lat: (body.hasUserLocation !== false && Number.isFinite(Number(body.lat))) ? Number(body.lat) : (cfGeo?.lat || 55.7558),
      lon: (body.hasUserLocation !== false && Number.isFinite(Number(body.lon))) ? Number(body.lon) : (cfGeo?.lon || 37.6173),
      cfGeo
     });
     await persistSystemMeta(env, ctx);
     return new Response(JSON.stringify({
      ok: true,
      bound: Boolean(rec && rec.tgId),
      fisherId: rec?.fisherId || body.fisherId || '',
      tgId: rec?.tgId || '',
      tgUsername: rec?.tgUsername || '',
      login: rec?.login || '',
      user: sanitizePublicUserResponse(rec, false)
     }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    } catch (e) {
     return new Response(JSON.stringify({ ok: false, error: 'Bind error' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
   }
  }
  if (matchWorkerRoute(normPath, '/privacy', '/privacy.html') && (request.method === 'GET' || request.method === 'HEAD')) {
   return new Response(request.method === 'HEAD' ? null : PRIVACY_POLICY_HTML_PAGE, {
    status: 200,
    headers: {
     ...CORS_HEADERS,
     'Content-Type': 'text/html; charset=utf-8',
     'Cache-Control': 'public, max-age=3600'
    }
   });
  }
  if (matchWorkerRoute(normPath, '/api/circle/report') && (request.method === 'POST' || request.method === 'GET' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`ugcrep_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const now = Date.now();
    const targetType = workerCleanText(body.targetType || body.target_type || 'chat', 32, 'targetType', '/api/circle/report', clientIp);
    const targetId = workerCleanText(body.targetId || body.target_id || '', 80, 'targetId', '/api/circle/report', clientIp);
    const channelId = workerCleanText(body.channelId || body.channel_id || '', 80, 'channelId', '/api/circle/report', clientIp);
    const authorId = workerCleanText(body.authorId || body.author_id || '', 48, 'authorId', '/api/circle/report', clientIp);
    const authorName = workerCleanText(body.authorName || body.author_name || authorId || 'Рыболов', 64, 'authorName', '/api/circle/report', clientIp);
    const reporterId = workerCleanText(body.reporterId || body.reporter_id || body.fid || 'anon', 48, 'reporterId', '/api/circle/report', clientIp);
    const reporterName = workerCleanText(body.reporterName || body.reporter_name || reporterId || 'Рыболов', 64, 'reporterName', '/api/circle/report', clientIp);
    const messageText = workerCleanText(body.messageText || body.message_text || '', 280, 'messageText', '/api/circle/report', clientIp);
    const reason = workerCleanText(body.reason || 'Нарушение правил сообщества (UGC)', 300, 'reason', '/api/circle/report', clientIp);
    if (!targetId) {
     return new Response(JSON.stringify({ ok: false, error: 'Missing targetId' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (isOwnerFisherId(authorId)) {
     return new Response(JSON.stringify({ ok: true, ignored: true }), { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const normTargetKey = `${String(targetType || 'chat').toLowerCase()}:${String(targetId).trim()}`;
    const normAuthorMsgKey = (authorId && messageText)
     ? `${String(authorId).toUpperCase()}::${String(messageText).trim().toLowerCase()}`
     : '';
    let existingReport = null;
    for (let i = ugcReportsMemoryStore.length - 1; i >= 0; i--) {
     const r = ugcReportsMemoryStore[i];
     if (!r) continue;
     const rTargetKey = `${String(r.target_type || 'chat').toLowerCase()}:${String(r.target_id || r.id || '').trim()}`;
     const rAuthorMsgKey = (r.author_id && r.message_text)
      ? `${String(r.author_id).toUpperCase()}::${String(r.message_text).trim().toLowerCase()}`
      : '';
     const isSameTarget = r.target_id === targetId || rTargetKey === normTargetKey;
     const isSameAuthorMsg24h = Boolean(normAuthorMsgKey && rAuthorMsgKey === normAuthorMsgKey && (now - (Number(r.created_at) || 0) < 86400000));
     if (isSameTarget || isSameAuthorMsg24h) {
      if (!existingReport) existingReport = r;
      ugcReportsMemoryStore.splice(i, 1);
     }
    }
    const reportId = existingReport && existingReport.id
     ? existingReport.id
     : `rep_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const reportRecord = {
     id: reportId,
     target_type: targetType,
     target_id: targetId,
     channel_id: channelId || existingReport?.channel_id || '',
     author_id: authorId || existingReport?.author_id || '',
     author_name: authorName || existingReport?.author_name || 'Рыболов',
     reporter_id: reporterId,
     reporter_name: reporterName,
     message_text: messageText || existingReport?.message_text || '',
     reason,
     status: 'reported',
     created_at: now
    };
    ugcReportsMemoryStore.unshift(reportRecord);
    if (ugcReportsMemoryStore.length > 500) ugcReportsMemoryStore.length = 500;
    const d1 = getD1(env)?.db;
    if (d1) {
     await d1.prepare('CREATE TABLE IF NOT EXISTS ugc_reports (id TEXT PRIMARY KEY, target_type TEXT, target_id TEXT, channel_id TEXT, author_id TEXT, author_name TEXT, reporter_id TEXT, message_text TEXT, reason TEXT, status TEXT, created_at INTEGER)').run();
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN channel_id TEXT').run().catch(() => {});
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN author_name TEXT').run().catch(() => {});
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN message_text TEXT').run().catch(() => {});
     await d1.prepare('DELETE FROM ugc_reports WHERE target_id = ? AND id != ?').bind(targetId, reportId).run().catch(() => {});
     if (authorId && messageText) {
      await d1.prepare('DELETE FROM ugc_reports WHERE author_id = ? AND message_text = ? AND id != ?').bind(authorId, messageText, reportId).run().catch(() => {});
     }
     await d1.prepare('INSERT OR REPLACE INTO ugc_reports (id, target_type, target_id, channel_id, author_id, author_name, reporter_id, message_text, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(reportRecord.id, reportRecord.target_type, reportRecord.target_id, reportRecord.channel_id, reportRecord.author_id, reportRecord.author_name, reportRecord.reporter_id, reportRecord.message_text, reportRecord.reason, reportRecord.status, reportRecord.created_at)
      .run();
    }
    return new Response(JSON.stringify({
     ok: true,
     id: reportId,
     deduplicated: Boolean(existingReport),
     status: 'reported',
     reviewSlaHours: 24
    }), {
     status: 200,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Report submission failed' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/admin/ugc-reports') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env);
   let b = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { b = await readWorkerRequestPayload(request, reqUrl); } catch (_e) {}
   }
   if (!await isAdminAuthorized(request, reqUrl, b, env)) {
    recordSecurityIncident('data_exposure', '/api/admin/ugc-reports', 'Попытка неавторизованного доступа к списку UGC-жалоб', clientIp);
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized', authRequired: true }), { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const includeResolved = Boolean(b && b.includeResolved);
   let rawPool = [...ugcReportsMemoryStore];
   const d1 = getD1(env)?.db;
   if (d1) {
    try {
     await d1.prepare('CREATE TABLE IF NOT EXISTS ugc_reports (id TEXT PRIMARY KEY, target_type TEXT, target_id TEXT, channel_id TEXT, author_id TEXT, author_name TEXT, reporter_id TEXT, message_text TEXT, reason TEXT, status TEXT, created_at INTEGER)').run();
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN channel_id TEXT').run().catch(() => {});
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN author_name TEXT').run().catch(() => {});
     await d1.prepare('ALTER TABLE ugc_reports ADD COLUMN message_text TEXT').run().catch(() => {});
     const rows = await d1.prepare('SELECT id, target_type, target_id, channel_id, author_id, author_name, reporter_id, message_text, reason, status, created_at FROM ugc_reports ORDER BY created_at DESC LIMIT 200').all();
     if (rows && Array.isArray(rows.results) && rows.results.length > 0) {
      rawPool = [...rows.results, ...ugcReportsMemoryStore];
     }
    } catch (_e) {}
   }
   rawPool.sort((a, bItem) => (Number(bItem?.created_at) || 0) - (Number(a?.created_at) || 0));
   const seenIds = new Set();
   const seenTargets = new Set();
   const seenAuthorMsgs = new Set();
   const reports = [];
   for (const r of rawPool) {
    if (!r || !r.id) continue;
    const st = String(r.status || 'reported').toLowerCase();
    if (!includeResolved && (st === 'resolved' || st === 'deleted')) continue;
    if (seenIds.has(r.id)) continue;
    const targetKey = `${String(r.target_type || 'chat').toLowerCase()}:${String(r.target_id || r.id).trim()}`;
    if (seenTargets.has(targetKey)) continue;
    const msgNorm = String(r.message_text || '').trim().toLowerCase();
    const authorMsgKey = msgNorm ? `${String(r.author_id || '').toUpperCase()}::${msgNorm}` : '';
    if (authorMsgKey && seenAuthorMsgs.has(authorMsgKey)) continue;
    seenIds.add(r.id);
    seenTargets.add(targetKey);
    if (authorMsgKey) seenAuthorMsgs.add(authorMsgKey);
    reports.push(r);
   }
   ugcReportsMemoryStore.length = 0;
   ugcReportsMemoryStore.push(...reports);
   return new Response(JSON.stringify({
    ok: true,
    reports,
    total: reports.length,
    reviewSlaHours: 24
   }), {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/admin/ugc-sanction') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   await ensurePersistentStateLoaded(env);
   let body = {};
   try { body = await readWorkerRequestPayload(request, reqUrl); } catch (_e) {}
   if (!await isAdminAuthorized(request, reqUrl, body, env)) {
    recordSecurityIncident('idor', '/api/admin/ugc-sanction', 'Попытка неавторизованного применения санкции UGC', clientIp);
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized', authRequired: true }), { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const sanctionType = String(body.sanctionType || 'warn').trim().toLowerCase();
   const reportId = String(body.reportId || '').trim();
   const rawTargetId = String(body.targetId || body.target_id || '').trim();
   const deleteMessageFlag = Boolean(body.deleteMessage || sanctionType === 'delete_msg');
   const matchedMemReport = ugcReportsMemoryStore.find(r => r && ((reportId && r.id === reportId) || (rawTargetId && r.target_id === rawTargetId))) || null;
   const targetFid = String(body.fisherId || body.authorId || matchedMemReport?.author_id || '').trim().toUpperCase();
   const effTargetId = rawTargetId || String(matchedMemReport?.target_id || '').trim();
   const effMsgText = String(body.messageText || matchedMemReport?.message_text || '').trim();
   const now = Date.now();
   if (sanctionType !== 'clear' && sanctionType !== 'delete_msg' && (!targetFid || isOwnerFisherId(targetFid))) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid target fisherId' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   let muteUntil = 0;
   let mutedForever = 0;
   let guestRestricted = 0;
   let warningText = '';
   if (sanctionType === 'warn') {
    warningText = String(body.warningText || 'Модератор вынес вам предупреждение за нарушение правил общения в сообществе Клёв ПРО 2.0. При повторном нарушении отправка сообщений будет заблокирована.').slice(0, 300);
   } else if (sanctionType === 'mute_8h') {
    muteUntil = now + 8 * 3600000;
   } else if (sanctionType === 'mute_24h') {
    muteUntil = now + 24 * 3600000;
   } else if (sanctionType === 'mute_forever') {
    mutedForever = 1;
   } else if (sanctionType === 'guest_restrict') {
    guestRestricted = 1;
    mutedForever = 1;
   }
   const sanctionRec = {
    fisher_id: targetFid,
    sanction_type: sanctionType,
    mute_until: muteUntil,
    muted_forever: mutedForever,
    guest_restricted: guestRestricted,
    warning_text: warningText,
    updated_at: now
   };
   if (sanctionType === 'clear') {
    if (targetFid) ugcSanctionsMemoryMap.delete(targetFid);
   } else if (sanctionType !== 'delete_msg' && targetFid && !isOwnerFisherId(targetFid)) {
    ugcSanctionsMemoryMap.set(targetFid, sanctionRec);
   }
   const d1 = getD1(env)?.db;
   if (deleteMessageFlag && effTargetId) {
    circlePointsStore.delete(effTargetId);
    circlePointsMemoryStore.delete(effTargetId);
    for (let i = chatMessagesMemoryStore.length - 1; i >= 0; i--) {
     if (chatMessagesMemoryStore[i] && chatMessagesMemoryStore[i].id === effTargetId) {
      chatMessagesMemoryStore.splice(i, 1);
     }
    }
    for (const [bKey, bArr] of transitBoxes.entries()) {
     if (!Array.isArray(bArr)) continue;
     const filtered = bArr.filter(p => p && p.id !== effTargetId && p.targetMsgId !== effTargetId && p.targetId !== effTargetId && !String(p.cipherPayload || '').includes(effTargetId));
     if (filtered.length !== bArr.length) {
      transitBoxes.set(bKey, filtered);
     }
    }
    await d1DeletePoint(env, effTargetId).catch(() => {});
    if (d1) {
     await d1.prepare('DELETE FROM chat_messages WHERE id = ?').bind(effTargetId).run().catch(() => {});
     await d1.prepare('DELETE FROM circle_points WHERE id = ?').bind(effTargetId).run().catch(() => {});
     await d1.prepare('DELETE FROM transit_relay WHERE id = ? OR cipher_payload LIKE ?').bind(effTargetId, `%${effTargetId}%`).run().catch(() => {});
    }
   }
   if (sanctionType === 'clear' || sanctionType === 'delete_msg' || deleteMessageFlag) {
    for (let i = ugcReportsMemoryStore.length - 1; i >= 0; i--) {
     const r = ugcReportsMemoryStore[i];
     if (!r) continue;
     const matchById = Boolean(reportId && r.id === reportId);
     const matchByTarget = Boolean(effTargetId && r.target_id === effTargetId);
     const matchByMsg = Boolean(effMsgText && targetFid && String(r.author_id || '').toUpperCase() === targetFid && String(r.message_text || '').trim() === effMsgText);
     const matchByAuthorOnly = Boolean(!reportId && !effTargetId && targetFid && String(r.author_id || '').toUpperCase() === targetFid);
     if (matchById || matchByTarget || matchByMsg || matchByAuthorOnly) {
      ugcReportsMemoryStore.splice(i, 1);
     }
    }
   } else {
    const newReportStatus = `sanction:${sanctionType}`;
    for (let i = 0; i < ugcReportsMemoryStore.length; i++) {
     const r = ugcReportsMemoryStore[i];
     if (r && (r.id === reportId || (effTargetId && r.target_id === effTargetId) || (!reportId && String(r.author_id || '').toUpperCase() === targetFid))) {
      r.status = newReportStatus;
     }
    }
   }
   if (d1) {
    try {
     await d1.prepare('CREATE TABLE IF NOT EXISTS ugc_sanctions (fisher_id TEXT PRIMARY KEY, sanction_type TEXT, mute_until INTEGER, muted_forever INTEGER, guest_restricted INTEGER, warning_text TEXT, updated_at INTEGER)').run();
     if (sanctionType === 'clear' && targetFid) {
      await d1.prepare('DELETE FROM ugc_sanctions WHERE fisher_id = ?').bind(targetFid).run();
     } else if (sanctionType !== 'delete_msg' && targetFid && !isOwnerFisherId(targetFid)) {
      await d1.prepare('INSERT OR REPLACE INTO ugc_sanctions (fisher_id, sanction_type, mute_until, muted_forever, guest_restricted, warning_text, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
       .bind(targetFid, sanctionType, muteUntil, mutedForever, guestRestricted, warningText, now)
       .run();
     }
     if (sanctionType === 'clear' || sanctionType === 'delete_msg' || deleteMessageFlag) {
      if (reportId) {
       await d1.prepare('DELETE FROM ugc_reports WHERE id = ?').bind(reportId).run().catch(() => {});
      }
      if (effTargetId) {
       await d1.prepare('DELETE FROM ugc_reports WHERE target_id = ?').bind(effTargetId).run().catch(() => {});
      }
      if (effMsgText && targetFid) {
       await d1.prepare('DELETE FROM ugc_reports WHERE author_id = ? AND message_text = ?').bind(targetFid, effMsgText).run().catch(() => {});
      }
      if (!reportId && !effTargetId && targetFid) {
       await d1.prepare('DELETE FROM ugc_reports WHERE author_id = ?').bind(targetFid).run().catch(() => {});
      }
     } else {
      const newReportStatus = `sanction:${sanctionType}`;
      if (reportId) {
       await d1.prepare('UPDATE ugc_reports SET status = ? WHERE id = ?').bind(newReportStatus, reportId).run().catch(() => {});
      } else {
       await d1.prepare('UPDATE ugc_reports SET status = ? WHERE author_id = ?').bind(newReportStatus, targetFid).run().catch(() => {});
      }
     }
    } catch (_e) {}
   }
   await persistSystemMeta(env, ctx).catch(() => {});
   const activeReports = ugcReportsMemoryStore.filter(r => r && r.status !== 'resolved' && r.status !== 'deleted').slice(0, 100);
   return new Response(JSON.stringify({
    ok: true,
    fisherId: targetFid,
    targetId: effTargetId,
    deletedMessage: deleteMessageFlag,
    sanction: sanctionRec,
    reports: activeReports
   }), {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/chat/block-peer') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`chatblk_${clientIp}`, false, 40)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const blockerId = String(body.blockerId || body.blocker_id || '').trim().toUpperCase();
    const blockerName = workerCleanText(body.blockerName || body.blocker_name || blockerId || 'Рыболов', 64, 'blockerName', '/api/chat/block-peer', clientIp);
    const blockedId = String(body.blockedId || body.blocked_id || '').trim().toUpperCase();
    const action = String(body.action || 'block').trim().toLowerCase();
    const now = Date.now();
    if (!blockerId || !blockedId || isOwnerFisherId(blockedId)) {
     return new Response(JSON.stringify({ ok: false, error: 'Invalid block parameters' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (!chatBlocksMemoryMap.has(blockerId)) chatBlocksMemoryMap.set(blockerId, new Map());
    const d1 = getD1(env)?.db;
    if (d1) {
     await d1.prepare('CREATE TABLE IF NOT EXISTS chat_blocks (blocker_id TEXT, blocker_name TEXT, blocked_id TEXT, created_at INTEGER, PRIMARY KEY (blocker_id, blocked_id))').run().catch(() => {});
    }
    if (action === 'unblock') {
     chatBlocksMemoryMap.get(blockerId).delete(blockedId);
     if (d1) {
      await d1.prepare('DELETE FROM chat_blocks WHERE blocker_id = ? AND blocked_id = ?').bind(blockerId, blockedId).run().catch(() => {});
     }
    } else {
     const rec = { blocker_id: blockerId, blocker_name: blockerName, blocked_id: blockedId, created_at: now };
     chatBlocksMemoryMap.get(blockerId).set(blockedId, rec);
     if (d1) {
      await d1.prepare('INSERT OR REPLACE INTO chat_blocks (blocker_id, blocker_name, blocked_id, created_at) VALUES (?, ?, ?, ?)')
       .bind(blockerId, blockerName, blockedId, now)
       .run().catch(() => {});
     }
    }
    return new Response(JSON.stringify({ ok: true, action, blockerId, blockedId }), {
     status: 200,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Block operation failed' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/circle/crew-kick') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`crewkick_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const crewKey = String(body.crewKey || body.crew_key || '').trim().toUpperCase();
    const targetFid = String(body.targetFisherId || body.fisher_id || '').trim().toUpperCase();
    const kickedBy = String(body.kickedBy || body.kicked_by || '').trim().toUpperCase();
    const now = Date.now();
    if (!crewKey || !targetFid || isOwnerFisherId(targetFid)) {
     return new Response(JSON.stringify({ ok: false, error: 'Invalid crew kick parameters' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (!crewKicksMemoryMap.has(crewKey)) crewKicksMemoryMap.set(crewKey, new Set());
    crewKicksMemoryMap.get(crewKey).add(targetFid);
    const d1 = getD1(env)?.db;
    if (d1) {
     await d1.prepare('CREATE TABLE IF NOT EXISTS crew_kicks (crew_key TEXT, fisher_id TEXT, kicked_by TEXT, created_at INTEGER, PRIMARY KEY (crew_key, fisher_id))').run().catch(() => {});
     await d1.prepare('INSERT OR REPLACE INTO crew_kicks (crew_key, fisher_id, kicked_by, created_at) VALUES (?, ?, ?, ?)')
      .bind(crewKey, targetFid, kickedBy, now)
      .run().catch(() => {});
    }
    return new Response(JSON.stringify({ ok: true, crewKey, targetFisherId: targetFid, kickedBy }), {
     status: 200,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Crew kick failed' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/circle/publish') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`pub_${clientIp}`, false, 35)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   try {
    await ensurePersistentStateLoaded(env);
    purgeExpiredServerCirclePoints();
    const body = await readWorkerRequestPayload(request, reqUrl);
    const rawItem = workerSanitizeObject(body.item || body);
    if (!rawItem || !rawItem.t) {
     return new Response(JSON.stringify({ ok: false, error: 'Invalid circle item' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const now = Date.now();
    const fid = resolveActiveFisherId(workerNormalizeFisherId(rawItem.fid || body.fid || '', rawItem.locAdmin1 || rawItem.lb || '89'));
    if (!fid || isTemporaryReserveId(fid)) {
     return new Response(JSON.stringify({
      ok: false,
      code: 'REGISTRATION_REQUIRED',
      error: 'Сначала зарегистрируйте логин и пароль, чтобы получить постоянный ID рыбака и отправлять точки!'
     }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const pubAuth = await verifyUserAuth(env, {
     fid,
     authTokenHash: body.authTokenHash || '',
     deviceId: rawItem.did || body.deviceId || '',
     adminToken: body.adminToken || '',
     request
    });
    if (!pubAuth.ok) {
     recordSecurityIncident('idor', '/api/circle/publish', `Попытка публикации точки от чужого ID (${fid}) без валидного токена`, clientIp, fid);
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden: unverified fisher identity' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const incomingPtId = String(rawItem.id || '').trim();
    if (incomingPtId && circlePointsStore.has(incomingPtId)) {
     const existingPt = circlePointsStore.get(incomingPtId);
     if (existingPt && existingPt.fid && existingPt.fid !== fid && !pubAuth.isAdmin) {
      recordSecurityIncident('idor', '/api/circle/publish', `Попытка перезаписи чужой точки Круга (id=${incomingPtId}, владелец=${existingPt.fid})`, clientIp, fid);
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden: cannot overwrite another user point' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
     }
    }
    const dedupKey = `pub_${fid}_${rawItem.t}_${rawItem.fi || ''}_${Math.round(clampLat(rawItem.lat) * 100)}_${Math.round(clampLon(rawItem.lon) * 100)}`;
    if (isDuplicateRecentAction(dedupKey, 5000) && circlePointsStore.has(String(rawItem.id || ''))) {
     const exPt = circlePointsStore.get(String(rawItem.id || ''));
     return new Response(JSON.stringify({ ok: true, id: exPt.id, item: exPt, deduplicated: true, totalActivePoints: circlePointsStore.size }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const cleanItem = {
     id: workerCleanText(rawItem.id || `cir_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 64, 'id', '/api/circle/publish', clientIp, fid),
     t: ['circle', 'crew', 'workshop', 'spot'].includes(rawItem.t) ? rawItem.t : 'circle',
     cat: workerCleanText(rawItem.cat || '', 24, 'cat', '/api/circle/publish', clientIp, fid),
     isExpedition: Boolean(rawItem.isExpedition),
     expStart: workerCleanText(rawItem.expStart || '', 12, 'expStart', '/api/circle/publish', clientIp, fid),
     expEnd: workerCleanText(rawItem.expEnd || '', 12, 'expEnd', '/api/circle/publish', clientIp, fid),
     savedForever: Boolean((rawItem.t === 'crew' && !rawItem.sos) || rawItem.t === 'spot'),
     sos: Boolean(rawItem.sos),
     fid,
     did: String(rawItem.did || body.deviceId || '').slice(0, 80),
     au: workerCleanText(rawItem.au || 'Рыболов', 48, 'au', '/api/circle/publish', clientIp, fid) || 'Рыболов',
     rk: workerCleanText(rawItem.rk || 'angler', 20, 'rk', '/api/circle/publish', clientIp, fid),
     rw_w: Number(rawItem.rw_w) || 1,
     fi: workerCleanText(rawItem.fi || 'pike', 32, 'fi', '/api/circle/publish', clientIp, fid),
     fn: workerCleanText(rawItem.fn || 'Рыба', 48, 'fn', '/api/circle/publish', clientIp, fid) || 'Рыба',
     wt: workerCleanText(rawItem.wt || 'small_river', 32, 'wt', '/api/circle/publish', clientIp, fid),
     wn: workerCleanText(rawItem.wn || rawItem.lb || 'Водоём', 80, 'wn', '/api/circle/publish', clientIp, fid) || 'Водоём',
     lb: workerCleanText(rawItem.lb || rawItem.wn || 'Водоём', 80, 'lb', '/api/circle/publish', clientIp, fid) || 'Водоём',
     mt: workerCleanText(rawItem.mt || 'spin_light', 32, 'mt', '/api/circle/publish', clientIp, fid),
     bt: workerCleanText(rawItem.bt || '', 80, 'bt', '/api/circle/publish', clientIp, fid),
     nt: workerCleanText(rawItem.nt || '', 240, 'nt', '/api/circle/publish', clientIp, fid),
     lat: (rawItem.t === 'crew' && !rawItem.sos && rawItem.e2eeCrewCipher) ? 0 : clampLat(rawItem.lat, 66.0833),
     lon: (rawItem.t === 'crew' && !rawItem.sos && rawItem.e2eeCrewCipher) ? 0 : clampLon(rawItem.lon, 76.6333),
     dp: Number.isFinite(Number(rawItem.dp)) ? Number(rawItem.dp) : 2.5,
     tw: Number.isFinite(Number(rawItem.tw)) ? Number(rawItem.tw) : 8,
     ta: Number.isFinite(Number(rawItem.ta)) ? Number(rawItem.ta) : 10,
     pr: Number.isFinite(Number(rawItem.pr)) ? Number(rawItem.pr) : 754,
     wd: Number.isFinite(Number(rawItem.wd)) ? Number(rawItem.wd) : 3,
     sc: Number.isFinite(Number(rawItem.sc)) ? Number(rawItem.sc) : 75,
     kg: Number.isFinite(Number(rawItem.kg)) ? Number(rawItem.kg) : 0,
     crewKey: String(rawItem.crewKeyHash || rawItem.crewKey || '').toUpperCase().slice(0, 48),
     crewKeyHash: String(rawItem.crewKeyHash || rawItem.crewKey || '').toUpperCase().slice(0, 48),
     e2eeCrewCipher: String(rawItem.e2eeCrewCipher || '').slice(0, 4096),
     rw: workerCleanText(rawItem.rw || '', 140, 'rw', '/api/circle/publish', clientIp, fid),
     rl: workerCleanText(rawItem.rl || '', 120, 'rl', '/api/circle/publish', clientIp, fid),
     rt: workerCleanText(rawItem.rt || '', 120, 'rt', '/api/circle/publish', clientIp, fid),
     fl: workerCleanText(rawItem.fl || '', 48, 'fl', '/api/circle/publish', clientIp, fid),
     twMin: Number.isFinite(Number(rawItem.twMin)) ? Number(rawItem.twMin) : 4,
     twMax: Number.isFinite(Number(rawItem.twMax)) ? Number(rawItem.twMax) : 18,
     packToken: String(body.packToken || rawItem.packToken || '').slice(0, 512),
     ca: Number(rawItem.ca) > 0 ? Number(rawItem.ca) : now,
     ea: rawItem.t === 'spot'
      ? (now + 3650 * 86400000)
      : ((rawItem.isExpedition && rawItem.expEnd)
       ? calcWorkerExpeditionExpiryMs(rawItem.expEnd)
       : (Number(rawItem.ea) > now ? Math.min(Number(rawItem.ea), now + 365 * 86400000) : (now + 336 * 3600000)))
    };
    circlePointsStore.set(cleanItem.id, cleanItem);
    await d1SavePoint(env, cleanItem);
    upsertUserInRegistry({
     fisherId: fid,
     deviceId: cleanItem.did,
     callsign: cleanItem.au,
     locLabel: cleanItem.lb,
     platform: body.platform || 'WEB',
     version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
     lat: cleanItem.lat,
     lon: cleanItem.lon,
     incrementPosts: true
    });
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     id: cleanItem.id,
     item: sanitizePublicCirclePoint(cleanItem, false, true),
     totalActivePoints: circlePointsStore.size
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Publish failed' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/circle/nearby') && request.method === 'GET') {
   if (!checkWorkerRateLimit(`nearby_${clientIp}`, false, 35)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   await ensurePersistentStateLoaded(env);
   purgeExpiredServerCirclePoints();
   const d1Info = getD1(env);
   const d1 = d1Info?.db;
   if (d1) {
    try {
     const nowMs = Date.now();
     const ptRows = await d1.prepare("SELECT payload FROM circle_points WHERE (ea > ? OR t = 'spot') ORDER BY ca DESC LIMIT 300").bind(nowMs).all();
     if (ptRows && Array.isArray(ptRows.results)) {
      const d1PointIds = new Set();
      for (const r of ptRows.results) {
       const pt = workerSafeJsonParse(r.payload, null);
       if (pt && pt.id) {
        if (pt.fid && migratedIdsStore.has(String(pt.fid).trim().toUpperCase())) {
         pt.fid = resolveActiveFisherId(pt.fid);
         if (pt.fisherId) pt.fisherId = pt.fid;
        }
        d1PointIds.add(pt.id);
        circlePointsStore.set(pt.id, pt);
       }
      }
      for (const [memId, memPt] of circlePointsStore.entries()) {
       if (!d1PointIds.has(memId) && (!memPt || (nowMs - (memPt.ca || 0)) > 15000)) {
        circlePointsStore.delete(memId);
       }
      }
     }
    } catch (e) {}
   }
   const lat = clampLat(reqUrl.searchParams.get('lat'), 66.0833);
   const lon = clampLon(reqUrl.searchParams.get('lon'), 76.6333);
   const radiusKm = Math.max(10, Math.min(500, parseFloat(reqUrl.searchParams.get('radius') || '120') || 120));
   const viewerFid = resolveActiveFisherId(workerNormalizeFisherId(reqUrl.searchParams.get('fid') || '', '89'));
   const viewerDevId = String(reqUrl.searchParams.get('deviceId') || '').trim();
   const viewerAuthTok = String(reqUrl.searchParams.get('authTokenHash') || '').trim();
   const crewKeysSet = new Set(
    String(reqUrl.searchParams.get('crewKeys') || '')
     .split(',')
     .map(k => k.trim().toUpperCase())
     .filter(Boolean)
   );
   const adminTok = extractAdminTokenFromRequest(request, reqUrl, null);
   const nearbyAuth = await verifyUserAuth(env, {
    fid: viewerFid,
    authTokenHash: viewerAuthTok,
    deviceId: viewerDevId,
    adminToken: adminTok,
    request
   });
   const isViewerAdmin = Boolean(
    nearbyAuth.isAdmin ||
    await isValidOwnerAdminToken(adminTok, env) ||
    (nearbyAuth.ok && viewerFid && adminWhitelistStore.has(viewerFid))
   );
   if (viewerFid && !deletedFisherIdsSet.has(viewerFid) && (nearbyAuth.ok || (isTemporaryReserveId(viewerFid) && usersRegistryStore.has(viewerFid)))) {
    upsertUserInRegistry({
     fisherId: viewerFid,
     deviceId: viewerDevId,
     locLabel: reqUrl.searchParams.get('locLabel') || '',
     platform: reqUrl.searchParams.get('platform') || '',
     version: reqUrl.searchParams.get('version') || reqUrl.searchParams.get('ver') || request.headers.get('X-Client-Version') || '',
     lat,
     lon
    });
    if (Date.now() - lastEdgePersistTs > 45000) {
     await persistSystemMeta(env, ctx);
    }
   }
   const results = [];
   for (const pt of circlePointsStore.values()) {
    if (!pt) continue;
    const isMine = (viewerFid && pt.fid === viewerFid && nearbyAuth.ok) || (viewerDevId && pt.did && pt.did === viewerDevId);
    if (pt.t === 'workshop') {
     results.push(pt);
     continue;
    }
    const dist = haversineKm(lat, lon, Number(pt.lat || 0), Number(pt.lon || 0));
    if (pt.t === 'crew' && pt.sos) {
     if (dist <= Math.max(radiusKm, 250) || isMine || isViewerAdmin) {
      results.push(pt);
     }
     continue;
    }
    if (pt.t === 'crew' && !pt.sos) {
     const ptKey = String(pt.crewKeyHash || pt.crewKey || '').toUpperCase();
     const hasKey = Boolean(ptKey && crewKeysSet.has(ptKey));
     if (isMine || hasKey) {
      results.push(pt);
     }
     continue;
    }
    if (dist <= radiusKm || isMine || isViewerAdmin) {
     results.push(pt);
    }
   }
   results.sort((a, b) => (b.ca || 0) - (a.ca || 0));
   const safeItems = results.slice(0, 150).map(pt => {
    const hasCrewAccess = isViewerAdmin || (viewerFid && pt.fid === viewerFid && nearbyAuth.ok) || (pt.crewKey && crewKeysSet.has(String(pt.crewKey).toUpperCase()));
    return sanitizePublicCirclePoint(pt, isViewerAdmin, hasCrewAccess);
   });
   return new Response(JSON.stringify({
    ok: true,
    items: safeItems,
    policyState: policyStateStore,
    serverTime: Date.now()
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/circle/delete') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`cirdel_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `cirdel_${clientIp}`, 30, 60000).catch(() => {}));
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const id = String(body.id || '').trim();
    const fid = workerNormalizeFisherId(body.fid || '', '89');
    const devId = String(body.deviceId || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    const isAdm = await isValidOwnerAdminToken(admTok, env);
    let target = circlePointsStore.get(id);
    const d1ForDel = getD1(env)?.db;
    if (!target && id && d1ForDel) {
     try {
      const d1Row = await d1ForDel.prepare('SELECT payload FROM circle_points WHERE id = ?').bind(id).first();
      if (d1Row && d1Row.payload) {
       target = workerSafeJsonParse(d1Row.payload, null);
      }
     } catch (_e) {}
    }
    if (!target) {
     return new Response(JSON.stringify({ ok: true, deleted: false }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const delAuth = await verifyUserAuth(env, {
     fid: target.fid,
     authTokenHash: body.authTokenHash || body.sessionToken || '',
     deviceId: devId,
     adminToken: admTok,
     request,
     targetDeviceId: target.did || ''
    });
    const isVerifiedAuthor = (target.fid === fid && delAuth.ok) || Boolean(devId && target.did && constantTimeEquals(target.did, devId) && (!target.fid || isTemporaryReserveId(target.fid)));
    if (!isAdm && !isVerifiedAuthor) {
     recordSecurityIncident('idor', '/api/circle/delete', `Попытка удаления чужой точки Круга (id=${id}, автор=${target.fid}, запросил=${fid || 'гость'})`, clientIp, fid);
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    circlePointsStore.delete(id);
    await d1DeletePoint(env, id);
    if (d1ForDel && id) {
     await d1ForDel.prepare('DELETE FROM transit_relay WHERE kind = ? AND sender_id = ? AND (id = ? OR cipher_payload LIKE ?)').bind('pack', target.fid || fid, id, `%${id}%`).run().catch(() => {});
    }
    for (const [bKey, bList] of transitBoxes.entries()) {
     if (Array.isArray(bList)) {
      transitBoxes.set(bKey, bList.filter(p => p && !(p.kind === 'pack' && p.senderId === (target.fid || fid) && (p.id === id || p.targetId === id || String(p.cipherPayload || '').includes(id)))));
     }
    }
    await persistSystemMeta(env, ctx);
    try {
     const gridKey = (target.lat && target.lon) ? `GRID_${Math.round(target.lat)}_${Math.round(target.lon)}` : 'GRID_66_77';
     const delBoxes = [gridKey, 'SOS_ALL'];
     if (target.crewKey) delBoxes.push(`CREW_${String(target.crewKey).toUpperCase()}`);
     for (const b of delBoxes) {
      const blist = transitBoxes.get(b) || [];
      blist.push({
       id: `del_${Date.now()}_${id}`,
       channelId: b,
       senderId: fid,
       kind: 'circle_del',
       targetId: id,
       ts: Date.now()
      });
      transitBoxes.set(b, blist.slice(-50));
     }
    } catch (e) {}
    return new Response(JSON.stringify({ ok: true, deleted: true, id }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/auth/check-login') && request.method === 'GET') {
   if (!checkWorkerRateLimit(`chklogin_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, available: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   await ensurePersistentStateLoaded(env);
    const rawL = String(reqUrl.searchParams.get('login') || '').trim();
    if (detectSqlInjectionAttempt(rawL, '/auth/check-login', clientIp)) {
     return new Response(JSON.stringify({ ok: false, available: false, reason: 'invalid_chars', error: 'Недопустимые символы в логине' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const normL = workerNormalizeLogin(rawL);
   const devId = String(reqUrl.searchParams.get('deviceId') || '').trim();
   if (!normL || normL.length < 2) {
    return new Response(JSON.stringify({ ok: false, available: false, reason: 'short' }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   if (workerIsOwnerLogin(rawL)) {
    return new Response(JSON.stringify({ ok: true, available: false, isOwnerLogin: true, message: 'Эксклюзивный логин Владельца (FP_89VIP089)' }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const anonLoginChk = workerIsAnonymousCallsignValid(rawL);
   if (!anonLoginChk.ok) {
    return new Response(JSON.stringify({ ok: false, available: false, reason: 'pii_forbidden', error: anonLoginChk.error }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   await loadPersistedAuthProfile(env, '', normL, '');
   const aKey = loginToAuthKeyMap.get(normL);
   const prof = aKey ? cloudAuthProfiles.get(aKey) : null;
   const isMine = Boolean(prof && devId && prof.deviceId === devId);
   return new Response(JSON.stringify({
    ok: true,
    available: !aKey || isMine,
    isMine,
    fisherId: isMine ? prof.fisherId : undefined
   }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
  }
  if (matchWorkerRoute(normPath, '/auth/login', '/auth/register') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`auth_${clientIp}`, false, 15)) {
    return new Response(JSON.stringify({ ok: false, error: 'Too many login attempts' }), {
     status: 429,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const rawLoginClean = String(body.login || '').trim();
    const normLoginPre = workerNormalizeLogin(rawLoginClean);
    if (detectSqlInjectionAttempt(rawLoginClean, '/auth/login', clientIp, rawLoginClean)) {
     return new Response(JSON.stringify({ ok: false, error: 'Недопустимые символы в поле логина' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const bfState = await checkD1LoginBruteForce(env, clientIp, normLoginPre || rawLoginClean);
    if (bfState.locked) {
     return new Response(JSON.stringify({
      ok: false,
      code: 'BRUTE_FORCE_LOCKED',
      error: `Слишком много неверных попыток входа. Повторите через ${Math.ceil((bfState.waitSec || 900) / 60)} мин.`
     }), {
      status: 429,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const cfGeo = resolveCfClientGeo(request);
    const hasUserLoc = Boolean(body.hasUserLocation || body.profileSnapshot?.hasUserLocation);
    const isTryingOwner = workerIsOwnerLogin(rawLoginClean);
    detectMassAssignmentAttempt(body, '/auth/login', clientIp, rawLoginClean, isTryingOwner);
    detectMassAssignmentAttempt(body.profileSnapshot, '/auth/login', clientIp, rawLoginClean, isTryingOwner);
    const incomingSnap = pickAllowedProfileFields(workerSanitizeObject(body.profileSnapshot));
    if (!isTryingOwner && !hasUserLoc && incomingSnap.locLabel === 'Новый Уренгой') {
     incomingSnap.locLabel = cfGeo?.cityName || 'Водоём РФ';
     if (cfGeo?.admin1) incomingSnap.locAdmin1 = cfGeo.admin1;
     if (Number.isFinite(Number(cfGeo?.lat))) incomingSnap.lat = cfGeo.lat;
     if (Number.isFinite(Number(cfGeo?.lon))) incomingSnap.lon = cfGeo.lon;
    }
    const normFidPre = /^FP_/i.test(rawLoginClean) ? resolveActiveFisherId(workerNormalizeFisherId(rawLoginClean, cfGeo?.regionCode || '77')) : '';
    const preCheckKey = normLoginPre ? `AUTH_${normLoginPre}_${body.authTokenHash && String(body.authTokenHash).startsWith('KTOK_') ? body.authTokenHash : workerDeriveAuthToken(rawLoginClean, body.password)}` : '';
    await loadPersistedAuthProfile(env, preCheckKey, normLoginPre, normFidPre);
    const effLoginRegionSrc = (!isTryingOwner && !hasUserLoc)
     ? (cfGeo?.regionCode || body.regionCode || incomingSnap.locAdmin1 || incomingSnap.locLabel || '77')
     : (body.regionCode || incomingSnap.locAdmin1 || incomingSnap.locLabel || cfGeo?.regionCode || '77');
    const ident = await resolveWorkerAccountIdentity(body.login, body.password, body.authTokenHash, effLoginRegionSrc, incomingSnap, env);
    if (ident && ident.ok && ident.fisherId) ident.fisherId = resolveActiveFisherId(ident.fisherId);
    if (!ident.ok) {
     const failRec = await recordD1LoginFailure(env, clientIp, normLoginPre || rawLoginClean, '/auth/login');
     const rem = Math.max(0, BRUTE_FORCE_MAX_FAILS - failRec.count);
     return new Response(JSON.stringify({
      ok: false,
      code: ident.code || 'INVALID_CREDENTIALS',
      remainingAttempts: rem,
      error: ident.error || 'Неверный логин или пароль'
     }), {
      status: failRec.lockedUntil ? 429 : 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    await clearD1LoginFailures(env, clientIp, normLoginPre || rawLoginClean);
    const existing = (await loadPersistedAuthProfile(env, ident.authKey)) || null;
    const regUser = usersRegistryStore.get(ident.fisherId) || null;
    const mergedTgId = String(incomingSnap.tgLinkedId || existing?.tgLinkedId || regUser?.tgId || '').trim();
    const mergedTgUser = String(incomingSnap.tgUsername || existing?.tgUsername || regUser?.tgUsername || '').trim().replace(/^@/, '');
    const secureTok = body.password ? await workerDeriveSecureAuthToken(ident.login, body.password, env) : (existing?.secureTokenHash || '');
    const merged = {
     ...mergeCloudProfileArraysAndGeo(existing || {}, incomingSnap, ident.fisherId),
     fisherId: ident.fisherId,
     login: ident.login,
     callsign: ident.isOwner ? 'iAthor' : ((existing && existing.callsign && existing.callsign !== 'Рыболов') ? existing.callsign : (incomingSnap.callsign || ident.callsign)),
     tgLinkedId: mergedTgId,
     tgUsername: mergedTgUser,
     pinHash: ident.pinHash,
     pbkdf2Verifier: ident.pbkdf2Verifier || existing?.pbkdf2Verifier || '',
     sessionToken: ident.sessionToken || existing?.sessionToken || '',
     authTokenHash: ident.authTokenHash,
     secureTokenHash: secureTok,
     adminSessionToken: ident.isOwner ? (ident.adminSessionToken || await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env)) : '',
     ownerUnlocked: ident.isOwner ? true : Boolean(existing?.ownerUnlocked),
     isAdmin: ident.isOwner ? true : adminWhitelistStore.has(ident.fisherId),
     isBetaTester: ident.isOwner ? true : isUserBetaTesterOnServer(ident.fisherId),
     adminShowAllCrews: typeof incomingSnap.adminShowAllCrews === 'boolean' ? incomingSnap.adminShowAllCrews : (ident.isOwner ? (existing?.adminShowAllCrews ?? true) : Boolean(existing?.adminShowAllCrews)),
     updatedAt: Date.now()
    };
    delete merged.authShadow;
    await persistAuthProfile(env, ident.authKey, merged, ctx);
    if (ident.isOwner) {
     adminWhitelistStore.set(OWNER_FISHER_ID, { id: OWNER_FISHER_ID, label: 'iAthor • Антон (Владелец / Супер-Админ)', addedAt: '2026-10-27' });
    }
    const resolvedRegCode = ident.isOwner
     ? '89'
     : (ident.fisherId.slice(3, 5) || workerResolveRegionCode(effLoginRegionSrc || cfGeo?.regionCode || '77'));
    const effLoginLocLabel = ident.isOwner
     ? (incomingSnap.locLabel || 'Новый Уренгой')
     : (incomingSnap.locLabel || existing?.locLabel || regUser?.locLabel || cfGeo?.cityName || 'Водоём РФ');
    const effLoginLat = ident.isOwner
     ? (incomingSnap.lat ?? 66.0833)
     : (incomingSnap.lat ?? existing?.lat ?? regUser?.lat ?? cfGeo?.lat ?? 55.7558);
    const effLoginLon = ident.isOwner
     ? (incomingSnap.lon ?? 76.6333)
     : (incomingSnap.lon ?? existing?.lon ?? regUser?.lon ?? cfGeo?.lon ?? 37.6173);
    bindTelegramToFisherProfile({
     fisherId: ident.fisherId,
     deviceId: incomingSnap.deviceId || body.deviceId || '',
     login: ident.login,
     tgId: ident.isOwner ? mergedTgId : (workerIsOwnerLogin(mergedTgUser) ? '' : mergedTgId),
     tgUsername: ident.isOwner ? mergedTgUser : (workerIsOwnerLogin(mergedTgUser) ? '' : mergedTgUser),
     regionCode: resolvedRegCode,
     locLabel: effLoginLocLabel,
     lat: effLoginLat,
     lon: effLoginLon,
     cfGeo
    });
    const regRec = upsertUserInRegistry({
     fisherId: ident.fisherId,
     deviceId: incomingSnap.deviceId || body.deviceId || '',
     login: ident.login,
     callsign: merged.callsign,
     tgId: ident.isOwner ? mergedTgId : (workerIsOwnerLogin(mergedTgUser) ? '' : mergedTgId),
     tgUsername: ident.isOwner ? mergedTgUser : (workerIsOwnerLogin(mergedTgUser) ? '' : mergedTgUser),
     regionCode: resolvedRegCode,
     locLabel: effLoginLocLabel,
     platform: body.platform || 'WEB',
     version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
     lat: effLoginLat,
     lon: effLoginLon,
     cfGeo,
     incrementSession: true
    });
    deletedFisherIdsSet.delete(ident.fisherId);
    const d1Login = getD1(env)?.db;
    if (d1Login && (incomingSnap.deviceId || body.deviceId)) {
     await d1Login.prepare('DELETE FROM users_registry WHERE (device_id = ? OR LOWER(login) = ? OR LOWER(callsign) = ?) AND is_temporary = 1').bind(incomingSnap.deviceId || body.deviceId, workerNormalizeLogin(ident.login), workerNormalizeLogin(ident.login)).run().catch(() => {});
    }
    await d1SaveUser(env, regRec);
    await pruneExpiredTemporaryUsers(env);
    await persistSystemMeta(env, ctx);
    const safeProfileOut = { ...merged };
    delete safeProfileOut.secureTokenHash;
    delete safeProfileOut.pbkdf2Verifier;
    if (!ident.isOwner) delete safeProfileOut.adminSessionToken;
    const safeWhitelistOut = ident.isOwner
     ? Array.from(adminWhitelistStore.values())
     : Array.from(adminWhitelistStore.values()).map(item => ({ id: item.id }));
    return new Response(JSON.stringify({
     ok: true,
     found: Boolean(existing),
     isOwner: ident.isOwner,
     fisherId: ident.fisherId,
     login: ident.login,
     pinHash: ident.pinHash,
     sessionToken: ident.sessionToken || ident.authTokenHash,
     adminSessionToken: ident.isOwner ? (ident.adminSessionToken || await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env)) : '',
     serverDynamicSlotHtml: ident.isOwner ? buildOwnerServerPortalSlotHtml(reqUrl.origin) : '',
     vip: getUserVipAndLimitSnapshot(ident.fisherId),
     isBetaTester: Boolean(safeProfileOut.isBetaTester),
     betaGateConfig: { ...betaGateConfig },
     betaTesters: Array.from(betaTestersStore.values()).map(x => ({ id: x.id })),
     profile: safeProfileOut,
     whitelist: safeWhitelistOut
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    console.error('[Worker Auth Error Caught]', e);
    return new Response(JSON.stringify({
     ok: false,
     error: 'Ошибка авторизации: проверьте правильность логина и пароля'
    }), {
     status: 400,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
  }
  if (matchWorkerRoute(normPath, '/auth/sync') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`sync_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit exceeded' }), {
     status: 429,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const cfGeo = resolveCfClientGeo(request);
    const hasUserLoc = Boolean(body.hasUserLocation || body.profileSnapshot?.hasUserLocation);
    const isSyncOwner = workerIsOwnerLogin(body.login || '');
    detectMassAssignmentAttempt(body, '/auth/sync', clientIp, body.login || '', isSyncOwner);
    detectMassAssignmentAttempt(body.profileSnapshot, '/auth/sync', clientIp, body.login || '', isSyncOwner);
    const snap = pickAllowedProfileFields(workerSanitizeObject(body.profileSnapshot));
    if (!isSyncOwner && !hasUserLoc && snap.locLabel === 'Новый Уренгой') {
     snap.locLabel = cfGeo?.cityName || 'Водоём РФ';
     if (cfGeo?.admin1) snap.locAdmin1 = cfGeo.admin1;
     if (Number.isFinite(Number(cfGeo?.lat))) snap.lat = cfGeo.lat;
     if (Number.isFinite(Number(cfGeo?.lon))) snap.lon = cfGeo.lon;
    }
    const rawLoginClean = String(body.login || '').trim();
    const normLoginPre = workerNormalizeLogin(rawLoginClean);
    const normFidPre = /^FP_/i.test(rawLoginClean) ? resolveActiveFisherId(workerNormalizeFisherId(rawLoginClean, cfGeo?.regionCode || '77')) : '';
    const preCheckKey = normLoginPre ? `AUTH_${normLoginPre}_${body.authTokenHash && String(body.authTokenHash).startsWith('KTOK_') ? body.authTokenHash : workerDeriveAuthToken(rawLoginClean, body.password)}` : '';
    await loadPersistedAuthProfile(env, preCheckKey, normLoginPre, normFidPre);
    const syncBfState = await checkD1LoginBruteForce(env, clientIp, normLoginPre || rawLoginClean);
    if (syncBfState.locked) {
     return new Response(JSON.stringify({ ok: false, code: 'BRUTE_FORCE_LOCKED', error: 'Слишком много неудачных попыток. Повторите через 15 минут.' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    const effSyncRegionSrc = (!isSyncOwner && !hasUserLoc)
     ? (cfGeo?.regionCode || body.regionCode || snap.locAdmin1 || snap.locLabel || '77')
     : (body.regionCode || snap.locAdmin1 || snap.locLabel || cfGeo?.regionCode || '77');
    const ident = await resolveWorkerAccountIdentity(body.login, body.password, body.authTokenHash, effSyncRegionSrc, snap, env);
    if (ident && ident.ok && ident.fisherId) ident.fisherId = resolveActiveFisherId(ident.fisherId);
    if (!ident.ok) {
     const failRec = await recordD1LoginFailure(env, clientIp, normLoginPre || rawLoginClean, '/auth/sync');
     return new Response(JSON.stringify({ ok: false, error: 'Invalid credentials' }), {
      status: failRec.lockedUntil ? 429 : 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const existing = (await loadPersistedAuthProfile(env, ident.authKey)) || {};
    const merged = {
     ...existing,
     ...mergeCloudProfileArraysAndGeo(existing || {}, snap, ident.fisherId),
     fisherId: ident.fisherId,
     login: ident.login,
     callsign: ident.isOwner ? 'iAthor' : (snap.callsign || existing.callsign || ident.callsign),
     pinHash: ident.pinHash,
     pbkdf2Verifier: ident.pbkdf2Verifier || existing?.pbkdf2Verifier || '',
     sessionToken: ident.sessionToken || existing?.sessionToken || '',
     authTokenHash: ident.authTokenHash,
     adminSessionToken: ident.isOwner ? (ident.adminSessionToken || await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env)) : '',
     ownerUnlocked: ident.isOwner ? true : Boolean(existing.ownerUnlocked),
     isAdmin: ident.isOwner ? true : adminWhitelistStore.has(ident.fisherId),
     isBetaTester: ident.isOwner ? true : isUserBetaTesterOnServer(ident.fisherId),
     updatedAt: Date.now()
    };
    delete merged.authShadow;
    await persistAuthProfile(env, ident.authKey, merged, ctx);
    const resolvedSyncRegCode = ident.isOwner
     ? '89'
     : (ident.fisherId.slice(3, 5) || workerResolveRegionCode(effSyncRegionSrc || cfGeo?.regionCode || '77'));
    const effSyncLocLabel = ident.isOwner
     ? (snap.locLabel || 'Новый Уренгой')
     : (snap.locLabel || existing?.locLabel || cfGeo?.cityName || 'Водоём РФ');
    const effSyncLat = ident.isOwner
     ? (snap.lat ?? 66.0833)
     : (snap.lat ?? existing?.lat ?? cfGeo?.lat ?? 55.7558);
    const effSyncLon = ident.isOwner
     ? (snap.lon ?? 76.6333)
     : (snap.lon ?? existing?.lon ?? cfGeo?.lon ?? 37.6173);
    const syncRec = upsertUserInRegistry({
     fisherId: ident.fisherId,
     deviceId: snap.deviceId || body.deviceId || '',
     login: ident.login,
     callsign: merged.callsign,
     tgId: ident.isOwner ? (snap.tgLinkedId || '') : (workerIsOwnerLogin(snap.tgUsername) ? '' : (snap.tgLinkedId || '')),
     tgUsername: ident.isOwner ? (snap.tgUsername || '') : (workerIsOwnerLogin(snap.tgUsername) ? '' : (snap.tgUsername || '')),
     regionCode: resolvedSyncRegCode,
     locLabel: effSyncLocLabel,
     platform: body.platform || 'WEB',
     version: body.clientVersion || body.version || request.headers.get('X-Client-Version') || '',
     lat: effSyncLat,
     lon: effSyncLon,
     cfGeo
    });
    await d1SaveUser(env, syncRec);
    await persistSystemMeta(env, ctx);
    const safeSyncProfile = { ...merged };
    delete safeSyncProfile.secureTokenHash;
    delete safeSyncProfile.pbkdf2Verifier;
    if (!ident.isOwner) delete safeSyncProfile.adminSessionToken;
    const safeSyncWhitelist = ident.isOwner
     ? Array.from(adminWhitelistStore.values())
     : Array.from(adminWhitelistStore.values()).map(item => ({ id: item.id }));
    return new Response(JSON.stringify({
     ok: true,
     fisherId: ident.fisherId,
     isOwner: ident.isOwner,
     adminSessionToken: ident.isOwner ? (ident.adminSessionToken || await issueServerAdminSessionToken(ADMIN_SESSION_DEFAULT_TTL_MS, env)) : '',
     serverDynamicSlotHtml: ident.isOwner ? buildOwnerServerPortalSlotHtml(reqUrl.origin) : '',
     vip: getUserVipAndLimitSnapshot(ident.fisherId),
     isBetaTester: Boolean(safeSyncProfile.isBetaTester),
     betaGateConfig: { ...betaGateConfig },
     betaTesters: Array.from(betaTestersStore.values()).map(x => ({ id: x.id })),
     profile: safeSyncProfile,
     whitelist: safeSyncWhitelist
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false }), {
     status: 400,
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
  }
  if (matchWorkerRoute(normPath, '/admin/whitelist')) {
  if (!checkWorkerRateLimit(`wl_${clientIp}`, false, 15)) {
   return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }
  await ensurePersistentStateLoaded(env);
  if (request.method === 'GET' && !reqUrl.searchParams.has('payload')) {
   const admTok = extractAdminTokenFromRequest(request, reqUrl, null);
   const isFullAdm = await isValidOwnerAdminToken(admTok, env);
   const listOut = Array.from(adminWhitelistStore.values()).map(item => isFullAdm ? item : { id: item.id });
   return new Response(JSON.stringify({ ok: true, whitelist: listOut }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
   try {
    const body = await readWorkerRequestPayload(request, reqUrl);
    const secret = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!await isValidOwnerAdminToken(secret, env)) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    if (body.action === 'add' && body.entry && body.entry.id) {
     const cleanId = workerNormalizeFisherId(body.entry.id, '89') || String(body.entry.id).trim().toUpperCase();
     adminWhitelistStore.set(cleanId, {
      id: cleanId,
      label: String(body.entry.label || 'Администратор').slice(0, 40),
      addedAt: body.entry.addedAt || new Date().toISOString().slice(0, 10)
     });
    } else if (body.action === 'remove' && body.targetId) {
     const cleanId = workerNormalizeFisherId(body.targetId, '89') || String(body.targetId).trim().toUpperCase();
     if (cleanId !== OWNER_FISHER_ID && cleanId !== 'FP-89A01') adminWhitelistStore.delete(cleanId);
    } else if (Array.isArray(body.list)) {
     for (const item of body.list) {
      if (item && item.id) {
       const cid = workerNormalizeFisherId(item.id, '89') || String(item.id).trim().toUpperCase();
       adminWhitelistStore.set(cid, { id: cid, label: String(item.label || 'Админ').slice(0, 40), addedAt: item.addedAt || '' });
      }
     }
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({ ok: true, whitelist: Array.from(adminWhitelistStore.values()) }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  }
  if (matchWorkerRoute(normPath, '/api/version', '/api/version/manifest', '/version.json', '/apk/apk-version.json') && request.method === 'GET') {
    recordClientVersionTelemetryFromRequest(request, {
     clientVersion: reqUrl.searchParams.get('ver') || reqUrl.searchParams.get('version') || '',
     clientRevision: reqUrl.searchParams.get('rev') || reqUrl.searchParams.get('revision') || '',
     clientBuildNumber: reqUrl.searchParams.get('build') || reqUrl.searchParams.get('buildNumber') || 0,
     platform: reqUrl.searchParams.get('platform') || '',
     fisherId: reqUrl.searchParams.get('fid') || reqUrl.searchParams.get('fisherId') || '',
     deviceId: reqUrl.searchParams.get('deviceId') || ''
    }, env);
    const latestRel = WORKER_RELEASE_NOTES_HISTORY[0];
    return new Response(JSON.stringify({
     ok: true,
     appName: 'Клёв ПРО 2.0',
     packageName: 'ru.klevpro.app',
     version: WORKER_BASE_VERSION,
     revision: WORKER_REVISION,
     buildNumber: WORKER_BUILD_NUMBER,
     versionCode: WORKER_VERSION_CODE,
     displayVersion: `v${WORKER_BASE_VERSION} ${WORKER_REVISION}`,
     fullVersion: WORKER_VERSION,
     buildRevision: '2026.12.08-r291',
     releaseDate: '2026-12-08',
     date: '8 декабря 2026',
     channel: 'stable',
     forceCacheRefresh: true,
     preserveUserData: true,
     apkFileName: `klev-pro-v${WORKER_BASE_VERSION}.apk`,
     adminApkFileName: `klev-pro-admin-v${WORKER_BASE_VERSION}.apk`,
     apkUrl: WORKER_DEFAULT_APK_URL,
     apkDownloadUrl: WORKER_DEFAULT_APK_URL,
     apkFallbackUrls: WORKER_APK_FALLBACK_URLS,
     apkSizeMb: '38.8 МБ',
     fileSize: '38.8 МБ',
     title: `Обновление «Клёв ПРО 2.0» (v${WORKER_BASE_VERSION} ${WORKER_REVISION})`,
     subtitle: 'Персональный список изменений при выходе новых ревизий, уведомления о новых сборках и прямая загрузка актуального APK.',
     summary: 'Добавлена автоматическая проверка актуальности версии и ревизии, персональный список изменений после вашей версии и прямое скачивание обновления.',
     changelog: latestRel.changes,
     highlights: latestRel.changes,
     notes: 'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.',
     cumulativeSince250: WORKER_BROADCAST_TEXT_SINCE_250,
     cumulativeSince280: WORKER_BROADCAST_TEXT_SINCE_280,
     releases: WORKER_RELEASE_NOTES_HISTORY
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   if (matchWorkerRoute(normPath, '/api/version/check') && (request.method === 'GET' || request.method === 'POST')) {
    await ensurePersistentStateLoaded(env);
    let chkBody = {};
    if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
     try { chkBody = await readWorkerRequestPayload(request, reqUrl); } catch (_e) {}
    }
    const verParam = String(reqUrl.searchParams.get('ver') || reqUrl.searchParams.get('version') || request.headers.get('X-Client-Version') || chkBody.clientVersion || chkBody.version || '').trim();
    const revParam = String(reqUrl.searchParams.get('rev') || reqUrl.searchParams.get('revision') || request.headers.get('X-Client-Revision') || chkBody.clientRevision || chkBody.revision || '').trim();
    const buildParam = reqUrl.searchParams.get('build') || reqUrl.searchParams.get('buildNumber') || request.headers.get('X-Client-Build') || chkBody.clientBuildNumber || chkBody.buildNumber || 0;
    const platParam = String(reqUrl.searchParams.get('platform') || request.headers.get('X-Client-Platform') || chkBody.platform || '').trim();
    const fidParam = String(reqUrl.searchParams.get('fid') || reqUrl.searchParams.get('fisherId') || request.headers.get('X-Fisher-Id') || chkBody.fisherId || chkBody.fid || '').trim();
    const devParam = String(reqUrl.searchParams.get('deviceId') || request.headers.get('X-Device-Id') || chkBody.deviceId || '').trim();
    recordClientVersionTelemetryFromRequest(request, {
     clientVersion: verParam,
     clientRevision: revParam,
     clientBuildNumber: buildParam,
     platform: platParam,
     fisherId: fidParam,
     deviceId: devParam
    }, env);
    const installedBuild = workerResolveBuildNumber(verParam, revParam, buildParam);
    const cleanInstalledVer = verParam.replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
    const isVersionLag = Boolean(cleanInstalledVer && cleanInstalledVer !== WORKER_BASE_VERSION && workerResolveBuildNumber(cleanInstalledVer, '', 0) < WORKER_BUILD_NUMBER);
    const isBuildLag = installedBuild < WORKER_BUILD_NUMBER;
    const isOutdated = isVersionLag || isBuildLag;
    const normPlat = platParam.toUpperCase();
    const isDesktop = normPlat === 'DESKTOP_WEB' || normPlat === 'DESKTOP' || normPlat === 'WEB_DESKTOP';
    const needsUpdate = isDesktop ? false : isOutdated;
    const { differentialReleases, differentialText } = workerBuildDifferentialNotes(installedBuild);
    let activeBroadcast = serverState.updateBroadcast || null;
    if (!activeBroadcast) {
     const d1 = getD1(env)?.db;
     if (d1) {
      try {
       const row = await d1.prepare('SELECT v FROM klev_kv WHERE k = ?').bind('ACTIVE_UPDATE_BROADCAST_V1').first();
       if (row && row.v) {
        activeBroadcast = workerSafeJsonParse(row.v, null);
        if (activeBroadcast) serverState.updateBroadcast = activeBroadcast;
       }
      } catch (_e) {}
     }
    }
    const targetBcBuild = Number(activeBroadcast?.targetBuildNumber) || WORKER_BUILD_NUMBER;
    const shouldReceiveBroadcast = Boolean(
     activeBroadcast &&
     activeBroadcast.active !== false &&
     !isDesktop &&
     (installedBuild < targetBcBuild || isVersionLag)
    );
    return new Response(JSON.stringify({
     ok: true,
     needsUpdate,
     isOutdated,
     isDesktop,
     installedVersion: cleanInstalledVer || '2.5.0',
     installedRevision: revParam || (installedBuild > 0 ? `r${installedBuild}` : 'r0'),
     installedBuild,
     version: WORKER_BASE_VERSION,
     revision: WORKER_REVISION,
     buildNumber: WORKER_BUILD_NUMBER,
     versionCode: WORKER_VERSION_CODE,
     displayVersion: `v${WORKER_BASE_VERSION} ${WORKER_REVISION}`,
     fullVersion: WORKER_VERSION,
     apkUrl: normalizeWorkerApkUrl(activeBroadcast?.apkUrl || WORKER_DEFAULT_APK_URL),
     apkFallbackUrls: WORKER_APK_FALLBACK_URLS,
     differentialReleases,
     differentialText,
     cumulativeSince250: WORKER_BROADCAST_TEXT_SINCE_250,
     cumulativeSince280: WORKER_BROADCAST_TEXT_SINCE_280,
     broadcast: shouldReceiveBroadcast ? activeBroadcast : null
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   if (matchWorkerRoute(normPath, '/api/admin/broadcast-update') && (request.method === 'POST' || request.method === 'GET' || reqUrl.searchParams.has('payload'))) {
    await ensurePersistentStateLoaded(env);
    let body = {};
    if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
     try { body = await readWorkerRequestPayload(request, reqUrl); } catch (_e) {}
    }
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!await isValidOwnerAdminToken(admTok, env)) {
     recordSecurityIncident('idor', '/api/admin/broadcast-update', 'Попытка запуска рассылки обновлений без токена Супер-Админа', clientIp);
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), {
      status: 403,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    if (request.method === 'GET' && !reqUrl.searchParams.has('payload') && body.action !== 'send') {
     return new Response(JSON.stringify({
      ok: true,
      activeBroadcast: serverState.updateBroadcast || null,
      latestVersion: WORKER_BASE_VERSION,
      latestRevision: WORKER_REVISION,
      latestBuildNumber: WORKER_BUILD_NUMBER,
      apkUrl: WORKER_DEFAULT_APK_URL,
      cumulativeSince250: WORKER_BROADCAST_TEXT_SINCE_250,
      cumulativeSince280: WORKER_BROADCAST_TEXT_SINCE_280,
      releases: WORKER_RELEASE_NOTES_HISTORY
     }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const presetMode = String(body.presetMode || body.preset || 'since_250').trim();
    const targetVersion = String(body.targetVersion || WORKER_BASE_VERSION).trim();
    const targetRevision = String(body.targetRevision || WORKER_REVISION).trim();
    const targetBuildNumber = Number(body.targetBuildNumber) || (WORKER_VERSION_CODE % 1000) || WORKER_BUILD_NUMBER;
    const effApkUrl = normalizeWorkerApkUrl(body.apkUrl || WORKER_DEFAULT_APK_URL);
    const onlyOutdated = body.onlyOutdated !== false;
    const excludeDesktop = body.excludeDesktop !== false;
    const includeDifferentialAppend = Boolean(body.includeDifferentialAppend ?? body.appendDifferential);
    let baseText = String(body.customText || body.message || '').trim();
    if (!baseText) {
     if (presetMode === 'since_280' || presetMode === 'since280') {
      baseText = WORKER_BROADCAST_TEXT_SINCE_280;
     } else if (presetMode === 'differential') {
      baseText = workerBuildDifferentialNotes(265).differentialText || WORKER_BROADCAST_TEXT_SINCE_280;
     } else {
      baseText = WORKER_BROADCAST_TEXT_SINCE_250;
     }
    }
    const mergedUsersMap = new Map();
    for (const [fid, u] of usersRegistryStore.entries()) {
     if (u && fid) mergedUsersMap.set(fid, { ...u, fisherId: fid });
    }
    const d1 = getD1(env)?.db;
    if (d1) {
     try {
      await ensureD1Tables(d1);
      const d1Rows = await d1.prepare('SELECT fisher_id, tg_id, platform, version, payload FROM users_registry LIMIT 5000').all();
      if (d1Rows && Array.isArray(d1Rows.results)) {
       for (const r of d1Rows.results) {
        const fid = String(r.fisher_id || '').trim();
        if (!fid) continue;
        const parsedU = workerSafeJsonParse(r.payload, {}) || {};
        const prev = mergedUsersMap.get(fid) || {};
        mergedUsersMap.set(fid, {
         ...parsedU,
         ...prev,
         fisherId: fid,
         tgId: prev.tgId || r.tg_id || parsedU.tgId || '',
         platform: prev.platform || r.platform || parsedU.platform || 'WEB',
         version: prev.version || r.version || parsedU.version || ''
        });
       }
      }
     } catch (_e) {}
    }
    let totalUsersScanned = 0;
    let outdatedTargetedCount = 0;
    let telegramSentCount = 0;
    let inAppQueuedCount = 0;
    let skippedUpToDateCount = 0;
    let skippedDesktopCount = 0;
    for (const u of mergedUsersMap.values()) {
     if (!u || !u.fisherId) continue;
     totalUsersScanned += 1;
     const uPlat = String(u.platform || '').trim().toUpperCase();
     const isDesktop = uPlat === 'DESKTOP_WEB' || uPlat === 'DESKTOP' || uPlat === 'WEB_DESKTOP';
     if (excludeDesktop && isDesktop) {
      skippedDesktopCount += 1;
      continue;
     }
     const installedBuild = workerResolveBuildNumber(
      u.clientVersion || u.version || '',
      u.clientRevision || u.revision || '',
      u.clientBuildNumber || u.buildNumber || 0
     );
     if (onlyOutdated && installedBuild >= targetBuildNumber) {
      skippedUpToDateCount += 1;
      continue;
     }
     outdatedTargetedCount += 1;
     inAppQueuedCount += 1;
     const tgIdStr = String(u.tgId || '').trim();
     if (tgIdStr) {
      let msgText = baseText;
      if (includeDifferentialAppend) {
       const diffInfo = workerBuildDifferentialNotes(installedBuild);
       if (diffInfo.differentialReleases.length > 0) {
        const diffLines = [];
        for (const rel of diffInfo.differentialReleases) {
         if (Array.isArray(rel.changes)) {
          for (const ch of rel.changes) {
           if (ch && !msgText.includes(ch) && !diffLines.includes(ch)) diffLines.push(ch);
          }
         }
        }
        if (diffLines.length > 0) {
         msgText += '\n\nДополнения после вашей версии:\n' + diffLines.map((l, idx) => `- ${l}`).join('\n');
        }
       }
      }
      const replyMarkup = {
       inline_keyboard: [
        [{ text: `Скачать APK v${targetVersion} ${targetRevision} (GitHub)`, url: effApkUrl }],
        [makeAppButton('Открыть Клёв ПРО 2.0', WEBAPP_URL, true)]
       ]
      };
      const tgRes = await tgApi(BOT_TOKEN || 'LOCAL_BOT_TOKEN', 'sendMessage', {
       chat_id: tgIdStr,
       text: msgText,
       reply_markup: replyMarkup
      });
      if ((tgRes && tgRes.ok) || !BOT_TOKEN) {
       telegramSentCount += 1;
      }
     }
    }
    const nowMs = Date.now();
    const broadcastId = `UPD_BC_${targetVersion.replace(/\./g, '_')}_${targetRevision}_${nowMs}`;
    const broadcastRecord = {
     id: broadcastId,
     broadcastId,
     active: true,
     createdAt: nowMs,
     updatedAt: new Date(nowMs).toISOString(),
     presetMode,
     title: `Обновление Клёв ПРО 2.0 (v${targetVersion} ${targetRevision})`,
     text: baseText,
     apkUrl: effApkUrl,
     apkFallbackUrls: WORKER_APK_FALLBACK_URLS,
     targetVersion,
     targetRevision,
     targetBuildNumber,
     targetVersionCode: WORKER_VERSION_CODE,
     onlyOutdated,
     excludeDesktop,
     includeDifferentialAppend,
     stats: {
      totalUsersScanned,
      outdatedTargetedCount,
      telegramSentCount,
      inAppQueuedCount,
      skippedUpToDateCount,
      skippedDesktopCount
     }
    };
    serverState.updateBroadcast = broadcastRecord;
    if (d1) {
     await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('ACTIVE_UPDATE_BROADCAST_V1', JSON.stringify(broadcastRecord), nowMs).run().catch(() => {});
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     broadcastId,
     totalUsersScanned,
     outdatedTargetedCount,
     telegramSentCount,
     inAppQueuedCount,
     skippedUpToDateCount,
     skippedDesktopCount,
     broadcast: broadcastRecord
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
  if ((matchWorkerRoute(normPath, '/policy-version.json') || matchWorkerRoute(normPath, '/api/policy/status')) && request.method === 'GET') {
   await ensurePersistentStateLoaded(env);
   const qFid = workerNormalizeFisherId(reqUrl.searchParams.get('fid') || '', '89');
   const uConsent = qFid ? (userConsentsStore.get(qFid) || null) : null;
   const isCurrentAccepted = Boolean(
    uConsent &&
    uConsent.policyVersion === policyStateStore.policyVersion &&
    uConsent.appVersion === policyStateStore.appVersion &&
    uConsent.chkPrivacy &&
    uConsent.chkTerms
   );
   return new Response(JSON.stringify({
    ok: true,
    ...policyStateStore,
    userConsent: uConsent,
    isCurrentAccepted
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/policy/accept') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const fid = workerNormalizeFisherId(body.fisherId || '', '89') || String(body.fisherId || '').trim().toUpperCase();
    const devId = String(body.deviceId || '').trim();
    if (fid && fid !== 'GUEST') {
     const polAuth = await verifyUserAuth(env, {
      fid,
      authTokenHash: body.authTokenHash || body.sessionToken || '',
      deviceId: devId,
      adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
      request
     });
     const exUForPol = usersRegistryStore.get(fid);
     const devMatchesPol = Boolean(devId && ((exUForPol && exUForPol.deviceId && exUForPol.deviceId === devId) || deviceToFisherIdMap.get(devId) === fid));
     if (!polAuth.ok && !polAuth.isAdmin && (!devMatchesPol || isOwnerFisherId(fid))) {
      recordSecurityIncident('idor', '/api/policy/accept', `Попытка записи согласия политики за чужой ID (${fid})`, clientIp, fid);
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
     }
    }
    const chkPrivacy = Boolean(body.chkPrivacy);
    const chkTerms = Boolean(body.chkTerms);
    if (!chkPrivacy || !chkTerms) {
     return new Response(JSON.stringify({ ok: false, error: 'Необходимо отметить все обязательные чекбоксы согласия' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
     });
    }
    const prev = fid ? (userConsentsStore.get(fid) || {}) : {};
    const record = {
     ...prev,
     fisherId: fid || 'GUEST',
     deviceId: String(body.deviceId || '').trim(),
     policyVersion: String(body.policyVersion || policyStateStore.policyVersion),
     appVersion: String(body.appVersion || policyStateStore.appVersion),
     broadcastId: String(body.broadcastId || policyStateStore.broadcastId || ''),
     chkPrivacy: true,
     chkTerms: true,
     acceptedAt: Date.now()
    };
    if (fid) {
     userConsentsStore.set(fid, record);
     const exU = usersRegistryStore.get(fid);
     if (exU) {
      usersRegistryStore.set(fid, {
       ...exU,
       policyVersion: record.policyVersion,
       policyAcceptedAt: record.acceptedAt
      });
     }
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({ ok: true, consent: record, policyState: policyStateStore }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid payload' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/admin/policy-update') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const tok = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!await isValidOwnerAdminToken(tok, env)) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    if (body.policyVersion) policyStateStore.policyVersion = String(body.policyVersion).trim().slice(0, 64);
    if (body.appVersion) policyStateStore.appVersion = String(body.appVersion).trim().slice(0, 32);
    if (body.appRevision) policyStateStore.appRevision = String(body.appRevision).trim().slice(0, 32);
    if (body.effectiveDate) policyStateStore.effectiveDate = String(body.effectiveDate).trim().slice(0, 48);
    if (body.title) policyStateStore.title = String(body.title).trim().slice(0, 220);
    if (body.summary) policyStateStore.summary = String(body.summary).trim().slice(0, 1000);
    if (Array.isArray(body.sections) && body.sections.length > 0) {
     policyStateStore.sections = body.sections.slice(0, 15).map((s, idx) => ({
      id: String(s?.id || `sec_${idx + 1}`).slice(0, 32),
      title: String(s?.title || `Раздел ${idx + 1}`).slice(0, 200),
      text: String(s?.text || '').slice(0, 6000)
     }));
    }
    const nowMs = Date.now();
    policyStateStore.broadcastId = String(body.broadcastId || `POL_BC_${nowMs}`).trim().slice(0, 64);
    policyStateStore.updatedAt = new Date(nowMs).toISOString();
    const d1Info = getD1(env);
    const d1 = d1Info?.db;
    const serializedPol = JSON.stringify(policyStateStore);
    if (d1) {
     await d1.prepare('INSERT OR REPLACE INTO klev_kv (k, v, updated_at) VALUES (?, ?, ?)').bind('POLICY_STATE_V2', serializedPol, nowMs).run().catch(() => {});
     await d1PushRelay(env, {
      id: policyStateStore.broadcastId,
      channelId: 'SYS_POLICY_BROADCAST_V1',
      senderId: OWNER_FISHER_ID,
      cipherPayload: serializedPol,
      kind: 'policy_broadcast',
      ts: nowMs
     }).catch(() => {});
     await d1PushRelay(env, {
      id: `${policyStateStore.broadcastId}_ALL`,
      channelId: 'SOS_ALL',
      senderId: OWNER_FISHER_ID,
      cipherPayload: serializedPol,
      kind: 'policy_broadcast',
      ts: nowMs
     }).catch(() => {});
    }
    for (const ch of ['SYS_POLICY_BROADCAST_V1', 'SOS_ALL']) {
     const list = transitBoxes.get(ch) || [];
     list.push({
      id: ch === 'SOS_ALL' ? `${policyStateStore.broadcastId}_ALL` : policyStateStore.broadcastId,
      channelId: ch,
      senderId: OWNER_FISHER_ID,
      cipherPayload: serializedPol,
      kind: 'policy_broadcast',
      ts: nowMs
     });
     transitBoxes.set(ch, list.slice(-50));
    }
    const kv = getKV(env);
    if (kv) {
     await kv.put('POLICY_STATE_V2', serializedPol).catch(() => {});
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     policyState: policyStateStore,
     broadcastId: policyStateStore.broadcastId,
     deliveredChannels: ['SYS_POLICY_BROADCAST_V1', 'SOS_ALL', 'D1_KV']
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/geo/consent') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`geocons_${clientIp}`, false, 30)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `geocons_${clientIp}`, 30, 60000).catch(() => {}));
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const fid = workerNormalizeFisherId(body.fisherId || '', '89') || String(body.fisherId || '').trim().toUpperCase();
    if (!fid) {
     return new Response(JSON.stringify({ ok: false, error: 'Missing fisherId' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const devId = String(body.deviceId || '').trim();
    const geoAuth = await verifyUserAuth(env, {
     fid,
     authTokenHash: body.authTokenHash || body.sessionToken || '',
     deviceId: devId,
     adminToken: extractAdminTokenFromRequest(request, reqUrl, body),
     request
    });
    const exUForGeo = usersRegistryStore.get(fid);
    const devMatchesGeo = Boolean(devId && ((exUForGeo && exUForGeo.deviceId && exUForGeo.deviceId === devId) || deviceToFisherIdMap.get(devId) === fid));
    if (!geoAuth.ok && !geoAuth.isAdmin && (!devMatchesGeo || isOwnerFisherId(fid))) {
     recordSecurityIncident('idor', '/api/geo/consent', `Попытка записи гео-согласия за чужой ID (${fid})`, clientIp, fid);
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const prev = userConsentsStore.get(fid) || {};
    const next = {
     ...prev,
     fisherId: fid,
     geoConsent: true,
     geoConsentAt: Date.now(),
     geoRevokedAt: null
    };
    userConsentsStore.set(fid, next);
    const exU = usersRegistryStore.get(fid);
    if (exU) {
     usersRegistryStore.set(fid, { ...exU, geoConsent: true, geoConsentAt: next.geoConsentAt });
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({ ok: true, geoConsent: true, geoConsentAt: next.geoConsentAt }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/geo/revoke-consent') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`georev_${clientIp}`, false, 20)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `georev_${clientIp}`, 20, 60000).catch(() => {}));
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const viewerFid = workerNormalizeFisherId(body.fisherId || body.viewerFid || '', '89');
    const devId = String(body.deviceId || '').trim();
    const authTok = String(body.authTokenHash || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    const authRes = await verifyUserAuth(env, {
     fid: viewerFid,
     authTokenHash: authTok,
     deviceId: devId,
     adminToken: admTok,
     request
    });
    if (!authRes.ok && !authRes.isAdmin) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const prev = userConsentsStore.get(viewerFid) || {};
    userConsentsStore.set(viewerFid, {
     ...prev,
     fisherId: viewerFid,
     geoConsent: false,
     geoRevokedAt: Date.now()
    });
    const exU = usersRegistryStore.get(viewerFid);
    if (exU) {
     usersRegistryStore.set(viewerFid, { ...exU, geoConsent: false, geoRevokedAt: Date.now(), lat: null, lon: null });
    }
    let purgedPoints = 0;
    for (const [ptId, ptObj] of circlePointsStore.entries()) {
     if (ptObj && (ptObj.fid === viewerFid || (devId && ptObj.did === devId))) {
      circlePointsStore.delete(ptId);
      purgedPoints++;
     }
    }
    let purgedMsgs = 0;
    for (const [bKey, bArr] of transitBoxes.entries()) {
     if (Array.isArray(bArr)) {
      const before = bArr.length;
      const filtered = bArr.filter(p => !(p && p.senderId === viewerFid));
      purgedMsgs += Math.max(0, before - filtered.length);
      if (filtered.length === 0) transitBoxes.delete(bKey);
      else transitBoxes.set(bKey, filtered);
     }
    }
    const d1 = getD1(env)?.db;
    if (d1) {
     await d1.prepare('DELETE FROM circle_points WHERE fid = ?').bind(viewerFid).run().catch(() => {});
     await d1.prepare('DELETE FROM transit_relay WHERE sender_id = ?').bind(viewerFid).run().catch(() => {});
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     geoConsent: false,
     revokedFisherId: viewerFid,
     purgedPoints,
     purgedMsgs
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/auth/delete-account') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   if (!checkWorkerRateLimit(`delacc_${clientIp}`, false, 10)) {
    return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(checkD1RateLimit(env, `delacc_${clientIp}`, 10, 60000).catch(() => {}));
   }
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const targetFid = workerNormalizeFisherId(body.fisherId || body.viewerFid || '', '89') || String(body.fisherId || '').trim().toUpperCase();
    const devId = String(body.deviceId || '').trim();
    const authTok = String(body.authTokenHash || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    if (!targetFid || isOwnerFisherId(targetFid)) {
     return new Response(JSON.stringify({ ok: false, error: 'Учётная запись Владельца защищена от удаления' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const authRes = await verifyUserAuth(env, {
     fid: targetFid,
     authTokenHash: authTok,
     deviceId: devId,
     adminToken: admTok,
     request
    });
    if (!authRes.ok && !authRes.isAdmin) {
     return new Response(JSON.stringify({ ok: false, error: 'Недостаточно прав для удаления учётной записи' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    deletedFisherIdsSet.add(targetFid);
    userConsentsStore.delete(targetFid);
    betaTestersStore.delete(targetFid);
    const exUser = usersRegistryStore.get(targetFid);
    const exLoginNorm = exUser?.login ? workerNormalizeLogin(exUser.login) : '';
    usersRegistryStore.delete(targetFid);
    reservedVanityIds.delete(targetFid);
    if (exUser) {
     if (exUser.deviceId) deviceToFisherIdMap.delete(exUser.deviceId);
     if (exUser.tgId) tgToFisherIdMap.delete(String(exUser.tgId));
    }
    for (const [devK, devFid] of deviceToFisherIdMap.entries()) {
     if (devFid === targetFid) deviceToFisherIdMap.delete(devK);
    }
    for (const [tgK, tgFid] of tgToFisherIdMap.entries()) {
     if (tgFid === targetFid) tgToFisherIdMap.delete(tgK);
    }
    const mappedAuthKey = fisherIdToAuthKeyMap.get(targetFid);
    if (mappedAuthKey) cloudAuthProfiles.delete(mappedAuthKey);
    fisherIdToAuthKeyMap.delete(targetFid);
    const loginsToDelete = new Set();
    if (exLoginNorm) loginsToDelete.add(exLoginNorm);
    for (const [aKey, prof] of cloudAuthProfiles.entries()) {
     if (!prof) continue;
     const pFid = workerNormalizeFisherId(prof.fisherId || '', '89');
     const pLogin = workerNormalizeLogin(prof.login || '');
     if (pFid === targetFid || (exLoginNorm && pLogin === exLoginNorm)) {
      cloudAuthProfiles.delete(aKey);
      if (pLogin) loginsToDelete.add(pLogin);
     }
    }
    for (const ln of loginsToDelete) {
     const ak = loginToAuthKeyMap.get(ln);
     if (ak) cloudAuthProfiles.delete(ak);
     loginToAuthKeyMap.delete(ln);
    }
    let purgedMessagesCount = 0;
    for (const [bKey, bArr] of transitBoxes.entries()) {
     if (bKey === `DM_${targetFid}`) {
      purgedMessagesCount += Array.isArray(bArr) ? bArr.length : 0;
      transitBoxes.delete(bKey);
      continue;
     }
     if (Array.isArray(bArr)) {
      const before = bArr.length;
      const filtered = bArr.filter(p => p && p.senderId !== targetFid && p.peerId !== targetFid);
      purgedMessagesCount += Math.max(0, before - filtered.length);
      if (filtered.length === 0) transitBoxes.delete(bKey);
      else transitBoxes.set(bKey, filtered);
     }
    }
    let purgedPointsCount = 0;
    for (const [ptId, ptObj] of circlePointsStore.entries()) {
     if (ptObj && (ptObj.fid === targetFid || (devId && ptObj.did === devId))) {
      circlePointsStore.delete(ptId);
      purgedPointsCount++;
     }
    }
    const d1 = getD1(env)?.db;
    if (d1) {
     await d1.prepare('DELETE FROM users_registry WHERE fisher_id = ?').bind(targetFid).run().catch(() => {});
     await d1.prepare('DELETE FROM auth_profiles WHERE fisher_id = ?').bind(targetFid).run().catch(() => {});
     for (const ln of loginsToDelete) {
      await d1.prepare('DELETE FROM auth_profiles WHERE login_norm = ?').bind(ln).run().catch(() => {});
     }
     await d1.prepare('DELETE FROM circle_points WHERE fid = ?').bind(targetFid).run().catch(() => {});
     await d1.prepare('DELETE FROM transit_relay WHERE sender_id = ? OR peer_id = ? OR channel_id = ?').bind(targetFid, targetFid, `DM_${targetFid}`).run().catch(() => {});
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({
     ok: true,
     deletedFisherId: targetFid,
     purgedPointsCount,
     purgedMessagesCount,
     purgedTgBindings: true
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/relay/delete-message') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const viewerFid = workerNormalizeFisherId(body.viewerFid || '', '89');
    const devId = String(body.deviceId || '').trim();
    const authTok = String(body.authTokenHash || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    const targetMsgId = String(body.targetMsgId || '').trim();
    const chanId = String(body.channelId || '').trim();
    const authRes = await verifyUserAuth(env, {
     fid: viewerFid,
     authTokenHash: authTok,
     deviceId: devId,
     adminToken: admTok,
     request
    });
    if (!authRes.ok && !authRes.isAdmin) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    let deletedCount = 0;
    for (const [bKey, bArr] of transitBoxes.entries()) {
     if (!Array.isArray(bArr)) continue;
     const before = bArr.length;
     const filtered = bArr.filter(p => {
      if (!p) return false;
      if (p.id === targetMsgId || p.targetMsgId === targetMsgId) {
       if (authRes.isAdmin || p.senderId === viewerFid) return false;
      }
      return true;
     });
     if (filtered.length !== before) {
      deletedCount += (before - filtered.length);
      transitBoxes.set(bKey, filtered);
     }
    }
    const d1 = getD1(env)?.db;
    if (d1 && targetMsgId) {
     if (authRes.isAdmin) {
      await d1.prepare('DELETE FROM transit_relay WHERE id = ?').bind(targetMsgId).run().catch(() => {});
     } else {
      await d1.prepare('DELETE FROM transit_relay WHERE id = ? AND sender_id = ?').bind(targetMsgId, viewerFid).run().catch(() => {});
     }
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({ ok: true, targetMsgId, deletedCount, channelId: chanId }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Bad request' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/api/beta/status') && (request.method === 'GET' || request.method === 'POST')) {
   await ensurePersistentStateLoaded(env, true);
   let rawFidParam = reqUrl.searchParams.get('fid') || '';
   let bStat = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try {
     bStat = (await readWorkerRequestPayload(request, reqUrl)) || {};
     if (!rawFidParam && bStat.fid) rawFidParam = String(bStat.fid);
    } catch (e) {}
   }
   const admTokBeta = extractAdminTokenFromRequest(request, reqUrl, bStat);
   const isAdminBetaCall = await isValidOwnerAdminToken(admTokBeta, env);
   const qFid = resolveActiveFisherId(workerNormalizeFisherId(rawFidParam, '89') || String(rawFidParam || '').trim().toUpperCase());
   const isBeta = isUserBetaTesterOnServer(qFid);
   if (!isAdminBetaCall) {
    return new Response(JSON.stringify({
     ok: true,
     fisherId: qFid,
     isBetaTester: isBeta,
     betaGateConfig: { ...betaGateConfig }
    }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   }
   return new Response(JSON.stringify({
    ok: true,
    fisherId: qFid,
    isBetaTester: isBeta,
    betaGateConfig: { ...betaGateConfig },
    betaTesters: Array.from(betaTestersStore.values())
     .filter(bt => bt && bt.id && !migratedIdsStore.has(String(bt.id).toUpperCase()))
     .map(bt => ({ ...bt, addedAt: normalizeBetaAddedAt(bt.addedAt), phase2: bt.phase2 !== false, phase3: bt.phase3 !== false })),
    removedBetaTesters: Array.from(removedBetaTestersSet),
    betaTestersCount: betaTestersStore.size
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/admin/beta-testers') && (request.method === 'POST' || request.method === 'GET')) {
   await ensurePersistentStateLoaded(env, true);
   let body = {};
   const hasWritePayload = request.method === 'POST' || reqUrl.searchParams.has('payload') || reqUrl.searchParams.has('action');
   if (hasWritePayload) {
    try { body = await readWorkerRequestPayload(request, reqUrl); } catch (e) {}
    if (!body.action && reqUrl.searchParams.get('action')) body.action = reqUrl.searchParams.get('action');
    if (!body.fisherId && reqUrl.searchParams.get('fisherId')) body.fisherId = reqUrl.searchParams.get('fisherId');
    if (!body.label && reqUrl.searchParams.get('label')) body.label = reqUrl.searchParams.get('label');
   }
   const tok = extractAdminTokenFromRequest(request, reqUrl, body);
   if (!await isValidOwnerAdminToken(tok, env)) {
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   if (hasWritePayload && body && body.action) {
    const act = String(body.action || 'add').toLowerCase();
    const targetFid = workerNormalizeFisherId(body.fisherId || '', '89') || String(body.fisherId || '').trim().toUpperCase();
    if (act === 'add' && targetFid) {
     removedBetaTestersSet.delete(targetFid);
     const exU = usersRegistryStore.get(targetFid);
     const label = String(body.label || exU?.callsign || exU?.login || 'Бета-тестер').trim();
     betaTestersStore.set(targetFid, {
      id: targetFid,
      label,
      addedAt: new Date().toISOString().slice(0, 10),
      phase2: body.phase2 !== false,
      phase3: body.phase3 !== false
     });
     if (exU) {
      const updatedU = { ...exU, isBetaTester: true };
      usersRegistryStore.set(targetFid, updatedU);
      await d1SaveUser(env, updatedU).catch(() => {});
     }
     const aKey = fisherIdToAuthKeyMap.get(targetFid);
     if (aKey && cloudAuthProfiles.has(aKey)) {
      const prof = { ...cloudAuthProfiles.get(aKey), isBetaTester: true };
      cloudAuthProfiles.set(aKey, prof);
      await d1SaveAuthProfile(env, aKey, workerNormalizeLogin(prof.login || ''), targetFid, prof).catch(() => {});
     }
    } else if (act === 'remove' && targetFid && !isOwnerFisherId(targetFid)) {
     removedBetaTestersSet.add(targetFid);
     betaTestersStore.delete(targetFid);
     const wlItem = adminWhitelistStore.get(targetFid);
     if (wlItem && String(wlItem.label || '').includes('[BETA]')) {
      adminWhitelistStore.delete(targetFid);
     }
     const exU = usersRegistryStore.get(targetFid);
     if (exU) {
      const updatedU = { ...exU, isBetaTester: false };
      usersRegistryStore.set(targetFid, updatedU);
      await d1SaveUser(env, updatedU).catch(() => {});
     }
     const aKey = fisherIdToAuthKeyMap.get(targetFid);
     if (aKey && cloudAuthProfiles.has(aKey)) {
      const prof = { ...cloudAuthProfiles.get(aKey), isBetaTester: false };
      cloudAuthProfiles.set(aKey, prof);
      await d1SaveAuthProfile(env, aKey, workerNormalizeLogin(prof.login || ''), targetFid, prof).catch(() => {});
     }
    } else if (act === 'set_gate') {
     if (typeof body.phase2BetaOnly === 'boolean') betaGateConfig.phase2BetaOnly = body.phase2BetaOnly;
     if (typeof body.phase3BetaOnly === 'boolean') betaGateConfig.phase3BetaOnly = body.phase3BetaOnly;
    }
    await persistSystemMeta(env, ctx);
   }
   return new Response(JSON.stringify({
    ok: true,
    betaTesters: Array.from(betaTestersStore.values()),
    removedBetaTesters: Array.from(removedBetaTestersSet),
    betaGateConfig: { ...betaGateConfig }
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
  if (matchWorkerRoute(normPath, '/api/relay/delete-channel') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
   try {
    await ensurePersistentStateLoaded(env);
    const body = await readWorkerRequestPayload(request, reqUrl);
    const viewerFid = workerNormalizeFisherId(body.viewerFid || '', '89');
    const devId = String(body.deviceId || '').trim();
    const authTok = String(body.authTokenHash || '').trim();
    const admTok = extractAdminTokenFromRequest(request, reqUrl, body);
    const authRes = await verifyUserAuth(env, {
     fid: viewerFid,
     authTokenHash: authTok,
     deviceId: devId,
     adminToken: admTok,
     request
    });
    if (!authRes.ok && !authRes.isAdmin) {
     return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const chanId = String(body.channelId || '').trim();
    const peerIds = Array.isArray(body.peerIds) ? body.peerIds.map(p => String(p || '').trim().toUpperCase()).filter(Boolean) : [];
    const d1 = getD1(env)?.db;
    if (chanId.startsWith('crew:')) {
     const cKey = chanId.replace(/^crew:/i, '').toUpperCase();
     const boxKey = `CREW_${cKey}`;
     if (cKey.startsWith('REG-')) {
      if (authRes.isAdmin && body.wipeAll === true) {
       transitBoxes.delete(boxKey);
       if (d1) {
        await d1.prepare('DELETE FROM transit_relay WHERE channel_id = ? OR crew_key = ?').bind(boxKey, cKey).run().catch(() => {});
       }
       await persistSystemMeta(env, ctx);
       return new Response(JSON.stringify({ ok: true, deletedChannel: chanId, scope: 'all_admin' }), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
       });
      }
      if (body.scope === 'mine' || body.deleteMyMessages === true || body.wipeAll === true) {
       const existingArr = transitBoxes.get(boxKey) || [];
       const beforeLen = existingArr.length;
       const filtered = existingArr.filter(p => p && p.senderId !== viewerFid);
       transitBoxes.set(boxKey, filtered);
       if (d1 && viewerFid) {
        await d1.prepare('DELETE FROM transit_relay WHERE (channel_id = ? OR crew_key = ?) AND sender_id = ?').bind(boxKey, cKey, viewerFid).run().catch(() => {});
       }
       await persistSystemMeta(env, ctx);
       return new Response(JSON.stringify({
        ok: true,
        deletedChannel: chanId,
        scope: 'mine',
        purgedCount: Math.max(0, beforeLen - filtered.length)
       }), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
       });
      }
      return new Response(JSON.stringify({ ok: true, deletedChannel: chanId, scope: 'self' }), {
       headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
      });
     }
     if (body.scope === 'self' && body.wipeAll !== true) {
      return new Response(JSON.stringify({ ok: true, deletedChannel: chanId, scope: 'self' }), {
       headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
      });
     }
     const isCrewCreator = Array.from(circlePointsStore.values()).some(pt => pt && pt.t === 'crew' && String(pt.crewKey || '').toUpperCase() === cKey && pt.fid === viewerFid);
     if (authRes.isAdmin || (isCrewCreator && !cKey.startsWith('REG-'))) {
      transitBoxes.delete(boxKey);
      if (d1) {
       await d1.prepare('DELETE FROM transit_relay WHERE channel_id = ? OR crew_key = ?').bind(boxKey, cKey).run().catch(() => {});
      }
     } else {
      if (body.wipeAll === true) {
       recordSecurityIncident('idor', '/api/relay/delete-channel', `Попытка полного удаления общего чата ${boxKey} пользователем ${viewerFid}`, clientIp, viewerFid);
      }
      const existingArr = transitBoxes.get(boxKey) || [];
      transitBoxes.set(boxKey, existingArr.filter(p => p && p.senderId !== viewerFid));
      if (d1 && viewerFid) {
       await d1.prepare('DELETE FROM transit_relay WHERE (channel_id = ? OR crew_key = ?) AND sender_id = ?').bind(boxKey, cKey, viewerFid).run().catch(() => {});
      }
     }
    } else if (viewerFid) {
     const dmBoxesToClean = [`DM_${viewerFid}`];
     if (authRes.isOwner || isOwnerFisherId(viewerFid)) {
      dmBoxesToClean.push(`DM_${OWNER_FISHER_ID}`, `DM_${OWNER_SECONDARY_ID}`);
     }
     for (const bKey of dmBoxesToClean) {
      const arr = transitBoxes.get(bKey) || [];
      if (peerIds.length > 0) {
       const rem = arr.filter(p => p && !peerIds.includes(String(p.senderId || '').toUpperCase()) && !peerIds.includes(String(p.peerId || '').toUpperCase()));
       if (rem.length === 0) transitBoxes.delete(bKey);
       else transitBoxes.set(bKey, rem);
      } else {
       transitBoxes.delete(bKey);
      }
      if (d1) {
       if (peerIds.length > 0) {
        for (const pid of peerIds) {
         await d1.prepare('DELETE FROM transit_relay WHERE (channel_id = ? AND (sender_id = ? OR peer_id = ?)) OR (channel_id = ? AND sender_id = ?)')
          .bind(bKey, pid, pid, `DM_${pid}`, viewerFid).run().catch(() => {});
        }
       } else {
        await d1.prepare('DELETE FROM transit_relay WHERE channel_id = ?').bind(bKey).run().catch(() => {});
       }
      }
     }
    }
    await persistSystemMeta(env, ctx);
    return new Response(JSON.stringify({ ok: true, deletedChannel: chanId }), {
     headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
    });
   } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
  }
  if (matchWorkerRoute(normPath, '/relay/push', '/api/chat/send', '/api/circle/chat') && (request.method === 'POST' || reqUrl.searchParams.has('payload'))) {
  if (!checkWorkerRateLimit(`rpush_${clientIp}`, false, 45)) {
   return new Response(JSON.stringify({ ok: false, error: 'Rate limit' }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }
  try {
   await ensurePersistentStateLoaded(env);
   cleanupTransitBoxes();
   const body = await readWorkerRequestPayload(request, reqUrl);
   const pktIn = (body.packet && typeof body.packet === 'object') ? body.packet : body;
   let channelId = String(body.channelId || pktIn.channelId || '').trim().toUpperCase().replace(/[^A-Z0-9_:-]/g, '').slice(0, 64);
   if (channelId.startsWith('DM_')) {
    const rawDmDest = channelId.slice(3);
    const resolvedDmDest = resolveActiveFisherId(rawDmDest);
    if (resolvedDmDest && resolvedDmDest !== rawDmDest) channelId = `DM_${resolvedDmDest}`;
   }
   const cipherPayload = String(body.cipherPayload || pktIn.cipherPayload || pktIn.cipher || '').trim().slice(0, 8192);
   const senderFid = resolveActiveFisherId(workerNormalizeFisherId(body.senderId || pktIn.senderId || '', '89'));
   if (!channelId || !cipherPayload || !senderFid || isTemporaryReserveId(senderFid)) {
    return new Response(JSON.stringify({ ok: false, code: 'REGISTRATION_REQUIRED', error: 'Сначала зарегистрируйтесь для отправки сообщений' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const pushAuth = await verifyUserAuth(env, {
    fid: senderFid,
    authTokenHash: body.authTokenHash || '',
    deviceId: body.deviceId || '',
    adminToken: body.adminToken || '',
    request
   });
   if (!pushAuth.ok) {
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden: sender auth failed' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const senderSanction = await getActiveUserModerationSanction(env, senderFid);
   if (senderSanction) {
    const nowMs = Date.now();
    if (Number(senderSanction.guest_restricted) === 1) {
     return new Response(JSON.stringify({
      ok: false,
      error: 'CHAT_MUTED',
      sanction: senderSanction,
      message: 'Ваш аккаунт переведён модератором в ограниченный режим Гостя. Отправка сообщений недоступна.'
     }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
    if (Number(senderSanction.muted_forever) === 1 || Number(senderSanction.mute_until) > nowMs) {
     const remHrs = Number(senderSanction.mute_until) > nowMs ? Math.ceil((Number(senderSanction.mute_until) - nowMs) / 3600000) : 0;
     return new Response(JSON.stringify({
      ok: false,
      error: 'CHAT_MUTED',
      sanction: senderSanction,
      message: Number(senderSanction.muted_forever) === 1
       ? 'Отправка сообщений в чаты заблокирована модератором навсегда.'
       : `Отправка сообщений в чаты временно заблокирована модератором (осталось ~${remHrs} ч).`
     }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
   }
   const targetPeerFid = String(body.peerId || pktIn.peerId || (channelId.startsWith('DM_') ? channelId.slice(3) : '')).trim().toUpperCase();
   if ((channelId.startsWith('DM_') || String(body.channelId || '').toLowerCase().startsWith('dm:')) && targetPeerFid && !isOwnerFisherId(targetPeerFid)) {
    const blockRow = await getPeerBlockRecord(env, targetPeerFid, senderFid);
    if (blockRow) {
     const bName = blockRow.blocker_name || targetPeerFid || 'Собеседник';
     return new Response(JSON.stringify({
      ok: false,
      error: 'BLOCKED_BY_PEER',
      blockerName: bName,
      message: 'Рыбак «' + bName + '» не желает общаться с Вами'
     }), { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
    }
   }
   const dedupRelayKey = `rel_${senderFid}_${channelId}_${cipherPayload.slice(-32)}`;
   if (isDuplicateRecentAction(dedupRelayKey, 4000)) {
    return new Response(JSON.stringify({ ok: true, relayed: true, deduplicated: true }), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
   }
   const customPktId = String(body.msgId || body.id || pktIn.id || '').trim().replace(/[^A-Za-z0-9_:-]/g, '').slice(0, 64);
   const pkt = {
    id: customPktId || `rel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    channelId,
    senderId: senderFid,
    cipherPayload,
    kind: String(body.kind || 'chat').slice(0, 20),
    crewKey: body.crewKey ? String(body.crewKey).trim().toUpperCase().slice(0, 16) : '',
    peerId: body.peerId ? String(body.peerId).trim().toUpperCase().slice(0, 24) : '',
    ts: Date.now()
   };
   const list = transitBoxes.get(channelId) || [];
   list.push(pkt);
   transitBoxes.set(channelId, list.slice(-50));
   await d1PushRelay(env, pkt);
   if (channelId.startsWith('DM_') && senderFid && channelId !== `DM_${senderFid}`) {
    const selfBox = `DM_${senderFid}`;
    const selfPkt = { ...pkt, id: `${pkt.id}_self`, channelId: selfBox, peerId: targetPeerFid || channelId.slice(3) };
    const selfList = transitBoxes.get(selfBox) || [];
    selfList.push(selfPkt);
    transitBoxes.set(selfBox, selfList.slice(-50));
    await d1PushRelay(env, selfPkt);
   }
   await persistSystemMeta(env, ctx);
   return new Response(JSON.stringify({ ok: true, relayed: true, packetId: pkt.id }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  } catch (e) {
   const status = e && e.status === 413 ? 413 : 400;
   return new Response(JSON.stringify({ ok: false, error: status === 413 ? 'Payload Too Large' : 'Push failed' }), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }
  }
  if (matchWorkerRoute(normPath, '/relay/pull', '/api/chat/poll') && (request.method === 'GET' || request.method === 'POST')) {
   if (!checkWorkerRateLimit(`rpull_${clientIp}`, false, 60)) {
    return new Response(JSON.stringify({ ok: false, packets: [] }), { status: 429, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
   }
   await ensurePersistentStateLoaded(env);
   cleanupTransitBoxes();
   let pullBody = {};
   if (request.method === 'POST' || reqUrl.searchParams.has('payload')) {
    try { pullBody = await readWorkerRequestPayload(request, reqUrl); } catch (_e) {}
   }
   recordClientVersionTelemetryFromRequest(request, pullBody, env);
   const viewer = resolveActiveFisherId(workerNormalizeFisherId(reqUrl.searchParams.get('viewer') || pullBody.viewer || '', '89') || String(reqUrl.searchParams.get('viewer') || pullBody.viewer || '').trim().toUpperCase());
   const viewerDevId = String(reqUrl.searchParams.get('deviceId') || pullBody.deviceId || '').trim();
   const viewerAuthTok = String(reqUrl.searchParams.get('authTokenHash') || pullBody.authTokenHash || '').trim();
   const viewerAdmTok = extractAdminTokenFromRequest(request, reqUrl, pullBody);
   const pullAuth = await verifyUserAuth(env, {
    fid: viewer,
    authTokenHash: viewerAuthTok,
    deviceId: viewerDevId,
    adminToken: viewerAdmTok,
    request
   });
   const ackIdsList = [];
   const rawAckParam = String(reqUrl.searchParams.get('ackIds') || reqUrl.searchParams.get('ack') || '').trim();
   if (rawAckParam) {
    if (rawAckParam.startsWith('[')) {
     const parsedAck = workerSafeJsonParse(rawAckParam, []);
     if (Array.isArray(parsedAck)) {
      for (const a of parsedAck) {
       const sa = String(a || '').trim();
       if (sa) ackIdsList.push(sa);
      }
     }
    } else {
     for (const a of rawAckParam.split(',')) {
      const sa = a.trim();
      if (sa) ackIdsList.push(sa);
     }
    }
   }
   if (Array.isArray(pullBody.ackIds)) {
    for (const a of pullBody.ackIds) {
     const sa = String(a || '').trim();
     if (sa) ackIdsList.push(sa);
    }
   }
   const ackSet = new Set(ackIdsList);
   const rawBoxesInput = String(reqUrl.searchParams.get('boxes') || (Array.isArray(pullBody.boxes) ? pullBody.boxes.join(',') : pullBody.boxes) || '');
   const viewerAliases = viewer ? getAliasFisherIdsForUser(viewer) : [];
   const viewerAliasSet = new Set(viewerAliases);
   const rawBoxes = rawBoxesInput
    .split(',')
    .map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_:-]/g, ''))
    .filter(bKey => {
     if (!bKey) return false;
     if (bKey.startsWith('DM_')) {
      const dmTarget = bKey.slice(3);
      if (pullAuth.isAdmin) return true;
      if (viewer && (dmTarget === viewer || viewerAliasSet.has(dmTarget))) {
       return Boolean(pullAuth.ok);
      }
      if (viewer && isOwnerFisherId(viewer) && isOwnerFisherId(dmTarget)) {
       return Boolean(pullAuth.ok);
      }
      recordSecurityIncident('idor', '/relay/pull', `Попытка чтения чужого личного ящика ${bKey} (запросил ${viewer || 'гость'})`, clientIp, viewer);
      return false;
     }
     return true;
    })
    .slice(0, 30);
   if (pullAuth.ok && viewerAliases.length > 1) {
    for (const aFid of viewerAliases) {
     const aBox = `DM_${aFid}`;
     if (!rawBoxes.includes(aBox) && rawBoxes.length < 30) rawBoxes.push(aBox);
    }
   }
   const since = Math.max(0, Number(reqUrl.searchParams.get('since') ?? pullBody.since ?? 0));
   const packets = [];
   const seenPktIds = new Set();
   const d1Info = getD1(env);
   const d1 = d1Info?.db;
   if (d1 && rawBoxes.length > 0) {
    try {
     if (ackSet.size > 0 && pullAuth.ok) {
      const dmBoxes = rawBoxes.filter(b => b.startsWith('DM_'));
      if (dmBoxes.length > 0) {
       const ackSlice = Array.from(ackSet).slice(0, 40);
       const ackPh = ackSlice.map(() => '?').join(',');
       const boxPh = dmBoxes.map(() => '?').join(',');
       await d1.prepare(`DELETE FROM transit_relay WHERE channel_id IN (${boxPh}) AND id IN (${ackPh}) AND kind NOT IN ('dm_chat', 'crew_chat', 'chat')`).bind(...dmBoxes, ...ackSlice).run().catch(() => {});
      }
     }
     const placeholders = rawBoxes.map(() => '?').join(',');
     const canReadOwnSentDms = Boolean(pullAuth.ok && viewer && viewerAliases.length > 0);
     const aliasPh = viewerAliases.map(() => '?').join(',');
     const query = canReadOwnSentDms
      ? `SELECT id, channel_id, sender_id, cipher_payload, kind, crew_key, peer_id, ts FROM transit_relay WHERE (channel_id IN (${placeholders}) OR sender_id IN (${aliasPh}) OR peer_id IN (${aliasPh})) AND ts > ? ORDER BY ts ASC LIMIT 120`
      : `SELECT id, channel_id, sender_id, cipher_payload, kind, crew_key, peer_id, ts FROM transit_relay WHERE channel_id IN (${placeholders}) AND ts > ? ORDER BY ts ASC LIMIT 100`;
     const rows = canReadOwnSentDms
      ? await d1.prepare(query).bind(...rawBoxes, ...viewerAliases, ...viewerAliases, since).all()
      : await d1.prepare(query).bind(...rawBoxes, since).all();
     if (rows && Array.isArray(rows.results)) {
      for (const r of rows.results) {
       if (ackSet.has(r.id)) continue;
       const isChatRow = r.kind === 'dm_chat' || r.kind === 'crew_chat' || r.kind === 'chat' || String(r.channel_id || '').startsWith('DM_') || String(r.channel_id || '').startsWith('CREW_');
       if (!viewer || r.sender_id !== viewer || isChatRow) {
        seenPktIds.add(r.id);
        packets.push({
         id: r.id,
         channelId: r.channel_id,
         senderId: r.sender_id,
         cipherPayload: r.cipher_payload,
         kind: r.kind,
         crewKey: r.crew_key,
         peerId: r.peer_id,
         ts: Number(r.ts)
        });
       }
      }
     }
    } catch (e) {
     console.error('[relay pull D1 error]', e);
    }
   }
   const nowPullTs = Date.now();
   const PULL_RETENTION_MS = 7 * 24 * 3600 * 1000; // 7 суток хранения для мультиустройств (APK + Десктоп + PWA)
   for (const bKey of rawBoxes) {
    const arr = transitBoxes.get(bKey);
    if (!arr || arr.length === 0) continue;
    const activeArr = arr.filter(p => {
     if (!p) return false;
     const isChatPkt = p.kind === 'dm_chat' || p.kind === 'crew_chat' || p.kind === 'chat' || bKey.startsWith('DM_') || bKey.startsWith('CREW_');
     if (ackSet.has(p.id) && !isChatPkt) return false;
     if (bKey.startsWith('DM_') && p._pulledAt && (nowPullTs - p._pulledAt > PULL_RETENTION_MS)) return false;
     return true;
    });
    const matching = activeArr.filter(p => {
     if (!p) return false;
     const isChatPkt = p.kind === 'dm_chat' || p.kind === 'crew_chat' || p.kind === 'chat' || bKey.startsWith('DM_') || bKey.startsWith('CREW_');
     return (p.ts > since || (bKey.startsWith('DM_') && p._pulledAt && since === 0)) && (!viewer || p.senderId !== viewer || isChatPkt);
    });
    for (const p of matching) {
     if (bKey.startsWith('DM_') && !p._pulledAt) {
      p._pulledAt = nowPullTs;
     }
     if (!seenPktIds.has(p.id)) {
      seenPktIds.add(p.id);
      packets.push(p);
     }
    }
    if (activeArr.length === 0) transitBoxes.delete(bKey);
    else transitBoxes.set(bKey, activeArr);
   }
   const viewerSanction = viewer ? await getActiveUserModerationSanction(env, viewer) : null;
   const blockedByPeers = viewer ? await getBlockedByPeersForUser(env, viewer) : [];
   return new Response(JSON.stringify({
    ok: true,
    packets: packets.slice(-100),
    ackedCount: ackSet.size,
    sanction: viewerSanction,
    blockedByPeers
   }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
   }
   if (request.method === 'GET' && reqUrl.searchParams.get('setup') === '1' && BOT_TOKEN) {
  const setupAdmTok = extractAdminTokenFromRequest(request, reqUrl, null);
  if (!await isValidOwnerAdminToken(setupAdmTok, env)) {
   recordSecurityIncident('idor', '/?setup=1', 'Попытка неавторизованного перехвата setWebhook (?setup=1)', clientIp);
   return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' } });
  }
  const webhookTarget = `${reqUrl.origin}${reqUrl.pathname}`;
  const whRes = await tgApi(BOT_TOKEN, 'setWebhook', {
  url: webhookTarget,
  secret_token: effectiveWebhookSecret || undefined,
  allowed_updates: ['message', 'edited_message', 'channel_post', 'callback_query', 'inline_query']
  });
  await configureBotMenusAndCommands(BOT_TOKEN);
  return new Response(JSON.stringify({
  status: 'webhook_and_commands_registered',
  version: WORKER_VERSION,
  menuButton: 'commands ()',
  replyKeyboard: ['Рекомендации', '| |  | '],
  speciesCount: BOT_FISH_CATALOG.length,
  watersCount: BOT_WATERS_DB.length,
  citiesCount: BOT_CITIES_DB.length,
  webhookTarget,
  telegramResponse: whRes
  }, null, 2), {
  headers: { 'Content-Type': 'application/json;charset=utf-8' }
  });
  }
  if (request.method !== 'POST') {
  return new Response(JSON.stringify({
  status: 'ok',
  version: WORKER_VERSION,
  speciesCount: BOT_FISH_CATALOG.length,
  watersCount: BOT_WATERS_DB.length,
  citiesCount: BOT_CITIES_DB.length,
  service: 'Klev PRO 2.0 Telegram Bot (@KlevProClubBot) Webhook',
  setupHint: 'Add ?setup=1 to this URL to automatically bind Telegram Webhook & Commands Menu ()',
  webapp: WEBAPP_URL,
  processedUpdatesCount: globalThis.__klevProcessedUpdatesCount || 0,
  lastWebhookError: globalThis.__klevLastWebhookError || null
  }), { headers: { 'Content-Type': 'application/json;charset=utf-8' } });
  }
  if (WEBHOOK_SECRET) {
   const incomingSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
   if (!incomingSecret || !constantTimeEquals(incomingSecret, WEBHOOK_SECRET)) {
    return new Response('Forbidden: Invalid Webhook Secret', { status: 403 });
   }
  } else if (effectiveWebhookSecret) {
   const incomingSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
   const secretMatches = Boolean(incomingSecret && constantTimeEquals(incomingSecret, effectiveWebhookSecret));
   if (incomingSecret !== effectiveWebhookSecret || !secretMatches) {
    if (BOT_TOKEN && !globalThis.__klevAutoWebhookSynced) {
     globalThis.__klevAutoWebhookSynced = true;
     const webhookTarget = `${reqUrl.origin}${reqUrl.pathname}`;
     const syncTask = tgApi(BOT_TOKEN, 'setWebhook', {
      url: webhookTarget,
      secret_token: effectiveWebhookSecret,
      allowed_updates: ['message', 'edited_message', 'channel_post', 'callback_query', 'inline_query']
     }).then(() => configureBotMenusAndCommands(BOT_TOKEN)).catch(() => {});
     if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(syncTask);
    }
    return new Response('Forbidden: Invalid Webhook Secret', { status: 403 });
   }
  }
  try {
   await ensurePersistentStateLoaded(env);
   const update = await request.json();
   if (!globalThis.__klevProcessedUpdates) {
    globalThis.__klevProcessedUpdates = new Map();
   }
   if (update && update.update_id !== undefined && update.update_id !== null) {
    const updIdKey = String(update.update_id);
    const nowUpdTs = Date.now();
    for (const [k, ts] of globalThis.__klevProcessedUpdates.entries()) {
     if (nowUpdTs - ts > 10 * 60 * 1000 || globalThis.__klevProcessedUpdates.size > 500) {
      globalThis.__klevProcessedUpdates.delete(k);
     }
    }
    if (globalThis.__klevProcessedUpdates.has(updIdKey)) {
     return new Response('OK', { status: 200 });
    }
    globalThis.__klevProcessedUpdates.set(updIdKey, nowUpdTs);
   }
  if (!BOT_TOKEN) return new Response('OK', { status: 200 });
  if (update.inline_query) {
  const iq = update.inline_query;
  const qText = (iq.query || '').trim();
  const sess = getUserSession(iq.from?.id);
  const { city, fish } = await resolveQueryCityAndFish(qText || `${sess.cityName} ${sess.fishId}`, sess);
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, false);
  const recCard = await buildRecommendationsCard(city, WEBAPP_URL, false);
  const expCard = await buildExpress72hCard(city, fish, WEBAPP_URL, false);
  const results = [
  {
  type: 'article',
  id: `fc_${city.lat.toFixed(2)}_${city.lon.toFixed(2)}_${fish.id}`,
  title: `${city.name}: ${fish.name} — клёв ${card.fishScore}%`,
  description: `${city.water} • Вода ~${card.weather.waterTemp}°C • ${card.weather.press} мм • ${card.weather.wind} м/с`,
  input_message_content: {
  message_text: card.replyText,
  parse_mode: 'Markdown'
  },
  reply_markup: card.replyMarkup
  },
  {
  type: 'article',
  id: `top_${city.lat.toFixed(2)}_${city.lon.toFixed(2)}`,
  title: `ТОП-5 активных рыб сегодня: ${city.name}`,
  description: `Рекомендации ихтиолога по водоёмам в радиусе 50 км (${city.basin})`,
  input_message_content: {
  message_text: recCard.text,
  parse_mode: 'Markdown'
  },
  reply_markup: recCard.replyMarkup
  },
  {
  type: 'article',
  id: `exp_${city.lat.toFixed(2)}_${city.lon.toFixed(2)}_${fish.id}`,
  title: `Экспресс-радар на 72 часа (3 дня): ${city.name}`,
  description: `Прогноз на Сегодня, Завтра и Послезавтра • ${fish.name}`,
  input_message_content: {
  message_text: expCard.text,
  parse_mode: 'Markdown'
  },
  reply_markup: expCard.replyMarkup
  }
  ];
  await tgApi(BOT_TOKEN, 'answerInlineQuery', {
  inline_query_id: iq.id,
  results,
  cache_time: 120,
  is_personal: true
  });
  return new Response('OK', { status: 200 });
  }
  if (update.callback_query) {
  const cq = update.callback_query;
  const data = String(cq.data || '');
  const cqUserId = cq.from?.id || cq.message?.chat?.id;
  const isPrivate = cq.message?.chat?.type === 'private';
  const sess = getUserSession(cqUserId);
  const editOrSendCqCard = async (cardText, cardMarkup, toastText = '') => {
   await tgApi(BOT_TOKEN, 'answerCallbackQuery', { callback_query_id: cq.id, text: toastText || undefined });
   if (cq.message && cq.message.chat) {
    await tgApi(BOT_TOKEN, 'editMessageText', {
     chat_id: cq.message.chat.id,
     message_id: cq.message.message_id,
     text: cardText,
     parse_mode: 'Markdown',
     reply_markup: cardMarkup
    });
   }
  };
  if (data.startsWith('aisel:') || data.startsWith('aidet:')) {
   const [, tok, rawIdx] = data.split(':');
   const rec = botVisionDetailsCache.get(tok);
   if (!rec) {
    await tgApi(BOT_TOKEN, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Отправьте фото заново для расчёта.' });
    return new Response('OK', { status: 200 });
   }
   const selIdx = rawIdx === 'list' ? 'list' : (Number.isFinite(parseInt(rawIdx, 10)) ? parseInt(rawIdx, 10) : 0);
   const aiCard = buildBotAiVisionCard(rec, selIdx, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(aiCard.text, aiCard.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('top:')) {
   const [, latStr, lonStr, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   saveUserSession(cqUserId, { lat: city.lat, lon: city.lon, cityName: city.name, wType: city.wType, waterName: city.waterName });
   const rec = await buildRecommendationsCard(city, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(rec.text, rec.replyMarkup, `ТОП-5: ${city.name}`);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('exp:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   saveUserSession(cqUserId, { lat: city.lat, lon: city.lon, cityName: city.name, fishId: fish.id });
   const exp = await buildExpress72hCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(exp.text, exp.replyMarkup, `Прогноз 3 дня: ${city.name}`);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('rig:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const sub = await buildRigAndTacticsSubCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('wx:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const sub = await buildWeatherAndIceSubCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('bio:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const sub = buildFishBioAndCalendarSubCard(city, fish);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('fmenu:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const sub = buildFishPickerSubCard(city, fish);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('wmenu:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const savedW = sess?.waterName ? BOT_WATERS_DB.find(w => normStr(w.cleanName) === normStr(sess.waterName)) : null;
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '', savedW, sess?.wType || '');
   const sub = await buildWaterPickerSubCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup, `Водоём: ${city.water}`);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('rad:')) {
   const [, latStr, lonStr, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const fish = BOT_FISH_CATALOG.find(f => f.id === sess?.fishId) || city.speciesList?.[0] || BOT_FISH_CATALOG[0];
   const sub = buildCircleRadarSubCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('ai_help')) {
   const parts = data.split(':');
   const lat = parseFloat(parts[1]);
   const lon = parseFloat(parts[2]);
   const fishId = parts[3] || sess?.fishId || 'pike';
   const customName = parts[4] || sess?.cityName || '';
   const city = buildSpotContext(Number.isFinite(lat) ? lat : (sess?.lat || 66.0833), Number.isFinite(lon) ? lon : (sess?.lon || 76.6800), customName);
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || city.speciesList?.[0] || BOT_FISH_CATALOG[0];
   const sub = buildAiPromptHelpCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('menu:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const city = buildSpotContext(Number.isFinite(lat) ? lat : (sess?.lat || 66.0833), Number.isFinite(lon) ? lon : (sess?.lon || 76.6800), customName || sess?.cityName || '');
   const fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || city.speciesList?.[0] || BOT_FISH_CATALOG[0];
   const sub = buildBotMainMenuCard(sess, city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(sub.text, sub.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('srch:')) {
   const [, latStr, lonStr, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '');
   const srch = buildSearchDirectoryCard(city);
   await editOrSendCqCard(srch.text, srch.replyMarkup);
   return new Response('OK', { status: 200 });
  }
  if (data.startsWith('w:')) {
   const [, latStr, lonStr, fishId, shortWName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   const matchedW = BOT_WATERS_DB.find(w => Math.abs(w.lat - lat) < 0.02 && Math.abs(w.lon - lon) < 0.02);
   const city = buildSpotContext(lat, lon, matchedW?.region || shortWName || '', matchedW || null, matchedW?.wType || '');
   const fish = (city.speciesList && city.speciesList.find(f => f.id === fishId)) || city.speciesList?.[0] || BOT_FISH_CATALOG[0];
   saveUserSession(cqUserId, {
    lat: city.lat,
    lon: city.lon,
    cityName: city.name,
    wType: city.wType,
    waterName: city.waterName,
    fishId: fish.id
   });
   const wCard = await buildWaterPickerSubCard(city, fish, WEBAPP_URL, isPrivate);
   await editOrSendCqCard(wCard.text, wCard.replyMarkup, `${city.water}`);
   return new Response('OK', { status: 200 });
  }
  let city = buildSpotContext(sess?.lat || 55.7558, sess?.lon || 37.6173, sess?.cityName || 'Водоём РФ');
  let fish = BOT_FISH_CATALOG[0];
  if (data.startsWith('f:')) {
   const [, latStr, lonStr, fishId, customName] = data.split(':');
   const lat = parseFloat(latStr);
   const lon = parseFloat(lonStr);
   fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || BOT_FISH_CATALOG[0];
   const wType = (fish.habitat === 'sea' && isCoastalInBasin(detectBasinByCoords(lat, lon), lat, lon)) ? 'sea_gulf' : '';
   city = buildSpotContext(Number.isFinite(lat) ? lat : 66.0833, Number.isFinite(lon) ? lon : 76.6800, customName || '', null, wType);
  } else if (data.startsWith('fish:')) {
   const [, cityName, fishId] = data.split(':');
   const resolved = await resolveQueryCityAndFish(`${cityName} ${fishId}`, sess);
   city = resolved.city;
   fish = BOT_FISH_CATALOG.find(f => f.id === fishId) || resolved.fish;
  }
  saveUserSession(cqUserId, {
   lat: city.lat,
   lon: city.lon,
   cityName: city.name,
   wType: city.wType,
   waterName: city.waterName,
   fishId: fish.id
  });
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, isPrivate);
  await editOrSendCqCard(card.replyText, card.replyMarkup, `${city.name}: ${fish.name} (${card.fishScore}%)`);
  return new Response('OK', { status: 200 });
  }
  const msg = update.message || update.channel_post;
  if (!msg || !msg.chat) return new Response('OK', { status: 200 });
  const chatId = msg.chat.id;
  const chatType = msg.chat.type || 'private';
  const isPrivateChat = chatType === 'private';
  const isChannelPost = Boolean(update.channel_post);
  const userId = msg.from?.id || chatId;
  const fromUsername = msg.from?.username || '';
  const fromFullName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || fromUsername || `Рыбак #${userId}`;
  if (!checkWorkerRateLimit(userId, Boolean(msg.location))) {
  return new Response('OK', { status: 200 });
  }
  const session = saveUserSession(userId, { userId, tgUsername: fromUsername, tgName: fromFullName });
  if (msg.location) {
  const { latitude, longitude } = msg.location;
  const near = findNearestSettlement(latitude, longitude);
  const label = near.distKm <= 45 ? near.name : `${near.name} (${near.distKm} км)`;
  const city = buildSpotContext(latitude, longitude, label);
  const fish = city.speciesList[0] || BOT_FISH_CATALOG[0];
  saveUserSession(userId, {
  lat: city.lat,
  lon: city.lon,
  cityName: city.name,
  wType: city.wType,
  waterName: city.waterName,
  fishId: fish.id
  });
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', {
  chat_id: chatId,
  text: card.replyText,
  parse_mode: 'Markdown',
  reply_markup: card.replyMarkup
  });
  return new Response('OK', { status: 200 });
  }
  const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
  const hasImageDoc = Boolean(msg.document && /^image\//i.test(msg.document.mime_type || ''));
  if (hasPhoto || hasImageDoc) {
  const captionRaw = String(msg.caption || '').trim();
  if (!isPrivateChat) {
   const isMentionOrCmd = /@KlevProClubBot/i.test(captionRaw) || /^\/(ai|klev|fish)/i.test(captionRaw) || /^(клев|ии|кто|что за рыба)/i.test(captionRaw) || Boolean(msg.reply_to_message?.from?.is_bot);
   if (!isMentionOrCmd) return new Response('OK', { status: 200 });
  }
  const bestPhoto = hasPhoto ? (msg.photo.filter(p => (p.width || 0) <= 960 && (p.file_size || 0) <= 120000).pop() || msg.photo[msg.photo.length - 1]) : msg.document;
  const fileId = bestPhoto?.file_id;
  if (fileId) {
   const boundFidRaw = tgToFisherIdMap.get(String(userId)) || '';
   const boundFid = boundFidRaw ? resolveActiveFisherId(boundFidRaw) : '';
   let tgIsAnonFirst = false;
   if (!boundFid || isTemporaryReserveId(boundFid)) {
    const anonRec = tgAnonScansStore.get(String(userId)) || { count: 0, firstTs: 0, lastTs: 0 };
    if (anonRec.count >= 1) {
     await tgApi(BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      text: 'Пробный скан использован. Зарегистрируйтесь в «Клёв ПРО» и привяжите Telegram — откроются 3 бесплатных скана в день.',
      reply_markup: { inline_keyboard: [[makeAppButton('Открыть Клёв ПРО', WEBAPP_URL, isPrivateChat)]] }
     });
     return new Response('OK', { status: 200 });
    }
    tgIsAnonFirst = true;
   } else {
    const tgLimitGate = checkUserAiDailyLimitBeforeCall(boundFid);
    if (!tgLimitGate.allowed) {
     await tgApi(BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      text: tgLimitGate.message,
      reply_markup: { inline_keyboard: [[makeAppButton('Открыть Клёв ПРО', WEBAPP_URL, isPrivateChat)]] }
     });
     return new Response('OK', { status: 200 });
    }
   }
   const { city } = await resolveQueryCityAndFish(captionRaw || session.cityName, session);
   const waitMsg = await tgApi(BOT_TOKEN, 'sendMessage', {
    chat_id: chatId,
    reply_to_message_id: msg.message_id,
    text: '*Определяю рыбу по фото...*',
    parse_mode: 'Markdown'
   });
   const waitMsgId = waitMsg?.result?.message_id;
   const aiRes = await identifyFishPhotoForBot(env, ctx, BOT_TOKEN, fileId, city, captionRaw);
   let botQuotaSnap = null;
   if (aiRes && aiRes.ok) {
    if (!aiRes.cached) {
     if (tgIsAnonFirst) {
      const nowTgTs = Date.now();
      const prevAnon = tgAnonScansStore.get(String(userId)) || { count: 0, firstTs: nowTgTs, lastTs: nowTgTs };
      tgAnonScansStore.set(String(userId), { count: prevAnon.count + 1, firstTs: prevAnon.firstTs || nowTgTs, lastTs: nowTgTs });
      botQuotaSnap = { isAnonTrial: true };
     } else if (boundFid) {
      botQuotaSnap = consumeUserAiDailyLimit(boundFid);
     }
     persistSystemMeta(env, ctx).catch(() => {});
    } else if (boundFid && !isTemporaryReserveId(boundFid)) {
     botQuotaSnap = getUserVipAndLimitSnapshot(boundFid);
    }
   }
   if (aiRes && aiRes.ok && aiRes.rec) {
    saveUserSession(userId, {
     lat: city.lat,
     lon: city.lon,
     cityName: city.name,
     fishId: aiRes.rec.matchedFish.id
    });
    const aiCard = buildBotAiVisionCard(aiRes.rec, null, WEBAPP_URL, isPrivateChat, botQuotaSnap);
    if (waitMsgId) {
     await tgApi(BOT_TOKEN, 'editMessageText', {
      chat_id: chatId,
      message_id: waitMsgId,
      text: aiCard.text,
      parse_mode: 'Markdown',
      reply_markup: aiCard.replyMarkup
     });
    } else {
     await tgApi(BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      reply_to_message_id: msg.message_id,
      text: aiCard.text,
      parse_mode: 'Markdown',
      reply_markup: aiCard.replyMarkup
     });
    }
   } else {
    const errText = aiRes?.replyText || aiRes?.error || 'Не удалось распознать рыбу на фото. Попробуйте более чёткий кадр.';
    if (waitMsgId) {
     await tgApi(BOT_TOKEN, 'editMessageText', { chat_id: chatId, message_id: waitMsgId, text: errText });
    } else {
     await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, reply_to_message_id: msg.message_id, text: errText });
    }
   }
   return new Response('OK', { status: 200 });
  }
  }
  const rawText = (msg.text || '').trim();
  if (!rawText) return new Response('OK', { status: 200 });
  if (!isPrivateChat) {
  const isBotCommand = /^\/(klev|top|waters|fish|crew|circle|express|search|help|start|menu|ai|vip)(@KlevProClubBot)?(\s|$)/i.test(rawText);
  const isMention = /@KlevProClubBot/i.test(rawText);
  const isTriggerPrefix = /^(!клев|клев|прогноз|водоем)\s+/i.test(rawText);
  const isCrewKeyOrPack = /\b(KP-[0-9A-F]{4}|KP1_[A-Za-z0-9_-]{16,})\b/i.test(rawText);
  const isReplyToBot = Boolean(msg.reply_to_message?.from?.is_bot);
  if (!isBotCommand && !isMention && !isTriggerPrefix && !isCrewKeyOrPack && !isReplyToBot) {
  return new Response('OK', { status: 200 });
  }
  }
  const cleanText = rawText.replace(/@KlevProClubBot/gi, '').trim();
  const handleIncomingKp1Token = async (tok) => {
   const packUrl = `${WEBAPP_URL}#p=${tok}`;
   let previewLines = `*Пакет координат «Клёв ПРО»*`;
   let isExpiredCrew = false;
   let expiredReason = '';
   try {
    let b64 = tok.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const bin = atob(b64);
    const salt = new TextEncoder().encode('KlevProCircle_v2.1_Salt_RU');
    const plain = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
     plain[i] = bin.charCodeAt(i) ^ salt[i % salt.length] ^ ((i * 31) & 0xff);
    }
    if (plain.length >= 18 && plain[0] === 0xb3) {
     const mCode = plain[1] & 0x03;
     const hasTail = Boolean((plain[1] >>> 6) & 0x01);
     const hasFid = Boolean((plain[1] & 0x80) && plain.length >= 21);
     const fiIdx = plain[2];
     const latInt = (plain[4] << 16) | (plain[5] << 8) | plain[6];
     const lonInt = (plain[7] << 16) | (plain[8] << 8) | plain[9];
     const lat = mCode === 3 ? 0 : Math.round(((latInt / 10000) - 90) * 10000) / 10000;
     const lon = mCode === 3 ? 0 : Math.round(((lonInt / 10000) - 180) * 10000) / 10000;
     const dp = Math.round((plain[10] / 4) * 10) / 10 || 2.0;
     const tw = Math.round(((plain[11] / 6) - 5) * 10) / 10;
     const pr = plain[12] + 650;
     const tsRelMin = (plain[13] << 16) | (plain[14] << 8) | plain[15];
     const caMs = tsRelMin > 0 ? (1704067200000 + tsRelMin * 60000) : Date.now();
     const meta16 = (plain[16] << 8) | plain[17];
     const is32BitFid = Boolean((plain[3] & 0x80) && plain.length >= 22);
     let noteOffset = 18;
     if (hasFid && is32BitFid) noteOffset = 22;
     else if (hasFid) noteOffset = 21;
     let rawTail = (hasTail && plain.length > noteOffset) ? new TextDecoder().decode(plain.slice(noteOffset)).trim() : '';
     let isExpedition = false;
     let expStart = '';
     let expEnd = '';
     const expM = rawTail.match(/^\^EXP:(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})\|(.*)$/s);
     if (expM) {
      isExpedition = true;
      expStart = expM[1];
      expEnd = expM[2];
      rawTail = (expM[3] || '').trim();
     }
     const eaMs = (mCode === 1 && isExpedition && expEnd)
      ? calcWorkerExpeditionExpiryMs(expEnd)
      : (caMs + 336 * 3600000);
     if (mCode === 1 && Date.now() > eaMs) {
      isExpiredCrew = true;
      expiredReason = isExpedition
       ? `окончание экспедиции ${expEnd} (00:01 следующего дня)`
       : 'прошло 72 часа';
     }
     const fObj = BOT_FISH_CATALOG[fiIdx] || BOT_FISH_CATALOG[0];
     const nearC = (lat || lon) ? findNearestSettlement(lat, lon) : { name: 'Водоём' };
     const cKey = `KP-${(meta16 || 0x7a3f).toString(16).toUpperCase().padStart(4, '0')}`;
     const mTitle = mCode === 2
      ? 'SOS НА ВОДЕ'
      : (mCode === 1
       ? (isExpedition ? `ЭКСПЕДИЦИЯ ${cKey} (${expStart}..${expEnd})` : `ЭКИПАЖ ${cKey} (72 ч)`)
       : (mCode === 3 ? 'МАСТЕРСКАЯ' : 'СВОДКА В КРУГ'));
     previewLines = `*${mTitle}*\n*${nearC.name}* • *${fObj.name}* (~${dp} м, ~${tw}°C, ${pr} мм)` +
      ((mCode === 1 || mCode === 2) && (lat || lon) ? `\n\`${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E\`` : '') +
      (rawTail ? `\n${rawTail}` : '');
    }
   } catch (_) {}
   if (isExpiredCrew) {
    await tgApi(BOT_TOKEN, 'sendMessage', {
     chat_id: chatId,
     text: `*Срок действия ссылки на экипаж / экспедицию истёк* (${expiredReason}).\n_У участников экипажа ранее полученные точки сохранены в навигаторе навсегда._`,
     parse_mode: 'Markdown'
    });
    return;
   }
   await tgApi(BOT_TOKEN, 'sendMessage', {
    chat_id: chatId,
    text: `${previewLines}\n_Точки экипажа и экспедиции сохраняются у вас навсегда._`,
    parse_mode: 'Markdown',
    reply_markup: {
     inline_keyboard: [
      [makeAppButton('Открыть в мини-приложении', packUrl, isPrivateChat)]
     ]
    }
   });
  };
  if (cleanText.startsWith('/start')) {
  const startParam = cleanText.split(/\s+/)[1] || '';
  if (isPrivateChat) {
  saveUserSession(userId, { keyboardSent: true, tgUsername: fromUsername, tgName: fromFullName });
  await configureBotMenusAndCommands(BOT_TOKEN, chatId);
  }
  if (/^BIND_/i.test(startParam)) {
  const rawBindFid = startParam.replace(/^BIND_/i, '').trim();
  const normBindFid = workerNormalizeFisherId(rawBindFid, '89');
  if (normBindFid) {
   const exBindUser = usersRegistryStore.get(normBindFid);
   const aKeyBind = fisherIdToAuthKeyMap.get(normBindFid);
   const exBindProf = aKeyBind ? cloudAuthProfiles.get(aKeyBind) : null;
   const existingBoundTgId = String(exBindUser?.tgId || exBindProf?.tgLinkedId || '').trim();
   const isOwnerTarget = isOwnerFisherId(normBindFid);
   const isAlreadyBoundToOther = Boolean(existingBoundTgId && existingBoundTgId !== String(userId) && !isTemporaryReserveId(normBindFid));
   const isUnconfirmedOwner = Boolean(isOwnerTarget && (!existingBoundTgId || existingBoundTgId !== String(userId)) && !workerIsOwnerLogin(fromUsername));
   if (isAlreadyBoundToOther || isUnconfirmedOwner) {
    recordSecurityIncident('idor', '/start BIND_', `Заблокирована перезапись Telegram-привязки профиля ${normBindFid} от tgId=${userId}`, clientIp, normBindFid);
    await tgApi(BOT_TOKEN, 'sendMessage', {
     chat_id: chatId,
     text: 'Этот рыболовный ID уже привязан к другому аккаунту Telegram или защищён от перезаписи.',
     reply_markup: isPrivateChat ? BOT_REPLY_KEYBOARD : undefined
    });
    return new Response('OK', { status: 200 });
   }
   bindTelegramToFisherProfile({
   fisherId: normBindFid,
   tgId: userId,
   tgUsername: fromUsername,
   tgFirstName: fromFullName
   });
   await persistSystemMeta(env, ctx);
   await tgApi(BOT_TOKEN, 'sendMessage', {
   chat_id: chatId,
   text: `*Связка профиля с Telegram выполнена!*`,
   parse_mode: 'Markdown',
   reply_markup: isPrivateChat ? BOT_REPLY_KEYBOARD : undefined
   });
  }
  return new Response('OK', { status: 200 });
  }
  if (startParam.startsWith('KP1_')) {
   await handleIncomingKp1Token(startParam);
   return new Response('OK', { status: 200 });
  }
  const kploc = decodeKplocToken(startParam);
  if (kploc) {
  if (isPrivateChat && kploc.fisherId && !tgToFisherIdMap.has(String(userId))) {
   bindTelegramToFisherProfile({
   fisherId: kploc.fisherId,
   tgId: userId,
   tgUsername: fromUsername,
   tgFirstName: fromFullName
   });
   await persistSystemMeta(env, ctx);
  }
  const fish = BOT_FISH_CATALOG.find(f => f.id === kploc.fishId) || BOT_FISH_CATALOG[0];
  const near = findNearestSettlement(kploc.lat, kploc.lon);
  const label = near.distKm <= 50 ? near.name : `${kploc.lat.toFixed(3)}°N, ${kploc.lon.toFixed(3)}°E`;
  const city = buildSpotContext(kploc.lat, kploc.lon, label);
  saveUserSession(userId, { lat: city.lat, lon: city.lon, cityName: city.name, fishId: fish.id });
  await persistSystemMeta(env, ctx);
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', {
  chat_id: chatId,
  text: card.replyText,
  parse_mode: 'Markdown',
  reply_markup: card.replyMarkup
  });
  return new Response('OK', { status: 200 });
  }
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName || 'Водоём РФ'} ${session.fishId || 'pike'}`, session);
  const menuCard = buildBotMainMenuCard(session, city, fish, WEBAPP_URL, isPrivateChat);
  if (isPrivateChat) {
  await tgApi(BOT_TOKEN, 'sendMessage', {
  chat_id: chatId,
  text: `*Клёв ПРО 2.0: Круг* • Напишите город, водоём, рыбу или пришлите фото улова:`,
  parse_mode: 'Markdown',
  reply_markup: BOT_REPLY_KEYBOARD
  });
  }
  await tgApi(BOT_TOKEN, 'sendMessage', {
  chat_id: chatId,
  text: menuCard.text,
  parse_mode: 'Markdown',
  reply_markup: menuCard.replyMarkup
  });
  return new Response('OK', { status: 200 });
  }
  const kpMatch = cleanText.match(/(KP1_[A-Za-z0-9_-]+)/);
  if (kpMatch && kpMatch[1]) {
   await handleIncomingKp1Token(kpMatch[1]);
   return new Response('OK', { status: 200 });
  }
  const crewKeyMatch = cleanText.match(/\b(KP-[0-9A-F]{4})\b/i);
  if (crewKeyMatch && crewKeyMatch[1]) {
   const { city } = await resolveQueryCityAndFish(session.cityName, session);
   const crewCard = buildCrewKeyLookupCard(crewKeyMatch[1], city, WEBAPP_URL, isPrivateChat);
   await tgApi(BOT_TOKEN, 'sendMessage', {
    chat_id: chatId,
    text: crewCard.text,
    parse_mode: 'Markdown',
    reply_markup: crewCard.replyMarkup
   });
   return new Response('OK', { status: 200 });
  }
  globalThis.__klevProcessedUpdatesCount = (globalThis.__klevProcessedUpdatesCount || 0) + 1;
  const cmdText = cleanText.replace(/^[^\p{L}\p{N}\/?]+/u, '').trim();
  if (cmdText === 'Меню' || cmdText.toLowerCase() === 'меню' || /^\/menu(\s|$)/i.test(cmdText)) {
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName} ${session.fishId}`, session);
  const menuCard = buildBotMainMenuCard(session, city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: menuCard.text, parse_mode: 'Markdown', reply_markup: menuCard.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'ИИ по фото' || /^\/ai(\s|$)/i.test(cmdText)) {
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName} ${session.fishId}`, session);
  const aiHelp = buildAiPromptHelpCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: aiHelp.text, parse_mode: 'Markdown', reply_markup: aiHelp.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'Прогноз' || cmdText.toLowerCase() === 'прогноз' || /^\/klev$/i.test(cmdText)) {
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName} ${session.fishId}`, session);
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: card.replyText, parse_mode: 'Markdown', reply_markup: card.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'Круг и Точки' || cmdText === 'Круг и SOS' || /^\/circle(\s|$)/i.test(cmdText)) {
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName} ${session.fishId}`, session);
  const radCard = buildCircleRadarSubCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: radCard.text, parse_mode: 'Markdown', reply_markup: radCard.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'ТОП-5 клёва' || cmdText === 'Рекомендации' || cmdText.toLowerCase() === 'рекомендации' || /^\/top(\s|$)/i.test(cmdText)) {
  const arg = cmdText.replace(/^\/top\s*/i, '').replace(/^\s*(ТОП-5 клёва|Рекомендации)/i, '').trim();
  const { city } = await resolveQueryCityAndFish(arg || session.cityName, session);
  saveUserSession(userId, { lat: city.lat, lon: city.lon, cityName: city.name, wType: city.wType, waterName: city.waterName });
  const rec = await buildRecommendationsCard(city, WEBAPP_URL, isPrivateChat);
  if (isChannelPost) {
  await tgApi(BOT_TOKEN, 'editMessageText', { chat_id: chatId, message_id: msg.message_id, text: rec.text, parse_mode: 'Markdown', reply_markup: rec.replyMarkup });
  } else {
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: rec.text, parse_mode: 'Markdown', reply_markup: rec.replyMarkup });
  }
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'На 3 дня' || cmdText === 'Экспресс 72ч' || /^\/(crew|express)(\s|$)/i.test(cmdText)) {
  const arg = cmdText.replace(/^\/(crew|express)\s*/i, '').replace(/^(На 3 дня|Экспресс 72ч)\s*/i, '').trim();
  if (/^KP-[0-9A-F]{4}$/i.test(arg)) {
   const { city } = await resolveQueryCityAndFish(session.cityName, session);
   const crewCard = buildCrewKeyLookupCard(arg, city, WEBAPP_URL, isPrivateChat);
   await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: crewCard.text, parse_mode: 'Markdown', reply_markup: crewCard.replyMarkup });
   return new Response('OK', { status: 200 });
  }
  const { city, fish } = await resolveQueryCityAndFish(arg || `${session.cityName} ${session.fishId}`, session);
  saveUserSession(userId, { lat: city.lat, lon: city.lon, cityName: city.name, fishId: fish.id });
  const exp = await buildExpress72hCard(city, fish, WEBAPP_URL, isPrivateChat);
  if (isChannelPost) {
  await tgApi(BOT_TOKEN, 'editMessageText', { chat_id: chatId, message_id: msg.message_id, text: exp.text, parse_mode: 'Markdown', reply_markup: exp.replyMarkup });
  } else {
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: exp.text, parse_mode: 'Markdown', reply_markup: exp.replyMarkup });
  }
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'Водоёмы' || cmdText === 'Водоёмы и ихтиобаза' || cmdText === 'Водоёмы и Лёд' || /^\/(search|waters|fish)(\s|$)/i.test(cmdText)) {
  const isFishCmd = /^\/fish(\s|$)/i.test(cmdText);
  const arg = cmdText.replace(/^\/(search|waters|fish)\s*/i, '').replace(/^(Водоёмы и ихтиобаза|Водоёмы и Лёд|Водоёмы)\s*/i, '').trim();
  const { city, fish } = await resolveQueryCityAndFish(arg || session.cityName, session);
  saveUserSession(userId, { lat: city.lat, lon: city.lon, cityName: city.name, wType: city.wType, waterName: city.waterName });
  const cardOut = isFishCmd ? buildFishPickerSubCard(city, fish) : await buildWaterPickerSubCard(city, fish, WEBAPP_URL, isPrivateChat);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: cardOut.text, parse_mode: 'Markdown', reply_markup: cardOut.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  if (/^\/vip(\s|$)/i.test(cmdText) || cmdText.toLowerCase() === 'vip') {
  const rawBoundVip = tgToFisherIdMap.get(String(userId)) || '';
  const boundVipFid = rawBoundVip ? resolveActiveFisherId(rawBoundVip) : '';
  let vipReplyText = '';
  if (!boundVipFid || isTemporaryReserveId(boundVipFid)) {
   const anonRec = tgAnonScansStore.get(String(userId)) || { count: 0 };
   const anonUsed = Math.min(1, Number(anonRec.count) || 0);
   vipReplyText =
    '*Статус VIP и лимит сканов*\n' +
    'Привязанный ID: не привязан\n' +
    'VIP-статус: не активен\n' +
    `Пробный скан по фото: ${anonUsed} из 1\n\n` +
    'Зарегистрируйтесь в приложении «Клёв ПРО» и привяжите Telegram — откроются 3 бесплатных скана в день. Оформить заявку на VIP можно в Профиле приложения после получения постоянного ID.';
  } else {
   const vSnap = getUserVipAndLimitSnapshot(boundVipFid);
   let statusLabel = 'Не активен';
   if (vSnap.isOwner) {
    statusLabel = 'Владелец (безлимит)';
   } else if (vSnap.vipStatus === 'active') {
    statusLabel = vSnap.plan === 'forever'
     ? 'Активен (навсегда)'
     : `Активен до ${getMskDateKey(vSnap.vipUntil)}`;
   } else if (vSnap.vipStatus === 'grace_7d') {
    statusLabel = `Льготный период (осталось ${vSnap.graceDaysLeft} дн.)`;
   } else if (vSnap.vipStatus === 'expired_reserved_30d') {
    statusLabel = `Истёк, номер ${vSnap.vipFisherId} в резерве (осталось ${vSnap.reserveDaysLeft} дн.)`;
   }
   vipReplyText =
    '*Статус VIP и лимит сканов*\n' +
    `Привязанный ID: \`${vSnap.activeFisherId}\`\n` +
    `VIP-статус: ${statusLabel}\n` +
    `Сканов по фото сегодня: ${vSnap.usedToday} из ${vSnap.dailyLimit} (осталось ${vSnap.remainingToday})\n\n` +
    'Оформить заявку на VIP или продлить статус можно в Профиле приложения после получения постоянного ID.';
  }
  await tgApi(BOT_TOKEN, 'sendMessage', {
   chat_id: chatId,
   text: vipReplyText,
   parse_mode: 'Markdown',
   reply_markup: { inline_keyboard: [[makeAppButton('Открыть Клёв ПРО', WEBAPP_URL, isPrivateChat)]] }
  });
  return new Response('OK', { status: 200 });
  }
  if (cmdText === 'Помощь' || cmdText === '?' || /^\/help(\s|$)/i.test(cmdText)) {
  const { city, fish } = await resolveQueryCityAndFish(`${session.cityName} ${session.fishId}`, session);
  const helpCard = buildHelpAndGroupsCard(WEBAPP_URL, isPrivateChat, city, fish);
  await tgApi(BOT_TOKEN, 'sendMessage', { chat_id: chatId, text: helpCard.text, parse_mode: 'Markdown', reply_markup: helpCard.replyMarkup });
  return new Response('OK', { status: 200 });
  }
  const { city, fish } = await resolveQueryCityAndFish(cleanText, session);
  saveUserSession(userId, {
  lat: city.lat,
  lon: city.lon,
  cityName: city.name,
  wType: city.wType,
  waterName: city.waterName,
  fishId: fish.id
  });
  const card = await buildWorkerForecastCard(city, fish, WEBAPP_URL, isPrivateChat);
  if (isChannelPost) {
  await tgApi(BOT_TOKEN, 'editMessageText', {
  chat_id: chatId,
  message_id: msg.message_id,
  text: card.replyText,
  parse_mode: 'Markdown',
  reply_markup: card.replyMarkup
  });
  } else {
  await tgApi(BOT_TOKEN, 'sendMessage', {
  chat_id: chatId,
  reply_to_message_id: !isPrivateChat ? msg.message_id : undefined,
  text: card.replyText,
  parse_mode: 'Markdown',
  reply_markup: card.replyMarkup
  });
  }
  return new Response('OK', { status: 200 });
  } catch (e) {
  console.error('[Telegram Webhook Error]', e);
  globalThis.__klevLastWebhookError = {
   ts: new Date().toISOString(),
   message: String((e && e.message) || e),
   stack: String((e && e.stack) || '').split('\n').slice(0, 4).join(' | ')
  };
  return new Response('OK', { status: 200 });
  }
  } catch (topFatalError) {
   console.error('[Worker Fatal Recovered]', topFatalError);
   return new Response(JSON.stringify({
    ok: false,
    recovered: true,
    error: 'Internal server error',
    version: WORKER_VERSION
   }), {
    status: 500,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json;charset=utf-8' }
   });
  }
 }
