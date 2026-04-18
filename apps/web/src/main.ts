import * as THREE from 'three';
import { Engine } from './game/engine';
import { Player } from './game/player';
import { Basement } from './game/scenes/basement';
import { TitleScreen } from './ui/titleScreen';
import { CornerBox } from './ui/cornerBox';
import { AudioManager } from './audio/audioManager';
import { createVoiceEngine, type VoiceEngine } from '@phobos/voice';

async function main() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

  const engine = new Engine(canvas);
  const player = new Player(engine.camera, canvas);
  const cornerBox = new CornerBox();
  const audio = new AudioManager();

  // Voice engine — instantiated after audio.init() in the start handler
  let voice: VoiceEngine | null = null;

  // Load first scene (basement) — geometry ready before game starts
  const basement = new Basement();
  engine.loadScene(basement);

  // Position player at spawn
  engine.camera.position.copy(basement.spawnPoint);

  // Wire engine update — player movement + voice listener tracking
  const _forward = new THREE.Vector3();
  engine.onUpdate = (dt) => {
    player.update(dt);
    if (voice) {
      engine.camera.getWorldDirection(_forward);
      voice.updateListener(engine.camera.position, _forward, engine.camera.up);
    }
  };

  // Show title screen
  const titleScreen = new TitleScreen();
  await titleScreen.show();

  // Click-to-start flow
  titleScreen.onStart(async () => {
    // Pass webcam stream to corner box
    const stream = titleScreen.getStream();
    if (stream) {
      cornerBox.attachStream(stream);
    }

    // Init audio context (requires user gesture)
    await audio.init();

    // Voice engine — wires up only if proxy URL is configured
    const proxyUrl = import.meta.env.VITE_VOICE_PROXY_URL;
    const ctx = audio.getContext();
    const master = audio.getMaster();
    if (proxyUrl && ctx && master) {
      voice = createVoiceEngine({
        context: ctx,
        destination: master,
        proxyUrl,
        defaultVoiceId: import.meta.env.VITE_ELEVEN_DEMO_VOICE_ID,
        debug: true,
      });
      cornerBox.appendLog({
        source: 'audio_director',
        message: `voice engine ready → ${proxyUrl}`,
        timestamp: Date.now(),
      });
    } else {
      cornerBox.appendLog({
        source: 'system',
        message: 'voice engine disabled (unset VITE_VOICE_PROXY_URL)',
        timestamp: Date.now(),
      });
    }

    // Lock pointer, swap screens
    player.lock();
    titleScreen.hide();
    cornerBox.show();

    // Start render loop
    engine.start();

    // Initial log
    cornerBox.appendLog({
      source: 'system',
      message: 'phobos initialized — press V for test voice',
      timestamp: Date.now(),
    });
  });

  // Test hook — press V to speak a line positioned ~2m ahead of the player
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'v' || e.key === 'V') && voice && !e.repeat) {
      const cam = engine.camera;
      cam.getWorldDirection(_forward);
      const pos = {
        x: cam.position.x + _forward.x * 2,
        y: cam.position.y,
        z: cam.position.z + _forward.z * 2,
      };
      voice.speak({ text: 'i can see you', position: pos });
      cornerBox.appendLog({
        source: 'audio_director',
        message: '"i can see you"',
        timestamp: Date.now(),
      });
    }
  });

  // Handle pointer unlock (Escape key)
  player.controls.addEventListener('unlock', () => {
    // Show a minimal resume prompt
    if (!resumeOverlay.parentElement) return;
    resumeOverlay.style.display = 'flex';
    engine.stop();
  });

  player.controls.addEventListener('lock', () => {
    resumeOverlay.style.display = 'none';
    engine.start();
  });

  // Resume overlay — shown when pointer unlocks
  const resumeOverlay = document.createElement('div');
  Object.assign(resumeOverlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '50',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.7)',
    cursor: 'pointer',
  });
  const resumeText = document.createElement('p');
  resumeText.textContent = 'click to resume';
  Object.assign(resumeText.style, {
    fontFamily: "'Courier New', monospace",
    fontSize: '1.2rem',
    color: '#555',
    letterSpacing: '0.3rem',
    textTransform: 'uppercase',
    userSelect: 'none',
  });
  resumeOverlay.appendChild(resumeText);
  resumeOverlay.addEventListener('click', () => {
    player.lock();
  });
  document.body.appendChild(resumeOverlay);
}

main().catch(console.error);
