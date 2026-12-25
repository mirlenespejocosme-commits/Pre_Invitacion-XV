(function () {
  const cfg = window.INVITACION_CONFIG || {};
  const DEMO_STORAGE_KEY = 'invitacion_xv_respuestas_demo';

  // Referencias del DOM
  const scrollWrapper = document.getElementById('scroll-wrapper');
  const scrollBody = document.getElementById('scroll-body');
  const openSealBtn = document.getElementById('open-seal-btn');
  const openHint = document.getElementById('open-hint');
  const openHintBtn = document.getElementById('open-hint-btn');
  const introCaption = document.getElementById('intro-caption');
  const rerollBtn = document.getElementById('reroll-btn');
  const noticeModal = document.getElementById('notice-modal');
  const noticeCloseBtn = document.getElementById('notice-close-btn');
  const soundToggle = document.getElementById('sound-toggle');
  const soundIcon = document.getElementById('sound-icon');
  const bgMusic = document.getElementById('bg-music');

  const form = document.getElementById('rsvp-form');
  const nombreInput = document.getElementById('nombre-completo');
  const choiceYes = document.getElementById('choice-yes');
  const choiceNo = document.getElementById('choice-no');
  const companionsBox = document.getElementById('companions-box');
  const compMinus = document.getElementById('comp-minus');
  const compPlus = document.getElementById('comp-plus');
  const compCountEl = document.getElementById('comp-count');
  const totalPill = document.getElementById('total-pill');
  const whatsappCodigo = document.getElementById('whatsapp-codigo');
  const whatsappNumero = document.getElementById('whatsapp-numero');
  const whatsappHint = document.getElementById('whatsapp-hint');
  const mensajeInput = document.getElementById('mensaje-deseos');
  const formError = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');

  const successPanel = document.getElementById('success-panel');
  const successSeal = document.getElementById('success-seal');
  const successTitle = document.getElementById('success-title');
  const successMessage = document.getElementById('success-message');
  const successSummary = document.getElementById('success-summary');
  const demoBadge = document.getElementById('demo-badge');
  const newResponseBtn = document.getElementById('new-response-btn');

  let soundEnabled = false;
  let userMuted = false;
  let isOpen = false;
  let cantidadAcompanantes = 0;
  let asistenciaSeleccionada = null; // true | false | null

  // Aplicar textos editables desde config.js
  function hydrateConfig() {
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el && value) el.textContent = value;
    };
    setText('intro-eyebrow', cfg.etiquetaSuperior);
    setText('intro-title', cfg.tituloPrincipal);
    setText('event-tag', cfg.etiquetaSuperior);
    setText('event-title', cfg.tituloPrincipal);
    setText('quince-name', cfg.nombreQuinceanera);
    setText('words-lead', cfg.palabrasPrincipales);
    setText('words-sub', cfg.palabrasSecundarias);
    setText('words-sign', cfg.firma);
    setText('meta-fecha', cfg.fechaTexto);
    setText('meta-lugar', cfg.lugarTexto);
    setText('meta-hora', cfg.horaTexto);
    setText('notice-title', cfg.avisoTitulo);
    setText('notice-text', cfg.avisoMensaje);
    if (cfg.codigoPaisPorDefecto && whatsappCodigo) {
      whatsappCodigo.value = cfg.codigoPaisPorDefecto;
    }
    if (cfg.nombreQuinceanera) {
      document.title = `Pre-Invitación · XV Años de ${cfg.nombreQuinceanera}`;
    }
  }

  // Música de fondo controlada desde la bocina
  function startMusic() {
    if (!bgMusic || userMuted) return;
    bgMusic.volume = 0.5;
    bgMusic
      .play()
      .then(() => {
        soundEnabled = true;
        updateSoundIcon();
      })
      .catch(() => {
        soundEnabled = false;
        updateSoundIcon();
      });
  }

  function toggleMusic() {
    if (!bgMusic) return;
    if (bgMusic.paused) {
      userMuted = false;
      startMusic();
    } else {
      userMuted = true;
      bgMusic.pause();
      soundEnabled = false;
      updateSoundIcon();
    }
  }

  function updateSoundIcon() {
    if (!soundIcon) return;
    soundIcon.innerHTML = soundEnabled
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>';
  }

  // Animación de desenrollar el pergamino
  function openScroll() {
    if (isOpen) return;
    isOpen = true;
    startMusic();

    scrollWrapper.classList.remove('is-closed');
    scrollWrapper.classList.add('is-opening');
    openHint.classList.add('hidden');
    introCaption.classList.add('hidden');

    window.setTimeout(() => {
      scrollWrapper.classList.remove('is-opening');
      scrollWrapper.classList.add('is-open');
      scrollBody.setAttribute('aria-hidden', 'false');

      const targetHeight = scrollBody.scrollHeight;
      scrollBody.style.height = `${targetHeight}px`;

      const onEnd = (event) => {
        if (event.propertyName !== 'height') return;
        scrollBody.style.height = 'auto';
        scrollBody.removeEventListener('transitionend', onEnd);
      };
      scrollBody.addEventListener('transitionend', onEnd);

      window.setTimeout(() => {
        scrollWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 250);
    }, 340);
  }

  // Volver a enrollar el pergamino
  function closeScroll() {
    if (!isOpen) return;
    isOpen = false;
    const currentHeight = scrollBody.scrollHeight;
    scrollBody.style.height = `${currentHeight}px`;
    // Forzar reflujo antes de animar a 0
    void scrollBody.offsetHeight;
    scrollBody.style.height = '0px';
    scrollBody.setAttribute('aria-hidden', 'true');

    window.setTimeout(() => {
      scrollWrapper.classList.remove('is-open');
      scrollWrapper.classList.add('is-closed');
      openHint.classList.remove('hidden');
      introCaption.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 780);
  }

  // Lógica de acompañantes
  function refreshCompanionsUI() {
    compCountEl.textContent = String(cantidadAcompanantes);
    const total = 1 + cantidadAcompanantes;
    totalPill.textContent =
      cantidadAcompanantes === 0
        ? 'Total de personas: 1 (solo tú)'
        : `Total de personas: ${total} (tú + ${cantidadAcompanantes})`;
  }

  function updateAttendanceChoice(value) {
    asistenciaSeleccionada = value;
    choiceYes.classList.toggle('selected-yes', value === true);
    choiceNo.classList.toggle('selected-no', value === false);
    companionsBox.classList.toggle('hidden', value !== true);
    clearError();
  }

  function showError(msg) {
    formError.textContent = msg;
    formError.classList.remove('hidden');
  }

  function clearError() {
    formError.textContent = '';
    formError.classList.add('hidden');
  }

  const PHONE_RULES = {
    '+51': {
      regex: /^9\d{8}$/,
      maxLen: 9,
      placeholder: '987654321',
      hint: 'Perú (+51): 9 dígitos empezando con 9 (ej. 987654321).',
      error: 'En Perú (+51), el número debe tener 9 dígitos y empezar con 9 (ej. 987654321).',
    },
    '+52': {
      regex: /^\d{10}$/,
      maxLen: 10,
      placeholder: '5512345678',
      hint: 'México (+52): 10 dígitos (ej. 5512345678).',
      error: 'En México (+52), el número debe tener 10 dígitos.',
    },
    '+54': {
      regex: /^\d{10,11}$/,
      maxLen: 11,
      placeholder: '91123456789',
      hint: 'Argentina (+54): 10 u 11 dígitos.',
      error: 'En Argentina (+54), el número debe tener 10 u 11 dígitos.',
    },
    '+56': {
      regex: /^9\d{8}$/,
      maxLen: 9,
      placeholder: '987654321',
      hint: 'Chile (+56): 9 dígitos empezando con 9.',
      error: 'En Chile (+56), el número debe tener 9 dígitos y empezar con 9.',
    },
    '+57': {
      regex: /^3\d{9}$/,
      maxLen: 10,
      placeholder: '3001234567',
      hint: 'Colombia (+57): 10 dígitos empezando con 3.',
      error: 'En Colombia (+57), el número debe tener 10 dígitos y empezar con 3.',
    },
    '+593': {
      regex: /^(9\d{8}|09\d{8})$/,
      maxLen: 10,
      placeholder: '987654321',
      hint: 'Ecuador (+593): 9 dígitos empezando con 9.',
      error: 'En Ecuador (+593), el número debe tener 9 dígitos y empezar con 9.',
    },
    '+591': {
      regex: /^[67]\d{7}$/,
      maxLen: 8,
      placeholder: '71234567',
      hint: 'Bolivia (+591): 8 dígitos empezando con 6 o 7.',
      error: 'En Bolivia (+591), el número debe tener 8 dígitos y empezar con 6 o 7.',
    },
    '+34': {
      regex: /^[67]\d{8}$/,
      maxLen: 9,
      placeholder: '612345678',
      hint: 'España (+34): 9 dígitos empezando con 6 o 7.',
      error: 'En España (+34), el número debe tener 9 dígitos y empezar con 6 o 7.',
    },
    '+1': {
      regex: /^\d{10}$/,
      maxLen: 10,
      placeholder: '3055551234',
      hint: 'EE. UU. / Canadá (+1): 10 dígitos.',
      error: 'En EE. UU. / Canadá (+1), el número debe tener 10 dígitos.',
    },
  };

  function normalizarNombre(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function updatePhoneRuleUI() {
    const rule = PHONE_RULES[whatsappCodigo.value] || PHONE_RULES['+51'];
    whatsappNumero.maxLength = rule.maxLen;
    whatsappNumero.placeholder = rule.placeholder;
    if (whatsappHint) whatsappHint.textContent = rule.hint;
    const solo = whatsappNumero.value.replace(/\D/g, '').slice(0, rule.maxLen);
    if (whatsappNumero.value !== solo) whatsappNumero.value = solo;
  }

  function getDemoList() {
    try {
      return JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveDemoLocal(payload) {
    try {
      const prev = getDemoList();
      const item = {
        ...payload,
        _id: `demo-${Date.now()}`,
        createdAt: new Date().toISOString(),
        origen: 'demo-local',
      };
      prev.unshift(item);
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(prev));
      return item;
    } catch {
      return { ...payload, createdAt: new Date().toISOString() };
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function showSuccessView(payload, isDemo) {
    form.classList.add('hidden');
    successPanel.classList.remove('hidden');
    demoBadge.classList.toggle('hidden', !isDemo);

    if (payload.asistira) {
      successSeal.textContent = '✓';
      successSeal.classList.remove('absent');
      successTitle.textContent = '¡Gracias por confirmar!';
      successMessage.textContent =
        'Qué alegría saber que nos acompañarás. Tu respuesta quedó registrada.';
    } else {
      successSeal.textContent = '✉';
      successSeal.classList.add('absent');
      successTitle.textContent = 'Gracias por avisarnos';
      successMessage.textContent =
        'Lamentamos que no puedas asistir, pero te llevaremos presente en este día tan especial.';
    }

    const total = payload.asistira ? 1 + payload.cantidadAcompanantes : 0;
    const rows = [
      `<div><strong>Nombre:</strong> ${escapeHtml(payload.nombreCompleto)}</div>`,
      `<div><strong>Asistencia:</strong> ${payload.asistira ? 'Sí asistirá' : 'No podrá asistir'}</div>`,
    ];
    if (payload.asistira) {
      rows.push(
        `<div><strong>Acompañantes:</strong> ${payload.cantidadAcompanantes} (Total: ${total} persona${total === 1 ? '' : 's'})</div>`
      );
    }
    rows.push(`<div><strong>WhatsApp:</strong> ${escapeHtml(payload.whatsapp)}</div>`);
    if (payload.mensaje) {
      rows.push(`<div><strong>Mensaje:</strong> "${escapeHtml(payload.mensaje)}"</div>`);
    }

    successSummary.innerHTML = rows.join('');
    successPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearError();

    const nombreCompleto = nombreInput.value.replace(/\s+/g, ' ').trim();
    const codigoPais = whatsappCodigo.value;
    const numeroDigits = whatsappNumero.value.replace(/\D/g, '');
    const rule = PHONE_RULES[codigoPais] || PHONE_RULES['+51'];
    const localNorm = codigoPais === '+593' ? numeroDigits.replace(/^0/, '') : numeroDigits;
    const whatsappCompleto = `${codigoPais} ${localNorm}`.trim();
    const whatsappNorm = `${codigoPais.replace(/\D/g, '')}${localNorm}`;
    const nombreNorm = normalizarNombre(nombreCompleto);

    if (nombreCompleto.length < 3) {
      showError('Por favor escribe tu nombre y apellidos.');
      nombreInput.focus();
      return;
    }

    if (asistenciaSeleccionada === null) {
      showError('Por favor selecciona si asistirás o no al evento.');
      return;
    }

    if (!rule.regex.test(numeroDigits)) {
      showError(rule.error);
      whatsappNumero.focus();
      return;
    }

    const payload = {
      nombreCompleto,
      asistira: asistenciaSeleccionada,
      cantidadAcompanantes: asistenciaSeleccionada ? cantidadAcompanantes : 0,
      codigoPais,
      whatsapp: whatsappCompleto,
      mensaje: mensajeInput.value.trim(),
    };

    const apiBase = window.getApiBaseUrl();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando...';

    // Si está en GitHub Pages sin backendUrl configurado, guarda en vista previa local
    if (apiBase === null) {
      const demoList = getDemoList();
      if (demoList.some((r) => String(r.whatsapp || '').replace(/\D/g, '') === whatsappNorm)) {
        showError('Este número de WhatsApp ya registró una confirmación.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar confirmación';
        return;
      }
      if (demoList.some((r) => normalizarNombre(r.nombreCompleto) === nombreNorm)) {
        showError('Ya existe una confirmación registrada con este nombre y apellidos.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar confirmación';
        return;
      }
      saveDemoLocal(payload);
      showSuccessView(payload, true);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enviar confirmación';
      return;
    }

    try {
      const response = await fetch(`${apiBase}/api/confirmaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        // Si el backend responde 503 (Mongo no conectado) o un error de red, no ocultamos validación 400
        if (response.status >= 400 && response.status < 500) {
          showError(data.error || 'Revisa los datos ingresados.');
          return;
        }
        throw new Error(data.error || 'Servidor no disponible');
      }

      showSuccessView(payload, false);
    } catch {
      // Respaldo de vista previa local si el servidor local no está levantado
      saveDemoLocal(payload);
      showSuccessView(payload, true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enviar confirmación';
    }
  }

  function resetForm() {
    form.reset();
    asistenciaSeleccionada = null;
    cantidadAcompanantes = 0;
    choiceYes.classList.remove('selected-yes');
    choiceNo.classList.remove('selected-no');
    companionsBox.classList.add('hidden');
    if (cfg.codigoPaisPorDefecto) {
      whatsappCodigo.value = cfg.codigoPaisPorDefecto;
    }
    updatePhoneRuleUI();
    refreshCompanionsUI();
    clearError();
    successPanel.classList.add('hidden');
    form.classList.remove('hidden');
    nombreInput.focus();
  }

  // Partículas doradas suaves en canvas
  function initParticles() {
    const canvas = document.getElementById('particles-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = [];
    const count = 42;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.9 + 0.5,
        vy: -(Math.random() * 0.28 + 0.08),
        vx: (Math.random() - 0.5) * 0.22,
        a: Math.random() * 0.65 + 0.18,
      });
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.y += p.vy;
        p.x += p.vx;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 248, 224, ${p.a})`;
        ctx.fill();
      });
      requestAnimationFrame(animate);
    };
    animate();
  }

  // Eventos
  hydrateConfig();
  updatePhoneRuleUI();
  refreshCompanionsUI();
  updateSoundIcon();
  initParticles();

  whatsappCodigo.addEventListener('change', updatePhoneRuleUI);
  whatsappNumero.addEventListener('input', () => {
    const rule = PHONE_RULES[whatsappCodigo.value] || PHONE_RULES['+51'];
    const limpio = whatsappNumero.value.replace(/\D/g, '').slice(0, rule.maxLen);
    if (whatsappNumero.value !== limpio) whatsappNumero.value = limpio;
  });

  // Cierre del aviso inicial
  function closeNotice() {
    if (!noticeModal) return;
    noticeModal.classList.add('hidden');
  }

  if (noticeCloseBtn) {
    noticeCloseBtn.addEventListener('click', closeNotice);
  }
  if (noticeModal) {
    noticeModal.addEventListener('click', (e) => {
      if (e.target === noticeModal) closeNotice();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !noticeModal.classList.contains('hidden')) {
        closeNotice();
      }
    });
  }

  openSealBtn.addEventListener('click', openScroll);
  openHintBtn.addEventListener('click', openScroll);
  rerollBtn.addEventListener('click', closeScroll);

  soundToggle.addEventListener('click', toggleMusic);

  choiceYes.addEventListener('click', () => updateAttendanceChoice(true));
  choiceNo.addEventListener('click', () => updateAttendanceChoice(false));

  compMinus.addEventListener('click', () => {
    cantidadAcompanantes = Math.max(0, cantidadAcompanantes - 1);
    refreshCompanionsUI();
  });

  compPlus.addEventListener('click', () => {
    cantidadAcompanantes = Math.min(10, cantidadAcompanantes + 1);
    refreshCompanionsUI();
  });

  form.addEventListener('submit', handleSubmit);
  newResponseBtn.addEventListener('click', resetForm);
})();
