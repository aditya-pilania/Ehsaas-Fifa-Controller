(function () {
  const STORAGE_KEY = 'pitchglass_fifa_profile_v3';
  const IP_STORAGE_KEY = 'pitchglass_pc_ip';

  const DEFAULT_SKILLS = {
    tap: 'Stepover',
    up: 'Elastico',
    down: 'Heel-to-Heel',
    left: 'Ball Roll Left',
    right: 'Ball Roll Right',
  };

  const SKILL_OPTIONS = {
    tap: ['Stepover', 'Ball Roll Left', 'La Croqueta', 'Roulette'],
    up: ['Elastico', 'Rainbow Flick', 'Berba Spin', 'Sombrero'],
    down: ['Heel-to-Heel', 'Drag Back', 'Stepback', 'Fake Stop'],
    left: ['Ball Roll Left', 'McGeady Left', 'La Croqueta L'],
    right: ['Ball Roll Right', 'McGeady Right', 'La Croqueta R'],
  };

  // Realistic multi-pulse haptic vibration patterns (ms)
  const HAPTIC_PATTERNS = {
    tap: [10, 14, 8],
    pass: [12, 16, 10],
    shoot: [18, 18, 30],
    power: [24, 16, 36],
    tackle: [24, 14, 18],
    skill: [12, 16, 12, 16, 18],
    trigger: [9],
    tactic: [10, 22, 12],
    mode: [14, 18, 10],
  };

  let profile = loadProfile();
  let ws = null;
  let reconnectTimer = null;
  let reconnectDelay = 1000;
  let stickFrame = 0;
  let pendingStick = null;
  let currentPhase = 'attack';
  let gkRushLocked = false;
  let hapticsEnabled = true;

  // DOM Elements
  const connDot = document.getElementById('conn-dot');
  const hudSlot = document.getElementById('hud-slot');
  const hudPcName = document.getElementById('hud-pc-name');
  const hudPing = document.getElementById('hud-ping');
  const hudHz = document.getElementById('hud-hz');

  const tabAuto = document.getElementById('tab-auto');
  const btnThrough = document.getElementById('btn-through');
  const btnShoot = document.getElementById('btn-shoot');
  const btnPass = document.getElementById('btn-pass');
  const btnSprint = document.getElementById('btn-sprint');

  function getServerHost() {
    const savedIp = localStorage.getItem(IP_STORAGE_KEY);
    if (savedIp) return savedIp;
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') return host;
    return 'localhost';
  }

  function loadProfile() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          layout: parsed.layout || {},
          skills: { ...DEFAULT_SKILLS, ...(parsed.skills || {}) },
          autoRotateSkills: parsed.autoRotateSkills !== undefined ? parsed.autoRotateSkills : true,
          deadzone: parsed.deadzone !== undefined ? parsed.deadzone : 8,
        };
      }
    } catch (_) {}
    return {
      layout: {},
      skills: { ...DEFAULT_SKILLS },
      autoRotateSkills: true,
      deadzone: 8,
    };
  }

  function saveProfile() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }

  function haptic(kind = 'tap') {
    if (!hapticsEnabled || !navigator.vibrate) return;
    navigator.vibrate(HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.tap);
  }

  function sendWS(obj) {
    if (ws && ws.readyState === WebSocket.OPEN
        && (obj.type !== 'stick' || ws.bufferedAmount < 65536)) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  function connectWS() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;

    const host = getServerHost().replace(/^https?:\/\//i, '').replace(/:\d+$/, '').trim();
    if (!host) {
      setConnectionStatus('ENTER PC IP', false);
      return;
    }
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${host}:8765`;
    try {
      ws = new WebSocket(wsUrl);
    } catch (_) {
      setConnectionStatus('CONNECTION ERROR', false);
      scheduleReconnect();
      return;
    }
    setConnectionStatus('CONNECTING', false);
    ws.onopen = () => {
      reconnectDelay = 1000;
      connDot.className = 'w-2 h-2 rounded-full bg-pitch-emerald';
      hudPcName.textContent = 'CONNECTED';
      sendWS({
        type: 'config',
        auto_rotate_skills: profile.autoRotateSkills,
        deadzone: profile.deadzone / 100,
      });
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === 'pong' && typeof data.ts === 'number') {
          const rtt = Math.max(1, Math.round(performance.now() - data.ts));
          hudPing.textContent = `${rtt} ms`;
          hudPing.className = `font-mono text-[11px] tabular-nums ${rtt < 20 ? 'text-pitch-emerald' : 'text-gold-shoot'}`;
        } else if (data.type === 'telemetry') {
          hudSlot.textContent = `P${data.player_slot || 1}`;
          hudPcName.textContent = data.pc_name || 'PC-LINK';
          hudHz.textContent = `${data.polling_hz || 0} Hz`;
        }
      } catch (_) {}
    };

    ws.onerror = () => setConnectionStatus('CONNECTION ERROR', false);
    ws.onclose = () => {
      if (ws && ws.readyState === WebSocket.CLOSED) ws = null;
      setConnectionStatus('OFFLINE · TAP TO PAIR', false);
      scheduleReconnect();
    };
  }

  function setConnectionStatus(label, connected) {
    connDot.className = `w-2 h-2 rounded-full ${connected ? 'bg-pitch-emerald' : 'bg-crimson-tackle'}`;
    hudPcName.textContent = label;
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectWS();
    }, reconnectDelay);
    reconnectDelay = Math.min(8000, reconnectDelay * 1.6);
  }

  setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      sendWS({ type: 'ping', ts: performance.now() });
    }
  }, 1500);

  // --- PC IP Pairing Modal (for APK & Browser) ---
  const connectModal = document.getElementById('connect-modal');
  const pcIpInput = document.getElementById('pc-ip-input');

  document.getElementById('conn-pill-btn').addEventListener('click', () => {
    pcIpInput.value = getServerHost();
    connectModal.classList.remove('hidden');
  });
  document.getElementById('close-connect-btn').addEventListener('click', () => {
    connectModal.classList.add('hidden');
  });
  document.getElementById('save-ip-btn').addEventListener('click', () => {
    const ip = pcIpInput.value.trim().replace(/^https?:\/\//i, '').replace(/:\d+$/, '');
    if (ip) {
      localStorage.setItem(IP_STORAGE_KEY, ip);
      connectModal.classList.add('hidden');
      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.onopen = null;
        ws.onmessage = null;
        try { ws.close(); } catch (_) {}
      }
      ws = null;
      connectWS();
    }
  });
  pcIpInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') document.getElementById('save-ip-btn').click();
  });

  // --- Auto Phase Switcher ---
  function setGkRushLock(locked) {
    gkRushLocked = locked;
    sendWS({ type: 'gk_rush', locked });
    btnThrough.classList.toggle('border-crimson-tackle', locked);
    btnThrough.classList.toggle('ring-2', locked);
    btnThrough.classList.toggle('ring-crimson-tackle', locked);
    btnThrough.classList.toggle('border-dark-tertiary/80', !locked);
    if (currentPhase === 'defend') {
      btnThrough.querySelector('.pad-label').textContent = locked ? 'GK RUSH' : '2ND DEF';
    }
  }

  function applyPhaseVisuals(phase) {
    if (currentPhase === phase) return;
    currentPhase = phase;
    const isAttack = phase === 'attack';
    if (isAttack && gkRushLocked) setGkRushLock(false);

    [btnThrough, btnSprint, btnPass, btnShoot].forEach((btn) => {
      btn.querySelector('.pad-label').textContent = isAttack ? btn.dataset.attackLabel : btn.dataset.defendLabel;
    });

    btnShoot.classList.toggle('border-gold-shoot/85', isAttack);
    btnShoot.classList.toggle('border-crimson-tackle', !isAttack);

    tabAuto.textContent = isAttack ? 'Auto · ATK' : 'Auto · DEF';
    tabAuto.className = isAttack
      ? 'px-4 py-1 rounded-full bg-pitch-emerald/25 text-pitch-emerald border border-pitch-emerald/40 font-label text-[11px] font-semibold'
      : 'px-4 py-1 rounded-full bg-crimson-tackle/25 text-crimson-tackle border border-crimson-tackle/40 font-label text-[11px] font-semibold';
  }

  function autoSwitchPhase(targetPhase) {
    if (currentPhase !== targetPhase) {
      applyPhaseVisuals(targetPhase);
    }
  }

  tabAuto.addEventListener('click', () => {
    haptic('mode');
    applyPhaseVisuals(currentPhase === 'attack' ? 'defend' : 'attack');
  });

  // --- Utility Buttons ---
  const hapticsBtn = document.getElementById('haptics-btn');
  hapticsBtn.addEventListener('click', () => {
    hapticsEnabled = !hapticsEnabled;
    hapticsBtn.setAttribute('aria-pressed', String(hapticsEnabled));
    hapticsBtn.classList.toggle('text-pitch-emerald', hapticsEnabled);
    hapticsBtn.classList.toggle('text-dark-on-surface-variant', !hapticsEnabled);
    if (hapticsEnabled) haptic('trigger');
  });

  document.getElementById('fullscreen-btn').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  document.getElementById('btn-pause').addEventListener('click', () => {
    haptic('tactic');
    sendWS({ type: 'macro', action: 'menu_pause' });
  });

  // --- Holdable Shoulder Buttons (Zero-Flicker Multi-Touch) ---
  document.querySelectorAll('.hold-pad').forEach((btn) => {
    let activePtr = null;
    btn.addEventListener('pointerdown', (e) => {
      if (activePtr !== null) return;
      activePtr = e.pointerId;
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('is-pressed');
      haptic('trigger');
      const b = btn.dataset.button;
      sendWS({ type: 'button', name: b, pressed: true });
      if (b === 'LT' || b === 'LB') {
        autoSwitchPhase('defend');
      } else if (b === 'RB') {
        autoSwitchPhase('attack');
      }
    });
    const release = (e) => {
      if (e.pointerId !== activePtr) return;
      activePtr = null;
      btn.classList.remove('is-pressed');
      sendWS({ type: 'button', name: btn.dataset.button, pressed: false });
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
  });

  // --- Quick Tactics ---
  document.querySelectorAll('.tactic-btn').forEach((btn) => {
    btn.addEventListener('pointerdown', () => btn.classList.add('is-pressed'));
    btn.addEventListener('pointerup', () => btn.classList.remove('is-pressed'));
    btn.addEventListener('pointercancel', () => btn.classList.remove('is-pressed'));
    btn.addEventListener('click', () => {
      haptic('tactic');
      sendWS({ type: 'macro', action: btn.dataset.macro });
    });
  });

  // --- Left Analog Stick (Multi-touch safe) ---
  const stickZone = document.getElementById('stick-zone');
  const stickCap = document.getElementById('stick-cap');
  let stickPtr = null;

  function updateStick(e) {
    const rect = stickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.32;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    stickCap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    pendingStick = { type: 'stick', x: dx / maxR, y: -dy / maxR };
    if (!stickFrame) {
      stickFrame = requestAnimationFrame(() => {
        stickFrame = 0;
        if (pendingStick) sendWS(pendingStick);
        pendingStick = null;
      });
    }
  }

  stickZone.addEventListener('pointerdown', (e) => {
    if (stickPtr !== null) return;
    stickPtr = e.pointerId;
    stickZone.setPointerCapture(e.pointerId);
    updateStick(e);
  });
  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickPtr) updateStick(e);
  });
  function resetStick(e) {
    if (e.pointerId !== stickPtr) return;
    stickPtr = null;
    if (stickFrame) cancelAnimationFrame(stickFrame);
    stickFrame = 0;
    pendingStick = null;
    stickCap.style.transform = 'translate3d(0px, 0px, 0)';
    sendWS({ type: 'stick', x: 0, y: 0 });
  }
  stickZone.addEventListener('pointerup', resetStick);
  stickZone.addEventListener('pointercancel', resetStick);

  // --- FC Mobile 4-Button Gesture Pads ---
  const lastTapMap = new WeakMap();
  document.querySelectorAll('.gesture-pad').forEach((pad) => {
    const halo = pad.parentElement;
    const chevrons = halo ? Array.from(halo.querySelectorAll('svg')) : [];
    const maxR = pad.id === 'btn-sprint' ? 22 : 16;
    let activePtr = null;
    let startX = 0;
    let startY = 0;
    let holdTimer = null;
    let held = false;

    function resetPadVisuals() {
      activePtr = null;
      pad.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      chevrons.forEach((svg) => {
        svg.style.transform = '';
        svg.style.opacity = '';
      });
    }

    pad.addEventListener('pointerdown', (e) => {
      if (activePtr !== null) return;
      activePtr = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      held = false;
      pad.setPointerCapture(e.pointerId);
      pad.style.transform = 'translate3d(0px, 0px, 0) scale(0.94)';
      haptic('trigger');

      if (pad.id === 'btn-sprint') {
        holdTimer = setTimeout(() => {
          held = true;
          sendWS({ type: 'button', name: 'RT', pressed: true });
        }, 180);
      }
    });

    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePtr) return;
      let dx = e.clientX - startX;
      let dy = e.clientY - startY;
      const dist = Math.hypot(dx, dy);

      if (dist > 8 && holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }

      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      pad.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.94)`;

      let activeIdx = -1;
      if (dist > 12) {
        activeIdx = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy < 0 ? 0 : 1);
      }
      chevrons.forEach((svg, idx) => {
        svg.style.opacity = activeIdx === -1 ? '' : (idx === activeIdx ? '1' : '0.3');
        svg.style.transform = idx === activeIdx
          ? (idx < 2 ? 'translateX(-50%) scale(1.25)' : 'translateY(-50%) scale(1.25)')
          : '';
      });
    });

    pad.addEventListener('pointerup', (e) => {
      if (e.pointerId !== activePtr) return;
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const dist = Math.hypot(dx, dy);
      resetPadVisuals();

      if (held) {
        sendWS({ type: 'button', name: 'RT', pressed: false });
        return;
      }

      const dir = dist > 18
        ? (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'up' : 'down'))
        : 'tap';

      handlePadGesture(pad.id, dir, dx, dy, pad);
    });

    pad.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== activePtr) return;
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (held) sendWS({ type: 'button', name: 'RT', pressed: false });
      resetPadVisuals();
    });
  });

  function handlePadGesture(padId, dir, dx, dy, padEl) {
    if (currentPhase === 'defend') {
      if (padId === 'btn-through') {
        if (dir === 'down') {
          haptic('tackle');
          setGkRushLock(true);
          return;
        }
        if (gkRushLocked) {
          haptic('tap');
          setGkRushLock(false);
          return;
        }
        haptic('tap');
        sendWS({ type: 'macro', action: 'defend_2nd_press' });
        return;
      }
      if (padId === 'btn-shoot') {
        haptic('tackle');
        const action = dir === 'down' ? 'tackle_slide' : (dir === 'tap' ? 'tackle_stand' : 'tackle_hard');
        sendWS({ type: 'macro', action });
        return;
      }
      if (padId === 'btn-pass') {
        haptic('pass');
        if (dir === 'tap') {
          sendWS({ type: 'macro', action: 'defend_switch' });
        } else {
          const mag = Math.max(1, Math.hypot(dx, dy));
          sendWS({ type: 'macro', action: 'defend_stick_switch', direction: [dx / mag, -dy / mag] });
        }
        return;
      }
      if (padId === 'btn-sprint') {
        haptic('trigger');
        sendWS({ type: 'macro', action: 'defend_jockey' });
        return;
      }
    }

    // Attack Mode (Auto-locks to attack)
    autoSwitchPhase('attack');
    if (padId === 'btn-shoot') {
      haptic(dir === 'right' ? 'power' : 'shoot');
      const map = {
        tap: 'shoot_tap',
        up: 'shoot_chip',
        down: 'shoot_finesse',
        left: 'shoot_fake',
        right: 'shoot_power',
      };
      sendWS({ type: 'macro', action: map[dir] || 'shoot_tap' });
    } else if (padId === 'btn-pass') {
      haptic('pass');
      if (dir === 'tap') {
        const now = Date.now();
        const prev = lastTapMap.get(padEl) || 0;
        if (now - prev < 280) {
          lastTapMap.set(padEl, 0);
          sendWS({ type: 'macro', action: 'pass_lofted' });
          return;
        }
        lastTapMap.set(padEl, now);
      }
      const map = {
        tap: 'pass_ground',
        up: 'pass_lob',
        down: 'pass_driven',
        left: 'pass_flair',
        right: 'pass_give_go',
      };
      sendWS({ type: 'macro', action: map[dir] || 'pass_ground' });
    } else if (padId === 'btn-through') {
      haptic('pass');
      const map = {
        tap: 'through_std',
        up: 'through_lob',
        down: 'through_run',
        left: 'through_flair',
        right: 'through_threaded',
      };
      sendWS({ type: 'macro', action: map[dir] || 'through_std' });
    } else if (padId === 'btn-sprint') {
      haptic('skill');
      const skillName = profile.skills[dir] || DEFAULT_SKILLS.tap;
      sendWS({ type: 'macro', action: 'skill_move', skill: skillName });
    }
  }

  // --- Layout Application & WYSIWYG Controller Studio ---
  function applyLayoutToPlayfield() {
    document.querySelectorAll('.playable-control').forEach((el) => {
      const id = el.dataset.controlId;
      const saved = profile.layout[id];
      el.style.display = saved?.hidden ? 'none' : '';
      el.style.left = `${saved ? saved.x : el.dataset.defaultX}%`;
      el.style.top = `${saved ? saved.y : el.dataset.defaultY}%`;
      el.style.transform = `scale(${(saved?.scale || 100) / 100})`;
      el.style.opacity = String((saved?.opacity || 100) / 100);
    });
  }

  const studioScreen = document.getElementById('studio-screen');
  const studioViewLayout = document.getElementById('studio-view-layout');
  const studioViewSkills = document.getElementById('studio-view-skills');
  const studioInspector = document.getElementById('studio-inspector');
  const studioTabLayout = document.getElementById('studio-tab-layout');
  const studioTabSkills = document.getElementById('studio-tab-skills');

  const inspectorName = document.getElementById('inspector-name');
  const sliderScale = document.getElementById('slider-scale');
  const sliderOpacity = document.getElementById('slider-opacity');
  const valScale = document.getElementById('val-scale');
  const valOpacity = document.getElementById('val-opacity');
  const visibilityBtn = document.getElementById('studio-visibility-btn');
  const visibilityIcon = document.getElementById('visibility-icon');
  const visibilityLabel = document.getElementById('visibility-label');

  let draftLayout = {};
  let selectedCtrlId = 'stick';

  function stripIds(node) {
    if (node.id) node.removeAttribute('id');
    Array.from(node.children).forEach(stripIds);
  }

  function applyStudioNodeVisual(node, cfg, isSelected) {
    node.style.left = `${cfg.x}%`;
    node.style.top = `${cfg.y}%`;
    node.style.transform = `scale(${cfg.scale / 100})`;
    node.style.opacity = cfg.hidden ? '0.25' : String(cfg.opacity / 100);
    node.classList.toggle('ring-2', isSelected);
    node.classList.toggle('ring-dark-primary', isSelected && !cfg.hidden);
    node.classList.toggle('ring-crimson-tackle', isSelected && cfg.hidden);
    node.classList.toggle('rounded-2xl', true);
    node.classList.toggle('outline-dashed', Boolean(cfg.hidden));
    node.classList.toggle('outline-1', Boolean(cfg.hidden));
    node.classList.toggle('outline-white/40', Boolean(cfg.hidden));
  }

  function renderStudioLayout() {
    studioViewLayout.innerHTML = '';
    document.querySelectorAll('.playable-control').forEach((orig) => {
      const id = orig.dataset.controlId;
      const cfg = draftLayout[id] || {
        x: Number(orig.dataset.defaultX),
        y: Number(orig.dataset.defaultY),
        scale: 100,
        opacity: 100,
        hidden: false,
      };
      draftLayout[id] = { ...cfg };

      const wrapper = document.createElement('div');
      wrapper.dataset.controlId = id;
      wrapper.dataset.label = orig.dataset.label || id.toUpperCase();
      wrapper.className = 'studio-node absolute cursor-grab active:cursor-grabbing touch-none p-1';

      const clone = orig.firstElementChild.cloneNode(true);
      stripIds(clone);
      clone.classList.add('pointer-events-none');
      wrapper.appendChild(clone);

      applyStudioNodeVisual(wrapper, cfg, id === selectedCtrlId);

      let dragging = false;
      let offX = 0;
      let offY = 0;

      wrapper.addEventListener('pointerdown', (e) => {
        selectedCtrlId = id;
        document.querySelectorAll('.studio-node').forEach((n) => {
          const nid = n.dataset.controlId;
          applyStudioNodeVisual(n, draftLayout[nid], nid === selectedCtrlId);
        });
        syncInspector();
        dragging = true;
        wrapper.setPointerCapture(e.pointerId);
        const rect = wrapper.getBoundingClientRect();
        offX = e.clientX - rect.left;
        offY = e.clientY - rect.top;
      });

      wrapper.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const cRect = studioViewLayout.getBoundingClientRect();
        const nx = Math.max(0, Math.min(cRect.width - wrapper.offsetWidth, e.clientX - cRect.left - offX));
        const ny = Math.max(0, Math.min(cRect.height - wrapper.offsetHeight, e.clientY - cRect.top - offY));
        const px = Number(((nx / cRect.width) * 100).toFixed(1));
        const py = Number(((ny / cRect.height) * 100).toFixed(1));
        wrapper.style.left = `${px}%`;
        wrapper.style.top = `${py}%`;
        draftLayout[id].x = px;
        draftLayout[id].y = py;
      });

      wrapper.addEventListener('pointerup', () => { dragging = false; });
      wrapper.addEventListener('pointercancel', () => { dragging = false; });
      studioViewLayout.appendChild(wrapper);
    });
    syncInspector();
  }

  function syncInspector() {
    const cfg = draftLayout[selectedCtrlId] || { scale: 100, opacity: 100, hidden: false };
    const node = studioViewLayout.querySelector(`[data-control-id="${selectedCtrlId}"]`);
    inspectorName.textContent = node?.dataset.label || selectedCtrlId.toUpperCase();
    sliderScale.value = cfg.scale;
    valScale.textContent = `${cfg.scale}%`;
    sliderOpacity.value = cfg.opacity;
    valOpacity.textContent = `${cfg.opacity}%`;
    visibilityIcon.textContent = cfg.hidden ? 'visibility_off' : 'visibility';
    visibilityLabel.textContent = cfg.hidden ? 'Hidden' : 'Visible';
    visibilityBtn.classList.toggle('text-crimson-tackle', Boolean(cfg.hidden));
    visibilityBtn.classList.toggle('text-pitch-emerald', !cfg.hidden);
  }

  visibilityBtn.addEventListener('click', () => {
    const cfg = draftLayout[selectedCtrlId];
    if (!cfg) return;
    cfg.hidden = !cfg.hidden;
    const node = studioViewLayout.querySelector(`[data-control-id="${selectedCtrlId}"]`);
    if (node) applyStudioNodeVisual(node, cfg, true);
    syncInspector();
  });

  function nudgeSelected(dxPct, dyPct) {
    const cfg = draftLayout[selectedCtrlId];
    const node = studioViewLayout.querySelector(`[data-control-id="${selectedCtrlId}"]`);
    if (!cfg || !node) return;
    const cRect = studioViewLayout.getBoundingClientRect();
    const maxPctX = Math.max(0, ((cRect.width - node.offsetWidth) / cRect.width) * 100);
    const maxPctY = Math.max(0, ((cRect.height - node.offsetHeight) / cRect.height) * 100);
    cfg.x = Number(Math.max(0, Math.min(maxPctX, cfg.x + dxPct)).toFixed(1));
    cfg.y = Number(Math.max(0, Math.min(maxPctY, cfg.y + dyPct)).toFixed(1));
    node.style.left = `${cfg.x}%`;
    node.style.top = `${cfg.y}%`;
  }

  document.querySelectorAll('.nudge-btn').forEach((btn) => {
    let holdTimeout = null;
    let holdInterval = null;
    const dx = Number(btn.dataset.nudgeX);
    const dy = Number(btn.dataset.nudgeY);

    const stopNudge = () => {
      if (holdTimeout) clearTimeout(holdTimeout);
      if (holdInterval) clearInterval(holdInterval);
      holdTimeout = null;
      holdInterval = null;
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      nudgeSelected(dx, dy);
      holdTimeout = setTimeout(() => {
        holdInterval = setInterval(() => nudgeSelected(dx, dy), 60);
      }, 250);
    });
    btn.addEventListener('pointerup', stopNudge);
    btn.addEventListener('pointercancel', stopNudge);
    btn.addEventListener('pointerleave', stopNudge);
  });

  sliderScale.addEventListener('input', () => {
    const val = Number(sliderScale.value);
    valScale.textContent = `${val}%`;
    if (draftLayout[selectedCtrlId]) {
      draftLayout[selectedCtrlId].scale = val;
      const node = studioViewLayout.querySelector(`[data-control-id="${selectedCtrlId}"]`);
      if (node) node.style.transform = `scale(${val / 100})`;
    }
  });

  sliderOpacity.addEventListener('input', () => {
    const val = Number(sliderOpacity.value);
    valOpacity.textContent = `${val}%`;
    if (draftLayout[selectedCtrlId]) {
      draftLayout[selectedCtrlId].opacity = val;
      const node = studioViewLayout.querySelector(`[data-control-id="${selectedCtrlId}"]`);
      if (node && !draftLayout[selectedCtrlId].hidden) {
        node.style.opacity = String(val / 100);
      }
    }
  });

  function renderSkillSelectors() {
    const container = document.getElementById('skill-selectors');
    container.innerHTML = '';
    const labels = { tap: 'Tap', up: '↑', down: '↓', left: '←', right: '→' };
    Object.keys(SKILL_OPTIONS).forEach((dir) => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/15';
      const left = document.createElement('div');
      left.className = 'flex items-center gap-2';
      const badge = document.createElement('span');
      badge.className = 'w-8 h-8 rounded-full bg-pitch-emerald/20 text-pitch-emerald flex items-center justify-center font-label text-xs font-semibold';
      badge.textContent = labels[dir];
      const sel = document.createElement('select');
      sel.dataset.skillDir = dir;
      sel.className = 'bg-dark-surface-container-low text-dark-on-surface text-xs rounded-lg border border-white/20 px-2 py-1';
      SKILL_OPTIONS[dir].forEach((optName) => {
        const opt = document.createElement('option');
        opt.value = optName;
        opt.textContent = optName;
        if (profile.skills[dir] === optName) opt.selected = true;
        sel.appendChild(opt);
      });
      left.append(badge, sel);
      row.appendChild(left);
      container.appendChild(row);
    });

    document.getElementById('opt-auto-rotate').checked = profile.autoRotateSkills;
    const dzSlider = document.getElementById('opt-deadzone');
    const dzVal = document.getElementById('val-deadzone');
    dzSlider.value = profile.deadzone;
    dzVal.textContent = `${profile.deadzone}%`;
    dzSlider.oninput = () => { dzVal.textContent = `${dzSlider.value}%`; };
  }

  document.getElementById('open-studio-btn').addEventListener('click', () => {
    draftLayout = JSON.parse(JSON.stringify(profile.layout));
    renderStudioLayout();
    renderSkillSelectors();
    studioScreen.classList.remove('hidden');
  });

  document.getElementById('close-studio-btn').addEventListener('click', () => {
    studioScreen.classList.add('hidden');
  });

  studioTabLayout.addEventListener('click', () => {
    studioTabLayout.className = 'px-3.5 py-1 rounded-full bg-dark-primary text-dark-on-primary font-label text-xs font-semibold';
    studioTabSkills.className = 'px-3.5 py-1 rounded-full text-dark-on-surface-variant font-label text-xs font-semibold';
    studioViewLayout.classList.remove('hidden');
    studioInspector.classList.remove('hidden');
    studioViewSkills.classList.add('hidden');
  });

  studioTabSkills.addEventListener('click', () => {
    studioTabSkills.className = 'px-3.5 py-1 rounded-full bg-dark-primary text-dark-on-primary font-label text-xs font-semibold';
    studioTabLayout.className = 'px-3.5 py-1 rounded-full text-dark-on-surface-variant font-label text-xs font-semibold';
    studioViewLayout.classList.add('hidden');
    studioInspector.classList.add('hidden');
    studioViewSkills.classList.remove('hidden');
  });

  document.getElementById('studio-reset-btn').addEventListener('click', () => {
    draftLayout = {};
    renderStudioLayout();
  });

  document.getElementById('studio-save-btn').addEventListener('click', () => {
    profile.layout = draftLayout;
    document.querySelectorAll('#skill-selectors select').forEach((sel) => {
      profile.skills[sel.dataset.skillDir] = sel.value;
    });
    profile.autoRotateSkills = document.getElementById('opt-auto-rotate').checked;
    profile.deadzone = Number(document.getElementById('opt-deadzone').value);
    saveProfile();
    applyLayoutToPlayfield();
    sendWS({
      type: 'config',
      auto_rotate_skills: profile.autoRotateSkills,
      deadzone: profile.deadzone / 100,
    });
    studioScreen.classList.add('hidden');
  });

  applyLayoutToPlayfield();
  connectWS();
  if (!localStorage.getItem(IP_STORAGE_KEY)
      && window.Capacitor?.isNativePlatform?.()
      && ['localhost', '127.0.0.1'].includes(window.location.hostname)) {
    connectModal.classList.remove('hidden');
    pcIpInput.placeholder = 'PC address, e.g. 192.168.1.10';
  }
})();
