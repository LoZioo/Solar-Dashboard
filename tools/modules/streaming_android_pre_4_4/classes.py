"Display the tablet screen and forward mouse and keyboard events over ADB."
# Copyright 2026 Davide Scalisi (LoZioo)

# Imports
# --------------------------------------------------------------------- #

import ctypes, io, os, queue, re, shlex, struct, subprocess, tempfile, threading, time, zlib
import tkinter as tk

from pathlib import Path
from functools import partial
from tkinter import messagebox
from typing import final

# Local imports
# --------------------------------------------------------------------- #

from ..log import logger

# Constants
# --------------------------------------------------------------------- #

REFRESH_MS = 25
STATS_INTERVAL_SECS = 10
CLIPBOARD_LIMIT = 8192
CLIPBOARD_POLL_MS = 200
CLIPBOARD_POLL_SECS = 0.75
DEVICE_KEYS = {
	"Escape": ("Back", 4), "F1": ("Home", 3), "F2": ("Menu", 82),
	"F3": ("Recent apps", 187), "F4": ("Search", 84),
	"F5": ("Volume up", 24), "F6": ("Volume down", 25), "F7": ("Mute", 164)
}
KEYBOARD_KEYS = {
	"Up": ("Up", 19), "Down": ("Down", 20), "Left": ("Left", 21), "Right": ("Right", 22),
	"Return": ("Enter", 66), "Tab": ("Tab", 61), "BackSpace": ("Backspace", 67),
	"Delete": ("Delete", 112), "Home": ("Home", 122), "End": ("End", 123),
	"Prior": ("Page up", 92), "Next": ("Page down", 93)
}
KEY_CODES = {key: code for key, (_, code) in (DEVICE_KEYS | KEYBOARD_KEYS).items()}
KEY_CODES["KP_Enter"] = KEY_CODES["Return"]

CAPTURE_SOURCE = """
typedef unsigned int u32;
extern int open(const char *, int);
extern int ioctl(int, unsigned long, ...);
extern void *mmap(void *, unsigned, int, int, int, int);
extern int write(int, const void *, unsigned);
extern void _exit(int);
extern int usleep(unsigned);
extern int memcmp(const void *, const void *, unsigned);
extern void *memcpy(void *, const void *, unsigned);
extern int compress2(unsigned char *, unsigned long *, const unsigned char *, unsigned long, int);

enum { WIDTH = 800, HEIGHT = 480, SIZE = WIDTH * HEIGHT * 4 };
static unsigned char pixels[SIZE];
static unsigned char output[SIZE + 4096];

static void send_all(const void *data, unsigned length) {
	const unsigned char *p = data;
	while (length) {
		int sent = write(1, p, length);
		if (sent <= 0) _exit(1);
		p += sent;
		length -= sent;
	}
}

void start(void) {
	int fd = open("/dev/graphics/fb0", 0);
	u32 info[40];
	if (fd < 0 || ioctl(fd, 0x4600, info) < 0) _exit(2);
	if (info[0] != WIDTH || info[1] != HEIGHT || info[2] != WIDTH ||
		info[3] != HEIGHT * 3 || info[6] != 32 || info[8] != 16 ||
		info[11] != 8 || info[14] != 0) _exit(3);

	const unsigned char *fb = mmap(0, SIZE * 3, 1, 1, fd, 0);
	if (fb == (void *)-1) _exit(4);
	unsigned long length = 0;
	for (;;) {
		if (ioctl(fd, 0x4600, info) < 0 || info[4] || info[5] > HEIGHT * 2) _exit(5);
		const unsigned char *src = fb + info[5] * WIDTH * 4;
		if (!length || memcmp(pixels, src, SIZE)) {
			memcpy(pixels, src, SIZE);
			length = sizeof(output);
			if (compress2(output, &length, pixels, SIZE, 1)) _exit(6);
		}
		send_all(&length, sizeof(length));
		send_all(output, length);
		usleep(25000);
	}
}
"""

# Types
# --------------------------------------------------------------------- #

touch_t = tuple[str, int, int, int, int]
command_t = touch_t | str | int | None

# Classes
# --------------------------------------------------------------------- #

@final
class Capture:
	"""Read frames on a worker thread and queue them for the viewer.

	On the Miia MT-700A, a temporary ARM program compresses the active framebuffer.
	Other devices use screencap. Both paths undo the shell's double line-feed
	expansion while preserving carriage returns split across reads.
	"""

	adb: list[str]
	frames: queue.Queue[bytes | str]
	stop: threading.Event
	worker: threading.Thread

	def __init__(self, adb: list[str]):
		self.adb = adb
		self.frames = queue.Queue(maxsize=1)
		self.stop = threading.Event()
		self.worker = threading.Thread(target=self.receive, daemon=True)

	def close(self):
		self.stop.set()
		try:
			self.frames.get_nowait()

		except queue.Empty:
			pass

		self.worker.join(timeout=2)

	def adb_output(self, *args: str) -> bytes:
		return subprocess.check_output(
			[*self.adb, *args],
			creationflags=subprocess.CREATE_NO_WINDOW,
			timeout=10
		)

	def fast_capture(self) -> bool:
		info = self.adb_output(
			"shell", "id; getprop ro.product.model; getprop ro.build.version.release; "
			"getprop ro.build.version.sdk; getprop ro.product.cpu.abi"
		).decode("utf-8", errors="replace").replace("\r", "").splitlines()
		if not info or not info[0].startswith("uid="):
			logger.warning("ADB root: unknown | Device information unavailable. Using standard capture.")
			return False

		identity, model, android, api, abi = (info + ["unknown"] * 4)[:5]
		root = identity.startswith("uid=0(")
		logger.info(f"Device: {model} | Android {android} (API {api}) | ABI: {abi} | ADB root: {'yes' if root else 'no'}")
		if not root or model != "MT-700A":
			return False

		clang = Path(os.getenv("ProgramFiles", "C:/Program Files")) / "LLVM" / "bin" / "clang.exe"
		if not clang.is_file():
			logger.info("LLVM unavailable. Using standard capture.")
			return False

		with tempfile.TemporaryDirectory() as directory:
			root = Path(directory)
			source = root / "capture.c"
			binary = root / "capture"
			source.write_text(CAPTURE_SOURCE, encoding="ascii")
			for library in ("libc.so", "libz.so"):
				self.adb_output("pull", f"/system/lib/{library}", str(root / library))

			subprocess.run(
				[
					str(clang), "--target=armv7a-linux-androideabi17", "-fuse-ld=lld",
					"-ffreestanding", "-fno-stack-protector", "-nostdlib", "-O2",
					"-Wl,-e,start,--dynamic-linker=/system/bin/linker,--allow-shlib-undefined",
					"-o", str(binary), str(source), str(root / "libc.so"), str(root / "libz.so")
				],
				creationflags=subprocess.CREATE_NO_WINDOW,
				check=True,
				timeout=15
			)

			remote = f"/data/local/tmp/solar-{root.name}"
			try:
				self.adb_output("push", str(binary), remote)
				self.adb_output("shell", "chmod", "700", remote)
				self.stream(remote, compressed=True)

			finally:
				self.adb_output("shell", "rm", "-f", remote)

		return True

	def stream(self, command: str, compressed: bool):
		process = subprocess.Popen(
			[*self.adb, "shell", command],
			stdout=subprocess.PIPE,
			creationflags=subprocess.CREATE_NO_WINDOW
		)

		pending = bytearray()
		trailing = b""
		resolution = None
		try:
			stdout = process.stdout
			if not isinstance(stdout, io.BufferedReader):
				raise RuntimeError("ADB output stream is unavailable")

			while not self.stop.is_set():
				chunk = stdout.read1(65536)
				if not chunk:
					raise RuntimeError("ADB connection interrupted")

				chunk = trailing + chunk
				data = chunk.rstrip(b"\r")
				trailing = chunk[len(data):]
				pending.extend(data.replace(b"\r\n", b"\n").replace(b"\r\n", b"\n"))

				header_size = 4 if compressed else 12
				while len(pending) >= header_size:
					if compressed:
						width, height = 800, 480
						size = struct.unpack_from("<I", pending)[0]
						if not 0 < size <= width * height * 4 + 4096:
							raise RuntimeError("Invalid frame size")
					else:
						width, height, fmt = struct.unpack_from("<III", pending)
						if not (1 <= width <= 4096 and 1 <= height <= 4096) or fmt != 1:
							raise RuntimeError("Unexpected screen format")

						size = width * height * 4

					end = header_size + size
					if len(pending) < end:
						break

					pixels = pending[header_size:end]
					del pending[:end]
					if compressed:
						pixels = zlib.decompress(pixels)
						if len(pixels) != width * height * 4:
							raise RuntimeError("Incomplete frame")

					if resolution != (width, height):
						resolution = (width, height)
						mode = "compressed framebuffer (BGRA, zlib)" if compressed else "screencap (RGBA)"
						logger.info(f"Capture: {mode} | Resolution: {width}x{height}")

					rgb = bytearray(width * height * 3)
					for channel in range(3):
						offset = 2 - channel if compressed else channel
						rgb[channel::3] = pixels[offset::4]

					ppm = f"P6\n{width} {height}\n255\n".encode() + rgb
					self.frames.put(ppm)
					if self.stop.is_set():
						return

		finally:
			process.terminate()
			process.wait()

	def capture(self):
		try:
			if self.fast_capture():
				return

		except (OSError, RuntimeError, subprocess.SubprocessError, zlib.error) as e:
			logger.warning(f"Framebuffer unavailable: {e}")

		if not self.stop.is_set():
			self.stream("while true; do screencap || break; done", compressed=False)

	def receive(self):
		try:
			self.capture()

		except Exception as e:
			logger.exception("Screen capture failed")
			self.frames.put(str(e))

class ScreenLabel(tk.Label):
	"Keep the displayed Tkinter image alive between refreshes."
	image: tk.PhotoImage

@final
class Controls:
	"""Send viewer input to Android in the order it arrives.

	Native touch uses the sensor orientation and requires a verified controller.
	Other devices receive taps and swipes through ADB. The worker batches text,
	coalesces consecutive pointer movements and never replays timed-out commands.
	"""

	screen: tk.Label
	adb: list[str]
	commands: queue.Queue[command_t]
	worker: threading.Thread
	pressed: bool
	device: str | None
	orientation: int | None
	start: tuple[int, int] | None
	closed: threading.Event

	def __init__(self, screen: tk.Label, adb: list[str]):
		self.screen = screen
		self.adb = adb
		self.commands = queue.Queue()
		self.worker = threading.Thread(target=self.run, daemon=True)
		self.pressed = False
		self.device = None
		self.orientation = None
		self.start = None
		self.closed = threading.Event()

		screen.bind("<ButtonPress-1>", self.press)
		screen.bind("<B1-Motion>", self.move)
		screen.bind("<ButtonRelease-1>", self.release)
		screen.bind("<FocusOut>", self.release)
		screen.bind("<Button-3>", lambda event: self.commands.put(KEY_CODES["Escape"]))
		screen.bind("<Button-2>", lambda event: self.commands.put(KEY_CODES["F1"]))
		screen.bind("<MouseWheel>", self.scroll)
		screen.bind("<KeyPress>", self.key)
		screen.focus_set()
		self.worker.start()

	def shell(self, command: str, timeout: float = 5) -> str:
		result = subprocess.run(
			[*self.adb, "shell", command],
			capture_output=True,
			text=True,
			creationflags=subprocess.CREATE_NO_WINDOW,
			timeout=timeout
		)

		if result.returncode or result.stderr:
			raise RuntimeError(result.stderr.strip() or "ADB input failed")

		return result.stdout.strip()

	def detect_touch(self) -> str | None:
		if not self.shell("id").startswith("uid=0("):
			return None

		devices = self.shell("getevent -pl")
		for block in devices.split("add device "):
			path = re.match(r"\d+: (/dev/input/event\d+)", block)
			if not path or '"gslX680"' not in block:
				continue

			if not all(axis in block for axis in ("ABS_MT_SLOT", "ABS_MT_TRACKING_ID", "INPUT_PROP_DIRECT")):
				continue

			x_axis = re.search(r"ABS_MT_POSITION_X.*min 0, max 800,", block)
			y_axis = re.search(r"ABS_MT_POSITION_Y.*min 0, max 480,", block)
			if x_axis and y_axis:
				return path.group(1)

		return None

	def point(self, event: tk.Event, action: str) -> touch_t:
		width = self.screen.winfo_width()
		height = self.screen.winfo_height()
		x = max(0, min(event.x, width - 1))
		y = max(0, min(event.y, height - 1))
		return action, x, y, width, height

	def press(self, event: tk.Event):
		if not self.screen.cget("image"):
			return

		self.screen.focus_set()
		self.pressed = True
		self.commands.put(self.point(event, "down"))

	def move(self, event: tk.Event):
		if self.pressed:
			self.commands.put(self.point(event, "move"))

	def release(self, event: tk.Event):
		if not self.pressed:
			return

		self.pressed = False
		if event.type == tk.EventType.FocusOut:
			self.commands.put(("cancel", 0, 0, 0, 0))
			return

		self.commands.put(self.point(event, "up"))

	def scroll(self, event: tk.Event):
		self.scroll_at(event.x, event.y, 1 if event.delta > 0 else -1)

	def scroll_at(self, x: int, y: int, direction: int):
		if not self.screen.cget("image") or self.pressed:
			return

		height = self.screen.winfo_height()
		x = max(0, min(x, self.screen.winfo_width() - 1))
		distance = height // 4
		start = max(distance, min(y, height - distance - 1))
		self.commands.put(("swipe", x, start, x, start + direction * distance))

	def scroll_center(self, direction: int):
		self.scroll_at(self.screen.winfo_width() // 2, self.screen.winfo_height() // 2, direction)

	def key(self, event: tk.Event) -> str:
		if event.keysym in KEY_CODES:
			self.commands.put(KEY_CODES[event.keysym])

		elif int(event.state) & 4 and event.keysym.lower() == "v":
			self.paste()

		elif event.char and event.char.isprintable():
			self.write(event.char)

		return "break"

	def paste(self):
		try:
			self.write(self.screen.clipboard_get())

		except tk.TclError:
			self.screen.bell()

	def write(self, text: str):
		if not text.isascii():
			logger.warning("Android input supports ASCII text only")
			self.screen.bell()
			return

		for character in text.replace("\r\n", "\n"):
			if character in "\r\n\t":
				self.commands.put(61 if character == "\t" else 66)

			elif character.isprintable():
				self.commands.put(character)

	def send_text(self, text: str):
		for part in re.findall(r"[^%*]+|[%*]", text):
			if part == "*":
				self.shell("input keyevent 17")
			else:
				self.shell("input text " + shlex.quote(part.replace(" ", "%s")), timeout=15)

	def raw_touch(self, action: str, x: int, y: int):
		if self.orientation is None:
			return

		raw_x, raw_y = ((x, y), (799 - y, x), (799 - x, 479 - y), (y, 479 - x))[self.orientation]
		events = []
		if action == "down":
			events.extend([(47, 0), (57, 42), (48, 10)])

		if action in ("down", "move"):
			events.extend([(53, raw_x), (54, raw_y)])
		else:
			events.append((57, -1))

		commands = [f"sendevent {self.device} 3 {code} {value}" for code, value in events]
		commands.append(f"sendevent {self.device} 0 0 0")
		self.shell("; ".join(commands))

	def touch(self, command: touch_t):
		action, x, y, width, height = command
		if action == "swipe":
			self.shell(f"input swipe {x} {y} {width} {height}")
			return

		if action == "down":
			self.start = (x, y)
			if not self.device:
				return

			info = self.shell("dumpsys input")
			match = re.search(r"SurfaceOrientation: ([0-3])", info)
			if not match:
				return

			orientation = int(match.group(1))
			expected = (480, 800) if orientation % 2 else (800, 480)
			if (width, height) == expected:
				self.orientation = orientation
				self.raw_touch(action, x, y)
			return

		if self.start is None:
			return

		if self.orientation is not None:
			self.raw_touch(action, x, y)
		elif action == "up":
			start_x, start_y = self.start
			if abs(x - start_x) + abs(y - start_y) < 6:
				self.shell(f"input tap {start_x} {start_y}")
			else:
				self.shell(f"input swipe {start_x} {start_y} {x} {y}")

		if action in ("up", "cancel"):
			self.start = None
			self.orientation = None

	def dispatch(self, command: touch_t | str | int) -> command_t:
		while isinstance(command, str) or (isinstance(command, tuple) and command[0] == "move"):
			try:
				next_command = self.commands.get(timeout=0.04 if isinstance(command, str) else 0)

			except queue.Empty:
				break

			if isinstance(command, str) and isinstance(next_command, str):
				command += next_command
				if len(command) >= 128:
					break

			elif isinstance(command, tuple) and isinstance(next_command, tuple) and next_command[0] == "move":
				command = next_command

			else:
				self.execute(command)
				return next_command

		self.execute(command)
		return self.commands.get()

	def execute(self, command: touch_t | str | int):
		try:
			if isinstance(command, int):
				self.shell(f"input keyevent {command}")
			elif isinstance(command, str):
				self.send_text(command)
			else:
				self.touch(command)

		except (OSError, RuntimeError, subprocess.TimeoutExpired) as e:
			if isinstance(e, subprocess.TimeoutExpired):
				logger.warning(f"ADB input timed out after {e.timeout}s. Continuing with the next command.")
			else:
				logger.error(f"ADB input failed: {type(e).__name__}. Continuing with the next command.")

			self.release_touch()

	def run(self):
		try:
			try:
				self.device = self.detect_touch()

			except (OSError, RuntimeError, subprocess.TimeoutExpired):
				logger.warning("Touch detection failed, using standard ADB input")

			touch = f"native ({self.device}), long press, live drag" if self.device else "standard ADB, swipe on release"
			logger.info(f"Input: {touch} | Features: tap, scroll, ASCII keyboard, paste, navigation and volume keys")
			command = self.commands.get()
			while command is not None and not self.closed.is_set():
				command = self.dispatch(command)

		except Exception:
			logger.exception("Remote input failed")

		finally:
			self.release_touch()

	def release_touch(self):
		try:
			if self.orientation is not None:
				self.raw_touch("cancel", 0, 0)

		except (OSError, RuntimeError, subprocess.TimeoutExpired):
			logger.warning("Could not confirm touch release")

		finally:
			self.start = None
			self.orientation = None

	def close(self):
		self.closed.set()
		self.commands.put(None)
		self.worker.join(timeout=2)

@final
class Clipboard:
	"""Synchronize plain text between Windows and Android while sharing is enabled.

	Only new copies propagate. Tkinter owns Windows clipboard access on the UI
	thread. The worker exchanges Android parcels without logging the text.
	"""

	window: tk.Tk
	adb: list[str]
	stop: threading.Event
	worker: threading.Thread | None
	outgoing: queue.Queue[str | None]
	incoming: queue.Queue[str]
	sequence: int
	ready: bool
	title: str
	enabled: tk.BooleanVar
	timer: str | None
	service: str
	package: str

	def __init__(self, window: tk.Tk, screen: tk.Label, adb: list[str]):
		self.window = window
		self.adb = adb
		self.stop = threading.Event()
		self.worker = None
		self.outgoing = queue.Queue()
		self.incoming = queue.Queue()
		self.sequence = 0
		self.ready = False
		self.title = window.title()
		self.enabled = tk.BooleanVar(master=window, value=False)
		self.timer = None
		self.service = ""
		self.package = ""
		screen.bind("<F8>", self.toggle)

	def toggle(self, event: tk.Event | None = None) -> str:
		if self.worker is not None and not self.stop.is_set():
			self.close()
			self.window.title(self.title)
			return "break"

		if self.worker is not None and self.worker.is_alive():
			self.enabled.set(False)
			return "break"

		if self.timer is not None:
			self.window.after_cancel(self.timer)

		self.stop.clear()
		self.enabled.set(True)
		self.ready = False
		self.outgoing = queue.Queue()
		self.incoming = queue.Queue()
		self.sequence = ctypes.windll.user32.GetClipboardSequenceNumber()
		self.worker = threading.Thread(target=self.run, daemon=True)
		self.worker.start()
		self.window.title(f"{self.title} | Clipboard: connecting...")
		self.timer = self.window.after(CLIPBOARD_POLL_MS, self.poll)
		return "break"

	def command(self, command: str, payload: bytes | None = None) -> bytes:
		process = subprocess.Popen(
			[*self.adb, "shell", command],
			stdin=subprocess.PIPE if payload else subprocess.DEVNULL,
			stdout=subprocess.PIPE,
			stderr=subprocess.PIPE,
			creationflags=subprocess.CREATE_NO_WINDOW
		)

		try:
			if payload:
				time.sleep(0.15)

			output, errors = process.communicate(payload, timeout=5)

		finally:
			if process.poll() is None:
				process.kill()
				process.wait()

		if process.returncode or errors:
			raise RuntimeError("Clipboard command failed")

		return output.replace(b"\r", b"")

	def connect(self):
		if self.command("getprop ro.build.version.sdk").strip() != b"17":
			raise RuntimeError("Unsupported clipboard protocol")

		self.service = "/system/bin/service call clipboard"
		self.package = "com.android.shell"
		if self.command("id").startswith(b"uid=0("):
			self.service = "su 1000 " + self.service
			self.package = "android"

	def parcel(self, command: str, payload: bytes | None = None) -> bytes:
		output = self.command(command, payload)
		blocks = re.findall(rb"(?:Parcel\(|0x[0-9a-f]{8}:)\s*([0-9a-f]{8}(?: +[0-9a-f]{8}){0,3})", output)
		data = b"".join(struct.pack("<I", int(word, 16)) for block in blocks for word in block.split())
		if data[:4] != bytes(4):
			raise RuntimeError("Clipboard service rejected the request")

		return data[4:]

	def read(self) -> str | None:
		data = self.parcel(f"{self.service} 2 s16 {self.package}")
		offset = 0

		def integer() -> int:
			nonlocal offset
			value = struct.unpack_from("<i", data, offset)[0]
			offset += 4
			return value

		def string() -> str | None:
			nonlocal offset
			length = integer()
			if length == -1:
				return None

			end = offset + length * 2
			if length < 0 or data[end:end + 2] != bytes(2):
				raise ValueError("Invalid clipboard string")

			value = data[offset:end].decode("utf-16-le")
			offset = (end + 5) & ~3
			return value

		if integer() != 1 or integer() != 1:
			return None

		string()
		if integer() != 1 or string() != "text/plain":
			return None

		if integer() != 0 or integer() != 1 or integer() != 1:
			return None

		text = string()
		if not text or integer() != -1 or integer() != 0 or integer() != 0:
			return None

		return text

	def write(self, text: str):
		encoded = text.encode("utf-16-le")
		padded = encoded + bytes(2)
		padded += bytes(-len(padded) % 4)
		words = " ".join(f"i32 {value}" for (value,) in struct.iter_unpack("<i", padded))
		args = (
			"1 i32 1 i32 1 s16 Solar i32 1 s16 text/plain i32 0 i32 1 i32 1 "
			f"i32 {len(encoded) // 2} {words} i32 -1 i32 0 i32 0 s16 {self.package}"
		)

		if len(args) < 900:
			self.parcel(f"{self.service} {args}")
			return

		payload = f"/system/bin/service call clipboard {args}\n".encode("ascii")
		shell = "su 1000 /system/bin/sh" if self.package == "android" else "/system/bin/sh"
		self.parcel(f"busybox stty raw -echo; busybox head -c {len(payload)} | {shell}", payload)

	def run(self):
		try:
			self.connect()
			previous = self.read()
			self.ready = True
			logger.info("Clipboard sharing enabled (bidirectional plain text)")
			while not self.stop.is_set():
				try:
					text = self.outgoing.get(timeout=CLIPBOARD_POLL_SECS)

				except queue.Empty:
					current = self.read()
					if current and current != previous and len(current) <= CLIPBOARD_LIMIT:
						self.incoming.put(current)
					elif current and current != previous:
						logger.warning(f"Clipboard text exceeds {CLIPBOARD_LIMIT} characters")

					previous = current
					continue

				if text is None or self.stop.is_set():
					return

				self.write(text)
				previous = text
				logger.debug("Clipboard synchronized: Windows to Android")

		except (OSError, RuntimeError, subprocess.SubprocessError, ValueError, struct.error) as e:
			logger.warning(f"Clipboard sharing unavailable: {type(e).__name__}")

		finally:
			self.stop.set()

	def poll(self):
		if self.stop.is_set():
			self.timer = None
			self.enabled.set(False)
			self.window.title(f"{self.title} | Clipboard: unavailable")
			return

		if self.ready:
			if self.window.title() != f"{self.title} | Clipboard: ON":
				self.window.title(f"{self.title} | Clipboard: ON")

			sequence = ctypes.windll.user32.GetClipboardSequenceNumber()
			if sequence != self.sequence:
				self.sequence = sequence
				try:
					text = self.window.clipboard_get()

				except tk.TclError:
					text = ""

				if text and len(text) <= CLIPBOARD_LIMIT:
					self.outgoing.put(text.replace("\r\n", "\n"))
				elif text:
					logger.warning(f"Clipboard text exceeds {CLIPBOARD_LIMIT} characters")

			else:
				try:
					text = self.incoming.get_nowait()

				except queue.Empty:
					text = ""

				if text:
					self.window.clipboard_clear()
					self.window.clipboard_append(text)
					self.sequence = ctypes.windll.user32.GetClipboardSequenceNumber()
					logger.debug("Clipboard synchronized: Android to Windows")

		self.timer = self.window.after(CLIPBOARD_POLL_MS, self.poll)

	def close(self):
		self.stop.set()
		self.enabled.set(False)
		if self.timer is not None:
			self.window.after_cancel(self.timer)
			self.timer = None

		if self.worker is not None:
			self.outgoing.put(None)
			self.worker.join(timeout=1)
			if not self.worker.is_alive():
				self.worker = None

			logger.info("Clipboard sharing disabled")

@final
class Streaming:
	"""View and control an Android tablet over USB.

	Args:
		adb (Path): Path to the ADB executable.
		serial (str | None, optional): Device serial number. Defaults to None to select the USB device.
	"""

	adb: list[str]
	capture: Capture
	started_at: float
	first_frame_at: float
	last_frame_at: float
	reported_at: float
	displayed: int
	changed: int
	reported_frames: int
	reported_changes: int
	last_frame: bytes | None
	display_timer: str | None

	def __init__(self, adb: Path, serial: str | None = None):
		target = ["-s", serial] if serial else ["-d"]
		self.adb = [str(adb), *target]
		self.capture = Capture(self.adb)
		self.started_at = 0.0
		self.first_frame_at = 0.0
		self.last_frame_at = 0.0
		self.reported_at = 0.0
		self.displayed = 0
		self.changed = 0
		self.reported_frames = 0
		self.reported_changes = 0
		self.last_frame = None
		self.display_timer = None

	def record_frame(self, frame: bytes):
		now = time.monotonic()
		self.last_frame_at = now
		self.displayed += 1
		if frame != self.last_frame:
			self.changed += 1
			self.last_frame = frame

		if self.displayed == 1:
			self.first_frame_at = self.reported_at = now
			self.reported_frames = self.reported_changes = 1
			logger.info(f"First frame displayed after {now - self.started_at:.2f}s")
			return

		elapsed = now - self.reported_at
		if elapsed >= STATS_INTERVAL_SECS:
			fps = (self.displayed - self.reported_frames) / elapsed
			updates = (self.changed - self.reported_changes) / elapsed
			logger.info(f"Display: {fps:.1f} FPS | Image changes: {updates:.1f}/s | Frames: {self.displayed}")
			self.reported_at = now
			self.reported_frames = self.displayed
			self.reported_changes = self.changed

	def display(self, window: tk.Tk, screen: ScreenLabel):
		self.display_timer = None
		try:
			frame = self.capture.frames.get_nowait()

		except queue.Empty:
			self.display_timer = window.after(REFRESH_MS, self.display, window, screen)
			return

		if isinstance(frame, str):
			screen.configure(text=frame, image="")
			return

		screen.image = tk.PhotoImage(data=frame, format="PPM")
		screen.configure(image=screen.image)
		self.record_frame(frame)
		self.display_timer = window.after(REFRESH_MS, self.display, window, screen)

	def setup_menu(self, window: tk.Tk, controls: Controls, clipboard: Clipboard):
		bar = tk.Menu(window, tearoff=False)
		window.configure(menu=bar)

		file_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="File", menu=file_menu, underline=0)
		file_menu.add_command(label="Exit", accelerator="Alt+F4", command=window.quit)

		edit_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="Edit", menu=edit_menu, underline=0)
		edit_menu.add_command(label="Paste as keystrokes", accelerator="Ctrl+V", command=controls.paste)
		edit_menu.add_checkbutton(
			label="Shared clipboard",
			accelerator="F8",
			variable=clipboard.enabled,
			command=clipboard.toggle
		)

		for title, keys in (("Device", DEVICE_KEYS), ("Keyboard", KEYBOARD_KEYS)):
			menu = tk.Menu(bar, tearoff=False)
			bar.add_cascade(label=title, menu=menu, underline=0)
			for key, (label, code) in keys.items():
				if key in ("F5", "Return", "Home"):
					menu.add_separator()

				shortcut = label if keys is KEYBOARD_KEYS else key
				menu.add_command(label=label, accelerator=shortcut, command=partial(controls.commands.put, code))

			if keys is DEVICE_KEYS:
				menu.add_separator()
				menu.add_command(label="Scroll up", command=partial(controls.scroll_center, 1))
				menu.add_command(label="Scroll down", command=partial(controls.scroll_center, -1))

		info_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="Info", menu=info_menu, underline=0)
		info_menu.add_command(label="Controls", command=partial(
			messagebox.showinfo,
			"Controls",
			"Left click to tap. Hold or drag to use native touch.\n"
			"Right click to go back. Middle click to go home.\n"
			"Use the mouse wheel to scroll at the pointer.\n\n"
			"Ctrl+V sends ASCII text as keystrokes.\n"
			"F8 toggles shared clipboard access. Copy text after enabling it, "
			"then use Paste on the tablet for Unicode text.",
			parent=window
		))
		info_menu.add_command(label="About", command=partial(
			messagebox.showinfo,
			"About",
			"Solar-Dashboard USB viewer\nAndroid versions before 4.4\n\n"
			"Screen streaming and remote control over ADB.\n\n"
			"Copyright 2026 Davide Scalisi\nGitHub: @LoZioo",
			parent=window
		))

	def run(self):
		"Run the viewer synchronously until the window closes."

		self.started_at = time.monotonic()
		target = "USB device (-d)" if self.adb[1] == "-d" else "explicit serial (-s)"
		logger.info(f"Connection: ADB shell | Target: {target} | Display refresh interval: {REFRESH_MS} ms")

		window = tk.Tk()
		window.title("Android < 4.4 | USB")
		window.protocol("WM_DELETE_WINDOW", window.quit)
		screen = ScreenLabel(window, text="Connecting to ADB...", borderwidth=0)
		screen.pack()
		controls = Controls(screen, self.adb)
		clipboard = Clipboard(window, screen, self.adb)
		self.setup_menu(window, controls, clipboard)
		logger.info("Clipboard sharing disabled by default. Press F8 to toggle.")

		self.capture.worker.start()
		try:
			self.display_timer = window.after(REFRESH_MS, self.display, window, screen)
			window.mainloop()

		finally:
			if self.display_timer is not None:
				window.after_cancel(self.display_timer)

			clipboard.close()
			controls.close()
			self.capture.close()
			window.destroy()
			now = time.monotonic()
			duration = now - self.started_at
			elapsed = self.last_frame_at - self.first_frame_at
			fps = (self.displayed - 1) / elapsed if elapsed > 0 else 0.0
			logger.info(f"Session: {duration:.1f}s | Frames: {self.displayed} | Changed frames: {self.changed} | Average: {fps:.1f} FPS")
