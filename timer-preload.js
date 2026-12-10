const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tmr', { onTick: cb => ipcRenderer.on('tick', (_, d) => cb(d)), adjust: d => ipcRenderer.send('timer-adjust', d) });
