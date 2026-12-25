
# Imports
# --------------------------------------------------------------------- #

import argparse, logging
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# Local imports
# --------------------------------------------------------------------- #

from modules.log import init_logger, logger

# Constants
# --------------------------------------------------------------------- #

ROOT = Path(__file__).resolve().parents[1]
WWW_DIR = ROOT / "www"
LOG_FILE = ROOT / "logs" / "serve.log"
# Same port as VS Code Live Server, so the tablet keeps its address.
PORT = 5500

# Classes
# --------------------------------------------------------------------- #

class DashboardHandler(SimpleHTTPRequestHandler):
	"Serve the dashboard files without letting the browser reuse old copies."

	def end_headers(self):
		# The browser asks again each time and gets "not modified" for unchanged files.
		self.send_header("Cache-Control", "no-cache")
		super().end_headers()

	def log_message(self, format: str, *args: object):
		logger.debug(f"{self.address_string()} {format % args}")

class DashboardServer(ThreadingHTTPServer):
	"Refuse to start when another program already listens on the port."

	allow_reuse_address = False

# Functions
# --------------------------------------------------------------------- #

def parse_args(arguments: list[str] | None = None) -> argparse.Namespace:
	parser = argparse.ArgumentParser(description="Serve the www folder over HTTP.", formatter_class=argparse.ArgumentDefaultsHelpFormatter)
	parser.add_argument("--port", type=int, default=PORT, help="TCP port")
	parser.add_argument("--bind", default="0.0.0.0", help="Address to listen on")
	parser.add_argument("--log-level", default=logging.getLevelName(logging.INFO), type=str.upper, choices=["DEBUG", "INFO", "WARNING", "ERROR"], help="Minimum severity, DEBUG shows every request")
	return parser.parse_args(arguments)

# App
# --------------------------------------------------------------------- #

args = parse_args() if __name__ == "__main__" else parse_args([])
init_logger(logger.name, args.log_level, LOG_FILE)

def main() -> int:
	handler = partial(DashboardHandler, directory=str(WWW_DIR))

	with DashboardServer((args.bind, args.port), handler) as server:
		logger.info(f"Serving \"{WWW_DIR}\" on port {args.port}, press Ctrl+C to stop")
		try:
			server.serve_forever()

		except KeyboardInterrupt:
			logger.info("Server stopped")

	return 0

if __name__ == "__main__":
	try:
		raise SystemExit(main())

	except Exception as e:
		logger.exception(f"Caught {e.__class__.__name__}, terminating script")
		raise
