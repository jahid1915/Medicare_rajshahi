/**
 * Niramoy Healthcare Ecosystem — Python AI Microservice Development Launcher
 * Launches the FastAPI Uvicorn service on port 8000.
 */
const { spawn, execSync } = require('child_process');
const path = require('path');

const AI_DIR = path.resolve(__dirname, '../python-ai');

function findPython() {
  const candidates = ['python', 'py', 'python3'];
  for (const cmd of candidates) {
    try {
      execSync(`${cmd} --version`, { stdio: 'ignore' });
      return cmd;
    } catch (_) {}
  }
  return null;
}

const pythonCmd = findPython();

if (!pythonCmd) {
  console.log('\x1b[35m[AI]\x1b[0m ⚠️ Python runtime not found on PATH. AI microservice (port 8000) skipped.');
  console.log('\x1b[35m[AI]\x1b[0m ℹ️ Node.js backend & Vite frontend will run normally with internal fallbacks.');
  // Keep process alive so concurrently doesn't trigger shutdown
  setInterval(() => {}, 1000 * 60 * 60);
} else {
  console.log(`\x1b[35m[AI]\x1b[0m 🚀 Launching Python FastAPI AI microservice on http://127.0.0.1:8000 using ${pythonCmd}...`);
  
  const aiProcess = spawn(pythonCmd, [
    '-m', 'uvicorn',
    'api.main:app',
    '--app-dir', AI_DIR,
    '--host', '127.0.0.1',
    '--port', '8000'
  ], {
    cwd: AI_DIR,
    stdio: 'inherit',
    shell: true
  });

  aiProcess.on('error', (err) => {
    console.error(`\x1b[35m[AI]\x1b[0m ❌ Failed to start Python AI microservice: ${err.message}`);
  });

  aiProcess.on('exit', (code, signal) => {
    if (signal === 'SIGINT' || signal === 'SIGTERM') {
      console.log('\x1b[35m[AI]\x1b[0m 🛑 Python AI service stopped.');
      process.exit(0);
    }
    if (code !== 0 && code !== null) {
      console.log(`\x1b[35m[AI]\x1b[0m ⚠️ Python AI process exited with code ${code}.`);
    }
  });

  const cleanup = () => {
    try {
      aiProcess.kill();
    } catch (_) {}
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

