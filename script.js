const loops = {};
const soundButtons = {};
const statusEl = document.getElementById("status");
const startButton = document.getElementById("start-audio-btn");
const autoButton = document.getElementById("auto-mode-btn");
const themeToggleButton = document.getElementById("theme-toggle-btn");
const container = document.getElementById("controls");
const progressLabel = document.getElementById("progress-label");
const progressFill = document.getElementById("progress-fill");
const visualizer = document.getElementById("visualizer");
const visualizerCtx = visualizer.getContext("2d");
const THEME_STORAGE_KEY = "downtown-simulator-theme";
let progressLoopId = null;
let autoModeEnabled = false;
let autoChangeEventId = null;
let lastAutoSelectionKey = "";
const AUTO_SELECTION_MIN = 3;
const AUTO_SELECTION_MAX = 7;
const AUTO_SCHEDULE_LEAD_SECONDS = 0.35;
const masterBus = new Tone.Gain(0.9).toDestination();
const waveformAnalyser = new Tone.Analyser("waveform", 256);
masterBus.connect(waveformAnalyser);

Tone.Transport.bpm.value = 70;

const soundList = [
  { id: "01_holo-da-plug", intro: "01_holo-da-plug_a.wav", loop: "01_holo-da-plug_a2.wav" },
  { id: "02_tatty-jr", intro: "02_tatty-jr_a.wav", loop: "02_tatty-jr_a2.wav" },
  { id: "03_numba1ne", intro: "03_numba1ne_a.wav", loop: "03_numba1ne_a2.wav" },
  { id: "04_yello-slim", intro: "04_yello-slim_a.wav", loop: "04_yello-slim_a2.wav" },
  { id: "05_big-chunkz", intro: "05_big-chunkz_a.wav", loop: "05_big-chunkz_a2.wav" },
  { id: "06_anotha-dew", intro: "06_anotha-dew_a.wav", loop: "06_anotha-dew_a2.wav" },
  { id: "07_tj-weirdo", intro: "07_tj-weirdo_a.wav", loop: "07_tj-weirdo_a2.wav" },
  { id: "08_dawg-leo", intro: "08_dawg-leo_a.wav", loop: "08_dawg-leo_a2.wav" },
  { id: "09_dj-flex", intro: "09_dj-flex_a.wav", loop: "09_dj-flex_a2.wav" },
  { id: "10_10ft-edgy", intro: "10_10ft-edgy_a.wav", loop: "10_10ft-edgy_a2.wav" },
  { id: "11_flakey-flake", intro: "11_flakey-flake_a.wav", loop: "11_flakey-flake_a2.wav" },
  { id: "12_lil-g6", intro: "12_lil-g6_a.wav", loop: "12_lil-g6_a2.wav" },
  { id: "13_locky-bag", intro: "13_locky-bag_a.wav", loop: "13_locky-bag_a2.wav" },
  { id: "14_young-pebble", intro: "14_young-pebble_a.wav", loop: "14_young-pebble_a2.wav" },
  { id: "15_skeetlezz", intro: "15_skeetlezz_a.wav", loop: "15_skeetlezz_a2.wav" },
  { id: "16_chief-wayne", intro: "16_chief-wayne_a.wav", loop: "16_chief-wayne_a2.wav" },
  { id: "17_mooky-killz", intro: "17_mooky-killz_a.wav", loop: "17_mooky-killz_a2.wav" },
  { id: "18_emcee-jacky", intro: "18_emcee-jacky_a.wav", loop: "18_emcee-jacky_a2.wav" },
  { id: "19_jiggy-yo-shi", intro: "19_jiggy-yo-shi_a.wav", loop: "19_jiggy-yo-shi_b.wav" },
  { id: "20_blessed-mony", intro: "20_blessed-mony_a.wav", loop: "20_blessed-mony_a2.wav" }
];
const soundBuffers = {};
let audioPreloadPromise = null;

function getShelfIconPath(setNumber, index) {
  const fileName = index === 0 ? `${setNumber}.svg` : `${setNumber} (${index}).svg`;
  return `shelf/${encodeURIComponent(fileName)}`;
}

function setButtonVisual(soundId, state) {
  const button = soundButtons[soundId];
  if (!button) {
    return;
  }

  const image = button.querySelector("img");
  if (!image) {
    return;
  }

  image.src = getShelfIconPath(state === "idle" ? 0 : 1, soundList.findIndex((sound) => sound.id === soundId));
}

function preloadAudioBuffers() {
  if (!audioPreloadPromise) {
    soundList.forEach((sound) => {
      soundBuffers[sound.id] = {
        intro: new Tone.ToneAudioBuffer(`audio/${sound.intro}`),
        loop: new Tone.ToneAudioBuffer(`audio/${sound.loop}`)
      };
    });

    audioPreloadPromise = Tone.loaded();
  }

  return audioPreloadPromise;
}

function clearTransportEvent(eventId) {
  if (eventId !== null) {
    Tone.Transport.clear(eventId);
  }
  return null;
}

function isDarkModeEnabled() {
  return document.body.classList.contains("dark-mode");
}

function updateThemeToggleButton() {
  const darkModeEnabled = isDarkModeEnabled();
  themeToggleButton.textContent = darkModeEnabled ? "☀" : "☾";
  themeToggleButton.setAttribute("aria-label", darkModeEnabled ? "Switch to light mode" : "Switch to dark mode");
  themeToggleButton.title = darkModeEnabled ? "Switch to light mode" : "Switch to dark mode";
}

function applyTheme(theme) {
  const useDarkMode = theme === "dark";
  document.body.classList.toggle("dark-mode", useDarkMode);
  localStorage.setItem(THEME_STORAGE_KEY, useDarkMode ? "dark" : "light");
  updateThemeToggleButton();
}


function toggleTheme() {
  applyTheme(isDarkModeEnabled() ? "light" : "dark");
}

function updateAutoButton() {
  autoButton.textContent = autoModeEnabled ? "Auto On" : "Auto Off";
  autoButton.classList.toggle("is-active", autoModeEnabled);
}

function disposeLoopPlayers(loop) {
  if (!loop) {
    return;
  }

  loop.stopEventId = clearTransportEvent(loop.stopEventId);
  loop.introPlayer.unsync();
  loop.loopPlayer.unsync();
  loop.introPlayer.stop();
  loop.loopPlayer.stop();
  loop.introPlayer.dispose();
  loop.loopPlayer.dispose();
}

async function startAudio() {
  statusEl.textContent = "Loading audio...";
  await Tone.start();
  await preloadAudioBuffers();
  if (Tone.Transport.state !== "started") {
    Tone.Transport.start();
  }
  resizeVisualizer();
  startButton.disabled = true;
  statusEl.textContent = "Audio started. Click a sound to toggle it.";
}

async function playLoop(sound, startTime = Tone.Transport.nextSubdivision("1m")) {
  if (loops[sound.id]) {
    return loops[sound.id];
  }

  await preloadAudioBuffers();
  const buffers = soundBuffers[sound.id];
  const introPlayer = new Tone.Player(buffers.intro).connect(masterBus).sync();
  const loopPlayer = new Tone.Player(buffers.loop).connect(masterBus).sync();

  loopPlayer.loop = true;

  const loopStartTime = startTime + introPlayer.buffer.duration;
  const loopDuration = loopPlayer.buffer.duration;
  const cycleCompleteTime = loopStartTime + loopDuration;

  introPlayer.start(startTime);
  loopPlayer.start(loopStartTime);

  loops[sound.id] = {
    introPlayer,
    loopPlayer,
    startTime,
    loopStartTime,
    loopDuration,
    cycleCompleteTime,
    pendingStop: false,
    stopEventId: null
  };
  progressLoopId = sound.id;
  statusEl.textContent = `${sound.id} started.`;
  return loops[sound.id];
}

function finalizeLoopStop(soundId) {
  const loop = loops[soundId];
  if (!loop) {
    return;
  }

  loop.stopEventId = clearTransportEvent(loop.stopEventId);
  delete loops[soundId];
  if (soundButtons[soundId]) {
    soundButtons[soundId].classList.remove("is-active", "is-ending");
    setButtonVisual(soundId, "idle");
  }

  const activeLoopIds = Object.keys(loops);
  progressLoopId = activeLoopIds[0] || null;
  if (!progressLoopId) {
    progressLabel.textContent = "Loop Idle";
    progressFill.style.width = "0%";
  }
}

function scheduleLoopStop(soundId, stopTime) {
  const loop = loops[soundId];
  if (!loop || loop.pendingStop) {
    return;
  }

  loop.pendingStop = true;
  if (soundButtons[soundId]) {
    soundButtons[soundId].classList.add("is-ending");
    setButtonVisual(soundId, "active");
  }
  loop.introPlayer.stop(stopTime);
  loop.loopPlayer.stop(stopTime);
  loop.stopEventId = Tone.Transport.scheduleOnce((time) => {
    disposeLoopPlayers(loop);
    Tone.Draw.schedule(() => {
      finalizeLoopStop(soundId);
    }, time);
  }, stopTime);
}

function stopLoop(soundId) {
  if (!loops[soundId]) {
    return;
  }

  const stopTime = Tone.Transport.nextSubdivision("1m");
  scheduleLoopStop(soundId, stopTime);
  if (autoModeEnabled) {
    autoModeEnabled = false;
    autoChangeEventId = clearTransportEvent(autoChangeEventId);
    updateAutoButton();
  }
  statusEl.textContent = `${soundId} will stop at the end of the current loop.`;
}

function stopAllLoops() {
  const activeLoopIds = Object.keys(loops);
  if (activeLoopIds.length === 0) {
    statusEl.textContent = "No sounds are currently playing.";
    return;
  }

  const stopTime = Tone.Transport.nextSubdivision("1m");
  autoModeEnabled = false;
  autoChangeEventId = clearTransportEvent(autoChangeEventId);
  updateAutoButton();

  activeLoopIds.forEach((soundId) => {
    scheduleLoopStop(soundId, stopTime);
  });

  statusEl.textContent = "All sounds will stop at the end of the current loop.";
}

function pickRandomSoundsFromPool(sourceSounds, count) {
  const pool = [...sourceSounds];
  const selection = [];

  while (selection.length < count && pool.length > 0) {
    const index = Math.floor(Math.random() * pool.length);
    selection.push(pool.splice(index, 1)[0]);
  }

  return selection;
}

function getRandomAutoSelectionCount() {
  const maxCount = Math.min(AUTO_SELECTION_MAX, soundList.length);
  const minCount = Math.min(AUTO_SELECTION_MIN, maxCount);
  return minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
}

function getAutoSelection() {
  const activeIds = new Set(Object.keys(loops));
  const selectionCount = getRandomAutoSelectionCount();
  const availableSounds = soundList.filter((sound) => !activeIds.has(sound.id));
  const sourceSounds = availableSounds.length >= selectionCount ? availableSounds : soundList;
  let selection = pickRandomSoundsFromPool(sourceSounds, selectionCount);
  let selectionKey = selection.map((sound) => sound.id).sort().join("|");

  if (selectionKey === lastAutoSelectionKey && soundList.length > selection.length) {
    selection = pickRandomSoundsFromPool(sourceSounds, selectionCount);
    selectionKey = selection.map((sound) => sound.id).sort().join("|");
  }

  lastAutoSelectionKey = selectionKey;
  return selection;
}

async function runAutoCycle(startTime = Tone.Transport.nextSubdivision("1m")) {
  if (!autoModeEnabled) {
    return;
  }

  autoChangeEventId = clearTransportEvent(autoChangeEventId);

  Object.keys(loops).forEach((soundId) => {
    scheduleLoopStop(soundId, startTime);
  });

  const selection = getAutoSelection();
  const startedLoops = await Promise.all(selection.map((sound) => playLoop(sound, startTime)));
  const cycleCompleteTime = Math.max(...startedLoops.map((loop) => loop.cycleCompleteTime));
  const scheduleTime = Math.max(startTime, cycleCompleteTime - AUTO_SCHEDULE_LEAD_SECONDS);

  autoChangeEventId = Tone.Transport.scheduleOnce(() => {
    if (!autoModeEnabled) {
      return;
    }
    runAutoCycle(cycleCompleteTime);
  }, scheduleTime);

  selection.forEach((sound) => {
    soundButtons[sound.id].classList.add("is-active");
    soundButtons[sound.id].classList.remove("is-ending");
    setButtonVisual(sound.id, "active");
  });

  statusEl.textContent = `Auto mix queued with ${selection.map((sound) => sound.id).join(", ")}.`;
}

async function toggleAutoMode() {
  if (Tone.context.state !== "running") {
    statusEl.textContent = "Click Start Audio first.";
    return;
  }

  autoModeEnabled = !autoModeEnabled;
  updateAutoButton();

  if (!autoModeEnabled) {
    autoChangeEventId = clearTransportEvent(autoChangeEventId);
    statusEl.textContent = "Auto mode stopped. Manual sound selection is back on.";
    return;
  }

  await runAutoCycle();
}

function updateProgressBar() {
  const activeLoopIds = Object.keys(loops);
  if (activeLoopIds.length === 0) {
    progressLabel.textContent = "Loop Idle";
    progressFill.style.width = "0%";
    requestAnimationFrame(updateProgressBar);
    return;
  }

  if (!progressLoopId || !loops[progressLoopId]) {
    [progressLoopId] = activeLoopIds;
  }

  const loop = loops[progressLoopId];
  const now = Tone.Transport.seconds;
  let progress = 0;

  if (now >= loop.loopStartTime) {
    const elapsedInLoop = (now - loop.loopStartTime) % loop.loopDuration;
    progress = (elapsedInLoop / loop.loopDuration) * 100;
  } else {
    const introDuration = Math.max(loop.loopStartTime - loop.startTime, 0.001);
    const elapsedInIntro = Math.max(now - loop.startTime, 0);
    progress = Math.min((elapsedInIntro / introDuration) * 100, 100);
  }

  progressLabel.textContent = loop.pendingStop ? `${progressLoopId} ending` : progressLoopId;
  progressFill.style.width = `${progress.toFixed(1)}%`;
  requestAnimationFrame(updateProgressBar);
}

function resizeVisualizer() {
  const rect = visualizer.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  visualizer.width = Math.max(Math.floor(rect.width * dpr), 1);
  visualizer.height = Math.max(Math.floor(rect.height * dpr), 1);
  visualizerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawNeonGrid(width, height) {
  const horizonY = height * 0.45;

  visualizerCtx.strokeStyle = "rgba(255,45,114,0.24)";
  visualizerCtx.lineWidth = 1;

  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const y = horizonY + (height - horizonY) * Math.pow(t, 1.7);
    visualizerCtx.beginPath();
    visualizerCtx.moveTo(0, y);
    visualizerCtx.lineTo(width, y);
    visualizerCtx.stroke();
  }

  for (let i = -6; i <= 6; i += 1) {
    const startX = width / 2 + i * 26;
    const endX = width / 2 + i * 92;
    visualizerCtx.beginPath();
    visualizerCtx.moveTo(startX, horizonY);
    visualizerCtx.lineTo(endX, height);
    visualizerCtx.stroke();
  }

  visualizerCtx.strokeStyle = "rgba(255,45,114,0.45)";
  visualizerCtx.lineWidth = 2;
  visualizerCtx.shadowBlur = 14;
  visualizerCtx.shadowColor = "rgba(255,45,114,0.6)";
  visualizerCtx.beginPath();
  visualizerCtx.moveTo(0, horizonY);
  visualizerCtx.lineTo(width, horizonY);
  visualizerCtx.stroke();
  visualizerCtx.shadowBlur = 0;
}

function drawNeonWaveform(width, height, waveform) {
  const baseY = height * 0.42;

  visualizerCtx.beginPath();
  visualizerCtx.lineWidth = 3;
  visualizerCtx.strokeStyle = "#ff2d72";
  visualizerCtx.shadowBlur = 18;
  visualizerCtx.shadowColor = "rgba(255,45,114,0.7)";

  waveform.forEach((sample, index) => {
    const x = (index / (waveform.length - 1)) * width;
    const y = baseY - sample * (height * 0.24);
    if (index === 0) {
      visualizerCtx.moveTo(x, y);
    } else {
      visualizerCtx.lineTo(x, y);
    }
  });

  visualizerCtx.stroke();
  visualizerCtx.shadowBlur = 0;
}

function renderVisualizer() {
  const width = visualizer.clientWidth;
  const height = visualizer.clientHeight;
  const waveform = waveformAnalyser.getValue();

  visualizerCtx.clearRect(0, 0, width, height);

  const glow = visualizerCtx.createRadialGradient(width / 2, height * 0.56, 18, width / 2, height * 0.56, width * 0.55);
  glow.addColorStop(0, "rgba(255,45,114,0.12)");
  glow.addColorStop(0.34, "rgba(0,214,255,0.08)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  visualizerCtx.fillStyle = glow;
  visualizerCtx.fillRect(0, 0, width, height);

  const hasActiveLoops = Object.keys(loops).length > 0;
  drawNeonGrid(width, height);

  if (!hasActiveLoops) {
    visualizerCtx.fillStyle = "rgba(255,255,255,0.55)";
    visualizerCtx.font = "18px Georgia";
    visualizerCtx.textAlign = "center";
    visualizerCtx.fillText("Audio wave display appears here", width / 2, height / 2);
    requestAnimationFrame(renderVisualizer);
    return;
  }

  drawNeonWaveform(width, height, waveform);

  requestAnimationFrame(renderVisualizer);
}

soundList.forEach((sound) => {
  const button = document.createElement("button");
  const image = document.createElement("img");
  image.src = getShelfIconPath(0, soundList.findIndex((item) => item.id === sound.id));
  image.alt = sound.id.replace(/^\d+_/, "").replace(/-/g, " ");

  button.appendChild(image);
  button.title = sound.id;
  button.setAttribute("aria-label", image.alt);
  soundButtons[sound.id] = button;

  button.onclick = async () => {
    if (Tone.context.state !== "running") {
      statusEl.textContent = "Click Start Audio first.";
      return;
    }

    if (autoModeEnabled) {
      statusEl.textContent = "Turn Auto Off to pick sounds manually.";
      return;
    }

    if (loops[sound.id] && !loops[sound.id].pendingStop) {
      stopLoop(sound.id);
      return;
    }

    if (loops[sound.id]?.pendingStop) {
      statusEl.textContent = `${sound.id} is already scheduled to stop.`;
      return;
    }

    try {
      await playLoop(sound);
      button.classList.add("is-active");
      button.classList.remove("is-ending");
      setButtonVisual(sound.id, "active");
    } catch (error) {
      console.error(error);
      statusEl.textContent = `Could not load ${sound.id}.`;
      button.classList.remove("is-active", "is-ending");
      setButtonVisual(sound.id, "idle");
    }
  };

  container.appendChild(button);
});

themeToggleButton.addEventListener("click", toggleTheme);

window.addEventListener("resize", resizeVisualizer);
applyTheme(localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light");
resizeVisualizer();
updateAutoButton();
preloadAudioBuffers();
updateProgressBar();
renderVisualizer();
