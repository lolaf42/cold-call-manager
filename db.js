const Database = require('better-sqlite3')
const path = require('path')
const { app } = require('electron')

let db

function init() {
  const dbPath = path.join(app.getPath('userData'), 'cold-calls.db')
  db = new Database(dbPath)

  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      industry TEXT DEFAULT '',
      region TEXT DEFAULT '',
      status TEXT DEFAULT 'not_contacted',
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      external_id TEXT,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      duration_seconds INTEGER,
      status TEXT DEFAULT 'initiated',
      transcript TEXT DEFAULT '',
      outcome TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      FOREIGN KEY (company_id) REFERENCES companies(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `)

  const seedSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  seedSetting.run('provider', 'mock')
  seedSetting.run('api_key', '')
  seedSetting.run('script', 'Guten Tag, hier [Firmenname]. Wir vermitteln qualifizierte Facharbeiter aus Osteuropa in Zeitarbeit und Arbeitnehmerüberlassung. Haben Sie aktuell Bedarf an Produktionsmitarbeitern, Monteuren oder Elektrikern?')
}

function getCompanies() {
  return db.prepare('SELECT * FROM companies ORDER BY created_at DESC').all()
}

function getCompanyById(id) {
  return db.prepare('SELECT * FROM companies WHERE id = ?').get(id)
}

function createCompany(data) {
  return db.prepare(`
    INSERT INTO companies (name, phone, industry, region, notes)
    VALUES (@name, @phone, @industry, @region, @notes)
  `).run({
    name: data.name || '',
    phone: data.phone || '',
    industry: data.industry || '',
    region: data.region || '',
    notes: data.notes || ''
  }).lastInsertRowid
}

function updateCompany(id, data) {
  const fields = Object.keys(data).map(k => `${k} = @${k}`).join(', ')
  db.prepare(`UPDATE companies SET ${fields} WHERE id = @id`).run({ ...data, id })
}

function deleteCompany(id) {
  db.prepare('DELETE FROM calls WHERE company_id = ?').run(id)
  db.prepare('DELETE FROM companies WHERE id = ?').run(id)
}

function getCalls() {
  return db.prepare(`
    SELECT c.*, co.name AS company_name
    FROM calls c
    LEFT JOIN companies co ON c.company_id = co.id
    ORDER BY c.started_at DESC
  `).all()
}

function createCall(data) {
  return db.prepare(`
    INSERT INTO calls (company_id, status) VALUES (@company_id, @status)
  `).run(data).lastInsertRowid
}

function updateCall(id, data) {
  const fields = Object.keys(data).map(k => `${k} = @${k}`).join(', ')
  db.prepare(`UPDATE calls SET ${fields} WHERE id = @id`).run({ ...data, id })
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all()
  return Object.fromEntries(rows.map(r => [r.key, r.value]))
}

function saveSettings(settings) {
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
  for (const [key, value] of Object.entries(settings)) {
    stmt.run(key, value)
  }
}

module.exports = {
  init,
  getCompanies, getCompanyById, createCompany, updateCompany, deleteCompany,
  getCalls, createCall, updateCall,
  getSettings, saveSettings
}
