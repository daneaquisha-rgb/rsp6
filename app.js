const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const angleInput = document.getElementById('angle');
const speedInput = document.getElementById('speed');
const angleValue = document.getElementById('angleValue');
const speedValue = document.getElementById('speedValue');
const vxValue = document.getElementById('vxValue');
const vyValue = document.getElementById('vyValue');
const rangeValue = document.getElementById('rangeValue');
const timeValue = document.getElementById('timeValue');
const lessonText = document.getElementById('lessonText');
const scoreLabel = document.getElementById('score');
const launchButton = document.getElementById('launch');
const resetButton = document.getElementById('reset');
const teacherButton = document.getElementById('teacher');
const challengeButton = document.getElementById('challenge');

const groundY = 520;
const launcher = { x: 120, y: 500 };
const gravity = 0.24;
let audioContext = null;
let lastTime = 0;
let musicStarted = false;
let musicTimer = null;

let state = createState();

function createState() {
  return {
    angle: Number(angleInput.value),
    speed: Number(speedInput.value),
    teacherMode: false,
    teacherStep: 0,
    projectile: null,
    target: { x: 740, y: groundY, r: 24 },
    bestRange: 0,
    message: 'Set your launch values and press launch to begin.',
    launchCount: 0,
    time: 0
  };
}

function ensureAudio() {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioCtx();
  }

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
}

function playTone(frequency, duration, type = 'sine', volume = 0.04) {
  ensureAudio();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.value = volume;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function startBackgroundMusic() {
  if (musicStarted) return;

  ensureAudio();
  musicStarted = true;
  const melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
  let index = 0;

  const playStep = () => {
    const freq = melody[index % melody.length];
    playTone(freq, 0.35, 'triangle', 0.012);
    playTone(freq * 1.5, 0.35, 'sine', 0.008);
    index += 1;
  };

  playStep();
  musicTimer = window.setInterval(playStep, 700);
}

function updateControlLabels() {
  angleValue.textContent = `${state.angle}°`;
  speedValue.textContent = `${state.speed} m/s`;

  const theta = (state.angle * Math.PI) / 180;
  const vx = state.speed * Math.cos(theta);
  const vy = state.speed * Math.sin(theta);
  const timeOfFlight = (2 * vy) / gravity;
  const range = vx * timeOfFlight;

  vxValue.textContent = `${vx.toFixed(1)} m/s`;
  vyValue.textContent = `${vy.toFixed(1)} m/s`;
  rangeValue.textContent = `${range.toFixed(1)} m`;
  timeValue.textContent = `${timeOfFlight.toFixed(2)} s`;
}

function setTeacherText() {
  const entries = [
    'At launch, the projectile splits into horizontal and vertical motion. The horizontal speed stays steady while gravity changes the vertical speed.',
    'A larger launch angle adds more vertical velocity, giving the projectile more time in the air but usually a shorter range at the same speed.',
    'Try matching the target by balancing angle and speed. The best distance often comes from a launch near 45° when air resistance is ignored.'
  ];

  lessonText.textContent = state.teacherMode ? entries[state.teacherStep] : state.message;
}

function resetLab() {
  startBackgroundMusic();
  state = createState();
  state.projectile = {
    x: launcher.x,
    y: launcher.y,
    vx: 0,
    vy: 0,
    active: false,
    trail: [{ x: launcher.x, y: launcher.y }]
  };
  updateControlLabels();
  setTeacherText();
  scoreLabel.textContent = 'Best range: 0 m';
}

function launchProjectile() {
  startBackgroundMusic();
  if (state.projectile && state.projectile.active) return;

  const theta = (state.angle * Math.PI) / 180;
  const vx = state.speed * Math.cos(theta);
  const vy = -state.speed * Math.sin(theta);

  state.projectile = {
    x: launcher.x,
    y: launcher.y,
    vx,
    vy,
    active: true,
    trail: [{ x: launcher.x, y: launcher.y }]
  };
  state.launchCount += 1;
  state.message = 'The projectile is flying! Watch how gravity changes its path.';
  setTeacherText();
  playTone(780, 0.08, 'triangle', 0.06);
  playTone(560, 0.1, 'sine', 0.04);
}

function updateProjectile(delta) {
  if (!state.projectile || !state.projectile.active) return;

  const projectile = state.projectile;
  projectile.vy += gravity * delta;
  projectile.x += projectile.vx * delta;
  projectile.y += projectile.vy * delta;
  projectile.trail.push({ x: projectile.x, y: projectile.y });

  if (projectile.trail.length > 90) {
    projectile.trail.shift();
  }

  if (projectile.y > groundY) {
    projectile.y = groundY;
    projectile.active = false;
    const range = projectile.x - launcher.x;
    state.bestRange = Math.max(state.bestRange, range);
    scoreLabel.textContent = `Best range: ${state.bestRange.toFixed(1)} m`;

    if (Math.abs(projectile.x - state.target.x) < 60) {
      state.message = 'Excellent landing! You matched the target zone.';
      playTone(660, 0.14, 'square', 0.05);
      playTone(880, 0.14, 'triangle', 0.05);
    } else {
      state.message = 'The projectile landed. Try adjusting the angle or speed.';
      playTone(260, 0.12, 'sawtooth', 0.04);
    }

    setTeacherText();
  }
}

function drawCloud(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.arc(20, -6, 16, 0, Math.PI * 2);
  ctx.arc(38, 2, 20, 0, Math.PI * 2);
  ctx.arc(18, 10, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#1a3b6a');
  sky.addColorStop(0.65, '#0f2140');
  sky.addColorStop(1, '#05070e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const sunX = 720 + Math.sin(state.time * 0.45) * 30;
  const sunY = 120 + Math.cos(state.time * 0.35) * 18;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 70);
  sunGlow.addColorStop(0, 'rgba(255, 242, 118, 0.95)');
  sunGlow.addColorStop(1, 'rgba(255, 242, 118, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
  ctx.fill();

  drawCloud(170 + Math.sin(state.time * 0.4) * 12, 92 + Math.cos(state.time * 0.25) * 8, 1);
  drawCloud(510 + Math.sin(state.time * 0.3 + 1) * 16, 135, 0.85);
  drawCloud(730 + Math.sin(state.time * 0.35 + 2) * 8, 78, 0.75);

  ctx.fillStyle = '#1d3d2c';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(180, groundY - 70, 320, groundY);
  ctx.quadraticCurveTo(500, groundY + 26, 640, groundY - 38);
  ctx.quadraticCurveTo(770, groundY - 70, canvas.width, groundY - 20);
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2b5d42';
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(launcher.x - 24, launcher.y - 8, 48, 22);
  ctx.fillStyle = '#d8bf94';
  ctx.fillRect(launcher.x - 8, launcher.y - 18, 16, 16);

  const target = state.target;
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.scale(1 + Math.sin(state.time * 4) * 0.04, 1 + Math.sin(state.time * 4) * 0.04);
  ctx.beginPath();
  ctx.arc(0, 0, target.r + 8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, target.r, 0, Math.PI * 2);
  ctx.fillStyle = '#ff7d59';
  ctx.fill();
  ctx.restore();

  if (state.projectile) {
    ctx.beginPath();
    ctx.moveTo(state.projectile.trail[0].x, state.projectile.trail[0].y);
    state.projectile.trail.forEach((point) => {
      ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = 'rgba(92, 212, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#45c8ff';
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  if (state.projectile && state.projectile.active) {
    ctx.beginPath();
    ctx.arc(state.projectile.x, state.projectile.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd66d';
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#ffd66d';
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (state.projectile) {
    ctx.beginPath();
    ctx.arc(state.projectile.x, state.projectile.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#45c8ff';
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 20, 0.82)';
  ctx.fillRect(20, 20, 330, 56);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '600 16px Segoe UI';
  ctx.fillText(state.message, 36, 52);
  ctx.restore();
}

function gameLoop(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }
  const delta = Math.min(2.2, (timestamp - lastTime) / 16.67);
  lastTime = timestamp;
  state.time += delta * 0.06;

  updateProjectile(delta);
  drawScene();
  requestAnimationFrame(gameLoop);
}

angleInput.addEventListener('input', () => {
  state.angle = Number(angleInput.value);
  updateControlLabels();
  setTeacherText();
});

speedInput.addEventListener('input', () => {
  state.speed = Number(speedInput.value);
  updateControlLabels();
  setTeacherText();
});

launchButton.addEventListener('click', launchProjectile);
resetButton.addEventListener('click', resetLab);

teacherButton.addEventListener('click', () => {
  startBackgroundMusic();
  if (!state.teacherMode) {
    state.teacherMode = true;
    state.teacherStep = 0;
  } else {
    state.teacherStep = (state.teacherStep + 1) % 3;
  }

  teacherButton.textContent = state.teacherMode ? 'Teacher mode: On (Next tip)' : 'Teacher mode: Off';
  setTeacherText();
  playTone(540, 0.08, 'square', 0.03);
});

challengeButton.addEventListener('click', () => {
  startBackgroundMusic();
  angleInput.value = '45';
  speedInput.value = '42';
  state.angle = 45;
  state.speed = 42;
  updateControlLabels();
  state.message = 'Try a 45° launch at 42 m/s. This is a classic balanced projectile setup.';
  setTeacherText();
  playTone(700, 0.08, 'triangle', 0.04);
});

canvas.addEventListener('pointerdown', () => startBackgroundMusic(), { once: true });
window.addEventListener('keydown', () => startBackgroundMusic(), { once: true });

resetLab();
updateControlLabels();
setTeacherText();
drawScene();
requestAnimationFrame(gameLoop);
