const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the APIs in a safe way
contextBridge.exposeInMainWorld('electronAPI', {
  // Recording controls
  startRecording: () => ipcRenderer.invoke('start-recording'),
  stopRecording: () => ipcRenderer.invoke('stop-recording'),
  
  // Replication controls
  startReplication: (speed, loops) => ipcRenderer.invoke('start-replication', speed, loops),
  stopReplication: () => ipcRenderer.invoke('stop-replication'),
  
  // Listen for events
  onRecordingStopped: (callback) => {
    ipcRenderer.on('recording-stopped', (event, data) => callback(data));
  },
  onReplicationStopped: (callback) => {
    ipcRenderer.on('replication-stopped', callback);
  },
  onPythonLog: (callback) => {
    ipcRenderer.on('python-log', (event, message) => callback(message));
  },
  
  // Remove listeners
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  }
});
