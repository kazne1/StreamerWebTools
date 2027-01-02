/* ============================================
   StreamerWebTools - 共通スクリプト (common.js)
   - SE再生エンジン (SWT.sound)
   - 花火・紙吹雪オーバーレイ演出 (SWT.effects)
   - 共通ヘッダーコントロール (SWT.theme)
   ============================================ */

window.SWT = (() => {
  // --------------------------------------------
  // 1. SE（効果音）エンジン
  // --------------------------------------------
  let audioCtx = null;
  let soundEnabled = true;

  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  const SE_PRESETS = {
    tick(ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1050, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.045);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    },

    win(ctx) {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + i * 0.09;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.7);
      });
    },

    switch(ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.032);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    },

    confirm(ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  };

  function playSE(name) {
    if (!soundEnabled) return;
    const preset = SE_PRESETS[name];
    if (!preset) {
      console.warn(`[SWT.sound] 未登録のSEです: ${name}`);
      return;
    }
    const ctx = initAudio();
    if (!ctx) return;
    try {
      preset(ctx);
    } catch (e) {}
  }

  function registerSE(name, generatorFn) {
    SE_PRESETS[name] = generatorFn;
  }

  // --------------------------------------------
  // 2. 花火・紙吹雪オーバーレイ演出
  // --------------------------------------------
  let confettiCanvas = null;
  let cCtx = null;
  let particles = [];
  let confettiAnimating = false;

  function ensureConfettiCanvas() {
    if (!confettiCanvas) {
      confettiCanvas = document.getElementById('confettiCanvas');
      if (!confettiCanvas) {
        confettiCanvas = document.createElement('canvas');
        confettiCanvas.id = 'confettiCanvas';
        document.body.prepend(confettiCanvas);
      }
      cCtx = confettiCanvas.getContext('2d');
      resizeConfettiCanvas();
      window.addEventListener('resize', resizeConfettiCanvas);
    }
  }

  function resizeConfettiCanvas() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function createFireworkBurst(x, y, count = 75) {
    const palette = ['#38bdf8', '#f43f5e', '#facc15', '#4ade80', '#a855f7', '#fb923c', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 3 + Math.random() * 8.5;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 4 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        gravity: 0.14 + Math.random() * 0.05,
        drag: 0.97,
        alpha: 1,
        decay: 0.008 + Math.random() * 0.008,
        shape: Math.random() > 0.35 ? 'rect' : 'circle'
      });
    }
  }

  function animateConfetti() {
    if (!cCtx || !confettiCanvas) return;
    cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vRot;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }

      cCtx.save();
      cCtx.globalAlpha = Math.max(0, p.alpha);
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rotation);
      cCtx.fillStyle = p.color;

      if (p.shape === 'rect') {
        cCtx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else {
        cCtx.beginPath();
        cCtx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        cCtx.fill();
      }
      cCtx.restore();
    }

    if (particles.length > 0) {
      requestAnimationFrame(animateConfetti);
    } else {
      confettiAnimating = false;
      cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  function launchFireworks() {
    ensureConfettiCanvas();
    const w = confettiCanvas.width;
    const h = confettiCanvas.height;

    createFireworkBurst(w * 0.35, h * 0.32, 70);
    setTimeout(() => createFireworkBurst(w * 0.65, h * 0.28, 70), 220);
    setTimeout(() => createFireworkBurst(w * 0.5, h * 0.22, 95), 480);

    if (!confettiAnimating) {
      confettiAnimating = true;
      animateConfetti();
    }
  }

  // --------------------------------------------
  // 3. 共通ヘッダーコントロール（音声・アクセントカラーパレット・透過・テーマ）
  // --------------------------------------------
  const THEME_STORAGE_KEY = 'swt-theme';
  const ACCENT_STORAGE_KEY = 'swt-accent-color';
  const SOUND_STORAGE_KEY = 'swt-sound-enabled';

  const DEFAULT_ACCENT = '#38bdf8';
  const ACCENT_PRESETS = [
    '#00bfff', // DeepSkyBlue
    '#6366f1', // Indigo
    '#a855f7', // Purple
    '#ec4899', // Pink
    '#f43f5e', // Rose
    '#f97316', // Orange
    '#eab308', // Yellow
    '#22c55e', // Green
    '#14b8a6', // Teal
    '#94a3b8'  // Slate
  ];

  const ICON_SOUND_ON = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
  const ICON_SOUND_OFF = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
  const ICON_TRANSPARENT = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"></rect><path d="M3 12h18M12 3v18"></path><rect x="3" y="3" width="9" height="9" fill="currentColor" fill-opacity="0.3" stroke="none"></rect><rect x="12" y="12" width="9" height="9" fill="currentColor" fill-opacity="0.3" stroke="none"></rect></svg>`;
  const ICON_SUN = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`;
  const ICON_MOON = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;

  let currentAccent = DEFAULT_ACCENT;

  function applySoundEnabled(flag) {
    soundEnabled = Boolean(flag);
    const btn = document.getElementById('swtSoundToggle');
    if (btn) {
      btn.innerHTML = soundEnabled ? ICON_SOUND_ON : ICON_SOUND_OFF;
      btn.classList.toggle('active', soundEnabled);
      btn.title = soundEnabled ? '効果音をOFFにする' : '効果音をONにする';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(soundEnabled));
    }
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, soundEnabled ? '1' : '0');
    } catch (e) {}
  }

  function toggleSound() {
    applySoundEnabled(!soundEnabled);
    if (soundEnabled) {
      initAudio();
      playSE('confirm');
    }
  }

  function applyAccentColor(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    currentAccent = hex.toLowerCase();
    document.documentElement.style.setProperty('--accent', currentAccent);

    const hexInput = document.getElementById('swtAccentHexInput');
    if (hexInput && document.activeElement !== hexInput) {
      hexInput.value = currentAccent;
    }

    document.querySelectorAll('.swt-swatch').forEach((el) => {
      el.classList.toggle('active', el.dataset.color === currentAccent);
    });

    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, currentAccent);
    } catch (e) {}
  }

  function setTransparent(flag) {
    const isTransparent = Boolean(flag);
    document.body.classList.toggle('transparent-mode', isTransparent);
    const btn = document.getElementById('swtTransparentToggle');
    if (btn) {
      btn.classList.toggle('active', isTransparent);
      btn.title = isTransparent ? '背景透過を解除' : '背景を透過する（配信用）';
      btn.setAttribute('aria-pressed', String(isTransparent));
    }
  }

  function toggleTransparent() {
    setTransparent(!document.body.classList.contains('transparent-mode'));
  }

  function applyTheme(mode) {
    const isLight = mode === 'light';
    document.body.classList.toggle('light-mode', isLight);
    const btn = document.getElementById('swtThemeToggle');
    if (btn) {
      btn.innerHTML = isLight ? ICON_MOON : ICON_SUN;
      btn.title = isLight ? 'ダークモードに切り替え' : 'ライトモードに切り替え';
      btn.setAttribute('aria-label', btn.title);
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (e) {}
  }

  function toggleTheme() {
    const next = document.body.classList.contains('light-mode') ? 'dark' : 'light';
    applyTheme(next);
  }

  function getOrCreateHeaderActions(header) {
    let actions = header.querySelector('.swt-header-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'swt-header-actions';
      header.appendChild(actions);
    }
    return actions;
  }

  function createPaletteControl() {
    const wrap = document.createElement('div');
    wrap.className = 'swt-palette-wrap';

    const btn = document.createElement('button');
    btn.id = 'swtPaletteToggle';
    btn.type = 'button';
    btn.className = 'swt-palette-btn';
    btn.title = 'アクセントカラーを変更';
    btn.setAttribute('aria-label', 'アクセントカラーを変更');
    btn.setAttribute('aria-expanded', 'false');

    const dot = document.createElement('span');
    dot.className = 'swt-palette-dot';
    btn.appendChild(dot);

    const popover = document.createElement('div');
    popover.id = 'swtPalettePopover';
    popover.className = 'swt-palette-popover hidden';

    const grid = document.createElement('div');
    grid.className = 'swt-swatch-grid';

    ACCENT_PRESETS.forEach((hex) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'swt-swatch';
      sw.dataset.color = hex.toLowerCase();
      sw.style.backgroundColor = hex;
      sw.title = hex;
      sw.addEventListener('click', () => {
        applyAccentColor(hex);
      });
      grid.appendChild(sw);
    });

    const hexRow = document.createElement('div');
    hexRow.className = 'swt-hex-row';

    const hexLabel = document.createElement('span');
    hexLabel.className = 'swt-hex-label';
    hexLabel.textContent = 'HEX';

    const hexInput = document.createElement('input');
    hexInput.id = 'swtAccentHexInput';
    hexInput.type = 'text';
    hexInput.className = 'swt-hex-input';
    hexInput.maxLength = 7;
    hexInput.placeholder = '#38bdf8';
    hexInput.value = currentAccent;
    hexInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        applyAccentColor(val);
      }
    });

    hexRow.appendChild(hexLabel);
    hexRow.appendChild(hexInput);
    popover.appendChild(grid);
    popover.appendChild(hexRow);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = popover.classList.contains('hidden');
      popover.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) {
        popover.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    wrap.appendChild(btn);
    wrap.appendChild(popover);
    return wrap;
  }

  function mountHeaderControls() {
    const header = document.querySelector('header');
    if (!header || document.getElementById('swtThemeToggle')) return;

    const actions = getOrCreateHeaderActions(header);

    // 0. 音声ON/OFF
    const soundBtn = document.createElement('button');
    soundBtn.id = 'swtSoundToggle';
    soundBtn.type = 'button';
    soundBtn.className = 'swt-ctrl-btn';
    soundBtn.addEventListener('click', toggleSound);
    actions.appendChild(soundBtn);

    // 1. アクセントカラーパレット（カスタムUI・OBS対応）
    actions.appendChild(createPaletteControl());

    // 2. 背景透過トグル
    const transBtn = document.createElement('button');
    transBtn.id = 'swtTransparentToggle';
    transBtn.type = 'button';
    transBtn.className = 'swt-ctrl-btn';
    transBtn.innerHTML = `${ICON_TRANSPARENT}<span class="hidden sm:inline">透過</span>`;
    transBtn.addEventListener('click', toggleTransparent);
    actions.appendChild(transBtn);

    // 3. ダーク / ライト切替
    const themeBtn = document.createElement('button');
    themeBtn.id = 'swtThemeToggle';
    themeBtn.type = 'button';
    themeBtn.className = 'swt-theme-btn';
    themeBtn.addEventListener('click', toggleTheme);
    actions.appendChild(themeBtn);

    // 保存値・URLパラメータの復元
    const params = new URLSearchParams(window.location.search);
    const urlAccent = params.get('accent');
    const urlSound = params.get('sound');
    const savedTheme = (() => {
      try { return localStorage.getItem(THEME_STORAGE_KEY) || 'dark'; } catch (e) { return 'dark'; }
    })();
    const savedAccent = (() => {
      try { return localStorage.getItem(ACCENT_STORAGE_KEY) || ''; } catch (e) { return ''; }
    })();
    const savedSound = (() => {
      try { return localStorage.getItem(SOUND_STORAGE_KEY); } catch (e) { return null; }
    })();

    applyTheme(savedTheme);
    if (urlAccent && /^#[0-9a-fA-F]{6}$/.test(urlAccent)) {
      applyAccentColor(urlAccent);
    } else if (savedAccent && /^#[0-9a-fA-F]{6}$/.test(savedAccent)) {
      applyAccentColor(savedAccent);
    } else {
      applyAccentColor(DEFAULT_ACCENT);
    }

    setTransparent(params.get('transparent') === '1');

    if (urlSound === '0') {
      applySoundEnabled(false);
    } else if (urlSound === '1') {
      applySoundEnabled(true);
    } else if (savedSound !== null) {
      applySoundEnabled(savedSound === '1');
    } else {
      applySoundEnabled(true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountHeaderControls);
  } else {
    mountHeaderControls();
  }

  return {
    sound: {
      init: initAudio,
      play: playSE,
      register: registerSE,
      setEnabled: applySoundEnabled,
      toggle: toggleSound,
      isEnabled() { return soundEnabled; },
      list() { return Object.keys(SE_PRESETS); }
    },
    effects: {
      fireworks: launchFireworks,
      burst(x, y, count = 75) {
        ensureConfettiCanvas();
        createFireworkBurst(x, y, count);
        if (!confettiAnimating) {
          confettiAnimating = true;
          animateConfetti();
        }
      }
    },
    theme: {
      apply: applyTheme,
      toggle: toggleTheme,
      setAccentColor: applyAccentColor,
      getAccentColor() { return currentAccent; },
      setTransparent,
      toggleTransparent,
      isTransparent() { return document.body.classList.contains('transparent-mode'); },
      isLight() { return document.body.classList.contains('light-mode'); }
    }
  };
})();