// Renderer process script
document.addEventListener('DOMContentLoaded', () => {
  // Recording controls
  const recordBtn = document.getElementById('record-btn');
  const stopRecordingBtn = document.getElementById('stop-recording-btn');
  
  // Replication controls
  const replicateBtn = document.getElementById('replicate-btn');
  const stopReplicationBtn = document.getElementById('stop-replication-btn');
  const speedInput = document.getElementById('speed-input');
  const loopsInput = document.getElementById('loops-input');
  
  // Logs
  const logsTextarea = document.getElementById('logs-textarea');

  let isRecording = false;
  let isReplicating = false;

  // Helper function to add log
  function addLog(message) {
    const timestamp = new Date().toLocaleTimeString();
    logsTextarea.value += `[${timestamp}] ${message}\n`;
    logsTextarea.scrollTop = logsTextarea.scrollHeight;
  }

  // Initialize logs
  addLog('Application ready');

  // Listen for Python logs from main process
  window.electronAPI.onPythonLog((message) => {
    addLog(message.trim());
  });

  // Listen for process stop events
  window.electronAPI.onRecordingStopped((data) => {
    isRecording = false;
    recordBtn.disabled = false;
    stopRecordingBtn.disabled = true;
    
    // Only enable replicate button if recording was successful
    if (data && data.success) {
      replicateBtn.disabled = false;
      addLog('Recording stopped and saved successfully');
    } else {
      replicateBtn.disabled = true;
      addLog('Recording stopped but no valid recording was saved');
    }
  });

  window.electronAPI.onReplicationStopped(() => {
    isReplicating = false;
    replicateBtn.disabled = false;
    stopReplicationBtn.disabled = true;
    addLog('Replication stopped');
  });

  // Recording button handlers
  recordBtn.addEventListener('click', async () => {
    if (isRecording) return;
    
    try {
      const result = await window.electronAPI.startRecording();
      if (result.success) {
        isRecording = true;
        recordBtn.disabled = true;
        stopRecordingBtn.disabled = false;
        addLog('Recording started');
      } else {
        addLog(`Error starting recording: ${result.error}`);
      }
    } catch (error) {
      addLog(`Error: ${error.message}`);
    }
  });

  stopRecordingBtn.addEventListener('click', async () => {
    if (!isRecording) return;
    
    try {
      const result = await window.electronAPI.stopRecording();
      if (result.success) {
        addLog('Stop signal sent to recorder');
      } else {
        addLog(`Error stopping recording: ${result.error}`);
      }
    } catch (error) {
      addLog(`Error: ${error.message}`);
    }
  });

  // Replication button handlers
  replicateBtn.addEventListener('click', async () => {
    if (isReplicating) return;
    
    const speed = parseFloat(speedInput.value) || 1.0;
    const loops = parseInt(loopsInput.value) || 0;
    
    if (speed <= 0) {
      addLog('Error: Speed must be greater than 0');
      return;
    }
    
    if (loops < 0) {
      addLog('Error: Loops must be 0 or greater');
      return;
    }
    
    try {
      const result = await window.electronAPI.startReplication(speed, loops);
      if (result.success) {
        isReplicating = true;
        replicateBtn.disabled = true;
        stopReplicationBtn.disabled = false;
        addLog(`Replication started (speed: ${speed}, loops: ${loops === 0 ? 'infinite' : loops})`);
      } else {
        addLog(`Error starting replication: ${result.error}`);
        if (result.details) {
          addLog(`Details: ${result.details}`);
        }
      }
    } catch (error) {
      addLog(`Error: ${error.message}`);
    }
  });

  stopReplicationBtn.addEventListener('click', async () => {
    if (!isReplicating) return;
    
    try {
      const result = await window.electronAPI.stopReplication();
      if (result.success) {
        addLog('Stop signal sent to player');
      } else {
        addLog(`Error stopping replication: ${result.error}`);
      }
    } catch (error) {
      addLog(`Error: ${error.message}`);
    }
  });

  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    window.electronAPI.removeAllListeners('python-log');
    window.electronAPI.removeAllListeners('recording-stopped');
    window.electronAPI.removeAllListeners('replication-stopped');
  });
});
