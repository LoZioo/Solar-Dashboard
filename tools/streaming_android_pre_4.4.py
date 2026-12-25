"Start the USB viewer for Android versions before 4.4."
# Copyright 2026 Davide Scalisi (LoZioo)

# Imports
# --------------------------------------------------------------------- #

import logging, os
from pathlib import Path

# Local imports
# --------------------------------------------------------------------- #

from modules.streaming_android_pre_4_4 import Streaming
from modules.log import init_logger, logger

# Constants
# --------------------------------------------------------------------- #

ROOT = Path(__file__).resolve().parents[1]
ADB = ROOT / "platform-tools" / "adb.exe"
LOG_FILE = ROOT / "logs" / "streaming_android_pre_4.4.log"

# App
# --------------------------------------------------------------------- #

init_logger(logger.name, logging.DEBUG, LOG_FILE)

def main() -> int:
	logger.info("Starting USB screen streaming")
	streaming = Streaming(ADB, os.getenv("ANDROID_SERIAL"))
	streaming.run()

	logger.info("USB screen streaming stopped")
	return 0

if __name__ == "__main__":
	try:
		raise SystemExit(main())

	except Exception as e:
		logger.exception(f"Caught {e.__class__.__name__}, terminating script")
		raise
