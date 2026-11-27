const baseRoster = [
  ['윤성은', '신한DS', '뱅킹IS팀'],
  ['김필주', '신한DS', '뱅킹IS팀'],
  ['서지완', '신한DS', '뱅킹IS팀'],
  ['김종규', '신한DS', '뱅킹정보IS팀'],
  ['고진호', '신한DS', '뱅킹정보IS팀'],
  ['정만식', '신한DS', '뱅킹정보IS팀'],
  ['박성호', '신한DS', '뱅킹통신보안팀'],
  ['이석무', '신한DS', '뱅킹통신보안팀'],
  ['여태선', '신한DS', '뱅킹정보IS팀'],
  ['김동욱', '신한DS', '뱅킹통신보안팀'],
  ['우상민', '신한DS', '인프라SRE팀'],
  ['장원석', '신한DS', '인프라SRE팀'],
  ['강희원', '신한은행', '상황관리Cell'],
  ['이기라', '신한은행', '상황관리Cell'],
  ['정재호', '신한은행', '상황관리Cell'],
  ['김민희', '신한은행', '상황관리Cell'],
  ['이덕희', '신한은행', '상황관리Cell'],
  ['남경균', '신한은행', 'TA Cell', 'nam-kyunggyun.png'],
  ['문지만', '신한은행', '프레임워크 Cell', 'player-20.png'],
  ['강민성', '신한은행', '프레임워크 Cell', 'player-21.png'],
  ['김현석', '신한은행', '프레임워크 Cell', 'player-22.png'],
  ['송재헌', '신한은행', '채널 Cell', 'player-23.png'],
  ['정영준', '신한은행', '채널 Cell', 'player-24.png'],
].map(([name, company, unit, imageFile], index) => ({
  id: index + 1,
  key: `base-${index + 1}`,
  name,
  company,
  unit,
  image: `assets/players/${imageFile || `player-${String(index + 1).padStart(2, '0')}.png`}`,
}));

let roster = [];
let teamATarget = 0;
let teamBTarget = 0;
const rosterStorageKey = 'strike-draft-roster-v1';
const modeStorageKey = 'strike-experience-mode-v1';

const imageReady = new Map(baseRoster.map((player) => {
  const image = new Image();
  const ready = new Promise((resolve) => {
    const finish = () => resolve(image);
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', finish, { once: true });
    image.src = player.image;
    if (image.complete) finish();
  }).then(async (loadedImage) => {
    try { await loadedImage.decode(); } catch (_) { /* load event is enough when decode is unavailable */ }
    return loadedImage;
  });
  return [player.image, ready];
}));
const athleteAssets = new Map([
  ['김현석', 'assets/characters/kim-hyeonseok-athlete-v1.png'],
]);
const athleteReady = new Map([...athleteAssets].map(([name, source]) => {
  const image = new Image();
  const ready = new Promise((resolve) => {
    const finish = () => resolve(image);
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', finish, { once: true });
    image.src = source;
    if (image.complete) finish();
  }).then(async (loadedImage) => {
    try { await loadedImage.decode(); } catch (_) { /* load event is enough when decode is unavailable */ }
    return loadedImage;
  });
  return [name, ready];
}));
const allImagesReady = Promise.all([...imageReady.values(), ...athleteReady.values()]);

const root = document.querySelector('#experience');
const openButton = document.querySelector('#openPack');
const nextButton = document.querySelector('#openAgain');
const skipButton = document.querySelector('#skipButton');
const soundToggle = document.querySelector('#soundToggle');
const particles = document.querySelector('#particles');
const startButton = document.querySelector('#startDraft');
const restartButton = document.querySelector('#restartDraft');
const setupError = document.querySelector('#setupError');
const rosterChecklist = document.querySelector('#rosterChecklist');
const addPlayerForm = document.querySelector('#addPlayerForm');
const airportOpen = document.querySelector('#airportOpen');
const airportNext = document.querySelector('#airportNext');
const $ = (id) => document.getElementById(id);

let state = 'setup';
let players = [];
let currentIndex = 0;
let currentPlayer = null;
let teamA = [];
let teamB = [];
let revealTimer;
let rosterTimer;
let audioCtx;
let soundEnabled = false;
let added = false;
let experienceMode = localStorage.getItem(modeStorageKey) === 'airport' ? 'airport' : 'draft';

const modeCopy = {
  draft: {
    brand: 'STRIKE', eyebrow: 'TEAM DRAFT · PLAYER INTRO', intro: '선수', sub: '한 명씩 무대에 오르고, 팀이 완성됩니다.',
    setupKicker: 'TEAM DRAFT SETUP', start: '균형 랜덤 드래프트 시작', first: '첫 선수 공개', next: '다음 선수 공개', assign: '팀 배정 공개',
    pending: 'TEAM PENDING', revealed: 'PLAYER REVEALED', item: '선수', sideA: 'A팀', sideB: 'B팀', finalKicker: 'TEAM DRAFT COMPLETE', finalUnit: '라인업 완성', footer: 'DRAFT MODE',
  },
  airport: {
    brand: 'TERMINAL 26', eyebrow: 'DEPARTURE CONTROL · NOW BOARDING', intro: '탑승객', sub: '한 명씩 호출되고, 두 개의 출국 게이트가 열립니다.',
    setupKicker: 'DEPARTURE MANIFEST', start: '탑승 명단 확정', first: '첫 탑승객 호출', next: '다음 탑승객 호출', assign: '출국 게이트 공개',
    pending: 'GATE PENDING', revealed: 'BOARDING PASS ISSUED', item: '탑승객', sideA: 'GATE A', sideB: 'GATE B', finalKicker: 'BOARDING COMPLETE', finalUnit: '게이트 탑승 완료', footer: 'DEPARTURE MODE',
  },
};

function applyExperienceMode(mode, persist = true) {
  experienceMode = mode;
  const copy = modeCopy[mode];
  root.dataset.mode = mode;
  if (persist) localStorage.setItem(modeStorageKey, mode);
  $('modeDraft').classList.toggle('active', mode === 'draft');
  $('modeAirport').classList.toggle('active', mode === 'airport');
  $('modeDraft').setAttribute('aria-pressed', String(mode === 'draft'));
  $('modeAirport').setAttribute('aria-pressed', String(mode === 'airport'));
  $('brandName').firstChild.textContent = copy.brand;
  document.querySelector('.eyebrow').textContent = copy.eyebrow;
  document.querySelector('.intro-sub').textContent = copy.sub;
  document.querySelector('.setup-head p').textContent = copy.setupKicker;
  $('finalKicker').textContent = copy.finalKicker;
  document.querySelector('.team-a-rail>div>span').textContent = mode === 'airport' ? 'DEPARTURE BOARD' : 'TEAM A';
  document.querySelector('.team-b-rail>div>span').textContent = mode === 'airport' ? 'DEPARTURE BOARD' : 'TEAM B';
  document.querySelector('.final-teams article:first-child>span').textContent = mode === 'airport' ? 'BOARDING GATE' : 'TEAM A';
  document.querySelector('.final-teams article:last-child>span').textContent = mode === 'airport' ? 'BOARDING GATE' : 'TEAM B';
  startButton.textContent = copy.start;
  if (state === 'setup') {
    document.querySelector('.team-names strong:first-child').textContent = copy.sideA;
    document.querySelector('.team-names strong:last-child').textContent = copy.sideB;
  }
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function splitScore(left, right) {
  const units = new Set([...left, ...right].map((player) => player.unit));
  return [...units].reduce((score, unit) => {
    const leftCount = left.filter((player) => player.unit === unit).length;
    const rightCount = right.filter((player) => player.unit === unit).length;
    return score + Math.abs(leftCount - rightCount);
  }, 0);
}

function balancedCompanySplit(companyPlayers, leftSize) {
  let best;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < 1200; attempt += 1) {
    const candidate = shuffle(companyPlayers);
    const left = candidate.slice(0, leftSize);
    const right = candidate.slice(leftSize);
    const score = splitScore(left, right);
    if (score < bestScore || (score === bestScore && Math.random() > 0.5)) {
      best = [left, right];
      bestScore = score;
    }
  }
  return best;
}

function makeBalancedTeams() {
  const companies = [...new Set(roster.map((player) => player.company))];
  let sideA = [];
  let sideB = [];
  shuffle(companies).forEach((company) => {
    const group = roster.filter((player) => player.company === company);
    const extraToA = group.length % 2 === 1 && sideA.length <= sideB.length;
    const leftSize = Math.floor(group.length / 2) + (extraToA ? 1 : 0);
    const [left, right] = balancedCompanySplit(group, leftSize);
    sideA.push(...left);
    sideB.push(...right);
  });
  if (sideB.length > sideA.length) [sideA, sideB] = [sideB, sideA];
  const assignedA = shuffle(sideA).map((player) => ({ ...player, assignedTeam: 'A' }));
  const assignedB = shuffle(sideB).map((player) => ({ ...player, assignedTeam: 'B' }));
  players = shuffle([...assignedA, ...assignedB]);
  teamA = [];
  teamB = [];
}

function initialsImage(name) {
  const label = [...name.trim()].slice(-2).join('') || 'NEW';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100" viewBox="0 0 900 1100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#071d5d"/><stop offset="1" stop-color="#0046ff"/></linearGradient></defs><rect width="900" height="1100" fill="url(#g)"/><circle cx="450" cy="385" r="180" fill="#dce7ff" opacity=".18"/><path d="M130 1080c25-270 145-430 320-430s295 160 320 430" fill="#dce7ff" opacity=".18"/><text x="450" y="535" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-size="132" font-weight="700">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function savedRosterState() {
  try { return JSON.parse(localStorage.getItem(rosterStorageKey)) || {}; } catch (_) { return {}; }
}

function persistRosterState() {
  const selected = [...rosterChecklist.querySelectorAll('input[type="checkbox"]:checked')].map((input) => input.value);
  const addedPlayers = baseRoster.filter((player) => player.custom);
  localStorage.setItem(rosterStorageKey, JSON.stringify({ selected, addedPlayers }));
}

function updateSetupSummary() {
  const selectedPlayers = [...rosterChecklist.querySelectorAll('input[type="checkbox"]:checked')]
    .map((input) => baseRoster.find((player) => player.key === input.value)).filter(Boolean);
  const total = selectedPlayers.length;
  $('selectedCount').textContent = total;
  $('teamSplit').textContent = `${Math.ceil(total / 2)} + ${Math.floor(total / 2)}`;
  $('companyCount').textContent = new Set(selectedPlayers.map((player) => player.company)).size;
  $('rosterSelectionText').textContent = `${total}명 선택`;
  startButton.disabled = total < 2;
  setupError.textContent = total < 2 ? '드래프트에는 최소 2명이 필요합니다.' : '';
}

function rosterRow(player, selectedKeys) {
  const row = document.createElement('label');
  row.className = 'roster-check';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.value = player.key;
  check.checked = selectedKeys.has(player.key);
  const copy = document.createElement('span');
  copy.innerHTML = `<b></b><small></small>`;
  copy.querySelector('b').textContent = player.name;
  copy.querySelector('small').textContent = `${player.company} · ${player.unit}`;
  row.append(check, copy);
  if (player.custom) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-player';
    remove.textContent = '삭제';
    remove.addEventListener('click', (event) => {
      event.preventDefault();
      baseRoster.splice(baseRoster.indexOf(player), 1);
      renderRosterManager();
    });
    row.append(remove);
  }
  check.addEventListener('change', () => { persistRosterState(); updateSetupSummary(); });
  return row;
}

function renderRosterManager() {
  const saved = savedRosterState();
  const selectedKeys = new Set(saved.selected || baseRoster.map((player) => player.key));
  rosterChecklist.replaceChildren(...baseRoster.map((player) => rosterRow(player, selectedKeys)));
  persistRosterState();
  updateSetupSummary();
}

function hydrateAddedPlayers() {
  const saved = savedRosterState();
  (saved.addedPlayers || []).forEach((savedPlayer) => {
    if (!savedPlayer?.key || baseRoster.some((player) => player.key === savedPlayer.key)) return;
    baseRoster.push({
      ...savedPlayer,
      custom: true,
      image: initialsImage(savedPlayer.name),
    });
  });
}

function prepareRoster() {
  const selectedKeys = new Set([...rosterChecklist.querySelectorAll('input:checked')].map((input) => input.value));
  roster = baseRoster.filter((player) => selectedKeys.has(player.key));
  teamATarget = Math.ceil(roster.length / 2);
  teamBTarget = Math.floor(roster.length / 2);
}

function seedParticles() {
  particles.replaceChildren();
  for (let i = 0; i < 75; i += 1) {
    const dot = document.createElement('span');
    const angle = Math.random() * Math.PI * 2;
    const distance = 120 + Math.random() * 420;
    dot.style.left = `${45 + Math.random() * 10}%`;
    dot.style.top = `${42 + Math.random() * 18}%`;
    dot.style.setProperty('--tx', `${Math.cos(angle) * distance}px`);
    dot.style.setProperty('--ty', `${Math.sin(angle) * distance}px`);
    dot.style.setProperty('--delay', `${1.1 + Math.random() * 0.35}s`);
    particles.append(dot);
  }
}

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function tone(freq, start, duration, gain = 0.05, type = 'sine', endFreq = freq) {
  if (!soundEnabled) return;
  ensureAudio();
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime + start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), audioCtx.currentTime + start + duration);
  amp.gain.setValueAtTime(0.0001, audioCtx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(gain, audioCtx.currentTime + start + 0.04);
  amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + start + duration);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(audioCtx.currentTime + start);
  osc.stop(audioCtx.currentTime + start + duration + 0.05);
}

function playSequence() {
  tone(58, 0, 1.5, 0.06, 'sawtooth', 104);
  [0.25, 0.7, 1.15].forEach((time, index) => tone(165 + index * 48, time, 0.4, 0.035, 'triangle', 95));
  tone(94, 1.55, 0.65, 0.13, 'sawtooth', 430);
  tone(760, 1.7, 0.9, 0.05, 'sine', 1080);
}

function playerListItem(player, isLatest = false) {
  const item = document.createElement('li');
  if (isLatest) item.className = 'latest';
  const name = document.createElement('strong');
  name.textContent = player.name;
  const detail = document.createElement('small');
  detail.textContent = `${player.company} · ${player.unit}`;
  item.append(name, detail);
  return item;
}

function renderRosters() {
  const render = (list, target) => {
    target.replaceChildren(...list.map((player, index) => playerListItem(player, index === list.length - 1)));
  };
  render(teamA, $('teamAList'));
  render(teamB, $('teamBList'));
  render(teamA, $('airportAList'));
  render(teamB, $('airportBList'));
  $('teamACount').textContent = `${teamA.length} / ${teamATarget}`;
  $('teamBCount').textContent = `${teamB.length} / ${teamBTarget}`;
  $('airportACount').textContent = `${teamA.length} / ${teamATarget}`;
  $('airportBCount').textContent = `${teamB.length} / ${teamBTarget}`;
  $('airportProgress').textContent = `${String(teamA.length + teamB.length).padStart(2, '0')} / ${String(roster.length || baseRoster.length).padStart(2, '0')}`;
}

function updateSequenceHeading() {
  $('sequenceNumber').textContent = `${currentIndex + 1}번째`;
  $('sequenceLabel').textContent = modeCopy[experienceMode].item;
}

function setCurrentPlayer() {
  currentPlayer = players[currentIndex];
  const number = String(currentIndex + 1).padStart(2, '0');
  root.classList.remove('current-team-b');
  const athleteSource = athleteAssets.get(currentPlayer.name);
  root.classList.toggle('has-athlete', Boolean(athleteSource));
  if (athleteSource) $('athleteImage').src = athleteSource;
  $('hintNumber').textContent = number;
  $('hintTeamMark').textContent = '?';
  $('hintTeamName').textContent = modeCopy[experienceMode].pending;
  $('cardNumber').textContent = number;
  $('cardTeam').textContent = `${currentPlayer.company} · ${currentPlayer.unit}`;
  $('cardPlayer').textContent = currentPlayer.name;
  $('cardPortrait').src = currentPlayer.image;
  $('cardPortrait').alt = `${currentPlayer.name} 프로필`;
  $('revealKicker').textContent = modeCopy[experienceMode].revealed;
  $('revealName').textContent = currentPlayer.name;
  $('revealCompany').textContent = currentPlayer.company;
  $('revealUnit').textContent = currentPlayer.unit;
  $('revealTeam').textContent = experienceMode === 'airport' ? 'SPACE를 눌러 출국 게이트 확인' : 'SPACE를 눌러 팀 배정';
  $('playerCard').setAttribute('aria-label', `${currentPlayer.name} 선수 카드`);
  $('airportPhotoNumber').textContent = number;
  $('airportPassSequence').textContent = number;
  $('airportPortrait').src = currentPlayer.image;
  $('airportPortrait').alt = `${currentPlayer.name} 탑승객 프로필`;
  $('airportCompany').textContent = currentPlayer.company;
  $('airportName').textContent = currentPlayer.name;
  $('airportUnit').textContent = currentPlayer.unit;
  $('airportZone').textContent = 'PENDING';
  $('airportGateResult').textContent = '게이트 확인 대기';
  $('airportStatus').textContent = 'SPACE를 눌러 출국 게이트를 확인하세요';
}

function startDraft() {
  prepareRoster();
  if (roster.length < 2) {
    setupError.textContent = '드래프트에는 최소 2명이 필요합니다.';
    return;
  }
  makeBalancedTeams();
  currentIndex = 0;
  updateSequenceHeading();
  setupError.textContent = '';
  const copy = modeCopy[experienceMode];
  $('teamATitle').textContent = copy.sideA;
  $('teamBTitle').textContent = copy.sideB;
  $('finalATitle').textContent = copy.sideA;
  $('finalBTitle').textContent = copy.sideB;
  $('liveDraftLabel').lastChild.textContent = experienceMode === 'airport'
    ? ` ${teamATarget} : ${teamBTarget} NOW BOARDING`
    : ` ${teamATarget} : ${teamBTarget} LIVE DRAFT`;
  $('cardATarget').textContent = teamATarget;
  $('cardBTarget').textContent = teamBTarget;
  $('finalTitle').textContent = `${teamATarget} : ${teamBTarget} ${copy.finalUnit}`;
  $('footerDraftMode').textContent = `${copy.footer} · ${teamATarget}V${teamBTarget}`;
  renderRosters();
  state = 'idle';
  root.className = 'experience draft-ready';
  openButton.querySelector('.button-label').textContent = copy.first;
  airportOpen.textContent = copy.first;
  $('airportSequence').textContent = '01';
  $('draftProgress').textContent = experienceMode === 'airport' ? '호출할 때마다 한 명씩 보딩패스가 발급됩니다' : '클릭할 때마다 한 명씩 공개됩니다';
}

function showPlayerPreview() {
  if (state !== 'opening') return;
  clearTimeout(revealTimer);
  state = 'preview';
  root.classList.remove('opening');
  root.classList.add('player-preview');
  nextButton.textContent = modeCopy[experienceMode].assign;
  airportNext.textContent = modeCopy[experienceMode].assign;
  $('draftProgress').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 ${modeCopy[experienceMode].item} 공개 · SPACE를 눌러 ${experienceMode === 'airport' ? '게이트 확인' : '팀 배정'}`;
}

function assignTeam() {
  if (state !== 'preview') return;
  state = 'revealing';
  const currentTeam = currentPlayer.assignedTeam;
  const teamName = experienceMode === 'airport' ? `GATE ${currentTeam}` : `${currentTeam}팀`;
  root.classList.toggle('current-team-b', currentTeam === 'B');
  $('hintTeamMark').textContent = currentTeam;
  $('hintTeamName').textContent = teamName;
  $('revealKicker').textContent = experienceMode === 'airport' ? `NOW BOARDING · ${teamName}` : `${currentTeam}팀 선수 배정`;
  $('revealTeam').textContent = `${teamName} 배정`;
  $('airportZone').textContent = currentTeam;
  $('airportGateResult').textContent = `${teamName} · BOARDING`;
  $('airportStatus').textContent = `${currentPlayer.name} 탑승객은 ${teamName}로 이동합니다`;
  $('playerCard').setAttribute('aria-label', `${currentPlayer.name}, ${teamName} 배정`);
  root.classList.remove('player-preview');
  void root.offsetWidth;
  root.classList.add('revealed');
  clearTimeout(rosterTimer);
  rosterTimer = setTimeout(() => {
    if (added || state !== 'revealing') return;
    (currentPlayer.assignedTeam === 'A' ? teamA : teamB).push(currentPlayer);
    currentIndex += 1;
    added = true;
    renderRosters();
    state = 'revealed';
    const done = currentIndex === roster.length;
    nextButton.textContent = done ? (experienceMode === 'airport' ? '최종 탑승 현황 보기' : '최종 라인업 보기') : modeCopy[experienceMode].next;
    airportNext.textContent = done ? '최종 탑승 현황 보기' : modeCopy[experienceMode].next;
    $('draftProgress').textContent = done
      ? `${roster.length}명 공개 완료`
      : `${currentIndex} / ${roster.length} 공개 · ${currentPlayer.assignedTeam}팀`;
  }, 2300);
}

async function openPlayer() {
  if (state !== 'idle' || currentIndex >= roster.length) return;
  state = 'loading';
  await Promise.all([
    imageReady.get(players[currentIndex].image),
    athleteReady.get(players[currentIndex].name),
  ].filter(Boolean));
  state = 'opening';
  added = false;
  setCurrentPlayer();
  seedParticles();
  root.classList.remove('draft-ready', 'revealed');
  void root.offsetWidth;
  root.classList.add('opening');
  playSequence();
  revealTimer = setTimeout(showPlayerPreview, 1150);
}

function showFinal() {
  const fill = (list, target) => target.replaceChildren(...list.map((player) => playerListItem(player)));
  fill(teamA, $('finalAList'));
  fill(teamB, $('finalBList'));
  state = 'complete';
  root.className = 'experience complete';
}

function nextPlayer() {
  if (state !== 'revealed') return;
  if (currentIndex >= roster.length) {
    showFinal();
    return;
  }
  state = 'idle';
  root.className = 'experience draft-ready';
  updateSequenceHeading();
  openButton.querySelector('.button-label').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 ${modeCopy[experienceMode].item} ${experienceMode === 'airport' ? '호출' : '공개'}`;
  airportOpen.textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 탑승객 호출`;
  $('airportSequence').textContent = String(currentIndex + 1).padStart(2, '0');
  $('draftProgress').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 ${modeCopy[experienceMode].item} 준비 · SPACE를 다시 눌러 ${experienceMode === 'airport' ? '호출' : '공개'}`;
}

async function openNextPlayer() {
  if (state !== 'revealed') return;
  if (currentIndex >= roster.length) {
    showFinal();
    return;
  }
  nextPlayer();
  await openPlayer();
}

function restart() {
  clearTimeout(revealTimer);
  clearTimeout(rosterTimer);
  state = 'setup';
  root.className = 'experience setup';
  $('sequenceNumber').textContent = '선수 명단을';
  $('sequenceLabel').textContent = '선택하세요.';
  particles.replaceChildren();
  teamA = [];
  teamB = [];
  renderRosters();
}

startButton.addEventListener('click', startDraft);
restartButton.addEventListener('click', restart);
$('modeDraft').addEventListener('click', () => applyExperienceMode('draft'));
$('modeAirport').addEventListener('click', () => applyExperienceMode('airport'));
document.querySelector('#selectAll').addEventListener('click', () => {
  rosterChecklist.querySelectorAll('input[type="checkbox"]').forEach((input) => { input.checked = true; });
  persistRosterState();
  updateSetupSummary();
});
document.querySelector('#clearAll').addEventListener('click', () => {
  rosterChecklist.querySelectorAll('input[type="checkbox"]').forEach((input) => { input.checked = false; });
  persistRosterState();
  updateSetupSummary();
});
addPlayerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(addPlayerForm);
  const name = String(data.get('name') || '').trim();
  const company = String(data.get('company') || '').trim();
  const unit = String(data.get('unit') || '').trim();
  if (!name || !company || !unit) return;
  const key = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  baseRoster.push({ id: key, key, name, company, unit, image: initialsImage(name), custom: true });
  const saved = savedRosterState();
  saved.selected = [...(saved.selected || baseRoster.filter((player) => !player.custom).map((player) => player.key)), key];
  saved.addedPlayers = baseRoster.filter((player) => player.custom);
  localStorage.setItem(rosterStorageKey, JSON.stringify(saved));
  addPlayerForm.reset();
  renderRosterManager();
  rosterChecklist.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
openButton.addEventListener('click', openPlayer);
airportOpen.addEventListener('click', openPlayer);
nextButton.addEventListener('click', () => {
  if (state === 'preview') assignTeam();
  else openNextPlayer();
});
airportNext.addEventListener('click', () => {
  if (state === 'preview') assignTeam();
  else openNextPlayer();
});
skipButton.addEventListener('click', showPlayerPreview);
document.querySelector('.brand').addEventListener('click', (event) => { event.preventDefault(); restart(); });
soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled ? '사운드 끄기' : '사운드 켜기');
  if (soundEnabled) { ensureAudio(); tone(520, 0, 0.12, 0.035, 'sine', 680); }
});
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'Space' && state === 'idle') { event.preventDefault(); openPlayer(); }
  else if (event.code === 'Space' && state === 'preview') { event.preventDefault(); assignTeam(); }
  else if (event.code === 'Space' && state === 'revealed') { event.preventDefault(); nextPlayer(); }
  else if (event.code === 'Space' && state === 'opening') { event.preventDefault(); showPlayerPreview(); }
  if (event.code === 'Escape' && state === 'opening') showPlayerPreview();
});

hydrateAddedPlayers();
renderRosterManager();
renderRosters();
applyExperienceMode(experienceMode, false);

startButton.disabled = true;
startButton.textContent = '선수 사진 불러오는 중';
allImagesReady.finally(() => {
  startButton.textContent = modeCopy[experienceMode].start;
  updateSetupSummary();
});
