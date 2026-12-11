/* =========================================================
   天球坐标实验室 · Celestial Sphere Lab
   依赖：vendor/three.min.js（UMD 全局 THREE）
   ========================================================= */
(function () {
  'use strict';

  // ---------------- 基础常量 ----------------
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const HOUR = Math.PI / 12;          // 1h = 15° = π/12 rad
  const OBLIQUITY = 23.4392911 * DEG; // 黄赤交角 ε
  const R = 1;

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wrapPi = (a) => {
    a = (a + Math.PI) % (2 * Math.PI);
    if (a < 0) a += 2 * Math.PI;
    return a - Math.PI;
  };
  const wrap360 = (d) => ((d % 360) + 360) % 360;

  // ---------------- 目标天体 ----------------
  const TARGETS = {
    sirius:  { name: '天狼星',  ra: 6.752478,  dec: -16.716116, note: '全天最亮恒星，冬季星空的主角' },
    polaris: { name: '北极星',  ra: 2.530301,  dec: 89.264109,  note: '几乎不动，用来指示正北方向' },
    vega:    { name: '织女星',  ra: 18.615649, dec: 38.783689,  note: '夏季大三角之一，亮度约 0.0 等' },
    canopus: { name: '老人星',  ra: 6.399195,  dec: -52.695661, note: '全天第二亮恒星，中国南方可见' },
    equinox: { name: '春分点',  ra: 0,         dec: 0,          note: '黄道与天赤道的升交点，RA 的原点' }
  };

  // ---------------- 特殊点 ----------------
  const SPECIAL_POINTS = {
    ncp:      { name: '北天极', note: '天球北极，δ = +90°；赤经、时角无定义', eq: { ra: 0, dec: 90 } },
    scp:      { name: '南天极', note: '天球南极，δ = −90°；赤经、时角无定义', eq: { ra: 0, dec: -90 } },
    equinox:  { name: '春分点', note: '黄道与天赤道的升交点，α = 0h，δ = 0°', eq: { ra: 0, dec: 0 } },
    summer:   { name: '夏至点', note: '太阳黄经 90°，δ = +ε', eq: { ra: 6, dec: 23.4392911 } },
    autumn:   { name: '秋分点', note: '太阳黄经 180°，δ = 0°', eq: { ra: 12, dec: 0 } },
    winter:   { name: '冬至点', note: '太阳黄经 270°，δ = −ε', eq: { ra: 18, dec: -23.4392911 } },
    eclNorth: { name: '黄北极', note: '黄道北天极，δ = 90° − ε；黄经无定义', eq: { ra: 18, dec: 66.5607089 } },
    eclSouth: { name: '黄南极', note: '黄道南天极，δ = −(90° − ε)；黄经无定义', eq: { ra: 6, dec: -66.5607089 } },
    zenith:   { name: '天顶', note: '观测者正上方，h = +90°', dynamic: true, horiz: { alt: 90, az: 0 } },
    nadir:    { name: '天底', note: '观测者正下方，h = −90°', dynamic: true, horiz: { alt: -90, az: 0 } },
    north:    { name: '北点', note: '地平圈正北点，A = 0°，h = 0°', dynamic: true, horiz: { alt: 0, az: 0 } },
    east:     { name: '东点', note: '地平圈正东点，A = 90°，h = 0°', dynamic: true, horiz: { alt: 0, az: 90 } },
    south:    { name: '南点', note: '地平圈正南点，A = 180°，h = 0°', dynamic: true, horiz: { alt: 0, az: 180 } },
    west:     { name: '西点', note: '地平圈正西点，A = 270°，h = 0°', dynamic: true, horiz: { alt: 0, az: 270 } }
  };

  // ---------------- 教学路线 ----------------
  const LESSONS = [
    {
      title: '天球与天赤道',
      text: '天球是以观测者为中心、半径任意的假想球。把天体沿视线投影到球面上，就能用球面坐标描述它的方向。' +
            '<b>天赤道</b>是地球赤道面与天球相交的大圆，<b>天极</b>是地轴两端指向天球的位置。拖动模型，观察天赤道与地平圈的夹角如何随观测纬度变化。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 0, guideMode: 'eq', coordMode: 'eq',
        layers: { eqGrid: true, horizon: true, ecliptic: false, sun: false, meridian: false, guides: false, stars: true, labels: true }
      }
    },
    {
      title: '地平坐标系',
      text: '地平坐标系以观测者的<b>地平圈</b>为基圈：<b>高度角 h</b>从地平圈向天顶量（0–90°；地平线下为负），<b>方位角 A</b>从正北起向东量（0–360°）。' +
            '改变纬度，观察<b>仰极</b>高度如何等于 |φ|（北半球看北天极，南半球看南天极），以及天赤道与地平圈的夹角（90° − |φ|）如何变化。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 0, guideMode: 'horiz', coordMode: 'horiz',
        layers: { eqGrid: false, horizon: true, ecliptic: false, sun: false, meridian: false, guides: true, stars: true, labels: true }
      }
    },
    {
      title: '第一赤道坐标系',
      text: '第一赤道坐标系又称<b>时角坐标系</b>，以观测者子午圈与天赤道的交点（上中天点）为原点，以子午圈为起算圈，用<b>时角 t</b> 和赤纬 δ 描述：<b>t = LST − α</b>，反过来 <b>α = LST − t</b>，从子午圈向西量，范围 0–24h。' +
            '图中<span class="amber">琥珀色 t 标签</span>从子午圈起算；周日运动改变 t，不改变 δ。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 0, guideMode: 'eq', coordMode: 'ha',
        layers: { eqGrid: true, horizon: false, ecliptic: false, sun: false, meridian: true, guides: true, stars: true, labels: true, ha: true }
      }
    },
    {
      title: '第二赤道坐标系',
      text: '第二赤道坐标系又称<b>赤经坐标系</b>，以<b>天赤道</b>为基圈，以<b>春分点</b>为赤经起点，用<b>赤经 α</b>和<b>赤纬 δ</b>描述。' +
            'α 从春分点沿天赤道向东量（0–24h），δ 从天赤道向北或向南量（−90°–+90°）。' +
            '同一颗恒星在同一历元的 α、δ 不随观测地点和周日运动改变；恒星自行会让它们随时间缓慢变化。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 0, guideMode: 'eq', coordMode: 'eq',
        layers: { eqGrid: true, horizon: false, ecliptic: false, sun: false, meridian: false, guides: true, stars: true, labels: true }
      }
    },
    {
      title: '黄道坐标系',
      text: '<b>黄道坐标系</b>以黄道为基圈：<b>黄经 λ</b> 从春分点沿黄道向东量（0–360°），<b>黄纬 β</b> 从黄道向北或向南量（−90°–+90°）。' +
            '黄道是太阳一年中在恒星背景上走过的路径，与天赤道夹角 ε ≈ 23.44°；由于地轴倾斜，太阳赤纬在 ±ε 之间变化，直射点南北移动，形成四季。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 90, guideMode: 'eq', coordMode: 'ecl',
        layers: { eqGrid: true, horizon: false, ecliptic: true, sun: true, meridian: false, guides: false, stars: true, labels: true }
      }
    },
    {
      title: '坐标变换',
      text: '同一颗星可以用第一赤道 (t, δ)、第二赤道 (α, δ)、地平 (h, A) 和黄道 (λ, β) 描述。' +
            '时角 <b>H = LST − α</b>（向西为正、向东为负）；第一赤道的 t 是 H 取 0–24h 后的值。给定纬度 φ 和地方恒星时 LST，就能互相换算。' +
            '图中<span class="amber">橙色弧线</span>是 H，琥珀色弧线是 h 与 A。',
      setup: {
        lat: 40, lst: 4, target: 'sirius', sunLon: 0, guideMode: 'all', coordMode: 'all',
        layers: { eqGrid: true, horizon: true, ecliptic: true, sun: false, meridian: true, guides: true, stars: true, labels: true }
      }
    }
  ];

  // ---------------- 状态 ----------------
  const converter = { mode: 'eq' };

  const CONV_MODES = {
    eq: {
      labelA: '赤经 α (h)', labelB: '赤纬 δ (°)',
      stepA: '0.0001', stepB: '0.01',
      minA: 0, maxA: 24, minB: -90, maxB: 90,
      digitsA: 4, digitsB: 2
    },
    ha: {
      labelA: '时角 t (h)', labelB: '赤纬 δ (°)',
      stepA: '0.0001', stepB: '0.01',
      minA: 0, maxA: 24, minB: -90, maxB: 90,
      digitsA: 4, digitsB: 2
    },
    horiz: {
      labelA: '高度角 h (°)', labelB: '方位角 A (°)',
      stepA: '0.01', stepB: '0.01',
      minA: -90, maxA: 90, minB: 0, maxB: 360,
      digitsA: 2, digitsB: 2
    },
    ecl: {
      labelA: '黄经 λ (°)', labelB: '黄纬 β (°)',
      stepA: '0.01', stepB: '0.01',
      minA: 0, maxA: 360, minB: -90, maxB: 90,
      digitsA: 2, digitsB: 2
    }
  };

  const COORD_MODES = {
    eq: {
      conv: 'eq', guideMode: 'eq',
      layers: { eqGrid: true, ha: false, horizon: false, ecliptic: false, sun: false, meridian: false, guides: true }
    },
    ha: {
      conv: 'ha', guideMode: 'eq',
      layers: { eqGrid: true, ha: true, horizon: false, ecliptic: false, sun: false, meridian: true, guides: true }
    },
    horiz: {
      conv: 'horiz', guideMode: 'horiz',
      layers: { eqGrid: false, ha: false, horizon: true, ecliptic: false, sun: false, meridian: false, guides: true }
    },
    ecl: {
      conv: 'ecl', guideMode: 'eq',
      layers: { eqGrid: true, ha: false, horizon: false, ecliptic: true, sun: true, meridian: false, guides: true }
    },
    all: {
      conv: 'eq', guideMode: 'all',
      layers: { eqGrid: true, ha: true, horizon: true, ecliptic: true, sun: true, meridian: true, guides: true }
    }
  };

  const state = {
    lat: 40,
    lst: 4,
    ra: TARGETS.sirius.ra,
    dec: TARGETS.sirius.dec,
    sunLon: 0,
    targetName: TARGETS.sirius.name,
    targetNote: TARGETS.sirius.note,
    presetId: 'sirius',
    specialId: null,
    lesson: 0,
    auto: false,
    userZoom: false,
    guideMode: 'eq',
    coordMode: 'eq',
    rotationBase: 'equator',
    layers: {
      eqGrid: true,
      ha: false,
      horizon: false,
      ecliptic: false,
      sun: false,
      meridian: false,
      guides: false,
      stars: true,
      labels: true
    }
  };

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  const els = {
    scene: $('scene'),
    stage: $('stage'),
    labels: $('labels'),
    sidebar: $('sidebar'),
    mobileControls: $('mobile-controls'),
    sheetBackdrop: $('sheet-backdrop'),
    sheetClose: $('sheet-close'),
    errorBox: $('error-box'),
    errorText: $('error-text'),
    latitude: $('latitude'),
    latManual: $('lat-manual'),
    outLatitude: $('out-latitude'),
    lst: $('lst'),
    lstManual: $('lst-manual'),
    outLst: $('out-lst'),
    ra: $('ra'),
    raManual: $('ra-manual'),
    outRaInput: $('out-ra-input'),
    dec: $('dec'),
    decManual: $('dec-manual'),
    outDecInput: $('out-dec-input'),
    targetPreset: $('target-preset'),
    specialPreset: $('special-preset'),
    targetNote: $('target-note'),
    guideMode: $('guide-mode'),
    coordMode: $('coord-mode'),
    rotationBase: $('rotation-base'),
    convTabs: $('conv-tabs'),
    convSwap: $('conv-swap'),
    convInA: $('conv-in-a'),
    convInB: $('conv-in-b'),
    convLabelA: $('conv-label-a'),
    convLabelB: $('conv-label-b'),
    convOutEq: $('conv-out-eq'),
    convOutHa: $('conv-out-ha'),
    convOutHoriz: $('conv-out-horiz'),
    convOutEcl: $('conv-out-ecl'),
    convOutH: $('conv-out-h'),
    convApply: $('conv-apply'),
    convLoad: $('conv-load'),
    convContext: $('conv-context'),
    sunLambda: $('sun-lambda'),
    outSun: $('out-sun'),
    sunNote: $('sun-note'),
    sunControl: $('sun-control'),
    layerEqGrid: $('layer-eqgrid'),
    layerHa: $('layer-ha'),
    layerHorizon: $('layer-horizon'),
    layerEcliptic: $('layer-ecliptic'),
    layerSun: $('layer-sun'),
    layerMeridian: $('layer-meridian'),
    layerGuides: $('layer-guides'),
    layerStars: $('layer-stars'),
    layerLabels: $('layer-labels'),
    btnAuto: $('btn-auto'),
    autoIco: $('auto-ico'),
    autoLabel: $('auto-label'),
    btnReset: $('btn-reset'),
    lessonDots: Array.from(document.querySelectorAll('.lesson-dot')),
    lessonIndex: $('lesson-index'),
    lessonTitle: $('lesson-title'),
    lessonText: $('lesson-text'),
    lessonPrev: $('lesson-prev'),
    lessonNext: $('lesson-next'),
    hudRa: $('hud-ra'),
    hudDec: $('hud-dec'),
    hudAlt: $('hud-alt'),
    hudAz: $('hud-az'),
    hudCompass: $('hud-compass'),
    hudLambda: $('hud-lambda'),
    hudBeta: $('hud-beta'),
    hudHourangle: $('hud-hourangle'),
    hudDec2: $('hud-dec2'),
    hudVisible: $('hud-visible')
  };

  function showError(message) {
    if (els.errorText) els.errorText.textContent = message;
    if (els.errorBox) els.errorBox.hidden = false;
    console.error(message);
  }

  // ---------------- 手机端底部控制面板 ----------------
  const mobileMedia = window.matchMedia('(max-width: 1024px)');

  function isMobileLayout() {
    return mobileMedia.matches;
  }

  let sheetOpenedAt = 0;

  function openSheet() {
    if (!isMobileLayout()) return;
    sheetOpenedAt = performance.now();
    els.sidebar.inert = false;
    els.sidebar.classList.add('open');
    els.sheetBackdrop.classList.add('open');
    document.body.classList.add('sheet-open');
    els.mobileControls.setAttribute('aria-expanded', 'true');
    window.setTimeout(() => {
      try { els.sheetClose.focus({ preventScroll: true }); } catch (_) {}
    }, 60);
  }

  function closeSheet(restoreFocus) {
    els.sidebar.classList.remove('open');
    els.sheetBackdrop.classList.remove('open');
    document.body.classList.remove('sheet-open');
    els.mobileControls.setAttribute('aria-expanded', 'false');
    if (isMobileLayout()) els.sidebar.inert = true;
    if (restoreFocus) {
      try { els.mobileControls.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function syncSheetMode() {
    if (isMobileLayout()) {
      if (!els.sidebar.classList.contains('open')) els.sidebar.inert = true;
    } else {
      els.sidebar.inert = false;
      els.sidebar.classList.remove('open');
      els.sheetBackdrop.classList.remove('open');
      document.body.classList.remove('sheet-open');
      els.mobileControls.setAttribute('aria-expanded', 'false');
    }
  }

  if (typeof mobileMedia.addEventListener === 'function') {
    mobileMedia.addEventListener('change', syncSheetMode);
  } else if (typeof mobileMedia.addListener === 'function') {
    mobileMedia.addListener(syncSheetMode);
  }

  if (typeof THREE === 'undefined') {
    showError('Three.js 未能加载。请确认 vendor/three.min.js 存在，并通过本地文件或静态服务器打开页面。');
    return;
  }

  // ---------------- 格式化 ----------------
  const pad2 = (n) => String(n).padStart(2, '0');

  function fmtHMS(hours, signed) {
    if (Math.abs(hours) < 1e-9) hours = 0;
    const sign = hours < 0 ? '−' : (signed && hours !== 0 ? '+' : '');
    let total = Math.round(Math.abs(hours) * 3600);
    let hh = Math.floor(total / 3600);
    let mm = Math.floor((total % 3600) / 60);
    let ss = total % 60;
    if (ss === 60) { ss = 0; mm++; }
    if (mm === 60) { mm = 0; hh++; }
    return `${sign}${pad2(hh)}h ${pad2(mm)}m ${pad2(ss)}s`;
  }

  function fmtHM(hours, signed) {
    if (Math.abs(hours) < 1e-9) hours = 0;
    const sign = hours < 0 ? '−' : (signed && hours !== 0 ? '+' : '');
    let total = Math.round(Math.abs(hours) * 60);
    let hh = Math.floor(total / 60);
    let mm = total % 60;
    if (mm === 60) { mm = 0; hh++; }
    return `${sign}${pad2(hh)}h ${pad2(mm)}m`;
  }

  function fmtDMS(deg, signed) {
    if (Math.abs(deg) < 1e-9) return '0° 00′ 00″';
    const sign = deg < 0 ? '−' : (signed === false ? '' : '+');
    let total = Math.round(Math.abs(deg) * 3600);
    let d = Math.floor(total / 3600);
    let m = Math.floor((total % 3600) / 60);
    let s = total % 60;
    if (s === 60) { s = 0; m++; }
    if (m === 60) { m = 0; d++; }
    return `${sign}${d}° ${pad2(m)}′ ${pad2(s)}″`;
  }

  function fmtDeg(deg, digits = 1) {
    if (Math.abs(deg) < 0.05) return `${(0).toFixed(digits)}°`;
    const sign = deg < 0 ? '−' : '+';
    return `${sign}${Math.abs(deg).toFixed(digits)}°`;
  }

  function fmtLat(deg) {
    if (Math.abs(deg) < 0.05) return '0°';
    return `${Math.abs(deg).toFixed(1)}°${deg > 0 ? 'N' : 'S'}`;
  }

  function compass(az) {
    const names = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    return names[Math.round(wrap360(az) / 45) % 8];
  }

  function seasonName(lon) {
    const l = wrap360(lon);
    if (l < 1 || l > 359) return '春分';
    if (Math.abs(l - 90) < 1) return '夏至';
    if (Math.abs(l - 180) < 1) return '秋分';
    if (Math.abs(l - 270) < 1) return '冬至';
    return '';
  }

  // ---------------- 坐标数学 ----------------
  // 赤道坐标（RA 小时，Dec 度）→ 天球本地直角坐标
  function eqVec(raHours, decDeg, radius = 1) {
    const a = raHours * HOUR;
    const d = decDeg * DEG;
    return new THREE.Vector3(
      radius * Math.cos(d) * Math.cos(a),
      radius * Math.cos(d) * Math.sin(a),
      radius * Math.sin(d)
    );
  }

  function eqVecRad(raRad, decRad, radius = 1) {
    return new THREE.Vector3(
      radius * Math.cos(decRad) * Math.cos(raRad),
      radius * Math.cos(decRad) * Math.sin(raRad),
      radius * Math.sin(decRad)
    );
  }

  // 黄道坐标（λ, β 度）→ 赤道本地直角坐标
  function eclipticToEqVec(lambdaDeg, betaDeg, radius = 1) {
    const l = lambdaDeg * DEG;
    const b = betaDeg * DEG;
    const x = Math.cos(b) * Math.cos(l);
    const y0 = Math.cos(b) * Math.sin(l);
    const z0 = Math.sin(b);
    const y = y0 * Math.cos(OBLIQUITY) - z0 * Math.sin(OBLIQUITY);
    const z = y0 * Math.sin(OBLIQUITY) + z0 * Math.cos(OBLIQUITY);
    return new THREE.Vector3(x * radius, y * radius, z * radius);
  }

  // 赤道 → 黄道
  function eqToEcliptic(raRad, decRad) {
    const x = Math.cos(decRad) * Math.cos(raRad);
    const y0 = Math.cos(decRad) * Math.sin(raRad);
    const z0 = Math.sin(decRad);
    const y = y0 * Math.cos(OBLIQUITY) + z0 * Math.sin(OBLIQUITY);
    const z = -y0 * Math.sin(OBLIQUITY) + z0 * Math.cos(OBLIQUITY);
    let lambda = Math.atan2(y, x) * RAD;
    lambda = wrap360(lambda);
    const beta = Math.asin(clamp(z, -1, 1)) * RAD;
    return { lambdaDeg: lambda, betaDeg: beta };
  }

  // 赤道 → 地平（φ、LST 弧度；返回弧度）
  function eqToHorizontal(raRad, decRad, phiRad, lstRad) {
    const H = wrapPi(lstRad - raRad);
    const sinAlt = Math.sin(phiRad) * Math.sin(decRad) + Math.cos(phiRad) * Math.cos(decRad) * Math.cos(H);
    const alt = Math.asin(clamp(sinAlt, -1, 1));
    const east = -Math.cos(decRad) * Math.sin(H);
    const north = Math.sin(decRad) * Math.cos(phiRad) - Math.cos(decRad) * Math.sin(phiRad) * Math.cos(H);
    let az = Math.atan2(east, north);
    if (az < 0) az += Math.PI * 2;
    return { alt, az, H };
  }

  // 地平 → 赤道（供快捷换算使用）
  function horizontalToEq(altRad, azRad, phiRad, lstRad) {
    const sinDec = Math.sin(altRad) * Math.sin(phiRad) +
      Math.cos(altRad) * Math.cos(phiRad) * Math.cos(azRad);
    const dec = Math.asin(clamp(sinDec, -1, 1));
    const east = -Math.cos(altRad) * Math.sin(azRad);
    const north = Math.sin(altRad) * Math.cos(phiRad) -
      Math.cos(altRad) * Math.sin(phiRad) * Math.cos(azRad);
    const H = Math.atan2(east, north);
    let ra = lstRad - H;
    ra = ((ra % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return { ra, dec, H: wrapPi(H) };
  }

  // 地平（高度角、方位角弧度）→ 世界坐标（X=北, Y=天顶, Z=东）
  function horizontalToWorld(altRad, azRad, radius = 1) {
    const c = Math.cos(altRad);
    return new THREE.Vector3(
      radius * c * Math.cos(azRad),
      radius * Math.sin(altRad),
      radius * c * Math.sin(azRad)
    );
  }

  // 赤道本地坐标 → 世界坐标的旋转矩阵（列：RA0、RA6h、NCP）
  function equatorialMatrix(phiRad, lstRad) {
    const n = new THREE.Vector3(Math.cos(phiRad), Math.sin(phiRad), 0); // 北天极
    const v0 = new THREE.Vector3(-Math.sin(phiRad), Math.cos(phiRad), 0); // LST=0 时的春分点
    const x = v0.clone().applyAxisAngle(n, -lstRad);
    const y = new THREE.Vector3().crossVectors(n, x);
    return new THREE.Matrix4().makeBasis(x, y, n);
  }

  // ---------------- Three.js 场景 ----------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: els.scene,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (e) {
    showError('无法创建 WebGL 上下文：' + e.message);
    return;
  }

  renderer.setClearColor(0x000000, 0);
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  els.scene.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showError('WebGL 上下文已丢失，请刷新页面重试。');
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);

  const eqGroup = new THREE.Group();          // 赤道坐标系整体（随 LST/纬度旋转）
  const eqGridGroup = new THREE.Group();      // 赤经赤纬网格
  const equatorGroup = new THREE.Group();     // 天赤道、天极、春分点
  const eclipticGroup = new THREE.Group();    // 黄道、二分二至、黄极
  const sunGroup = new THREE.Group();         // 太阳
  const eqGuidesGroup = new THREE.Group();    // 赤道系辅助弧
  const horizonGroup = new THREE.Group();     // 地平圈、地平网格、天顶
  const meridianGroup = new THREE.Group();    // 子午圈
  const worldGuidesGroup = new THREE.Group(); // 地平系辅助弧
  const starsGroup = new THREE.Group();       // 背景恒星
  const targetGroup = new THREE.Group();      // 目标天体

  eqGroup.add(eqGridGroup, equatorGroup, eclipticGroup, sunGroup, eqGuidesGroup, starsGroup, targetGroup);
  scene.add(eqGroup, horizonGroup, meridianGroup, worldGuidesGroup);

  // ---------------- 纹理 ----------------
  function makeGlowTexture(inner, mid, outer) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.18, inner);
    g.addColorStop(0.46, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const texStar = makeGlowTexture('rgba(255,255,255,1)', 'rgba(170,220,255,0.75)', 'rgba(80,140,255,0)');
  const texTarget = makeGlowTexture('rgba(255,255,255,1)', 'rgba(125,211,252,0.85)', 'rgba(56,189,248,0)');
  const texSun = makeGlowTexture('rgba(255,255,255,1)', 'rgba(253,224,71,0.9)', 'rgba(251,146,60,0)');

  // ---------------- 材质 ----------------
  const gridMat = new THREE.LineBasicMaterial({
    color: 0x2d7db3, transparent: true, opacity: 0.28, depthWrite: false
  });
  const gridMajorMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.42, depthWrite: false
  });
  const equatorMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const axisMat = new THREE.LineDashedMaterial({
    color: 0x7dd3fc, transparent: true, opacity: 0.3, depthWrite: false,
    dashSize: 0.022, gapSize: 0.018
  });
  const eclipticMat = new THREE.LineBasicMaterial({
    color: 0xc084fc, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const tropicsMat = new THREE.LineDashedMaterial({
    color: 0xc084fc, transparent: true, opacity: 0.3, depthWrite: false,
    dashSize: 0.022, gapSize: 0.016
  });
  const horizonMat = new THREE.LineBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const horizonGridMat = new THREE.LineBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.19, depthWrite: false
  });
  const horizonTickMat = new THREE.LineBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.5, depthWrite: false
  });
  const meridianMat = new THREE.LineBasicMaterial({
    color: 0xe2e8f0, transparent: true, opacity: 0.46, depthWrite: false
  });
  const meridianLowerMat = new THREE.LineDashedMaterial({
    color: 0x93c5fd, transparent: true, opacity: 0.13, depthWrite: false,
    dashSize: 0.025, gapSize: 0.02
  });
  const decArcMat = new THREE.LineDashedMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.9, depthWrite: false,
    dashSize: 0.018, gapSize: 0.012
  });
  const raArcMat = new THREE.LineDashedMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.55, depthWrite: false,
    dashSize: 0.015, gapSize: 0.014
  });
  const hArcMat = new THREE.LineDashedMaterial({
    color: 0xf97316, transparent: true, opacity: 1, depthWrite: false,
    dashSize: 0.018, gapSize: 0.012
  });
  const altArcMat = new THREE.LineDashedMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.9, depthWrite: false,
    dashSize: 0.018, gapSize: 0.012
  });
  const azArcMat = new THREE.LineDashedMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.8, depthWrite: false,
    dashSize: 0.016, gapSize: 0.012
  });

  // ---------------- 几何辅助 ----------------
  function makeLine(points, material) {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geo, material);
    line.frustumCulled = false;
    return line;
  }

  function makeSegments(positions, material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const seg = new THREE.LineSegments(geo, material);
    seg.frustumCulled = false;
    return seg;
  }

  function dashedLine(points, material) {
    const line = makeLine(points, material);
    line.computeLineDistances();
    return line;
  }

  function setLinePoints(line, points) {
    let attr = line.geometry.getAttribute('position');
    if (!attr || attr.count !== points.length) {
      line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.length * 3), 3));
      attr = line.geometry.getAttribute('position');
    }
    const arr = attr.array;
    for (let i = 0; i < points.length; i++) {
      arr[i * 3] = points[i].x;
      arr[i * 3 + 1] = points[i].y;
      arr[i * 3 + 2] = points[i].z;
    }
    attr.needsUpdate = true;
    line.geometry.computeBoundingSphere();
    if (line.material && line.material.isLineDashedMaterial) line.computeLineDistances();
  }

  function makeMarker(position, color, size) {
    const geo = new THREE.SphereGeometry(size, 12, 12);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    mesh.frustumCulled = false;
    return mesh;
  }

  function makeArcDots(color, size, count) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      map: texStar,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      alphaTest: 0.01
    });
    const dots = new THREE.Points(geo, mat);
    dots.frustumCulled = false;
    dots.renderOrder = 4;
    return dots;
  }

  function setDots(points, dots) {
    const attr = dots.geometry.getAttribute('position');
    const count = attr.count;
    if (!points.length || count < 2) return;
    const arr = attr.array;
    for (let i = 0; i < count; i++) {
      const p = points[Math.round(i * (points.length - 1) / (count - 1))];
      arr[i * 3] = p.x;
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = p.z;
    }
    attr.needsUpdate = true;
    dots.geometry.computeBoundingSphere();
  }

  // ---------------- 天球外壳（边缘辉光） ----------------
  const rimMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x2b6cb0) } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      uniform vec3 uColor;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.6);
        gl_FragColor = vec4(uColor, rim * 0.55);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide
  });
  const rimMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), rimMat);
  rimMesh.renderOrder = 8;
  scene.add(rimMesh);

  // 极淡的内层球面，给天球一点体积感
  const shellMesh = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.998, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x0b2a4a, transparent: true, opacity: 0.055,
      side: THREE.BackSide, depthWrite: false
    })
  );
  shellMesh.renderOrder = 1;
  scene.add(shellMesh);

  // ---------------- 赤道网格 ----------------
  (function buildEqGrid() {
    const minor = [];
    const major = [];
    const push = (arr, a, b) => arr.push(a.x, a.y, a.z, b.x, b.y, b.z);

    // 赤经线：每 2h 一条，0/6/12/18h 加粗
    for (let ra = 0; ra < 24; ra += 2) {
      const arr = (ra % 6 === 0) ? major : minor;
      for (let dec = -90; dec < 90; dec += 2) {
        push(arr, eqVec(ra, dec), eqVec(ra, dec + 2));
      }
    }

    // 赤纬圈：每 15° 一条，跳过天赤道
    for (let dec = -75; dec <= 75; dec += 15) {
      if (dec === 0) continue;
      for (let ra = 0; ra < 360; ra += 4) {
        push(minor, eqVecRad(ra * DEG, dec * DEG), eqVecRad((ra + 4) * DEG, dec * DEG));
      }
    }

    eqGridGroup.add(makeSegments(minor, gridMat));
    eqGridGroup.add(makeSegments(major, gridMajorMat));
  })();

  // ---------------- 天赤道、天极、春分点 ----------------
  (function buildEquator() {
    const eqPts = [];
    for (let i = 0; i <= 360; i += 2) eqPts.push(eqVecRad(i * DEG, 0));
    equatorGroup.add(makeLine(eqPts, equatorMat));

    // 地轴 / 天极轴
    const axisPts = [new THREE.Vector3(0, 0, -1.14), new THREE.Vector3(0, 0, 1.14)];
    equatorGroup.add(dashedLine(axisPts, axisMat));

    equatorGroup.add(makeMarker(new THREE.Vector3(0, 0, 1), 0x7dd3fc, 0.013));
    equatorGroup.add(makeMarker(new THREE.Vector3(0, 0, -1), 0x64748b, 0.009));
  })();

  // ---------------- 黄道、二分二至、黄极 ----------------
  const seasonMarkers = {};
  (function buildEcliptic() {
    const pts = [];
    for (let lon = 0; lon <= 360; lon += 2) pts.push(eclipticToEqVec(lon, 0));
    eclipticGroup.add(makeLine(pts, eclipticMat));

    // 南北回归线
    [-23.4392911, 23.4392911].forEach((dec) => {
      const p = [];
      for (let ra = 0; ra <= 360; ra += 3) p.push(eqVecRad(ra * DEG, dec * DEG));
      eclipticGroup.add(dashedLine(p, tropicsMat));
    });

    // 二分二至
    const seasons = [
      { lon: 0, label: '春分点', color: 0x5eead4 },
      { lon: 90, label: '夏至点', color: 0xfbbf24 },
      { lon: 180, label: '秋分点', color: 0xfb7185 },
      { lon: 270, label: '冬至点', color: 0x93c5fd }
    ];
    seasons.forEach((s) => {
      const p = eclipticToEqVec(s.lon, 0);
      const marker = makeMarker(p, s.color, 0.012);
      eclipticGroup.add(marker);
      seasonMarkers[s.lon] = p;
    });

    // 黄北极（RA 18h, Dec +66.56°）
    const np = eqVec(18, 90 - 23.4392911);
    eclipticGroup.add(makeMarker(np, 0xc084fc, 0.009));
  })();

  // ---------------- 背景恒星 ----------------
  function buildStars() {
    const smallPos = [];
    const smallCol = [];
    const brightPos = [];
    const brightCol = [];

    const pushStar = (posArr, colArr, p, color) => {
      posArr.push(p.x, p.y, p.z);
      colArr.push(color.r, color.g, color.b);
    };

    for (let i = 0; i < 460; i++) {
      const ra = Math.random() * 24;
      const dec = Math.asin(Math.random() * 2 - 1) * RAD;
      const p = eqVec(ra, dec, 0.995);
      const c = new THREE.Color();
      const r = Math.random();
      if (r < 0.14) c.setHSL(0.08, 0.55, 0.82);
      else if (r < 0.36) c.setHSL(0.56, 0.45, 0.86);
      else c.setHSL(0.6, 0.08, 0.92);
      if (Math.random() < 0.13) pushStar(brightPos, brightCol, p, c);
      else pushStar(smallPos, smallCol, p, c);
    }

    const makePoints = (pos, col, size, opacity) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.PointsMaterial({
        size,
        map: texStar,
        transparent: true,
        opacity,
        depthWrite: false,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        alphaTest: 0.01
      });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      return pts;
    };

    starsGroup.add(makePoints(smallPos, smallCol, 0.018, 0.78));
    starsGroup.add(makePoints(brightPos, brightCol, 0.034, 0.9));
  }
  buildStars();

  // ---------------- 地平圈、地平网格、天顶 ----------------
  (function buildHorizon() {
    // 半透明地平盘
    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(R, 96),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b, transparent: true, opacity: 0.035,
        side: THREE.DoubleSide, depthWrite: false
      })
    );
    disk.rotation.x = -Math.PI / 2;
    disk.renderOrder = 2;
    horizonGroup.add(disk);

    // 地平圈
    const ring = [];
    for (let i = 0; i <= 360; i += 1.5) {
      ring.push(horizontalToWorld(0, i * DEG, 1.001));
    }
    horizonGroup.add(makeLine(ring, horizonMat));

    // 地平刻度
    const tickArr = [];
    for (let az = 0; az < 360; az += 10) {
      const major = az % 30 === 0;
      const inner = major ? 0.962 : 0.982;
      const outer = major ? 1.012 : 1.0;
      const a = horizontalToWorld(0, az * DEG, inner);
      const b = horizontalToWorld(0, az * DEG, outer);
      tickArr.push(a.x, 0.001, a.z, b.x, 0.001, b.z);
    }
    horizonGroup.add(makeSegments(tickArr, horizonTickMat));

    // 高度角圈
    const altArr = [];
    for (let alt = 15; alt <= 75; alt += 15) {
      for (let az = 0; az < 360; az += 4) {
        const a = horizontalToWorld(alt * DEG, az * DEG, 0.998);
        const b = horizontalToWorld(alt * DEG, (az + 4) * DEG, 0.998);
        altArr.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    horizonGroup.add(makeSegments(altArr, horizonGridMat));

    // 方位角辐线
    const azArr = [];
    for (let az = 0; az < 360; az += 30) {
      for (let alt = 0; alt < 90; alt += 3) {
        const a = horizontalToWorld(alt * DEG, az * DEG, 0.998);
        const b = horizontalToWorld((alt + 3) * DEG, az * DEG, 0.998);
        azArr.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    horizonGroup.add(makeSegments(azArr, horizonGridMat));

    // 天顶与天底
    horizonGroup.add(makeMarker(new THREE.Vector3(0, 1, 0), 0x5eead4, 0.011));
    horizonGroup.add(makeMarker(new THREE.Vector3(0, -1, 0), 0x475569, 0.007));
  })();

  // ---------------- 子午圈 ----------------
  (function buildMeridian() {
    const upper = [];
    for (let t = 0; t <= Math.PI; t += 0.02) {
      upper.push(new THREE.Vector3(Math.cos(t), Math.sin(t), 0));
    }
    meridianGroup.add(makeLine(upper, meridianMat));

    const lower = [];
    for (let t = Math.PI; t <= Math.PI * 2; t += 0.02) {
      lower.push(new THREE.Vector3(Math.cos(t), Math.sin(t), 0));
    }
    meridianGroup.add(dashedLine(lower, meridianLowerMat));
  })();

  // ---------------- 观测者 ----------------
  const observerDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.95 })
  );
  observerDot.renderOrder = 6;
  scene.add(observerDot);

  // ---------------- 目标天体 ----------------
  const targetGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texTarget, color: 0xffffff, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  targetGlow.scale.set(0.09, 0.09, 1);
  targetGroup.add(targetGlow);
  targetGroup.add(makeMarker(new THREE.Vector3(0, 0, 0), 0xffffff, 0.009));

  // ---------------- 太阳 ----------------
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texSun, color: 0xfff7d6, transparent: true, opacity: 0.98,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sunGlow.scale.set(0.22, 0.22, 1);
  sunGroup.add(sunGlow);
  sunGroup.add(makeMarker(new THREE.Vector3(0, 0, 0), 0xfff7d6, 0.018));

  // ---------------- 辅助角弧 ----------------
  const decArc = makeLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1)], decArcMat);
  const raArc = makeLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)], raArcMat);
  const hArc = makeLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)], hArcMat);
  const altArc = makeLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)], altArcMat);
  const azArc = makeLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)], azArcMat);

  const decDots = makeArcDots(0x67e8f9, 0.022, 30);
  const raDots = makeArcDots(0xe0f2fe, 0.015, 46);
  const hDots = makeArcDots(0xfb923c, 0.028, 30);
  const altDots = makeArcDots(0xfbbf24, 0.024, 30);
  const azDots = makeArcDots(0xfde047, 0.024, 46);
  raDots.material.opacity = 0.7;

  eqGuidesGroup.add(decArc, raArc, hArc, decDots, raDots, hDots);
  worldGuidesGroup.add(altArc, azArc, altDots, azDots);

  // ---------------- 标签 ----------------
  const labels = [];
  const specialLabelEls = {};

  function createLabel(text, className, position, group, opts = {}) {
    const el = document.createElement('div');
    el.className = 'label ' + className;
    el.textContent = text;
    els.labels.appendChild(el);
    const label = {
      el,
      text,
      pos: position ? position.clone() : new THREE.Vector3(),
      group: group || null,
      requires: opts.requires || null,
      alwaysFront: !!opts.alwaysFront,
      allowBack: !!opts.allowBack,
      backOpacity: opts.backOpacity == null ? 0.32 : opts.backOpacity,
      dy: opts.dy || 0,
      hidden: false,
      baseOpacity: opts.opacity == null ? 1 : opts.opacity
    };
    if (opts.specialId) {
      el.classList.add('special');
      el.dataset.special = opts.specialId;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', `选中特殊点：${text}`);
      el.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        selectSpecial(opts.specialId);
      });
      el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          selectSpecial(opts.specialId);
        }
      });
      specialLabelEls[opts.specialId] = el;
    }
    labels.push(label);
    return label;
  }

  const labelNCP = createLabel('北天极', 'eq', eqVec(0, 90, 1.055), eqGroup, { allowBack: true, backOpacity: 0.62, specialId: 'ncp' });
  const labelSCP = createLabel('南天极', 'eq small', eqVec(0, -90, 1.055), eqGroup, { allowBack: true, backOpacity: 0.55, specialId: 'scp' });
  const labelEquinox = createLabel('春分点', 'eq', eqVec(0, 0, 1.045), eqGroup, { allowBack: true, backOpacity: 0.4, specialId: 'equinox' });
  const labelRA6 = createLabel('6h', 'small', eqVec(6, 0, 1.04), eqGroup, { requires: 'eqGrid' });
  const labelRA12 = createLabel('12h', 'small', eqVec(12, 0, 1.04), eqGroup, { requires: 'eqGrid' });
  const labelRA18 = createLabel('18h', 'small', eqVec(18, 0, 1.04), eqGroup, { requires: 'eqGrid' });

  // 第一赤道坐标系：时角 t 从子午圈向西量，0h 在子午圈上
  const HA_HOURS = [0, 6, 12, 18];
  const haLabels = HA_HOURS.map((t) =>
    createLabel(`t ${t}h`, 'ha small', eqVec(state.lst - t, 0, 1.085), eqGroup, { requires: 'ha', dy: 8 })
  );
  const labelSummer = createLabel('夏至点', 'violet small', seasonMarkers[90].clone().multiplyScalar(1.055), eqGroup, { requires: 'ecliptic', specialId: 'summer' });
  const labelAutumn = createLabel('秋分点', 'violet small', seasonMarkers[180].clone().multiplyScalar(1.055), eqGroup, { requires: 'ecliptic', specialId: 'autumn' });
  const labelWinter = createLabel('冬至点', 'violet small', seasonMarkers[270].clone().multiplyScalar(1.055), eqGroup, { requires: 'ecliptic', specialId: 'winter' });
  const labelEclPole = createLabel('黄北极', 'violet small', eqVec(18, 90 - 23.4392911, 1.05), eqGroup, { requires: 'ecliptic', specialId: 'eclNorth' });
  const labelEclPoleS = createLabel('黄南极', 'violet small', eqVec(6, -(90 - 23.4392911), 1.05), eqGroup, { requires: 'ecliptic', specialId: 'eclSouth' });

  const labelNorth = createLabel('北 N', 'cardinal', new THREE.Vector3(1.13, 0.02, 0), null, { requires: 'horizon', specialId: 'north' });
  const labelEast = createLabel('东 E', 'cardinal', new THREE.Vector3(0, 0.02, 1.13), null, { requires: 'horizon', specialId: 'east' });
  const labelSouth = createLabel('南 S', 'cardinal', new THREE.Vector3(-1.13, 0.02, 0), null, { requires: 'horizon', specialId: 'south' });
  const labelWest = createLabel('西 W', 'cardinal', new THREE.Vector3(0, 0.02, -1.13), null, { requires: 'horizon', specialId: 'west' });
  const labelZenith = createLabel('天顶', 'zenith small', new THREE.Vector3(0, 1.07, 0), null, { requires: 'horizon', specialId: 'zenith' });
  const labelNadir = createLabel('天底', 'small', new THREE.Vector3(0, -1.07, 0), null, { requires: 'horizon', opacity: 0.55, specialId: 'nadir' });
  const labelMeridian = createLabel('子午圈', 'small', new THREE.Vector3(0.58, 0.8, 0), null, { requires: 'meridian' });

  const labelTarget = createLabel(state.targetName, 'target', eqVec(state.ra, state.dec, 1.05), eqGroup, { dy: -17 });
  const labelSun = createLabel('太阳', 'sun', eclipticToEqVec(0, 0, 1.06), eqGroup, { requires: ['ecliptic', 'sun'], dy: -16 });
  const labelObserver = createLabel('观测者', 'observer', new THREE.Vector3(0.035, -0.035, 0.035), null, { alwaysFront: true, dy: 12 });

  const labelDecArc = createLabel('δ', 'small', eqVec(0, 0, 1.05), eqGroup, { requires: 'guides' });
  const labelRaArc = createLabel('α', 'small', eqVec(0, 0, 1.05), eqGroup, { requires: 'guides' });
  const labelHArc = createLabel('H', 'amber small', eqVec(0, 0, 1.05), eqGroup, { requires: 'guides' });
  const labelAltArc = createLabel('h', 'amber small', new THREE.Vector3(0, 1.05, 0), null, { requires: 'guides' });
  const labelAzArc = createLabel('A', 'amber small', new THREE.Vector3(1.05, 0, 0), null, { requires: 'guides' });

  // ---------------- 相机轨道 ----------------
  const orbit = { theta: -0.72, phi: 1.14, radius: 3.55 };
  const targetOrbit = { theta: -0.72, phi: 1.14, radius: 3.55 };
  const camPole = new THREE.Vector3();
  const camU = new THREE.Vector3();
  const camV = new THREE.Vector3();

  function updateCamera() {
    const sp = Math.sin(orbit.phi);
    const cp = Math.cos(orbit.phi);

    if (state.rotationBase === 'equator') {
      const phi = state.lat * DEG;
      camPole.set(Math.cos(phi), Math.sin(phi), 0).normalize();
      camU.set(-Math.sin(phi), Math.cos(phi), 0).normalize();
      camV.crossVectors(camPole, camU).normalize();

      camera.position.copy(camU).multiplyScalar(sp * Math.sin(orbit.theta))
        .addScaledVector(camV, sp * Math.cos(orbit.theta))
        .addScaledVector(camPole, cp)
        .multiplyScalar(orbit.radius);
      camera.up.copy(camPole);
    } else {
      camera.position.set(
        orbit.radius * sp * Math.sin(orbit.theta),
        orbit.radius * cp,
        orbit.radius * sp * Math.cos(orbit.theta)
      );
      camera.up.set(0, 1, 0);
    }

    camera.lookAt(0, 0, 0);
  }

  // 根据视口宽高比计算能完整容纳天球的相机距离
  function fitRadius() {
    const vFov = camera.fov * DEG;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const half = Math.min(vFov, hFov) / 2;
    return clamp(1.18 / Math.sin(half), 3.2, 6.2);
  }

  // ---------------- 尺寸 ----------------
  let viewW = 1;
  let viewH = 1;

  function resize() {
    const w = els.stage.clientWidth;
    const h = els.stage.clientHeight;
    if (!w || !h) return;
    viewW = w;
    viewH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (camera.aspect < 0.95 && !state.userZoom) {
      const r = fitRadius();
      targetOrbit.radius = r;
      orbit.radius = r;
    }
    updateCamera();
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(els.stage);
  } else {
    window.addEventListener('resize', resize);
  }

  // ---------------- 辅助弧更新 ----------------
  function updateArcs(h, raRad, decRad, phiRad, lstRad) {
    const N = 72;
    const eqOn = state.guideMode !== 'horiz';
    const horizOn = state.guideMode !== 'eq';

    // 赤纬弧：沿固定 RA，从 0 到 δ
    const decPts = [];
    for (let i = 0; i <= N; i++) {
      decPts.push(eqVecRad(raRad, decRad * i / N, 1.003));
    }
    setLinePoints(decArc, decPts);
    setDots(decPts, decDots);

    // 赤经弧：沿天赤道，从 0h 到目标 RA
    const raPts = [];
    for (let i = 0; i <= N * 2; i++) {
      raPts.push(eqVecRad(raRad * i / (N * 2), 0, 1.003));
    }
    setLinePoints(raArc, raPts);
    setDots(raPts, raDots);

    // 时角弧：从天球子午圈（RA=LST）到目标 RA 的短弧
    const delta = wrapPi(raRad - lstRad);
    const hPts = [];
    for (let i = 0; i <= N; i++) {
      hPts.push(eqVecRad(lstRad + delta * i / N, 0, 1.028));
    }
    setLinePoints(hArc, hPts);
    setDots(hPts, hDots);

    // 高度弧：固定方位角，从地平到目标高度
    const altPts = [];
    for (let i = 0; i <= N; i++) {
      altPts.push(horizontalToWorld(h.alt * i / N, h.az, 1.004));
    }
    setLinePoints(altArc, altPts);
    setDots(altPts, altDots);

    // 方位弧：地平圈上，从正北到目标方位
    const azPts = [];
    for (let i = 0; i <= N * 2; i++) {
      azPts.push(horizontalToWorld(0, h.az * i / (N * 2), 1.006));
    }
    setLinePoints(azArc, azPts);
    setDots(azPts, azDots);

    // 标签位置与显隐
    const decAbs = Math.abs(decRad) * RAD;
    labelDecArc.pos.copy(eqVecRad(raRad, decRad / 2, 1.05));
    labelDecArc.hidden = decAbs < 3 || !eqOn;
    labelDecArc.text = 'δ';

    labelRaArc.pos.copy(eqVecRad(raRad / 2, 0, 1.05));
    labelRaArc.hidden = state.ra < 0.4 || !eqOn;

    labelHArc.pos.copy(eqVecRad(lstRad + delta / 2, 0, 1.075));
    labelHArc.hidden = Math.abs(delta) * RAD < 3 || !eqOn;

    labelAltArc.pos.copy(horizontalToWorld(h.alt / 2, h.az, 1.05));
    labelAltArc.hidden = Math.abs(h.alt) * RAD < 3 || !horizOn;

    labelAzArc.pos.copy(horizontalToWorld(0, h.az / 2, 1.05));
    labelAzArc.hidden = h.az * RAD < 4 || !horizOn;
  }

  // ---------------- 图层应用 ----------------
  function applyLayers() {
    eqGridGroup.visible = state.layers.eqGrid;
    horizonGroup.visible = state.layers.horizon;
    eclipticGroup.visible = state.layers.ecliptic;
    meridianGroup.visible = state.layers.meridian || state.layers.ha;
    starsGroup.visible = state.layers.stars;
    eqGuidesGroup.visible = state.layers.guides && state.guideMode !== 'horiz';
    worldGuidesGroup.visible = state.layers.guides && state.guideMode !== 'eq';
    sunGroup.visible = state.layers.ecliptic && state.layers.sun;

    if (els.sunControl) {
      els.sunControl.classList.toggle('disabled', !state.layers.ecliptic);
      els.sunLambda.disabled = !state.layers.ecliptic;
    }
  }

  // ---------------- HUD 更新 ----------------
  let lastHudAt = 0;

  function syncManualInputs() {
    const setValue = (input, value, digits) => {
      if (!input || document.activeElement === input) return;
      input.value = String(Number(value.toFixed(digits)));
    };
    setValue(els.latManual, state.lat, 1);
    setValue(els.lstManual, state.lst, 4);
    setValue(els.raManual, state.ra, 4);
    setValue(els.decManual, state.dec, 3);
  }

  function updateHud(force) {
    const now = performance.now();
    if (!force && now - lastHudAt < 110) return;
    lastHudAt = now;

    const phi = state.lat * DEG;
    const raRad = state.ra * HOUR;
    const decRad = state.dec * DEG;
    const lstRad = state.lst * HOUR;
    const h = eqToHorizontal(raRad, decRad, phi, lstRad);
    const ecl = eqToEcliptic(raRad, decRad);

    const atPole = Math.abs(Math.abs(state.dec) - 90) < 1e-6;
    const atZenith = Math.abs(Math.abs(h.alt) - Math.PI / 2) < 1e-6;
    els.hudRa.textContent = atPole ? '—' : fmtHMS(state.ra);
    els.hudDec.textContent = fmtDMS(state.dec);
    els.hudAlt.textContent = `${(h.alt * RAD).toFixed(1)}°`;
    els.hudAz.textContent = atZenith ? '—' : `${(h.az * RAD).toFixed(1)}°`;
    els.hudCompass.textContent = atZenith ? '—' : compass(h.az * RAD);
    els.hudLambda.textContent = atPole ? '—' : `${ecl.lambdaDeg.toFixed(1)}°`;
    els.hudBeta.textContent = fmtDeg(ecl.betaDeg, 1);
    const tHours = ((h.H * 12 / Math.PI) % 24 + 24) % 24;
    els.hudHourangle.textContent = atPole ? '—' : fmtHM(tHours);
    els.hudDec2.textContent = fmtDMS(state.dec);

    const above = h.alt > 0;
    els.hudVisible.textContent = above ? '地平线上' : '地平线下';
    els.hudVisible.classList.toggle('ok', above);
    els.hudVisible.classList.toggle('bad', !above);

    // 输入控件输出
    els.outLatitude.textContent = fmtLat(state.lat);
    els.outLst.textContent = fmtHM(state.lst);
    els.outRaInput.textContent = fmtHM(state.ra);
    els.outDecInput.textContent = fmtDeg(state.dec, 1);
    syncManualInputs();
    if (els.outSun) {
      const s = seasonName(state.sunLon);
      els.outSun.textContent = `${Math.round(state.sunLon)}°${s ? ' · ' + s : ''}`;
    }
    if (els.sunNote) {
      const sv = eclipticToEqVec(state.sunLon, 0);
      const sunDec = Math.asin(clamp(sv.z, -1, 1));
      let sunRa = Math.atan2(sv.y, sv.x);
      if (sunRa < 0) sunRa += Math.PI * 2;
      const sunH = eqToHorizontal(sunRa, sunDec, phi, lstRad);
      els.sunNote.textContent = `δ☉ ${fmtDeg(sunDec * RAD, 1)} · h☉ ${(sunH.alt * RAD).toFixed(1)}°`;
    }

    updateConverterOutputs();
  }

  // ---------------- 坐标快捷换算 ----------------
  function parseConvNumber(input) {
    const value = parseFloat(String(input.value).replace(',', '.'));
    return Number.isFinite(value) ? value : NaN;
  }

  function getConverterValues() {
    const a = parseConvNumber(els.convInA);
    const b = parseConvNumber(els.convInB);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

    const phi = state.lat * DEG;
    const lst = state.lst * HOUR;
    let ra;
    let dec;

    if (converter.mode === 'eq') {
      const raHours = ((a % 24) + 24) % 24;
      ra = raHours * HOUR;
      dec = clamp(b, -90, 90) * DEG;
    } else if (converter.mode === 'ha') {
      const tHours = ((a % 24) + 24) % 24;
      ra = lst - tHours * HOUR;
      ra = ((ra % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      dec = clamp(b, -90, 90) * DEG;
    } else if (converter.mode === 'horiz') {
      const alt = clamp(a, -90, 90) * DEG;
      const az = wrap360(b) * DEG;
      const result = horizontalToEq(alt, az, phi, lst);
      ra = result.ra;
      dec = result.dec;
    } else {
      const v = eclipticToEqVec(wrap360(a), clamp(b, -90, 90));
      dec = Math.asin(clamp(v.z, -1, 1));
      ra = Math.atan2(v.y, v.x);
      if (ra < 0) ra += Math.PI * 2;
    }

    const h = eqToHorizontal(ra, dec, phi, lst);
    const ecl = eqToEcliptic(ra, dec);
    return { ra, dec: Math.abs(dec) < 1e-12 ? 0 : dec, h, ecl, raH: ra / HOUR, decDeg: dec * RAD };
  }

  function updateConverterOutputs() {
    if (!els.convOutEq) return;
    const v = getConverterValues();
    if (!v) {
      els.convOutEq.textContent = '—';
      els.convOutHa.textContent = '—';
      els.convOutHoriz.textContent = '—';
      els.convOutEcl.textContent = '—';
      els.convOutH.textContent = '—';
      return;
    }

    const tHours = ((v.h.H * 12 / Math.PI) % 24 + 24) % 24;
    els.convOutEq.textContent = `α ${fmtHM(v.raH)} · δ ${fmtDeg(v.decDeg, 1)}`;
    els.convOutHa.textContent = `t ${fmtHM(tHours)} · δ ${fmtDeg(v.decDeg, 1)}`;
    els.convOutHoriz.textContent = `h ${fmtDeg(v.h.alt * RAD, 1)} · A ${(v.h.az * RAD).toFixed(1)}°`;
    els.convOutEcl.textContent = `λ ${v.ecl.lambdaDeg.toFixed(1)}° · β ${fmtDeg(v.ecl.betaDeg, 1)}`;
    els.convOutH.textContent = `H ${fmtHM(v.h.H * 12 / Math.PI, true)}`;

    if (els.convContext) {
      els.convContext.textContent = `φ ${fmtLat(state.lat)} · LST ${fmtHM(state.lst)} · 实时换算`;
    }
  }

  function loadConverterFromTarget() {
    if (!els.convInA) return;
    const mode = converter.mode;
    const spec = CONV_MODES[mode];
    const phi = state.lat * DEG;
    const lst = state.lst * HOUR;
    const ra = state.ra * HOUR;
    const dec = state.dec * DEG;

    let a;
    let b;
    if (mode === 'eq') {
      a = state.ra;
      b = state.dec;
    } else if (mode === 'ha') {
      const tHours = ((lst / HOUR - state.ra) % 24 + 24) % 24;
      a = tHours;
      b = state.dec;
    } else if (mode === 'horiz') {
      const h = eqToHorizontal(ra, dec, phi, lst);
      a = h.alt * RAD;
      b = h.az * RAD;
    } else {
      const e = eqToEcliptic(ra, dec);
      a = e.lambdaDeg;
      b = e.betaDeg;
    }

    els.convInA.value = String(Number(a.toFixed(spec.digitsA)));
    els.convInB.value = String(Number(b.toFixed(spec.digitsB)));
    updateConverterOutputs();
  }

  function setConverterMode(mode) {
    if (!CONV_MODES[mode]) return;
    converter.mode = mode;
    const spec = CONV_MODES[mode];

    if (els.convTabs) {
      els.convTabs.querySelectorAll('button[data-conv]').forEach((b) => {
        const active = b.dataset.conv === mode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    els.convLabelA.textContent = spec.labelA;
    els.convLabelB.textContent = spec.labelB;
    els.convInA.step = spec.stepA;
    els.convInB.step = spec.stepB;
    els.convInA.min = spec.minA;
    els.convInA.max = spec.maxA;
    els.convInB.min = spec.minB;
    els.convInB.max = spec.maxB;

    loadConverterFromTarget();
  }

  function applyConverterToTarget() {
    const v = getConverterValues();
    if (!v) return;

    clearSpecialSelection();
    state.ra = v.raH;
    state.dec = Math.abs(v.decDeg) < 1e-9 ? 0 : clamp(v.decDeg, -90, 90);
    state.presetId = 'custom';
    state.targetName = '换算目标';
    state.targetNote = '由坐标快捷换算栏设置';

    els.targetPreset.value = 'custom';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    els.ra.value = state.ra;
    els.dec.value = state.dec;
    updateRangeFill(els.ra);
    updateRangeFill(els.dec);
    labelTarget.el.textContent = state.targetName;
    recompute({ forceHud: true });

    if (isMobileLayout()) closeSheet();
  }

  // ---------------- 主体更新 ----------------
  function recompute(opts = {}) {
    if (state.specialId) {
      const special = SPECIAL_POINTS[state.specialId];
      if (special && special.dynamic) {
        const coords = specialCoordinates(special);
        if (coords) {
          state.ra = coords.ra;
          state.dec = clamp(coords.dec, -90, 90);
          els.ra.value = state.ra;
          els.dec.value = state.dec;
          updateRangeFill(els.ra);
          updateRangeFill(els.dec);
        }
      }
    }

    const phi = state.lat * DEG;
    const raRad = state.ra * HOUR;
    const decRad = state.dec * DEG;
    const lstRad = state.lst * HOUR;

    eqGroup.quaternion.setFromRotationMatrix(equatorialMatrix(phi, lstRad));

    // 目标
    targetGroup.position.copy(eqVec(state.ra, state.dec));
    labelTarget.pos.copy(eqVec(state.ra, state.dec, 1.05));
    labelTarget.el.textContent = state.targetName;
    labelNCP.hidden = state.presetId === 'polaris';

    // 太阳
    const sunVec = eclipticToEqVec(state.sunLon, 0);
    sunGroup.position.copy(sunVec);
    labelSun.pos.copy(sunVec.clone().multiplyScalar(1.075));

    // 太阳靠近二分二至时，隐藏重叠的季节标签
    const sunShown = state.layers.ecliptic && state.layers.sun;
    const sunNear = (lon) => sunShown && Math.abs(wrapPi((state.sunLon - lon) * DEG)) < 2.5 * DEG;
    labelSummer.hidden = sunNear(90);
    labelAutumn.hidden = sunNear(180);
    labelWinter.hidden = sunNear(270);
    labelEquinox.hidden = state.presetId === 'equinox' || sunNear(0);

    // 辅助弧
    const h = eqToHorizontal(raRad, decRad, phi, lstRad);
    updateArcs(h, raRad, decRad, phi, lstRad);

    // 标签动态显隐
    labelDecArc.el.textContent = 'δ';
    labelRaArc.el.textContent = 'α';
    labelHArc.el.textContent = 'H';
    labelAltArc.el.textContent = 'h';
    labelAzArc.el.textContent = 'A';

    HA_HOURS.forEach((t, i) => {
      haLabels[i].pos.copy(eqVec(state.lst - t, 0, 1.085));
    });

    updateHud(opts.forceHud);
    applyLayers();

    if (opts.auto) {
      // 自动播放时同步 LST 滑块，节流避免抖动
      if (!recompute._lastSlider || performance.now() - recompute._lastSlider > 110) {
        recompute._lastSlider = performance.now();
        els.lst.value = state.lst.toFixed(2);
        updateRangeFill(els.lst);
        updateQuickActive();
      }
    }
  }

  // ---------------- 标签投影 ----------------
  const tmpVec = new THREE.Vector3();
  const tmpProj = new THREE.Vector3();

  function labelVisible(label) {
    if (!state.layers.labels) return false;
    if (label.hidden) return false;
    if (label.requires) {
      if (Array.isArray(label.requires)) {
        if (!label.requires.every((k) => state.layers[k])) return false;
      } else if (!state.layers[label.requires]) {
        return false;
      }
    }
    return true;
  }

  function updateLabels() {
    for (let i = 0; i < labels.length; i++) {
      const l = labels[i];
      if (!labelVisible(l)) {
        l.el.style.display = 'none';
        continue;
      }

      tmpVec.copy(l.pos);
      if (l.group) tmpVec.applyMatrix4(l.group.matrixWorld);

      // 只显示朝向相机一侧的标签，避免背面标签重叠；关键标签允许背面淡显
      const isFront = l.alwaysFront || tmpVec.dot(camera.position) > 0.08;
      if (!isFront && !l.allowBack) {
        l.el.style.display = 'none';
        continue;
      }

      tmpProj.copy(tmpVec).project(camera);
      if (tmpProj.z < -1 || tmpProj.z > 1) {
        l.el.style.display = 'none';
        continue;
      }

      const x = (tmpProj.x * 0.5 + 0.5) * viewW;
      const y = (-tmpProj.y * 0.5 + 0.5) * viewH + l.dy;
      if (x < -90 || x > viewW + 90 || y < -50 || y > viewH + 50) {
        l.el.style.display = 'none';
        continue;
      }

      l.el.style.display = 'block';
      l.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      l.el.style.opacity = String(isFront ? l.baseOpacity : l.baseOpacity * l.backOpacity);
    }
  }

  // ---------------- 滑块填充与快捷按钮 ----------------
  function updateRangeFill(input) {
    if (!input) return;
    const min = parseFloat(input.min) || 0;
    const max = parseFloat(input.max) || 100;
    const val = parseFloat(input.value) || 0;
    input.style.setProperty('--p', `${((val - min) / (max - min)) * 100}%`);
  }

  function updateQuickActive() {
    document.querySelectorAll('#lat-quick button').forEach((b) => {
      b.classList.toggle('active', Math.abs(parseFloat(b.dataset.lat) - state.lat) < 0.01);
    });
    document.querySelectorAll('#lst-quick button').forEach((b) => {
      b.classList.toggle('active', Math.abs(parseFloat(b.dataset.lst) - state.lst) < 0.01);
    });
  }

  function syncRotationBaseButtons() {
    if (!els.rotationBase) return;
    els.rotationBase.querySelectorAll('button[data-base]').forEach((b) => {
      const active = b.dataset.base === state.rotationBase;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setRotationBase(base) {
    if (base !== 'equator' && base !== 'horizon') return;
    state.rotationBase = base;
    state.userZoom = false;
    targetOrbit.theta = -0.72;
    targetOrbit.phi = 1.14;
    targetOrbit.radius = isMobileLayout() ? fitRadius() : 3.55;
    syncRotationBaseButtons();
  }

  function syncCoordModeButtons() {
    if (!els.coordMode) return;
    els.coordMode.querySelectorAll('button[data-mode]').forEach((b) => {
      const active = b.dataset.mode === state.coordMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function applyCoordMode(mode) {
    const preset = COORD_MODES[mode];
    if (!preset) return;

    state.coordMode = mode;
    Object.keys(preset.layers).forEach((key) => {
      state.layers[key] = !!preset.layers[key];
    });
    state.guideMode = preset.guideMode;

    syncControls();
    applyLayers();
    recompute({ forceHud: true });

    if (preset.conv && converter.mode !== preset.conv) {
      setConverterMode(preset.conv);
    }
  }

  function syncControls() {
    els.latitude.value = state.lat;
    els.lst.value = state.lst;
    els.ra.value = state.ra;
    els.dec.value = state.dec;
    els.sunLambda.value = state.sunLon;

    els.layerEqGrid.checked = state.layers.eqGrid;
    els.layerHa.checked = state.layers.ha;
    els.layerHorizon.checked = state.layers.horizon;
    els.layerEcliptic.checked = state.layers.ecliptic;
    els.layerSun.checked = state.layers.sun;
    els.layerMeridian.checked = state.layers.meridian;
    els.layerGuides.checked = state.layers.guides;
    els.layerStars.checked = state.layers.stars;
    els.layerLabels.checked = state.layers.labels;

    els.targetPreset.value = state.presetId === 'special' ? 'custom' : state.presetId;
    if (els.specialPreset) els.specialPreset.value = state.specialId || '';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;

    if (els.guideMode) {
      els.guideMode.querySelectorAll('button[data-guide]').forEach((b) => {
        const active = b.dataset.guide === state.guideMode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    [els.latitude, els.lst, els.ra, els.dec, els.sunLambda].forEach(updateRangeFill);
    updateQuickActive();
    syncCoordModeButtons();
    syncRotationBaseButtons();
  }

  // ---------------- 教学路线 ----------------
  function syncAutoButton() {
    els.btnAuto.classList.toggle('active', state.auto);
    els.btnAuto.setAttribute('aria-pressed', state.auto ? 'true' : 'false');
    els.btnAuto.setAttribute('aria-label', state.auto ? '暂停周日运动' : '周日运动');
    els.autoIco.textContent = state.auto ? '⏸' : '▶';
    els.autoLabel.textContent = state.auto ? '暂停' : '周日运动';
  }

  function renderLesson() {
    const lesson = LESSONS[state.lesson];
    els.lessonIndex.textContent = pad2(state.lesson + 1);
    els.lessonTitle.textContent = lesson.title;
    els.lessonText.innerHTML = lesson.text;

    els.lessonDots.forEach((dot, i) => {
      dot.classList.toggle('active', i === state.lesson);
      dot.setAttribute('aria-selected', i === state.lesson ? 'true' : 'false');
    });

    els.lessonPrev.disabled = state.lesson === 0;
    els.lessonNext.textContent = state.lesson === LESSONS.length - 1 ? '重新开始 ↺' : '下一课 →';
  }

  function applyLesson(index) {
    state.lesson = clamp(index, 0, LESSONS.length - 1);
    clearSpecialSelection();
    const setup = LESSONS[state.lesson].setup;

    state.auto = false;
    syncAutoButton();

    state.lat = setup.lat;
    state.lst = setup.lst;
    state.sunLon = setup.sunLon;
    state.guideMode = setup.guideMode || 'all';
    state.coordMode = setup.coordMode || (setup.layers.ha ? 'ha'
      : setup.layers.ecliptic ? 'ecl'
      : setup.layers.horizon && !setup.layers.eqGrid ? 'horiz'
      : 'eq');

    const t = TARGETS[setup.target] || TARGETS.sirius;
    state.ra = t.ra;
    state.dec = t.dec;
    state.targetName = t.name;
    state.targetNote = t.note;
    state.presetId = setup.target;

    Object.keys(state.layers).forEach((k) => {
      state.layers[k] = !!setup.layers[k];
    });

    // 每课回到一个稳定的观察角度
    state.userZoom = false;
    targetOrbit.theta = -0.72;
    targetOrbit.phi = 1.14;
    targetOrbit.radius = camera.aspect < 0.95 ? fitRadius() : 3.55;

    renderLesson();
    syncControls();
    recompute({ forceHud: true });
    loadConverterFromTarget();

    if (isMobileLayout() && els.sidebar.classList.contains('open')) closeSheet();
  }

  // ---------------- 目标选择 ----------------
  function specialCoordinates(sp) {
    if (!sp) return null;
    if (!sp.dynamic) return sp.eq;
    const eq = horizontalToEq(
      sp.horiz.alt * DEG,
      sp.horiz.az * DEG,
      state.lat * DEG,
      state.lst * HOUR
    );
    return {
      ra: ((eq.ra / HOUR) % 24 + 24) % 24,
      dec: eq.dec * RAD
    };
  }

  function clearSpecialSelection() {
    state.specialId = null;
    if (els.specialPreset) els.specialPreset.value = '';
    Object.values(specialLabelEls).forEach((el) => el.classList.remove('selected'));
  }

  function selectSpecial(id) {
    const sp = SPECIAL_POINTS[id];
    if (!sp) return;

    state.specialId = id;
    state.presetId = 'special';
    state.targetName = sp.name;
    state.targetNote = sp.note;

    const coords = specialCoordinates(sp);
    if (coords) {
      state.ra = coords.ra;
      state.dec = clamp(coords.dec, -90, 90);
    }

    if (sp.dynamic) {
      state.layers.horizon = true;
      if (els.layerHorizon) els.layerHorizon.checked = true;
    } else if (['summer', 'autumn', 'winter', 'eclNorth', 'eclSouth'].includes(id)) {
      state.layers.ecliptic = true;
      if (els.layerEcliptic) els.layerEcliptic.checked = true;
    }

    if (els.targetPreset) els.targetPreset.value = 'custom';
    if (els.specialPreset) els.specialPreset.value = id;
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    els.ra.value = state.ra;
    els.dec.value = state.dec;
    updateRangeFill(els.ra);
    updateRangeFill(els.dec);

    Object.values(specialLabelEls).forEach((el) => el.classList.remove('selected'));
    if (specialLabelEls[id]) specialLabelEls[id].classList.add('selected');

    recompute({ forceHud: true });
  }

  function setTarget(id) {
    clearSpecialSelection();
    if (id === 'custom') {
      state.presetId = 'custom';
      state.targetName = '自定义目标';
      state.targetNote = '点击天球或拖动滑块改变位置';
    } else {
      const t = TARGETS[id];
      if (!t) return;
      state.presetId = id;
      state.targetName = t.name;
      state.targetNote = t.note;
      state.ra = t.ra;
      state.dec = t.dec;
    }
    els.targetPreset.value = state.presetId;
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    els.ra.value = state.ra;
    els.dec.value = state.dec;
    updateRangeFill(els.ra);
    updateRangeFill(els.dec);
    els.outRaInput.textContent = fmtHM(state.ra);
    els.outDecInput.textContent = fmtDeg(state.dec, 1);
    labelTarget.el.textContent = state.targetName;
    recompute({ forceHud: true });
  }

  // ---------------- 点击天球拾取 ----------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pickSphere = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32),
    new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0, depthWrite: false, colorWrite: false
    })
  );
  scene.add(pickSphere);

  function pickTarget(clientX, clientY) {
    const rect = els.scene.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(pickSphere, false);
    if (!hits.length) return;

    eqGroup.updateMatrixWorld(true);
    const local = eqGroup.worldToLocal(hits[0].point.clone()).normalize();
    const dec = Math.asin(clamp(local.z, -1, 1)) * RAD;
    let ra = Math.atan2(local.y, local.x) * RAD / 15;
    if (ra < 0) ra += 24;

    state.ra = ra;
    state.dec = dec;
    clearSpecialSelection();
    state.presetId = 'custom';
    state.targetName = '自定义目标';
    state.targetNote = '点击天球或拖动滑块改变位置';

    els.targetPreset.value = 'custom';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    els.ra.value = state.ra;
    els.dec.value = state.dec;
    updateRangeFill(els.ra);
    updateRangeFill(els.dec);
    labelTarget.el.textContent = state.targetName;
    recompute({ forceHud: true });
  }

  // ---------------- 相机交互 ----------------
  const activePointers = new Map();
  let dragging = false;
  let dragMoved = false;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastX = 0;
  let lastY = 0;
  let pinching = false;
  let pinchStartDist = 0;
  let pinchStartRadius = 0;

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { els.scene.setPointerCapture(e.pointerId); } catch (_) {}
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      dragging = true;
      dragMoved = false;
      dragPointerId = e.pointerId;
      dragStartX = lastX = e.clientX;
      dragStartY = lastY = e.clientY;
      pinching = false;
    } else if (activePointers.size === 2) {
      dragging = false;
      dragMoved = true;
      pinching = true;
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRadius = targetOrbit.radius;
    }
  }

  function onPointerMove(e) {
    const p = activePointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;

    if (activePointers.size >= 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartDist > 10) {
        state.userZoom = true;
        targetOrbit.radius = clamp(pinchStartRadius * (pinchStartDist / Math.max(dist, 1)), 1.55, 6.5);
      }
      return;
    }

    if (!dragging || e.pointerId !== dragPointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (Math.abs(e.clientX - dragStartX) + Math.abs(e.clientY - dragStartY) > 4) {
      dragMoved = true;
    }

    const dragSign = state.rotationBase === 'equator' ? 1 : -1;
    targetOrbit.theta += dragSign * dx * 0.0062;
    targetOrbit.phi = clamp(targetOrbit.phi - dy * 0.0062, 0.14, Math.PI - 0.14);
  }

  function onPointerEnd(e, cancelled) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
    try { els.scene.releasePointerCapture(e.pointerId); } catch (_) {}

    if (pinching) {
      if (activePointers.size < 2) {
        pinching = false;
        const first = activePointers.entries().next().value;
        if (first && !cancelled) {
          dragging = true;
          dragPointerId = first[0];
          dragMoved = true;
          dragStartX = lastX = first[1].x;
          dragStartY = lastY = first[1].y;
        } else {
          dragging = false;
          dragPointerId = null;
        }
      }
      return;
    }

    if (e.pointerId === dragPointerId) {
      dragging = false;
      dragPointerId = null;
      if (!cancelled && !dragMoved && activePointers.size === 0) {
        pickTarget(e.clientX, e.clientY);
      }
    }
  }

  els.scene.addEventListener('pointerdown', onPointerDown);
  els.scene.addEventListener('pointermove', onPointerMove);
  els.scene.addEventListener('pointerup', (e) => onPointerEnd(e, false));
  els.scene.addEventListener('pointercancel', (e) => onPointerEnd(e, true));

  els.scene.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.userZoom = true;
    const factor = Math.exp(e.deltaY * 0.0011);
    targetOrbit.radius = clamp(targetOrbit.radius * factor, 1.55, 6.5);
  }, { passive: false });

  els.scene.addEventListener('dblclick', () => {
    state.userZoom = false;
    targetOrbit.theta = -0.72;
    targetOrbit.phi = 1.14;
    targetOrbit.radius = camera.aspect < 0.95 ? fitRadius() : 3.55;
  });

  els.scene.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------------- 控件事件 ----------------
  els.latitude.addEventListener('input', () => {
    state.lat = parseFloat(els.latitude.value);
    updateRangeFill(els.latitude);
    updateQuickActive();
    recompute({ forceHud: true });
  });

  els.lst.addEventListener('input', () => {
    state.lst = parseFloat(els.lst.value);
    updateRangeFill(els.lst);
    updateQuickActive();
    recompute({ forceHud: true });
  });

  els.ra.addEventListener('input', () => {
    state.ra = parseFloat(els.ra.value);
    clearSpecialSelection();
    state.presetId = 'custom';
    state.targetName = '自定义目标';
    state.targetNote = '点击天球或拖动滑块改变位置';
    els.targetPreset.value = 'custom';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    updateRangeFill(els.ra);
    recompute({ forceHud: true });
  });

  els.dec.addEventListener('input', () => {
    state.dec = parseFloat(els.dec.value);
    clearSpecialSelection();
    state.presetId = 'custom';
    state.targetName = '自定义目标';
    state.targetNote = '点击天球或拖动滑块改变位置';
    els.targetPreset.value = 'custom';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
    updateRangeFill(els.dec);
    recompute({ forceHud: true });
  });

  function markManualTarget() {
    clearSpecialSelection();
    state.presetId = 'custom';
    state.targetName = '自定义目标';
    state.targetNote = '通过手动输入坐标设置';
    els.targetPreset.value = 'custom';
    els.targetNote.textContent = `${state.targetName} · ${state.targetNote}`;
  }

  function normalizeManual(input, value, digits) {
    if (!input) return;
    input.value = String(Number(value.toFixed(digits)));
  }

  if (els.raManual) {
    els.raManual.addEventListener('input', () => {
      const value = parseFloat(els.raManual.value.replace(',', '.'));
      if (!Number.isFinite(value)) return;
      state.ra = ((value % 24) + 24) % 24;
      markManualTarget();
      els.ra.value = state.ra;
      updateRangeFill(els.ra);
      recompute({ forceHud: true });
    });
    els.raManual.addEventListener('change', () => normalizeManual(els.raManual, state.ra, 4));
    els.raManual.addEventListener('blur', () => normalizeManual(els.raManual, state.ra, 4));
  }

  if (els.decManual) {
    els.decManual.addEventListener('input', () => {
      const value = parseFloat(els.decManual.value.replace(',', '.'));
      if (!Number.isFinite(value)) return;
      state.dec = clamp(value, -90, 90);
      markManualTarget();
      els.dec.value = state.dec;
      updateRangeFill(els.dec);
      recompute({ forceHud: true });
    });
    els.decManual.addEventListener('change', () => normalizeManual(els.decManual, state.dec, 3));
    els.decManual.addEventListener('blur', () => normalizeManual(els.decManual, state.dec, 3));
  }

  if (els.latManual) {
    els.latManual.addEventListener('input', () => {
      const value = parseFloat(els.latManual.value.replace(',', '.'));
      if (!Number.isFinite(value)) return;
      state.lat = clamp(value, -90, 90);
      els.latitude.value = state.lat;
      updateRangeFill(els.latitude);
      updateQuickActive();
      recompute({ forceHud: true });
    });
    els.latManual.addEventListener('change', () => normalizeManual(els.latManual, state.lat, 1));
    els.latManual.addEventListener('blur', () => normalizeManual(els.latManual, state.lat, 1));
  }

  if (els.lstManual) {
    els.lstManual.addEventListener('input', () => {
      const value = parseFloat(els.lstManual.value.replace(',', '.'));
      if (!Number.isFinite(value)) return;
      state.lst = ((value % 24) + 24) % 24;
      els.lst.value = state.lst;
      updateRangeFill(els.lst);
      updateQuickActive();
      recompute({ forceHud: true });
    });
    els.lstManual.addEventListener('change', () => normalizeManual(els.lstManual, state.lst, 4));
    els.lstManual.addEventListener('blur', () => normalizeManual(els.lstManual, state.lst, 4));
  }

  els.sunLambda.addEventListener('input', () => {
    state.sunLon = parseFloat(els.sunLambda.value);
    updateRangeFill(els.sunLambda);
    recompute({ forceHud: true });
  });

  els.targetPreset.addEventListener('change', () => {
    setTarget(els.targetPreset.value);
  });

  if (els.specialPreset) {
    els.specialPreset.addEventListener('change', () => {
      if (els.specialPreset.value) selectSpecial(els.specialPreset.value);
    });
  }

  document.getElementById('lat-quick').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-lat]');
    if (!btn) return;
    state.lat = parseFloat(btn.dataset.lat);
    els.latitude.value = state.lat;
    updateRangeFill(els.latitude);
    updateQuickActive();
    recompute({ forceHud: true });
  });

  document.getElementById('lst-quick').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-lst]');
    if (!btn) return;
    state.lst = parseFloat(btn.dataset.lst);
    els.lst.value = state.lst;
    updateRangeFill(els.lst);
    updateQuickActive();
    recompute({ forceHud: true });
  });

  const layerMap = {
    eqGrid: els.layerEqGrid,
    ha: els.layerHa,
    horizon: els.layerHorizon,
    ecliptic: els.layerEcliptic,
    sun: els.layerSun,
    meridian: els.layerMeridian,
    guides: els.layerGuides,
    stars: els.layerStars,
    labels: els.layerLabels
  };

  Object.keys(layerMap).forEach((key) => {
    const input = layerMap[key];
    if (!input) return;
    input.addEventListener('change', () => {
      state.layers[key] = input.checked;
      state.coordMode = 'custom';
      syncCoordModeButtons();
      applyLayers();
      recompute({ forceHud: true });
    });
  });

  if (els.guideMode) {
    els.guideMode.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-guide]');
      if (!btn) return;
      state.guideMode = btn.dataset.guide;
      els.guideMode.querySelectorAll('button[data-guide]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      applyLayers();
      recompute({ forceHud: true });
    });
  }

  if (els.coordMode) {
    els.coordMode.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-mode]');
      if (!btn) return;
      applyCoordMode(btn.dataset.mode);
    });
  }

  if (els.rotationBase) {
    els.rotationBase.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-base]');
      if (!btn) return;
      setRotationBase(btn.dataset.base);
    });
  }

  if (els.convTabs) {
    els.convTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-conv]');
      if (!btn) return;
      setConverterMode(btn.dataset.conv);
    });
    [els.convInA, els.convInB].forEach((input) => {
      input.addEventListener('input', updateConverterOutputs);
    });
    els.convApply.addEventListener('click', applyConverterToTarget);
    els.convLoad.addEventListener('click', loadConverterFromTarget);
  }

  if (els.convSwap) {
    els.convSwap.addEventListener('click', () => {
      applyCoordMode(converter.mode === 'ha' ? 'eq' : 'ha');
    });
  }

  els.btnAuto.addEventListener('click', () => {
    state.auto = !state.auto;
    syncAutoButton();
  });

  els.btnReset.addEventListener('click', () => {
    state.userZoom = false;
    targetOrbit.theta = -0.72;
    targetOrbit.phi = 1.14;
    targetOrbit.radius = camera.aspect < 0.95 ? fitRadius() : 3.55;
  });

  if (els.mobileControls) {
    els.mobileControls.addEventListener('click', openSheet);
    els.mobileControls.addEventListener('pointerdown', (e) => {
      // 触摸时立即打开，避免部分手机浏览器把 click 重定向到刚出现的遮罩层
      if (e.pointerType !== 'mouse') openSheet();
    });
    els.sheetBackdrop.addEventListener('click', () => {
      if (performance.now() - sheetOpenedAt < 350) return;
      closeSheet(true);
    });
    els.sheetClose.addEventListener('click', () => closeSheet(true));
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.sidebar.classList.contains('open')) {
      closeSheet(true);
    }
  });

  els.lessonDots.forEach((dot) => {
    dot.addEventListener('click', () => applyLesson(parseInt(dot.dataset.lesson, 10)));
  });

  els.lessonPrev.addEventListener('click', () => {
    if (state.lesson > 0) applyLesson(state.lesson - 1);
  });

  els.lessonNext.addEventListener('click', () => {
    if (state.lesson < LESSONS.length - 1) applyLesson(state.lesson + 1);
    else applyLesson(0);
  });

  // 键盘微调视角
  window.addEventListener('keydown', (e) => {
    if (e.target && /input|select|textarea|button/i.test(e.target.tagName)) return;
    const step = 0.08;
    const hSign = state.rotationBase === 'equator' ? -1 : 1;
    if (e.key === 'ArrowLeft') targetOrbit.theta += hSign * step;
    else if (e.key === 'ArrowRight') targetOrbit.theta -= hSign * step;
    else if (e.key === 'ArrowUp') targetOrbit.phi = clamp(targetOrbit.phi - step, 0.14, Math.PI - 0.14);
    else if (e.key === 'ArrowDown') targetOrbit.phi = clamp(targetOrbit.phi + step, 0.14, Math.PI - 0.14);
  });

  // ---------------- 动画循环 ----------------
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (state.auto) {
      state.lst = (state.lst + dt * 0.35) % 24;
      recompute({ auto: true });
    }

    // 相机平滑跟随
    const k = 1 - Math.pow(0.001, dt);
    orbit.theta += (targetOrbit.theta - orbit.theta) * k;
    orbit.phi += (targetOrbit.phi - orbit.phi) * k;
    orbit.radius += (targetOrbit.radius - orbit.radius) * k;
    updateCamera();

    // 目标星与太阳的轻微呼吸
    const pulse = 1 + Math.sin(now * 0.0028) * 0.07;
    targetGlow.scale.set(0.09 * pulse, 0.09 * pulse, 1);
    sunGlow.scale.set(0.22 * (1 + Math.sin(now * 0.002 + 1.3) * 0.05), 0.22 * (1 + Math.sin(now * 0.002 + 1.3) * 0.05), 1);

    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    updateLabels();
    renderer.render(scene, camera);
  }

  // ---------------- 启动 ----------------
  window.addEventListener('error', (e) => {
    if (e && e.message) showError(e.message);
  });

  resize();
  updateCamera();
  syncSheetMode();
  const params = new URLSearchParams(window.location.search);
  const lessonParam = parseInt(params.get('lesson'), 10);
  applyLesson(Number.isFinite(lessonParam) && lessonParam >= 1 && lessonParam <= LESSONS.length ? lessonParam - 1 : 0);
  updateHud(true);
  requestAnimationFrame(animate);
})();
