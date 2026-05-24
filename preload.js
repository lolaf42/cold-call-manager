const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getCompanies: () => ipcRenderer.invoke('companies:getAll'),
  createCompany: (data) => ipcRenderer.invoke('companies:create', data),
  updateCompany: (id, data) => ipcRenderer.invoke('companies:update', id, data),
  deleteCompany: (id) => ipcRenderer.invoke('companies:delete', id),
  importCSV: (csvText) => ipcRenderer.invoke('companies:importCSV', csvText),

  getCalls: () => ipcRenderer.invoke('calls:getAll'),
  initiateCall: (companyId) => ipcRenderer.invoke('calls:initiate', companyId),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  onCallUpdate: (callback) => {
    ipcRenderer.removeAllListeners('call:update')
    ipcRenderer.on('call:update', (_, data) => callback(data))
  }
})
