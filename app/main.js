const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow = null;
let recorderProcess = null;
let playerProcess = null;

// Get Python directory - works in both dev and production
function getPythonDir() {
  // In production, Python scripts are in extraResources
  // In development, they're in ../python
  if (app.isPackaged) {
    // Production: use process.resourcesPath (extraResources location)
    return path.join(process.resourcesPath, 'python');
  } else {
    // Development: use relative path
    return path.join(__dirname, '..', 'python');
  }
}

// Get recordings directory - use app userData in production
function getRecordingsDir() {
  if (app.isPackaged) {
    // Production: use app userData directory
    try {
      return path.join(app.getPath('userData'), 'recordings');
    } catch (e) {
      // Fallback if app not ready yet
      return path.join(process.env.HOME || process.env.USERPROFILE || __dirname, 'recordings');
    }
  } else {
    // Development: use relative path
    return path.join(__dirname, '..', 'recordings');
  }
}

// Lazy getters for paths (called when needed)
function getPythonDirPath() {
  return getPythonDir();
}

function getRecordingsDirPath() {
  return getRecordingsDir();
}

function getStopFlagPath() {
  return path.join(getRecordingsDirPath(), 'stop.flag');
}

// Get executable path - prefer bundled executables, fall back to Python scripts
function getRecorderExecutable() {
  const pythonDirPath = getPythonDirPath();
  
  // Check for bundled executable first (production)
  if (process.platform === 'win32') {
    const exePath = path.join(pythonDirPath, 'recorder.exe');
    if (fs.existsSync(exePath)) {
      return { type: 'executable', path: exePath };
    }
  } else {
    const exePath = path.join(pythonDirPath, 'recorder');
    if (fs.existsSync(exePath)) {
      return { type: 'executable', path: exePath };
    }
  }
  
  // Fall back to Python script (development)
  const scriptPath = path.join(pythonDirPath, 'recorder.py');
  if (fs.existsSync(scriptPath)) {
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    return { type: 'script', command: pythonCmd, path: scriptPath };
  }
  
  return null;
}

function getPlayerExecutable() {
  const pythonDirPath = getPythonDirPath();
  
  // Check for bundled executable first (production)
  if (process.platform === 'win32') {
    const exePath = path.join(pythonDirPath, 'player.exe');
    if (fs.existsSync(exePath)) {
      return { type: 'executable', path: exePath };
    }
  } else {
    const exePath = path.join(pythonDirPath, 'player');
    if (fs.existsSync(exePath)) {
      return { type: 'executable', path: exePath };
    }
  }
  
  // Fall back to Python script (development)
  const scriptPath = path.join(pythonDirPath, 'player.py');
  if (fs.existsSync(scriptPath)) {
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    return { type: 'script', command: pythonCmd, path: scriptPath };
  }
  
  return null;
}

// Cross-platform signal for stopping processes
function getStopSignal() {
  // Windows doesn't support SIGINT the same way, use 'SIGTERM' or just kill()
  if (process.platform === 'win32') {
    return 'SIGTERM';
  }
  return 'SIGINT';
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function sendLog(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('python-log', message);
  }
}

function ensureRecordingsDir() {
  const dir = getRecordingsDirPath();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Check if we're using executables (no dependency check needed) or Python scripts
async function checkPythonDependencies() {
  // If using executables, no need to check dependencies
  const recorder = getRecorderExecutable();
  if (recorder && recorder.type === 'executable') {
    sendLog('[DEPS CHECK] Using bundled executables - no dependency check needed');
    return { success: true };
  }
  
  // Only check dependencies if using Python scripts (development mode)
  return new Promise((resolve) => {
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    
    const checkCode = `
import sys
missing = []
try:
    import pynput
except ImportError:
    missing.append("pynput")
try:
    import pyautogui
except ImportError:
    missing.append("pyautogui")
if missing:
    print(f"Missing: {', '.join(missing)}", file=sys.stderr)
    sys.exit(1)
else:
    print("OK")
    sys.exit(0)
`;
    
    const checkProcess = spawn(pythonCmd, ['-c', checkCode], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    let stdout = '';
    let stderr = '';
    
    checkProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    checkProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    checkProcess.on('close', (code) => {
      if (code === 0) {
        sendLog(`[DEPS CHECK] Python: ${pythonCmd}, Dependencies OK`);
        resolve({ success: true });
      } else {
        sendLog(`[DEPS CHECK] Python: ${pythonCmd}, Missing dependencies`);
        sendLog(`[DEPS CHECK] Error: ${stderr}`);
        resolve({ 
          success: false, 
          error: stderr || 'Python dependencies are missing',
          details: `Python command: ${pythonCmd}\n${stdout}${stderr}`
        });
      }
    });
    
    checkProcess.on('error', (error) => {
      sendLog(`[DEPS CHECK] Failed to run Python: ${error.message}`);
      resolve({ 
        success: false, 
        error: `Python not found: ${error.message}. Please ensure Python 3.7+ is installed.`,
        details: `Tried to run: ${pythonCmd}`
      });
    });
  });
}

// IPC Handlers
ipcMain.handle('start-recording', async () => {
  if (recorderProcess) {
    sendLog('Error: Recording already in progress');
    return { success: false, error: 'Recording already in progress' };
  }

  try {
    // Check dependencies (warning only, don't block)
    const depsCheck = await checkPythonDependencies();
    if (!depsCheck.success) {
      sendLog('[RECORDER WARNING] Dependency check failed, but continuing anyway...');
      sendLog(`[RECORDER WARNING] ${depsCheck.error}`);
      sendLog('[RECORDER WARNING] If recording fails, install: pip3 install pynput pyautogui');
      // Don't return error - let the script try to run and Python will give better error
    }
    
    ensureRecordingsDir();
    const recordingsDirPath = getRecordingsDirPath();
    
    // Get recorder executable or script
    const recorder = getRecorderExecutable();
    if (!recorder) {
      sendLog('[RECORDER ERROR] Recorder executable or script not found');
      return { success: false, error: 'Recorder not found. Please rebuild the app.' };
    }
    
    if (recorder.type === 'executable') {
      sendLog(`[RECORDER] Using bundled executable: ${recorder.path}`);
      recorderProcess = spawn(recorder.path, [], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          REPLICATOR_RECORDINGS_DIR: recordingsDirPath
        }
      });
    } else {
      // Development mode - using Python script
      sendLog(`[RECORDER] Using Python script: ${recorder.path}`);
      sendLog(`[RECORDER] Python command: ${recorder.command}`);
      const pythonDirPath = getPythonDirPath();
      recorderProcess = spawn(recorder.command, [recorder.path], {
        cwd: pythonDirPath,
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: process.platform === 'win32',
        env: {
          ...process.env,
          REPLICATOR_RECORDINGS_DIR: recordingsDirPath
        }
      });
    }

    recorderProcess.stdout.on('data', (data) => {
      sendLog(`[RECORDER] ${data.toString()}`);
    });

    recorderProcess.stderr.on('data', (data) => {
      sendLog(`[RECORDER ERROR] ${data.toString()}`);
    });

    recorderProcess.on('close', (code) => {
      sendLog(`[RECORDER] Process exited with code ${code}`);
      recorderProcess = null;
      
      // Check if recording file was created and has content
      const recordingsDirPath = getRecordingsDirPath();
      const recordingFile = path.join(recordingsDirPath, 'latest.json');
      let hasValidRecording = false;
      
      try {
        if (fs.existsSync(recordingFile)) {
          const content = fs.readFileSync(recordingFile, 'utf-8');
          const events = JSON.parse(content);
          if (Array.isArray(events) && events.length > 0) {
            hasValidRecording = true;
            sendLog(`[RECORDER] Recording saved with ${events.length} events`);
          } else {
            sendLog(`[RECORDER] Recording file is empty`);
          }
        } else {
          sendLog(`[RECORDER] Recording file not found at ${recordingFile}`);
        }
      } catch (e) {
        sendLog(`[RECORDER] Error checking recording file: ${e.message}`);
      }
      
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('recording-stopped', { success: hasValidRecording });
      }
    });

    recorderProcess.on('error', (error) => {
      sendLog(`[RECORDER ERROR] ${error.message}`);
      recorderProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('recording-stopped');
      }
    });

    sendLog('[RECORDER] Started recording');
    return { success: true };
  } catch (error) {
    sendLog(`[RECORDER ERROR] ${error.message}`);
    recorderProcess = null;
    return { success: false, error: error.message };
  }
});

ipcMain.handle('stop-recording', async () => {
  if (!recorderProcess) {
    sendLog('[RECORDER] No process to stop');
    return { success: false, error: 'No recording in progress' };
  }

  try {
    // Create stop flag file (recorder checks this periodically)
    ensureRecordingsDir();
    const stopFlag = getStopFlagPath();
    try {
      fs.writeFileSync(stopFlag, '');
      sendLog(`[RECORDER] Stop flag created at: ${stopFlag}`);
    } catch (e) {
      sendLog(`[RECORDER] Could not create stop flag: ${e.message}`);
    }
    
    // Also try to send "stop" via stdin (backup method)
    if (recorderProcess.stdin && !recorderProcess.stdin.destroyed) {
      try {
        recorderProcess.stdin.write('stop\n');
        sendLog('[RECORDER] Sent stop command via stdin');
      } catch (e) {
        sendLog(`[RECORDER] Could not write to stdin: ${e.message}`);
      }
    }
    
    // Check if recording file exists and wait for it to appear
    const recordingsDirPath = getRecordingsDirPath();
    const recordingFile = path.join(recordingsDirPath, 'latest.json');
    
    // Wait up to 3 seconds for the file to appear (with synchronous save, should be fast)
    const checkFile = async () => {
      for (let i = 0; i < 30; i++) {
        if (fs.existsSync(recordingFile)) {
          try {
            const content = fs.readFileSync(recordingFile, 'utf-8');
            const events = JSON.parse(content);
            if (Array.isArray(events) && events.length > 0) {
              sendLog(`[RECORDER] Recording file found with ${events.length} events`);
              return true;
            }
          } catch (e) {
            // File exists but might be incomplete, keep waiting
          }
        }
        await new Promise(resolve => setTimeout(resolve, 100)); // Wait 100ms
      }
      return false;
    };
    
    // Don't block - just check in background
    checkFile().then(found => {
      if (!found) {
        sendLog('[RECORDER] Recording file not found after waiting');
      }
    });
    
    // Give it more time to save the recording (up to 5 seconds total)
    setTimeout(() => {
      if (recorderProcess && !recorderProcess.killed) {
        sendLog('[RECORDER] Process still running, sending SIGTERM...');
        try {
          recorderProcess.kill('SIGTERM');
        } catch (e) {
          // Ignore errors
        }
        
        // If still running after another 2 seconds, force kill
        setTimeout(() => {
          if (recorderProcess && !recorderProcess.killed) {
            sendLog('[RECORDER] Force killing with SIGKILL...');
            try {
              recorderProcess.kill('SIGKILL');
            } catch (e) {
              // Ignore errors
            }
          }
        }, 2000);
      }
    }, 5000);
    
    return { success: true };
  } catch (error) {
    sendLog(`[RECORDER ERROR] ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('start-replication', async (event, speed, loops) => {
  if (playerProcess) {
    sendLog('Error: Replication already in progress');
    return { success: false, error: 'Replication already in progress' };
  }

  try {
    // Check dependencies (warning only, don't block)
    const depsCheck = await checkPythonDependencies();
    if (!depsCheck.success) {
      sendLog('[PLAYER WARNING] Dependency check failed, but continuing anyway...');
      sendLog(`[PLAYER WARNING] ${depsCheck.error}`);
      sendLog('[PLAYER WARNING] If replication fails, install: pip3 install pynput pyautogui');
      // Don't return error - let the script try to run and Python will give better error
    }
    
    ensureRecordingsDir();
    
    // Delete stop flag if it exists
    const stopFlag = getStopFlagPath();
    if (fs.existsSync(stopFlag)) {
      fs.unlinkSync(stopFlag);
      sendLog('[PLAYER] Removed existing stop flag');
    }

    const recordingsDirPath = getRecordingsDirPath();
    const args = ['--speed', speed.toString(), '--loops', loops.toString()];
    
    // Get player executable or script
    const player = getPlayerExecutable();
    if (!player) {
      sendLog('[PLAYER ERROR] Player executable or script not found');
      return { success: false, error: 'Player not found. Please rebuild the app.' };
    }
    
    if (player.type === 'executable') {
      sendLog(`[PLAYER] Using bundled executable: ${player.path}`);
      playerProcess = spawn(player.path, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          REPLICATOR_RECORDINGS_DIR: recordingsDirPath
        }
      });
    } else {
      // Development mode - using Python script
      sendLog(`[PLAYER] Using Python script: ${player.path}`);
      sendLog(`[PLAYER] Python command: ${player.command}`);
      const pythonDirPath = getPythonDirPath();
      playerProcess = spawn(player.command, [player.path, ...args], {
        cwd: pythonDirPath,
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: process.platform === 'win32',
        env: {
          ...process.env,
          REPLICATOR_RECORDINGS_DIR: recordingsDirPath
        }
      });
    }

    playerProcess.stdout.on('data', (data) => {
      sendLog(`[PLAYER] ${data.toString()}`);
    });

    playerProcess.stderr.on('data', (data) => {
      sendLog(`[PLAYER ERROR] ${data.toString()}`);
    });

    playerProcess.on('close', (code) => {
      sendLog(`[PLAYER] Process exited with code ${code}`);
      playerProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('replication-stopped');
      }
    });

    playerProcess.on('error', (error) => {
      sendLog(`[PLAYER ERROR] ${error.message}`);
      playerProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('replication-stopped');
      }
    });

    sendLog(`[PLAYER] Started replication (speed: ${speed}, loops: ${loops})`);
    return { success: true };
  } catch (error) {
    sendLog(`[PLAYER ERROR] ${error.message}`);
    playerProcess = null;
    return { success: false, error: error.message };
  }
});

ipcMain.handle('stop-replication', async () => {
  if (!playerProcess) {
    return { success: false, error: 'No replication in progress' };
  }

  try {
    // Create stop flag file (player checks this)
    ensureRecordingsDir();
    const stopFlag = getStopFlagPath();
    fs.writeFileSync(stopFlag, '');
    sendLog(`[PLAYER] Stop flag created at: ${stopFlag}`);

    // Also send SIGTERM (safer than SIGINT for PyInstaller)
    const signal = process.platform === 'win32' ? 'SIGTERM' : 'SIGTERM';
    playerProcess.kill(signal);
    sendLog(`[PLAYER] ${signal} signal sent`);
    
    // If still running after a moment, force kill
    setTimeout(() => {
      if (playerProcess && !playerProcess.killed) {
        sendLog('[PLAYER] Process still running, force killing...');
        try {
          playerProcess.kill('SIGKILL');
        } catch (e) {
          // Ignore errors
        }
      }
    }, 1000);
    
    return { success: true };
  } catch (error) {
    sendLog(`[PLAYER ERROR] ${error.message}`);
    return { success: false, error: error.message };
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Clean up processes before quitting
  const stopSignal = getStopSignal();
  if (recorderProcess) {
    recorderProcess.kill(stopSignal);
  }
  if (playerProcess) {
    playerProcess.kill(stopSignal);
  }
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // Ensure processes are killed on app quit
  const stopSignal = getStopSignal();
  if (recorderProcess) {
    recorderProcess.kill(stopSignal);
  }
  if (playerProcess) {
    playerProcess.kill(stopSignal);
  }
});
