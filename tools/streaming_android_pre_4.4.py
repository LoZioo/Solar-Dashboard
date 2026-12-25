
# Imports
# --------------------------------------------------------------------- #

import argparse, logging, math, os
from pathlib import Path

# Local imports
# --------------------------------------------------------------------- #

from modules.streaming_android_pre_4_4 import (
	Streaming, CLIPBOARD_LIMIT, CLIPBOARD_POLL_MS, CLIPBOARD_POLL_SECS, REFRESH_MS, SCREENSHOT_DIR, STATS_INTERVAL_SECS
)
from modules.log import init_logger, logger

# Constants
# --------------------------------------------------------------------- #

ROOT = Path(__file__).resolve().parents[1]
ADB = ROOT / "platform-tools" / "adb.exe"
LOG_FILE = ROOT / "logs" / "streaming_android_pre_4.4.log"

# Functions
# --------------------------------------------------------------------- #

def positive_int(value: str) -> int:
	number = int(value)
	if not 1 <= number <= 2147483647:
		raise argparse.ArgumentTypeError("Expected a positive 32-bit integer")

	return number

def positive_seconds(value: str) -> float:
	number = float(value)
	if not math.isfinite(number) or not 0 < number <= 2147483647:
		raise argparse.ArgumentTypeError("Expected a positive interval in seconds")

	return number

def parse_args(arguments: list[str] | None = None) -> argparse.Namespace:
	parser = argparse.ArgumentParser(description="Start the USB viewer for Android versions before 4.4.", formatter_class=argparse.ArgumentDefaultsHelpFormatter)
	parser.add_argument("--adb", type=Path, default=ADB, help="ADB executable")
	parser.add_argument("--serial", default=os.getenv("ANDROID_SERIAL"), help="Device serial, otherwise select USB")
	parser.add_argument("--log-file", type=Path, default=LOG_FILE, help="Log destination")
	parser.add_argument("--log-level", default=logging.getLevelName(logging.DEBUG), type=str.upper, choices=["DEBUG", "INFO", "WARNING", "ERROR"], help="Minimum severity")
	parser.add_argument("--refresh-ms", type=positive_int, default=REFRESH_MS, help="Frame polling interval in milliseconds")
	parser.add_argument("--stats-interval", type=positive_seconds, default=STATS_INTERVAL_SECS, help="Statistics interval in seconds")
	parser.add_argument("--screenshot-dir", type=Path, default=SCREENSHOT_DIR, help="PNG destination")
	parser.add_argument("--clipboard-limit", type=positive_int, default=CLIPBOARD_LIMIT, help="Maximum clipboard characters")
	parser.add_argument("--clipboard-poll-ms", type=positive_int, default=CLIPBOARD_POLL_MS, help="Windows clipboard polling interval in milliseconds")
	parser.add_argument("--clipboard-poll-secs", type=positive_seconds, default=CLIPBOARD_POLL_SECS, help="Android clipboard polling interval in seconds")
	return parser.parse_args(arguments)

# App
# --------------------------------------------------------------------- #

args = parse_args() if __name__ == "__main__" else parse_args([])
init_logger(logger.name, args.log_level, args.log_file)

def main() -> int:
	logger.info("Starting USB screen streaming")
	streaming = Streaming(
		args.adb,
		serial=args.serial,
		refresh_ms=args.refresh_ms,
		stats_interval=args.stats_interval,
		screenshot_dir=args.screenshot_dir,
		clipboard_limit=args.clipboard_limit,
		clipboard_poll_ms=args.clipboard_poll_ms,
		clipboard_poll_secs=args.clipboard_poll_secs
	)
	streaming.run()

	logger.info("USB screen streaming stopped")
	return 0

if __name__ == "__main__":
	try:
		raise SystemExit(main())

	except Exception as e:
		logger.exception(f"Caught {e.__class__.__name__}, terminating script")
		raise
