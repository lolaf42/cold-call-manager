const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const db = require('./db')

// Ubuntu 24.04 restricts user namespaces; disable sandbox so Electron starts
app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('password-store', 'basic')

let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    title: 'Cold Call Manager'
  })
  mainWindow.loadFile('index.html')
}

app.whenReady().then(() => {
  db.init()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// --- Companies ---

ipcMain.handle('companies:getAll', () => db.getCompanies())
ipcMain.handle('companies:create', (_, data) => db.createCompany(data))
ipcMain.handle('companies:update', (_, id, data) => db.updateCompany(id, data))
ipcMain.handle('companies:delete', (_, id) => db.deleteCompany(id))

ipcMain.handle('companies:importCSV', (_, csvText) => {
  const lines = csvText.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2) return { imported: 0, error: 'Keine Daten gefunden' }

  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim())
  let imported = 0

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i])
    const row = {}
    headers.forEach((h, idx) => { row[h] = (values[idx] || '').trim() })

    const name = row.name || row.firma || row.firmenname || row.company || ''
    const phone = row.phone || row.telefon || row.tel || row.nummer || ''
    if (!name || !phone) continue

    db.createCompany({
      name,
      phone,
      industry: row.industry || row.branche || '',
      region: row.region || row.ort || row.stadt || '',
      notes: row.notes || row.notizen || row.bemerkung || ''
    })
    imported++
  }
  return { imported }
})

// --- Calls ---

ipcMain.handle('calls:getAll', () => db.getCalls())

ipcMain.handle('calls:initiate', async (_, companyId) => {
  const company = db.getCompanyById(companyId)
  if (!company) return { success: false, error: 'Firma nicht gefunden' }

  const settings = db.getSettings()
  const provider = settings.provider === 'famulor'
    ? require('./api/famulor-adapter')
    : require('./api/mock-adapter')

  const dbCallId = db.createCall({ company_id: companyId, status: 'initiated' })
  notify('call:update', { id: dbCallId, company_id: companyId, status: 'initiated' })

  try {
    const script = (settings.script || '').replace('[Firmenname]', company.name)
    const { callId } = await provider.initiateCall(company.phone, script, settings.api_key)

    db.updateCall(dbCallId, { status: 'connected', external_id: callId })
    notify('call:update', { id: dbCallId, company_id: companyId, status: 'connected' })

    const callDuration = 5000 + Math.random() * 8000
    setTimeout(async () => {
      try {
        const { transcript, outcome } = await provider.getTranscript(callId, settings.api_key)
        const durationSecs = Math.round(callDuration / 1000) + Math.floor(Math.random() * 60) + 20

        db.updateCall(dbCallId, { status: 'completed', transcript, outcome, duration_seconds: durationSecs })

        if (company.status === 'not_contacted') {
          db.updateCompany(companyId, { status: 'in_progress' })
        }

        notify('call:update', { id: dbCallId, company_id: companyId, status: 'completed' })
      } catch {
        db.updateCall(dbCallId, { status: 'failed' })
        notify('call:update', { id: dbCallId, company_id: companyId, status: 'failed' })
      }
    }, callDuration)

    return { success: true, callId: dbCallId }
  } catch (err) {
    db.updateCall(dbCallId, { status: 'failed' })
    notify('call:update', { id: dbCallId, company_id: companyId, status: 'failed' })
    return { success: false, error: err.message }
  }
})

// --- Settings ---

ipcMain.handle('settings:get', () => db.getSettings())
ipcMain.handle('settings:save', (_, settings) => { db.saveSettings(settings); return { success: true } })

// --- Helpers ---

function notify(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data)
  }
}

function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (const char of line) {
    if (char === '"') { inQuotes = !inQuotes }
    else if (char === ',' && !inQuotes) { result.push(current); current = '' }
    else { current += char }
  }
  result.push(current)
  return result
}
