"""빌드 결과 미리보기. GitHub Pages처럼 /dashboard 를 dashboard.html 로 응답한다."""

import functools
import http.server
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "frontend" / "out"


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        clean = self.path.split("?")[0].rstrip("/")
        if clean and not (OUT / clean.lstrip("/")).is_file() and (OUT / f"{clean.lstrip('/')}.html").is_file():
            self.path = f"{clean}.html"
        return super().send_head()

    def log_message(self, *args):
        pass


http.server.ThreadingHTTPServer(("127.0.0.1", 4173), functools.partial(Handler, directory=str(OUT))).serve_forever()
