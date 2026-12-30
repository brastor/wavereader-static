"""로컬 시험용: 임시 PostgreSQL(pgserver)을 띄우고 generate.py를 실행한 뒤 정리한다.

    pip install pgserver
    python build/run_local.py <임시 DB 폴더>
"""

import os
import subprocess
import sys
from pathlib import Path

import pgserver

server = pgserver.get_server(sys.argv[1], cleanup_mode="stop")
try:
    base = server.get_uri()
    env = os.environ | {
        "DATABASE_SYNC_URL": base,
        "DATABASE_URL": base.replace("postgresql://", "postgresql+asyncpg://"),
        "PYTHONUTF8": "1",
    }
    script = Path(__file__).with_name("generate.py")
    sys.exit(subprocess.run([sys.executable, "-B", str(script)], env=env).returncode)
finally:
    server.cleanup()
