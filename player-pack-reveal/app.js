const roster = [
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
  name,
  company,
  unit,
  image: `assets/players/${imageFile || `player-${String(index + 1).padStart(2, '0')}.png`}`,
}));

const teamATarget = Math.ceil(roster.length / 2);
const teamBTarget = Math.floor(roster.length / 2);

const imageReady = new Map(roster.map((player) => {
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

function balancedCompanySplit(companyPlayers) {
  let best;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < 1200; attempt += 1) {
    const candidate = shuffle(companyPlayers);
    const leftSize = Math.ceil(companyPlayers.length / 2);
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
  const [dsA, dsB] = balancedCompanySplit(roster.filter((player) => player.company === '신한DS'));
  const [bankA, bankB] = balancedCompanySplit(roster.filter((player) => player.company === '신한은행'));
  const assignedA = shuffle([...dsA, ...bankA]).map((player) => ({ ...player, assignedTeam: 'A' }));
  const assignedB = shuffle([...dsB, ...bankB]).map((player) => ({ ...player, assignedTeam: 'B' }));
  players = shuffle([...assignedA, ...assignedB]);
  teamA = [];
  teamB = [];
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
  $('teamACount').textContent = `${teamA.length} / ${teamATarget}`;
  $('teamBCount').textContent = `${teamB.length} / ${teamBTarget}`;
}

function updateSequenceHeading() {
  $('sequenceNumber').textContent = `${currentIndex + 1}번째`;
  $('sequenceLabel').textContent = '선수';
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
  $('hintTeamName').textContent = 'TEAM PENDING';
  $('cardNumber').textContent = number;
  $('cardTeam').textContent = `${currentPlayer.company} · ${currentPlayer.unit}`;
  $('cardPlayer').textContent = currentPlayer.name;
  $('cardPortrait').src = currentPlayer.image;
  $('cardPortrait').alt = `${currentPlayer.name} 프로필`;
  $('revealKicker').textContent = 'PLAYER REVEALED';
  $('revealName').textContent = currentPlayer.name;
  $('revealCompany').textContent = currentPlayer.company;
  $('revealUnit').textContent = currentPlayer.unit;
  $('revealTeam').textContent = 'SPACE를 눌러 팀 배정';
  $('playerCard').setAttribute('aria-label', `${currentPlayer.name} 선수 카드`);
}

function startDraft() {
  makeBalancedTeams();
  currentIndex = 0;
  updateSequenceHeading();
  setupError.textContent = '';
  $('teamATitle').textContent = 'A팀';
  $('teamBTitle').textContent = 'B팀';
  $('finalATitle').textContent = 'A팀';
  $('finalBTitle').textContent = 'B팀';
  renderRosters();
  state = 'idle';
  root.className = 'experience draft-ready';
  openButton.querySelector('.button-label').textContent = '첫 선수 공개';
  $('draftProgress').textContent = '클릭할 때마다 한 명씩 공개됩니다';
}

function showPlayerPreview() {
  if (state !== 'opening') return;
  clearTimeout(revealTimer);
  state = 'preview';
  root.classList.remove('opening');
  root.classList.add('player-preview');
  nextButton.textContent = '팀 배정 공개';
  $('draftProgress').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 선수 공개 · SPACE를 눌러 팀 배정`;
}

function assignTeam() {
  if (state !== 'preview') return;
  state = 'revealing';
  const currentTeam = currentPlayer.assignedTeam;
  const teamName = `${currentTeam}팀`;
  root.classList.toggle('current-team-b', currentTeam === 'B');
  $('hintTeamMark').textContent = currentTeam;
  $('hintTeamName').textContent = teamName;
  $('revealKicker').textContent = `${currentTeam}팀 선수 배정`;
  $('revealTeam').textContent = `${teamName} 배정`;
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
    nextButton.textContent = done ? '최종 라인업 보기' : '다음 선수 공개';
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
  openButton.querySelector('.button-label').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 선수 공개`;
  $('draftProgress').textContent = `${String(currentIndex + 1).padStart(2, '0')}번째 선수 준비 · SPACE를 다시 눌러 공개`;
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
  $('sequenceNumber').textContent = `${roster.length}명의 선수.`;
  $('sequenceLabel').textContent = '두 개의 팀.';
  particles.replaceChildren();
  teamA = [];
  teamB = [];
  renderRosters();
}

startButton.addEventListener('click', startDraft);
restartButton.addEventListener('click', restart);
openButton.addEventListener('click', openPlayer);
nextButton.addEventListener('click', () => {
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

renderRosters();

startButton.disabled = true;
startButton.textContent = '선수 사진 불러오는 중';
allImagesReady.finally(() => {
  startButton.disabled = false;
  startButton.textContent = '균형 랜덤 드래프트 시작';
});
