"""Build the authenticated Vue app for the FastAPI container."""

from pathlib import Path
from subprocess import run

frontend = Path(__file__).resolve().parents[1] / "frontend"
if not (frontend / "node_modules").is_dir():
    run(["npm", "ci"], cwd=frontend, check=True)
run(["npm", "run", "build"], cwd=frontend, check=True)
