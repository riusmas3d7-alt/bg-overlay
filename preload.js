const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  init: () => ipcRenderer.invoke('init'),
  onState: cb => ipcRenderer.on('state', (_, s) => cb(s)),
  onPool: cb => ipcRenderer.on('pool', (_, p) => cb(p)),
  onIcons: cb => ipcRenderer.on('icons', (_, i) => cb(i)),
  interactive: on => ipcRenderer.send('interactive', on),
  open: u => ipcRenderer.send('open', u),
  clicked: () => ipcRenderer.send('clicked'),
  keep: v => ipcRenderer.send('keep', v),
  autohide: v => ipcRenderer.send('autohide', v),
  onCmd: cb => ipcRenderer.on('cmd', (_, c) => cb(c)),
  quit: () => ipcRenderer.send('quit'),
});
