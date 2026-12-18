import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('r351.1: 3D-ведение без рывков (гистерезис зума, мёртвая зона курса, кэш padding, orientationchange)', () => {
  const map3d = read('js/modules/geo/geo.map3d.js');
  assert.match(map3d, /function _computeHysteresisAdaptiveZoom\(/, 'Должна быть функция гистерезиса зума');
  assert.match(map3d, /_liveNavPaddingAppliedH/, 'padding должен кэшироваться по высоте контейнера, а не передаваться на каждом тике');
  assert.match(map3d, /deadbandDeg/, 'Должна быть мёртвая зона по углу курса');
  assert.match(map3d, /easing:\s*\(t\)\s*=>\s*t/, 'Линейная интерполяция easeTo для плавного следования');
  assert.match(map3d, /orientationchange/, 'Должна быть обработка orientationchange для 3D-канваса');

  const p3 = read('js/modules/geo/geo.phase3-tracks.js');
  assert.match(p3, /!\(_host\._map3dCtrl && _host\._map3dCtrl\.isActive\(\)\)/, '2D авто-зум не должен срабатывать в 3D-режиме');
  assert.match(p3, /_lastPhase32dRenderIn3dTs/, '2D renderPhase3TrackOnMap должен троттлиться при активной 3D-карте');
});

test('r351.2: Плашка 3D-ведения не перекрывает кнопки Пауза и Стоп', () => {
  const map3d = read('js/modules/geo/geo.map3d.js');
  assert.match(map3d, /function _syncLiveNavBadgeVisibility\(/, 'Должна быть проверка видимости #klev3dLiveNavBadge');
  assert.match(map3d, /arcActiveRouteBanner/, 'Нижняя плашка 3D скрывается при наличии верхнего баннера с кнопкой 3D ВКЛ');
  assert.match(map3d, /bottom:\s*calc\(206px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/, 'Нижняя плашка поднята выше Паузы и Стопа');
});

test('r351.3: Живое обновление верхнего баннера манёвров (currentTurnIdx, остаток, ETA)', () => {
  const mobileUi = read('js/modules/geo/geo.mobile-ui.js');
  assert.match(mobileUi, /id="arcBannerTurnIcon"/, 'Иконка манёвра должна иметь DOM ID');
  assert.match(mobileUi, /id="arcBannerTurnPrimary"/, 'Основная строка манёвра должна иметь DOM ID');
  assert.match(mobileUi, /id="arcBannerTurnSub"/, 'Строка остатка и ETA должна иметь DOM ID');

  const p3 = read('js/modules/geo/geo.phase3-tracks.js');
  assert.match(p3, /function _updateMobileRouteBannerLiveDom\(/, 'Должна существовать функция живого обновления баннера');
  assert.match(p3, /br\.currentTurnIdx\s*=\s*idx;/, 'Индекс текущего манёвра currentTurnIdx должен продвигаться по ходу движения');
});

test('r351.4: Кнопки Пауза и Стоп отображаются при обратном ведении и записи трека', () => {
  const mobileUi = read('js/modules/geo/geo.mobile-ui.js');
  assert.match(mobileUi, /isP3StandaloneNav/, 'Плавающие кнопки должны работать и при автономном Phase 3 треке');
  assert.match(mobileUi, /wasSavedReturn/, 'Кнопка Стоп не должна дублировать уже сохранённый обратный маршрут');
});

test('r351.5 и r351.6: «Я потерялся» берёт последний маршрут и строит подход от текущего GPS до старта обратного маршрута', () => {
  const p3 = read('js/modules/geo/geo.phase3-tracks.js');
  assert.match(p3, /export async function startReverseGuidanceWithApproach\(/, 'Должна быть единая функция обратного ведения с подходом');
  assert.match(p3, /distToReverseStartM\s*>\s*30/, 'Подход строится при удалении от старта обратного маршрута > 30 м');
  assert.match(p3, /const latestRoute = savedRoutes\[0\];/, '«Я потерялся» должен автоматически брать последний сохранённый маршрут');
  assert.match(p3, /isReverseReturn:\s*true/, 'Обратное ведение синхронизируется с _arcBuiltRoute для баннера и кнопок управления');
});
