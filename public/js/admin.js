(function () {
  const SESSION_KEY = 'invitacion_xv_admin_key';
  const DEMO_STORAGE_KEY = 'invitacion_xv_respuestas_demo';

  const dbDot = document.getElementById('db-dot');
  const dbText = document.getElementById('db-text');
  const authSection = document.getElementById('auth-section');
  const authForm = document.getElementById('auth-form');
  const adminKeyInput = document.getElementById('admin-key-input');
  const authError = document.getElementById('auth-error');
  const openDemoBtn = document.getElementById('open-demo-btn');
  const dashboardSection = document.getElementById('dashboard-section');
  const logoutBtn = document.getElementById('logout-btn');
  const demoWarning = document.getElementById('demo-warning');

  const statTotal = document.getElementById('stat-total');
  const statYes = document.getElementById('stat-yes');
  const statNo = document.getElementById('stat-no');
  const statCompanions = document.getElementById('stat-companions');
  const statPeople = document.getElementById('stat-people');

  const searchInput = document.getElementById('search-input');
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
  const refreshBtn = document.getElementById('refresh-btn');
  const exportBtn = document.getElementById('export-excel-btn');
  const tableBody = document.getElementById('table-body');
  const emptyState = document.getElementById('empty-state');

  let adminKey = sessionStorage.getItem(SESSION_KEY) || '';
  let isDemoMode = false;
  let allRecords = [];
  let currentFilter = 'all';

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function calcularResumen(registros) {
    const asisten = registros.filter((r) => r.asistira);
    const noAsisten = registros.filter((r) => !r.asistira);
    const totalAcompanantes = asisten.reduce(
      (sum, r) => sum + (Number(r.cantidadAcompanantes) || 0),
      0
    );
    return {
      totalRegistros: registros.length,
      confirmados: asisten.length,
      noAsisten: noAsisten.length,
      totalAcompanantes,
      totalPersonas: asisten.length + totalAcompanantes,
    };
  }

  function updateStats(resumen) {
    statTotal.textContent = String(resumen.totalRegistros);
    statYes.textContent = String(resumen.confirmados);
    statNo.textContent = String(resumen.noAsisten);
    statCompanions.textContent = String(resumen.totalAcompanantes);
    statPeople.textContent = String(resumen.totalPersonas);
  }

  function formatDate(iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  }

  function renderTable() {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = allRecords.filter((r) => {
      if (currentFilter === 'yes' && !r.asistira) return false;
      if (currentFilter === 'no' && r.asistira) return false;
      if (!q) return true;
      const haystack = [
        r.nombreCompleto,
        r.nombresAcompanantes,
        r.whatsapp,
        r.mensaje,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (filtered.length === 0) {
      tableBody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    tableBody.innerHTML = filtered
      .map((r) => {
        const cant = r.asistira ? Number(r.cantidadAcompanantes) || 0 : 0;
        const total = r.asistira ? 1 + cant : 0;
        const digits = String(r.whatsapp || '').replace(/\D/g, '');
        const waHref = digits ? `https://wa.me/${digits}` : '#';
        const compDetail =
          r.asistira && cant > 0
            ? `<strong>${cant}</strong>${r.nombresAcompanantes ? `<div class="muted">${escapeHtml(r.nombresAcompanantes)}</div>` : ''}`
            : r.asistira
              ? '<span class="muted">0 (solo/a)</span>'
              : '<span class="muted">-</span>';

        return `
          <tr>
            <td><strong>${escapeHtml(r.nombreCompleto)}</strong></td>
            <td>
              <span class="pill ${r.asistira ? 'yes' : 'no'}">
                ${r.asistira ? 'Sí asistirá' : 'No asistirá'}
              </span>
            </td>
            <td>${compDetail}</td>
            <td><strong>${total}</strong></td>
            <td>
              ${
                digits
                  ? `<a class="wa-link" href="${waHref}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.whatsapp)}</a>`
                  : escapeHtml(r.whatsapp)
              }
            </td>
            <td>${r.mensaje ? escapeHtml(r.mensaje) : '<span class="muted">-</span>'}</td>
            <td class="muted">${escapeHtml(formatDate(r.createdAt))}</td>
            <td>
              <button type="button" class="btn btn-danger-ghost" data-delete-id="${escapeHtml(r._id)}">
                Eliminar
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  async function checkHealth() {
    const apiBase = window.getApiBaseUrl();
    if (apiBase === null) {
      dbDot.className = 'badge-dot offline';
      dbText.textContent = 'Sin backend configurado (modo demo)';
      openDemoBtn.classList.remove('hidden');
      return false;
    }

    try {
      const res = await fetch(`${apiBase}/api/health`);
      const data = await res.json();
      if (data.mongoConectado) {
        dbDot.className = 'badge-dot online';
        dbText.textContent = `MongoDB conectado (${data.baseDatos})`;
        openDemoBtn.classList.add('hidden');
        return true;
      }
      dbDot.className = 'badge-dot offline';
      dbText.textContent = 'Servidor activo · MongoDB desconectado';
      openDemoBtn.classList.remove('hidden');
      return false;
    } catch {
      dbDot.className = 'badge-dot offline';
      dbText.textContent = 'Servidor local apagado';
      openDemoBtn.classList.remove('hidden');
      return false;
    }
  }

  function showDashboard() {
    authSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    demoWarning.classList.toggle('hidden', !isDemoMode);
  }

  function showAuth(errorMsg = '') {
    authSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    if (errorMsg) {
      authError.textContent = errorMsg;
      authError.classList.remove('hidden');
    } else {
      authError.classList.add('hidden');
    }
  }

  function loadDemoData() {
    isDemoMode = true;
    try {
      allRecords = JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY) || '[]');
    } catch {
      allRecords = [];
    }
    updateStats(calcularResumen(allRecords));
    renderTable();
    showDashboard();
  }

  async function loadServerData(key) {
    const apiBase = window.getApiBaseUrl();
    if (apiBase === null) {
      loadDemoData();
      return;
    }

    const res = await fetch(`${apiBase}/api/confirmaciones`, {
      headers: { 'x-admin-key': key },
    });

    if (res.status === 401) {
      sessionStorage.removeItem(SESSION_KEY);
      adminKey = '';
      throw new Error('Clave incorrecta. Inténtalo nuevamente.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'No se pudieron cargar las confirmaciones.');
    }

    isDemoMode = false;
    adminKey = key;
    sessionStorage.setItem(SESSION_KEY, key);
    allRecords = data.registros || [];
    updateStats(data.resumen || calcularResumen(allRecords));
    renderTable();
    showDashboard();
  }

  async function handleDelete(id) {
    if (!window.confirm('¿Seguro que deseas eliminar este registro?')) return;

    if (isDemoMode) {
      allRecords = allRecords.filter((r) => r._id !== id);
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(allRecords));
      updateStats(calcularResumen(allRecords));
      renderTable();
      return;
    }

    try {
      const apiBase = window.getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/confirmaciones/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-key': adminKey },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error || 'No se pudo eliminar el registro.');
        return;
      }
      await loadServerData(adminKey);
    } catch {
      window.alert('Error de conexión al eliminar el registro.');
    }
  }

  function exportDemoCsv() {
    const headers = [
      'Nombre y Apellidos',
      '¿Asistirá?',
      'Cant. Acompañantes',
      'Total Personas',
      'Nombres Acompañantes',
      'WhatsApp',
      'Mensaje',
      'Fecha',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = allRecords.map((r) => {
      const cant = r.asistira ? Number(r.cantidadAcompanantes) || 0 : 0;
      const total = r.asistira ? 1 + cant : 0;
      return [
        r.nombreCompleto,
        r.asistira ? 'Sí asistirá' : 'No asistirá',
        cant,
        total,
        r.nombresAcompanantes || '',
        r.whatsapp,
        r.mensaje || '',
        formatDate(r.createdAt),
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `confirmaciones-xv-demo-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleExportExcel() {
    if (isDemoMode) {
      exportDemoCsv();
      return;
    }

    const originalText = exportBtn.innerHTML;
    exportBtn.disabled = true;
    exportBtn.textContent = 'Generando Excel...';

    try {
      const apiBase = window.getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/exportar-excel`, {
        headers: { 'x-admin-key': adminKey },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error || 'No se pudo exportar el Excel.');
        return;
      }
      const blob = await res.blob();
      const fecha = new Date().toISOString().slice(0, 10);
      triggerDownload(blob, `confirmaciones-xv-${fecha}.xlsx`);
    } catch {
      window.alert('Error de conexión al generar el Excel.');
    } finally {
      exportBtn.disabled = false;
      exportBtn.innerHTML = originalText;
    }
  }

  // Eventos
  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authError.classList.add('hidden');
    const key = adminKeyInput.value.trim();
    if (!key) return;
    try {
      await loadServerData(key);
    } catch (err) {
      showAuth(err.message);
    }
  });

  openDemoBtn.addEventListener('click', loadDemoData);

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    adminKey = '';
    isDemoMode = false;
    adminKeyInput.value = '';
    showAuth();
  });

  refreshBtn.addEventListener('click', async () => {
    await checkHealth();
    if (isDemoMode) {
      loadDemoData();
      return;
    }
    try {
      await loadServerData(adminKey);
    } catch (err) {
      showAuth(err.message);
    }
  });

  exportBtn.addEventListener('click', handleExportExcel);
  searchInput.addEventListener('input', renderTable);

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderTable();
    });
  });

  tableBody.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-id]');
    if (!delBtn) return;
    handleDelete(delBtn.dataset.deleteId);
  });

  // Inicio
  (async () => {
    const healthy = await checkHealth();
    if (healthy && adminKey) {
      try {
        await loadServerData(adminKey);
      } catch {
        showAuth();
      }
    }
  })();
})();
