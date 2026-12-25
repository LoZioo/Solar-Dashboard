"Configure console and file logging for local tools."
# Copyright 2026 Davide Scalisi (LoZioo)

# Imports
# --------------------------------------------------------------------- #

import logging
from pathlib import Path

# Singleton
# --------------------------------------------------------------------- #

logger = logging.getLogger("streaming")

# Logger
# --------------------------------------------------------------------- #

def init_logger(logger_name: str, log_level: int | str, log_file: Path | None = None) -> logging.Logger:
	"""Configure a named logger with colored console output and optional plain-text file output.

	Args:
		logger_name (str): Name of the logger to configure.
		log_level (int | str): Minimum severity to record.
		log_file (Path | None, optional): File to append log records to. Defaults to None.

	Returns:
		logging.Logger: The configured logger with its previous handlers replaced.
	"""

	class AppColorFormatter(logging.Formatter):
		"Format console messages with a color for each severity level."

		BLUE = "\033[34m"
		GREEN = "\033[32m"
		YELLOW = "\033[33m"
		RED = "\033[31m"
		RESET = "\033[0m"
		LEVEL_STYLES = {
			logging.DEBUG: ("DEBUG", BLUE),
			logging.INFO: ("INFO", GREEN),
			logging.WARNING: ("WARN", YELLOW),
			logging.ERROR: ("ERROR", RED),
			logging.FATAL: ("FATAL", RED)
		}

		def format(self, record: logging.LogRecord) -> str:
			message = super().format(record)
			style = self.LEVEL_STYLES.get(record.levelno)
			if style is None:
				return f"[{record.name}]  {message}"

			level_name, color = style
			padding = " " * (7 - len(level_name))
			return f"{color}{level_name}{self.RESET}:{padding}[{self.BLUE}{record.name}{self.RESET}]  {message}"

	logger = logging.getLogger(logger_name)

	handler = logging.StreamHandler()
	handler.setFormatter(AppColorFormatter())
	logger.setLevel(log_level)
	logger.propagate = False

	for previous in logger.handlers[:]:
		logger.removeHandler(previous)
		previous.close()

	logger.addHandler(handler)
	if log_file is not None:
		log_file.parent.mkdir(parents=True, exist_ok=True)
		file_handler = logging.FileHandler(log_file, encoding="utf-8")
		file_handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s [%(name)s]  %(message)s"))
		logger.addHandler(file_handler)

	return logger
