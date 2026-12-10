const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  init: () => ipcRenderer.invoke('init'),
  onState: cb => ipcRenderer.on('state', (_, s) => cb(s)),
  onPool: cb => ipcRenderer.on('pool', (_, p) => cb(p)),
  onFr: cb => ipcRenderer.on('fr', (_, d) => cb(d)),
  onIcons: cb => ipcRenderer.on('icons', (_, i) => cb(i)),
  interactive: on => ipcRenderer.send('interactive', on),
  open: u => ipcRenderer.send('open', u),
  clicked: () => ipcRenderer.send('clicked'),
  keep: v => ipcRenderer.send('keep', v),
  autohide: v => ipcRenderer.send('autohide', v),
  updCheck: () => ipcRenderer.send('update-check'),
  updRun: () => ipcRenderer.send('update-run'),
  onUpdate: cb => ipcRenderer.on('update', (_, u) => cb(u)),
  onCmd: cb => ipcRenderer.on('cmd', (_, c) => cb(c)),
  focusable: on => ipcRenderer.send('focusable', on),
  quit: () => ipcRenderer.send('quit'),
});
