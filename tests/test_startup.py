import os
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1] / "backend"


def test_backend_imports_with_no_settings_and_no_database():
    env = {k: v for k, v in os.environ.items() if k not in {"MONGO_URL", "DB_NAME", "GEMINI_API_KEY", "CORS_ORIGINS"}}
    code = (
        "import sys, server\n"
        "assert not {'motor', 'pymongo'} & set(sys.modules), 'database driver imported'\n"
        "assert sorted(r.path for r in server.app.routes if r.path.startswith('/api')) == ['/api/', '/api/intel/generate']\n"
    )
    result = subprocess.run([sys.executable, "-B", "-c", code], cwd=BACKEND, env=env, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr[-600:]
