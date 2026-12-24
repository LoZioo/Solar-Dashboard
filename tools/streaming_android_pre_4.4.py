
# Imports
# --------------------------------------------------------------------- #

import io, logging, os, queue, struct, subprocess, threading
import tkinter as tk

from pathlib import Path

# Local imports
# --------------------------------------------------------------------- #

from controls import Controls
from log import init_logger

# Constants
# --------------------------------------------------------------------- #

ROOT = Path(__file__).resolve().parents[1]
SERIAL = os.getenv("ANDROID_SERIAL")
ADB = [str(ROOT / "platform-tools" / "adb.exe"), *(["-s", SERIAL] if SERIAL else ["-d"])]
LOG_FILE = ROOT / "logs" / "streaming_android_pre_4.4.log"
REFRESH_MS = 25

# Local variables
# --------------------------------------------------------------------- #

frames = queue.Queue[bytes | str](maxsize=1)
stop = threading.Event()

# Classes
# --------------------------------------------------------------------- #

class ScreenLabel(tk.Label):
	image: tk.PhotoImage

# Functions
# --------------------------------------------------------------------- #

def capture():
	shell_command = "while true; do screencap || break; done"
	process = subprocess.Popen(
		[*ADB, "shell", shell_command],
		stdout=subprocess.PIPE,
		creationflags=subprocess.CREATE_NO_WINDOW
	)

	pending = bytearray()
	trailing = b""

	try:
		stdout = process.stdout
		if not isinstance(stdout, io.BufferedReader):
			raise RuntimeError("Flusso di uscita ADB non disponibile")

		while not stop.is_set():
			chunk = stdout.read1(65536)
			if not chunk:
				raise RuntimeError("Connessione ADB interrotta")

			# The tablet shell expands each LF twice. Keep trailing CRs across reads.
			chunk = trailing + chunk
			data = chunk.rstrip(b"\r")
			trailing = chunk[len(data):]
			pending.extend(data.replace(b"\r\n", b"\n").replace(b"\r\n", b"\n"))

			while len(pending) >= 12:
				width, height, fmt = struct.unpack_from("<III", pending)
				if not (1 <= width <= 4096 and 1 <= height <= 4096) or fmt != 1:
					raise RuntimeError("Formato dello schermo inatteso")

				size = 12 + width * height * 4
				if len(pending) < size:
					break

				rgb = bytearray(width * height * 3)
				for channel in range(3):
					rgb[channel::3] = pending[12 + channel:size:4]

				del pending[:size]
				ppm = f"P6\n{width} {height}\n255\n".encode() + rgb
				frames.put(ppm)
				if stop.is_set():
					return

	finally:
		process.terminate()
		process.wait()

def receive():
	try:
		capture()

	except Exception as e:
		logger.exception("Screen capture failed")
		frames.put(str(e))

def display(window: tk.Tk, screen: ScreenLabel):
	try:
		frame = frames.get_nowait()

	except queue.Empty:
		window.after(REFRESH_MS, display, window, screen)
		return

	if isinstance(frame, str):
		screen.configure(text=frame, image="")
		return

	screen.image = tk.PhotoImage(data=frame, format="PPM")
	screen.configure(image=screen.image)
	window.after(REFRESH_MS, display, window, screen)

# App
# --------------------------------------------------------------------- #

logger = init_logger("streaming", logging.DEBUG, LOG_FILE)

def main() -> int:
	logger.info("Starting USB screen streaming")

	window = tk.Tk()
	window.title("Android < 4.4 | USB")
	screen = ScreenLabel(window, text="Connessione ADB...", borderwidth=0)
	screen.pack()
	controls = Controls(screen, ADB, logger)

	worker = threading.Thread(target=receive, daemon=True)
	worker.start()
	window.after(REFRESH_MS, display, window, screen)
	window.mainloop()

	stop.set()
	controls.close()
	try:
		frames.get_nowait()

	except queue.Empty:
		pass

	worker.join(timeout=2)
	logger.info("USB screen streaming stopped")

	return 0

if __name__ == "__main__":
	try:
		raise SystemExit(main())

	except Exception as e:
		logger.exception(f"Caught {e.__class__.__name__}, terminating script")
		raise
