'use strict'

let companies = []
let calls = []
let settings = {}
const activeCallIds = new Set()
let toastTimer = null

// ── Init ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  setupTabs()
  setupCompanyModal()
  setupTranscriptModal()
  setupSettingsForm()
  setupCSVImport()
  setupSearch()

  window.electronAPI.onCallUpdate(handleCallUpdate)

  await Promise.all([loadCompanies(), loadCalls(), loadSettings()])
})

// ── Tabs ─────────────────────────────────────────────

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'))
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'))
      btn.classList.add('active')
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active')
    })
  })
}

// ── Data loaders ─────────────────────────────────────

async function loadCompanies() {
  companies = await window.electronAPI.getCompanies()
  renderCompanies()
  renderStats()
}

async function loadCalls() {
  calls = await window.electronAPI.getCalls()
  renderCalls()
}

async function loadSettings() {
  settings = await window.electronAPI.getSettings()
  populateSettingsForm()
}

// ── Companies table ──────────────────────────────────

function renderCompanies() {
  const tbody = document.getElementById('companies-tbody')
  const q = document.getElementById('search-companies').value.toLowerCase()

  const list = q
    ? companies.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.industry || '').toLowerCase().includes(q) ||
        (c.region || '').toLowerCase().includes(q)
      )
    : companies

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${
      q ? 'Keine Firmen für diese Suche gefunden.' : 'Noch keine Firmen. Klicke "+ Neue Firma".'
    }</td></tr>`
    return
  }

  tbody.innerHTML = list.map(c => {
    const calling = activeCallIds.has(c.id)
    return `
      <tr${calling ? ' class="calling-row"' : ''}>
        <td>
          <div class="cell-name">
            <span class="name-text">${esc(c.name)}</span>
            ${c.notes ? `<span class="notes-icon" title="${esc(c.notes)}">📝</span>` : ''}
          </div>
        </td>
        <td class="cell-phone">${esc(c.phone)}</td>
        <td>${esc(c.industry || '—')}</td>
        <td>${esc(c.region || '—')}</td>
        <td>${companyStatusBadge(c.status)}</td>
        <td class="cell-actions">
          <button class="btn-call${calling ? ' calling' : ''}"
                  onclick="startCall(${c.id})"
                  ${calling ? 'disabled' : ''}>
            ${calling ? '⟳ Läuft…' : '📞 Anrufen'}
          </button>
          <button class="btn-icon" onclick="openEditModal(${c.id})" title="Bearbeiten">✏️</button>
          <button class="btn-icon btn-delete" onclick="removeCompany(${c.id})" title="Löschen">🗑️</button>
        </td>
      </tr>`
  }).join('')
}

function renderStats() {
  document.getElementById('stat-total').textContent = companies.length
  document.getElementById('stat-not-contacted').textContent = companies.filter(c => c.status === 'not_contacted').length
  document.getElementById('stat-in-progress').textContent = companies.filter(c => c.status === 'in_progress').length
  document.getElementById('stat-interested').textContent = companies.filter(c => c.status === 'interested').length
}

// ── Calls table ───────────────────────────────────────

function renderCalls() {
  const tbody = document.getElementById('calls-tbody')

  if (!calls.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Noch keine Anrufe vorhanden.</td></tr>'
    return
  }

  tbody.innerHTML = calls.map(c => `
    <tr>
      <td>${formatDate(c.started_at)}</td>
      <td>${esc(c.company_name || '—')}</td>
      <td>${c.duration_seconds ? formatDuration(c.duration_seconds) : '—'}</td>
      <td>${callStatusBadge(c.status)}</td>
      <td>${outcomeBadge(c.outcome)}</td>
      <td>${c.transcript
        ? `<button class="btn-link" onclick="showTranscript(${c.id})">Anzeigen</button>`
        : '—'
      }</td>
    </tr>`
  ).join('')
}

// ── Call initiation ───────────────────────────────────

async function startCall(companyId) {
  activeCallIds.add(companyId)
  renderCompanies()

  const result = await window.electronAPI.initiateCall(companyId)

  if (!result.success) {
    activeCallIds.delete(companyId)
    renderCompanies()
    showToast('Anruf fehlgeschlagen: ' + result.error, 'error')
    return
  }

  showToast('Anruf gestartet…', 'info')
  await loadCalls()
}

function handleCallUpdate(update) {
  if (update.status === 'completed' || update.status === 'failed') {
    if (update.company_id != null) activeCallIds.delete(update.company_id)
    loadCalls()
    loadCompanies()
    showToast(
      update.status === 'completed' ? 'Anruf abgeschlossen ✓' : 'Anruf fehlgeschlagen',
      update.status === 'completed' ? 'success' : 'error'
    )
  }
}

// ── Company modal ─────────────────────────────────────

function setupCompanyModal() {
  document.getElementById('btn-add-company').addEventListener('click', () => openModal())
  document.getElementById('btn-close-company').addEventListener('click', closeModal)
  document.getElementById('btn-cancel-company').addEventListener('click', closeModal)
  document.getElementById('modal-backdrop').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-backdrop')) closeModal()
  })
  document.getElementById('company-form').addEventListener('submit', saveCompany)
}

function openModal(company = null) {
  const form = document.getElementById('company-form')
  document.getElementById('modal-company-title').textContent = company ? 'Firma bearbeiten' : 'Neue Firma'
  form.reset()
  form.name.value = company?.name || ''
  form.phone.value = company?.phone || ''
  form.industry.value = company?.industry || ''
  form.region.value = company?.region || ''
  form.notes.value = company?.notes || ''
  form.id.value = company?.id || ''

  document.getElementById('modal-transcript').classList.add('hidden')
  document.getElementById('modal-company').classList.remove('hidden')
  document.getElementById('modal-backdrop').classList.remove('hidden')
  form.name.focus()
}

function openEditModal(id) {
  const company = companies.find(c => c.id === id)
  if (company) openModal(company)
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden')
  document.getElementById('modal-company').classList.add('hidden')
}

async function saveCompany(e) {
  e.preventDefault()
  const form = e.target
  const data = {
    name: form.name.value.trim(),
    phone: form.phone.value.trim(),
    industry: form.industry.value.trim(),
    region: form.region.value.trim(),
    notes: form.notes.value.trim()
  }
  const id = parseInt(form.id.value)

  if (id) {
    await window.electronAPI.updateCompany(id, data)
    showToast('Firma aktualisiert', 'success')
  } else {
    await window.electronAPI.createCompany(data)
    showToast('Firma hinzugefügt', 'success')
  }

  closeModal()
  await loadCompanies()
}

async function removeCompany(id) {
  const company = companies.find(c => c.id === id)
  if (!company) return
  if (!confirm(`"${company.name}" wirklich löschen?\nAlle Anrufe dieser Firma werden ebenfalls gelöscht.`)) return
  await window.electronAPI.deleteCompany(id)
  showToast('Firma gelöscht', 'info')
  await loadCompanies()
  await loadCalls()
}

// ── Transcript modal ──────────────────────────────────

function setupTranscriptModal() {
  document.getElementById('btn-close-transcript').addEventListener('click', () => {
    document.getElementById('modal-transcript').classList.add('hidden')
    document.getElementById('modal-backdrop').classList.add('hidden')
  })
}

function showTranscript(callId) {
  const call = calls.find(c => c.id === callId)
  if (!call) return

  const content = document.getElementById('transcript-content')
  if (call.transcript) {
    content.innerHTML = call.transcript
      .split('\n')
      .filter(l => l.trim())
      .map(line => {
        const isAI = line.startsWith('KI:')
        return `<div class="transcript-line ${isAI ? 'ai' : 'contact'}">${esc(line)}</div>`
      })
      .join('')
  } else {
    content.innerHTML = '<p class="empty-state">Kein Transkript verfügbar.</p>'
  }

  document.getElementById('modal-company').classList.add('hidden')
  document.getElementById('modal-transcript').classList.remove('hidden')
  document.getElementById('modal-backdrop').classList.remove('hidden')
}

// ── Settings ──────────────────────────────────────────

function setupSettingsForm() {
  document.getElementById('provider-select').addEventListener('change', toggleApiKeyVisibility)
  document.getElementById('settings-form').addEventListener('submit', async e => {
    e.preventDefault()
    const form = e.target
    const updated = {
      provider: form.provider.value,
      api_key: form.api_key.value,
      script: form.script.value
    }
    await window.electronAPI.saveSettings(updated)
    settings = { ...settings, ...updated }
    showToast('Einstellungen gespeichert', 'success')
  })
}

function populateSettingsForm() {
  const form = document.getElementById('settings-form')
  form.provider.value = settings.provider || 'mock'
  form.api_key.value = settings.api_key || ''
  form.script.value = settings.script || ''
  toggleApiKeyVisibility()
}

function toggleApiKeyVisibility() {
  const isMock = document.getElementById('provider-select').value === 'mock'
  document.getElementById('apikey-group').style.display = isMock ? 'none' : 'block'
}

// ── CSV Import ────────────────────────────────────────

function setupCSVImport() {
  document.getElementById('btn-import-csv').addEventListener('click', () => {
    document.getElementById('csv-file-input').click()
  })
  document.getElementById('csv-file-input').addEventListener('change', async e => {
    const file = e.target.files[0]
    if (!file) return
    const text = await file.text()
    const result = await window.electronAPI.importCSV(text)
    if (result.error) {
      showToast('Import fehlgeschlagen: ' + result.error, 'error')
    } else {
      showToast(`${result.imported} Firma(en) importiert`, 'success')
      await loadCompanies()
    }
    e.target.value = ''
  })
}

// ── Search ────────────────────────────────────────────

function setupSearch() {
  document.getElementById('search-companies').addEventListener('input', renderCompanies)
}

// ── Badges ────────────────────────────────────────────

function companyStatusBadge(status) {
  const map = {
    not_contacted: ['badge-gray',   'Nicht kontaktiert'],
    in_progress:   ['badge-blue',   'In Bearbeitung'],
    interested:    ['badge-green',  'Interessiert'],
    not_interested:['badge-red',    'Kein Interesse'],
    completed:     ['badge-purple', 'Abgeschlossen'],
  }
  const [cls, label] = map[status] || ['badge-gray', status]
  return `<span class="badge ${cls}">${label}</span>`
}

function callStatusBadge(status) {
  const map = {
    initiated: ['badge-yellow',              'Gestartet'],
    connected: ['badge-blue badge-pulse',    'Verbunden'],
    completed: ['badge-green',               'Abgeschlossen'],
    failed:    ['badge-red',                 'Fehlgeschlagen'],
    no_answer: ['badge-gray',                'Keine Antwort'],
  }
  const [cls, label] = map[status] || ['badge-gray', status]
  return `<span class="badge ${cls}">${label}</span>`
}

function outcomeBadge(outcome) {
  if (!outcome) return '—'
  const map = {
    interested:     ['badge-green',  'Interessiert'],
    not_interested: ['badge-red',    'Kein Interesse'],
    callback:       ['badge-blue',   'Rückruf'],
    completed:      ['badge-gray',   'Abgeschlossen'],
  }
  const [cls, label] = map[outcome] || ['badge-gray', outcome]
  return `<span class="badge ${cls}">${label}</span>`
}

// ── Helpers ───────────────────────────────────────────

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(secs) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${String(s).padStart(2, '0')} min`
}

function esc(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function showToast(msg, type = 'info') {
  const el = document.getElementById('toast')
  el.textContent = msg
  el.className = `toast-${type}`
  el.classList.remove('hidden')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200)
}
