"""End-to-end integration and Playwright test runner.

Starts backend and frontend, waits for health checks, runs Playwright tests,
and cleanly shuts down child processes.
"""

import os
import subprocess
import sys
import time
import urllib.request

BACKEND_DIR = os.path.abspath("backend")
FRONTEND_DIR = os.path.abspath("frontend")


def wait_for_url(url: str, timeout: float = 30.0) -> bool:
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status in (200, 304):
                    return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


def main() -> int:
    env = os.environ.copy()
    env["SECRET_KEY"] = "e2e-test-secret-key-32chars-long-enough"
    env["DATABASE_URL"] = "sqlite+aiosqlite:///./ageis_e2e.db"
    env["APP_ENV"] = "testing"
    env["NEXT_PUBLIC_API_URL"] = "http://localhost:8000"

    print("1. Applying database migrations...", flush=True)
    subprocess.run(
        [
            os.path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),
            "-m",
            "alembic",
            "upgrade",
            "head",
        ],
        cwd=BACKEND_DIR,
        env=env,
        check=True,
    )

    print("2. Starting backend on port 8000...", flush=True)
    backend_log = open("backend_e2e.log", "w")
    backend_proc = subprocess.Popen(
        [
            os.path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),
            "-m",
            "uvicorn",
            "app.main:create_app",
            "--factory",
            "--port",
            "8000",
            "--host",
            "0.0.0.0",
        ],
        cwd=BACKEND_DIR,
        env=env,
        stdout=backend_log,
        stderr=backend_log,
    )

    print("3. Starting frontend on port 3000...", flush=True)
    frontend_proc = subprocess.Popen(
        ["npx.cmd", "next", "start", "-p", "3000"],
        cwd=FRONTEND_DIR,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    exit_code = 1
    try:
        print("4. Waiting for backend healthz...", flush=True)
        if not wait_for_url("http://localhost:8000/healthz", timeout=20):
            print("ERROR: Backend did not become healthy in time.", flush=True)
            return 1
        print("Backend ready!", flush=True)

        print("5. Waiting for frontend to be ready...", flush=True)
        if not wait_for_url("http://localhost:3000", timeout=30):
            print("ERROR: Frontend did not respond in time.", flush=True)
            return 1
        print("Frontend ready!", flush=True)

        print("5. Running Playwright E2E tests...", flush=True)
        test_proc = subprocess.run(
            ["npx.cmd", "playwright", "test"],
            cwd=FRONTEND_DIR,
            env=env,
        )
        exit_code = test_proc.returncode
    finally:
        print("6. Tearing down backend and frontend servers...", flush=True)
        backend_proc.terminate()
        frontend_proc.terminate()
        backend_proc.wait(timeout=5)
        frontend_proc.wait(timeout=5)
        # Clean up test database
        test_db = os.path.join(BACKEND_DIR, "ageis_e2e.db")
        if os.path.exists(test_db):
            try:
                os.remove(test_db)
            except OSError:
                pass

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
