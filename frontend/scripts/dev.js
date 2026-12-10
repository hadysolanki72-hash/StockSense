/**
 * StockSense Unified Dev Server Runner
 *
 * Automatically checks if FastAPI backend (http://127.0.0.1:8000) is running.
 * If not running, launches uvicorn in the background and verifies healthcheck
 * before launching Next.js dev server.
 *
 * Ensures seamless 1-command startup whether executed from /frontend or root.
 */

const { spawn } = require("child_process");
const http = require("http");
const path = require("path");
const fs = require("fs");

const isWin = process.platform === "win32";

function findDirs() {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "backend")) && fs.existsSync(path.join(cwd, "frontend"))) {
    return {
      backendDir: path.join(cwd, "backend"),
      frontendDir: path.join(cwd, "frontend"),
    };
  }
  if (fs.existsSync(path.join(cwd, "../backend"))) {
    return {
      backendDir: path.resolve(cwd, "../backend"),
      frontendDir: cwd,
    };
  }
  return {
    backendDir: path.resolve(__dirname, "../../backend"),
    frontendDir: path.resolve(__dirname, ".."),
  };
}

function checkHealth(timeoutMs = 1200) {
  return new Promise((resolve) => {
    const req = http.get("http://127.0.0.1:8000/api/v1/health", { timeout: timeoutMs }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

let spawnedBackend = null;
let spawnedFrontend = null;

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (isWin) {
      spawn("taskkill", ["/PID", proc.pid.toString(), "/T", "/F"], { stdio: "ignore" });
    } else {
      proc.kill("SIGTERM");
    }
  } catch {}
}

function cleanup() {
  if (spawnedBackend) killProcessTree(spawnedBackend);
  if (spawnedFrontend) killProcessTree(spawnedFrontend);
}

process.on("SIGINT", () => {
  cleanup();
  process.exit(0);
});

process.on("SIGTERM", () => {
  cleanup();
  process.exit(0);
});

process.on("exit", () => {
  cleanup();
});

async function main() {
  const { backendDir, frontendDir } = findDirs();

  console.log("\x1b[36m%s\x1b[0m", "=========================================================");
  console.log("\x1b[36m%s\x1b[0m", "   StockSense Enterprise Retail Management Dev Runner   ");
  console.log("\x1b[36m%s\x1b[0m", "=========================================================");

  // 1. Check if backend is already healthy
  const alreadyRunning = await checkHealth();
  if (alreadyRunning) {
    console.log("\x1b[32m%s\x1b[0m", "✓ Backend FastAPI is already active at http://127.0.0.1:8000");
  } else {
    console.log("\x1b[33m%s\x1b[0m", "⚙ Starting backend FastAPI server on port 8000...");
    const pythonCmd = isWin ? "python" : "python3";
    spawnedBackend = spawn(
      pythonCmd,
      ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
      {
        cwd: backendDir,
        stdio: ["ignore", "pipe", "pipe"],
        shell: isWin,
      }
    );

    spawnedBackend.stderr.on("data", (d) => {
      const msg = d.toString();
      if (msg.includes("ERROR") || msg.includes("Traceback")) {
        process.stderr.write(`[backend] ${msg}`);
      }
    });

    // Wait for backend to be ready
    let attempts = 0;
    let healthy = false;
    while (attempts < 25) {
      await sleep(500);
      healthy = await checkHealth(800);
      if (healthy) break;
      attempts++;
    }

    if (!healthy) {
      console.error(
        "\x1b[31m%s\x1b[0m",
        "⚠ Warning: Backend did not respond on port 8000 within 12s. Check database or run backend manually."
      );
    } else {
      console.log("\x1b[32m%s\x1b[0m", "✓ Backend FastAPI initialized and listening at http://127.0.0.1:8000");
    }
  }

  // 2. Launch Next.js dev server
  console.log("\x1b[35m%s\x1b[0m", "⚡ Launching Next.js frontend dev server (port 3000)...");
  const nextCmd = isWin ? "npx.cmd" : "npx";
  spawnedFrontend = spawn(nextCmd, ["next", "dev"], {
    cwd: frontendDir,
    stdio: "inherit",
    shell: isWin,
  });

  spawnedFrontend.on("close", (code) => {
    cleanup();
    process.exit(code || 0);
  });
}

main().catch((err) => {
  console.error(err);
  cleanup();
  process.exit(1);
});
