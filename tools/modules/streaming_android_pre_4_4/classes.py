
# Imports
# --------------------------------------------------------------------- #

import contextlib, ctypes, io, os, queue, re, shlex, struct, subprocess, tempfile, threading, time, zlib
import tkinter as tk

from collections.abc import Callable, Iterator
from datetime import datetime
from enum import Enum
from functools import partial
from pathlib import Path
from tkinter import filedialog, messagebox
from typing import IO, final

# Local imports
# --------------------------------------------------------------------- #

from ..log import logger
from .images import copy_image, resize, save_image

# Constants
# --------------------------------------------------------------------- #

SCREENSHOT_DIR = Path(__file__).resolve().parents[3] / "screenshots"
SCREENSHOT_FORMATS = (("PNG", "*.png"), ("BMP", "*.bmp"), ("GIF", "*.gif"), ("PPM", "*.ppm"))
GITHUB_URL = "https://github.com/LoZioo"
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

KEYBOARD_SOURCE = """
extern int open(const char *, int);
extern int ioctl(int, unsigned long, ...);
extern int write(int, const void *, unsigned);
extern int read(int, void *, unsigned);
extern int close(int);
extern void _exit(int);
extern int usleep(unsigned);

static int fd;
static void key(int code, int value) {
	struct { int time[2]; short type, code; int value; } event = {{0, 0}, 1, code, value};
	if (write(fd, &event, sizeof(event)) < 0) _exit(1);
	event.type = event.code = event.value = 0;
	if (write(fd, &event, sizeof(event)) < 0) _exit(1);
}

static void attach(void) {
	// Linux uinput_user_dev on 32-bit ARM.
	struct { char name[80]; short id[4]; int axes[257]; } device = {
		"Solar USB keyboard", {3, 1, 1, 1}, {0}
	};
	fd = open("/dev/uinput", 1);
	if (fd < 0 || ioctl(fd, 0x40045564, 1) < 0) _exit(2);
	for (int code = 1; code <= 58; code++)
		if (ioctl(fd, 0x40045565, code) < 0) _exit(3);
	if (write(fd, &device, sizeof(device)) != sizeof(device) || ioctl(fd, 0x5501) < 0) _exit(4);
	usleep(350000);
}

void start(void) {
	fd = -1;
	if (write(1, "ready", 5) != 5) _exit(5);
	char command;
	while (read(0, &command, 1) == 1 && command != 'x') {
		if (command == 'r') {
			if (fd >= 0) {
				ioctl(fd, 0x5502);
				close(fd);
				fd = -1;
			}
		} else {
			if (fd < 0) attach();
			if (command == 'a' || command == 'c') {
				int code = command == 'a' ? 30 : 46;
				key(29, 1);
				key(code, 1);
				key(code, 0);
				key(29, 0);
			}
			usleep(100000);
		}
		if (write(1, "done", 4) != 4) _exit(6);
	}
	if (fd >= 0) ioctl(fd, 0x5502);
	_exit(0);
}
"""

# Types
# --------------------------------------------------------------------- #

touch_t = tuple[str, int, int, int, int]

class Shortcut(Enum):
	"Android keyboard combinations."

	SELECT_ALL = "a"
	COPY = "c"

command_t = touch_t | Shortcut | str | int | None

# Functions
# --------------------------------------------------------------------- #

@contextlib.contextmanager
def arm_program(adb: list[str], program: str, libraries: tuple[str, ...]) -> Iterator[str | None]:
	def adb_output(*args: str) -> bytes:
		return subprocess.check_output([*adb, *args], creationflags=subprocess.CREATE_NO_WINDOW, timeout=10)

	clang = Path(os.getenv("ProgramFiles", "C:/Program Files")) / "LLVM" / "bin" / "clang.exe"
	if not clang.is_file():
		logger.info("LLVM unavailable")
		yield None
		return

	with tempfile.TemporaryDirectory() as directory:
		root = Path(directory)
		source = root / "helper.c"
		binary = root / "helper"
		source.write_text(program, encoding="ascii")
		for library in libraries:
			adb_output("pull", f"/system/lib/{library}", str(root / library))

		subprocess.run(
			[
				str(clang), "--target=armv7a-linux-androideabi17", "-fuse-ld=lld",
				"-ffreestanding", "-fno-stack-protector", "-nostdlib", "-O2",
				"-Wl,-e,start,--dynamic-linker=/system/bin/linker,--allow-shlib-undefined",
				"-o", str(binary), str(source), *(str(root / library) for library in libraries)
			],
			creationflags=subprocess.CREATE_NO_WINDOW,
			check=True,
			timeout=15
		)

		remote = f"/data/local/tmp/solar-{root.name}"
		try:
			adb_output("push", str(binary), remote)
			adb_output("shell", "chmod", "700", remote)
			yield remote

		finally:
			adb_output("shell", "rm", "-f", remote)


# Classes
# --------------------------------------------------------------------- #

@final
class Capture:
	"""Read frames on a worker thread and queue them for the viewer.

	On supported devices, a temporary ARM program compresses the active framebuffer.
	The fallback uses screencap. Both paths undo the shell's double line-feed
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

		with arm_program(self.adb, CAPTURE_SOURCE, ("libc.so", "libz.so")) as remote:
			if not remote:
				return False

			self.stream(remote, compressed=True)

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
	"Display a frame at the largest size that fits the viewer."

	image: tk.PhotoImage
	source: tuple[int, int]

	def __init__(self, window: tk.Tk):
		super().__init__(window, text="Connecting to ADB...", borderwidth=0, background="black", foreground="white")
		self.source = (0, 0)
		self.place(relx=0.5, rely=0.5, anchor="center")

	def show(self, frame: bytes, width: int, height: int):
		self.image = tk.PhotoImage(data=resize(frame, width, height), format="PPM")
		self.configure(image=self.image, text="")

@final
class Keyboard:
	"Attach an Android hardware keyboard only during remote gestures and shortcuts."

	process: subprocess.Popen[bytes]
	stdin: IO[bytes]
	stdout: IO[bytes]
	attached: bool

	def __init__(self, adb: list[str], remote: str):
		self.process = subprocess.Popen(
			[*adb, "shell", f"busybox stty raw -echo; {remote}"],
			stdin=subprocess.PIPE,
			stdout=subprocess.PIPE,
			creationflags=subprocess.CREATE_NO_WINDOW
		)
		if self.process.stdin is None or self.process.stdout is None:
			self.process.kill()
			self.process.wait()
			raise RuntimeError("Virtual keyboard streams unavailable")

		self.stdin = self.process.stdin
		self.stdout = self.process.stdout
		self.attached = False
		try:
			self.exchange(b"", b"ready")

		except (OSError, RuntimeError):
			self.close()
			raise

	def exchange(self, command: bytes, expected: bytes = b"done"):
		timer = threading.Timer(3, self.process.kill)
		timer.start()
		try:
			if command:
				self.stdin.write(command)
				self.stdin.flush()

			if self.stdout.read(len(expected)) != expected:
				raise RuntimeError("Virtual keyboard unavailable")

		finally:
			timer.cancel()

	def attach(self):
		if not self.attached:
			self.exchange(b"t")
			self.attached = True

	def detach(self):
		if self.attached:
			self.exchange(b"r")
			self.attached = False

	def close(self):
		if self.stdin.closed:
			return

		self.process.kill()
		self.process.wait()
		self.stdin.close()
		self.stdout.close()

@final
class Controls:
	"""Send viewer input to Android in the order it arrives.

	Native touch uses the sensor orientation and requires a verified controller.
	Other devices receive taps and swipes through ADB. The worker batches text,
	coalesces consecutive pointer movements and never replays timed-out commands.
	"""

	screen: ScreenLabel
	adb: list[str]
	commands: queue.Queue[command_t]
	worker: threading.Thread
	pressed: bool
	device: str | None
	orientation: int | None
	start: tuple[int, int] | None
	closed: threading.Event
	keyboard: Keyboard | None
	copies: queue.Queue[str]
	clipboard_limit: int

	def __init__(self, screen: ScreenLabel, adb: list[str], clipboard_limit: int = CLIPBOARD_LIMIT):
		self.screen = screen
		self.adb = adb
		self.commands = queue.Queue()
		self.worker = threading.Thread(target=self.run, daemon=True)
		self.pressed = False
		self.device = None
		self.orientation = None
		self.start = None
		self.closed = threading.Event()
		self.keyboard = None
		self.copies = queue.Queue()
		self.clipboard_limit = clipboard_limit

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
		width, height = self.screen.source
		x = max(0, min(event.x * width // self.screen.image.width(), width - 1))
		y = max(0, min(event.y * height // self.screen.image.height(), height - 1))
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

		width, height = self.screen.source
		x = max(0, min(x * width // self.screen.image.width(), width - 1))
		y = y * height // self.screen.image.height()
		distance = height // 4
		start = max(distance, min(y, height - distance - 1))
		self.commands.put(("swipe", x, start, x, start + direction * distance))

	def scroll_center(self, direction: int):
		self.scroll_at(self.screen.winfo_width() // 2, self.screen.winfo_height() // 2, direction)

	def key(self, event: tk.Event) -> str:
		key = event.keysym.lower()
		if int(event.state) & 4 and key in ("a", "c"):
			logger.debug(f"Shortcut: Ctrl+{key.upper()}")
			self.commands.put(Shortcut(key))
		elif event.keysym in KEY_CODES:
			logger.debug(f"Key: {event.keysym}")
			self.commands.put(KEY_CODES[event.keysym])

		elif int(event.state) & 4 and event.keysym.lower() == "v":
			self.paste()

		elif event.char and event.char.isprintable():
			self.write(event.char)

		return "break"

	def paste(self):
		logger.info("Paste as keystrokes")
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
			if self.keyboard:
				try:
					self.keyboard.attach()

				except (OSError, RuntimeError):
					logger.warning("Virtual keyboard disconnected")
					self.keyboard.close()
					self.keyboard = None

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
			if self.keyboard:
				time.sleep(0.25)
				self.keyboard.detach()

	def hotkey(self, shortcut: Shortcut):
		if not self.keyboard:
			logger.warning("Ctrl shortcuts require the virtual keyboard")
			return

		try:
			self.keyboard.attach()
			if shortcut is not Shortcut.COPY:
				self.keyboard.exchange(shortcut.value.encode("ascii"))
				return

			selection = re.search(r"mCursorSelStart=(-?\d+) mCursorSelEnd=(-?\d+)", self.shell("dumpsys input_method"))
			reader = AndroidClipboard(self.adb)
			reader.connect()
			previous = reader.read()
			self.keyboard.exchange(shortcut.value.encode("ascii"))
			time.sleep(0.2)
			text = reader.read()
			if text == previous and (not selection or selection[1] == selection[2]):
				logger.debug("No new clipboard content")
			elif text and len(text) <= self.clipboard_limit:
				self.copies.put(text)
			elif text:
				logger.warning(f"Clipboard text exceeds {self.clipboard_limit} characters")

		finally:
			if self.start is None:
				self.keyboard.detach()

	def dispatch(self, command: touch_t | Shortcut | str | int) -> command_t:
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

	def execute(self, command: touch_t | Shortcut | str | int):
		try:
			if isinstance(command, Shortcut):
				logger.info(f"Keyboard action: {command.name}")
				self.hotkey(command)
			elif isinstance(command, int):
				logger.debug(f"Android key: {command}")
				self.shell(f"input keyevent {command}")
			elif isinstance(command, str):
				logger.debug(f"Typing {len(command)} characters")
				self.send_text(command)
			else:
				logger.debug(f"Touch: {command[0]} | Coordinates: {command[1:]}")
				self.touch(command)

		except (OSError, RuntimeError, subprocess.TimeoutExpired, ValueError, struct.error) as e:
			if isinstance(e, subprocess.TimeoutExpired):
				logger.warning(f"ADB input timed out after {e.timeout}s. Continuing with the next command.")
			else:
				logger.error(f"ADB input failed: {type(e).__name__}. Continuing with the next command.")

			self.release_touch()
			if self.keyboard and self.keyboard.process.poll() is not None:
				self.keyboard.close()
				self.keyboard = None

	def run(self):
		try:
			try:
				self.device = self.detect_touch()

			except (OSError, RuntimeError, subprocess.TimeoutExpired):
				logger.warning("Touch detection failed, using standard ADB input")

			touch = f"native ({self.device}), long press, live drag" if self.device else "standard ADB, swipe on release"
			logger.info(f"Input: {touch} | Features: tap, scroll, ASCII keyboard, paste, navigation and volume keys")
			with contextlib.ExitStack() as stack:
				if self.device:
					try:
						model = self.shell("getprop ro.product.model")
						if model == "MT-700A":
							remote = stack.enter_context(arm_program(self.adb, KEYBOARD_SOURCE, ("libc.so",)))
							if remote:
								self.keyboard = Keyboard(self.adb, remote)
								stack.callback(self.keyboard.close)
								logger.info("Virtual keyboard enabled")

					except (OSError, RuntimeError, subprocess.SubprocessError):
						logger.warning("Virtual keyboard unavailable")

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
				logger.debug("Native touch released")

			if self.keyboard and not self.closed.is_set():
				self.keyboard.detach()

		except (OSError, RuntimeError, subprocess.TimeoutExpired):
			logger.warning("Could not confirm input release")

		finally:
			self.start = None
			self.orientation = None

	def close(self):
		self.closed.set()
		self.commands.put(None)
		self.worker.join(timeout=5)

@final
class AndroidClipboard:
	"Exchange plain text with the Android 4.2 clipboard service."

	adb: list[str]
	service: str
	package: str

	def __init__(self, adb: list[str]):
		self.adb = adb
		self.service = ""
		self.package = ""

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

@final
class Clipboard:
	"""Synchronize plain text between Windows and Android while sharing is enabled.

	Only new copies propagate. Tkinter owns Windows clipboard access on the UI
	thread. The worker exchanges Android parcels without logging the text.
	"""

	window: tk.Tk
	android: AndroidClipboard
	stop: threading.Event
	worker: threading.Thread | None
	outgoing: queue.Queue[str | None]
	incoming: queue.Queue[str]
	sequence: int
	ready: bool
	title: str
	enabled: tk.BooleanVar
	timer: str | None
	limit: int
	poll_ms: int
	poll_secs: float

	def __init__(self, window: tk.Tk, screen: ScreenLabel, adb: list[str], limit: int, poll_ms: int, poll_secs: float):
		self.window = window
		self.android = AndroidClipboard(adb)
		self.stop = threading.Event()
		self.worker = None
		self.outgoing = queue.Queue()
		self.incoming = queue.Queue()
		self.sequence = 0
		self.ready = False
		self.title = window.title()
		self.enabled = tk.BooleanVar(master=window, value=False)
		self.timer = None
		self.limit = limit
		self.poll_ms = poll_ms
		self.poll_secs = poll_secs
		screen.bind("<F8>", self.toggle)

	def copy(self, text: str):
		logger.debug(f"Copying {len(text)} characters to Windows clipboard")
		self.window.clipboard_clear()
		self.window.clipboard_append(text)
		self.sequence = ctypes.windll.user32.GetClipboardSequenceNumber()

	def toggle(self, event: tk.Event | None = None) -> str:
		logger.info("Toggle shared clipboard")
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
		self.timer = self.window.after(self.poll_ms, self.poll)
		return "break"

	def run(self):
		try:
			self.android.connect()
			previous = self.android.read()
			self.ready = True
			logger.info("Clipboard sharing enabled (bidirectional plain text)")
			while not self.stop.is_set():
				try:
					text = self.outgoing.get(timeout=self.poll_secs)

				except queue.Empty:
					current = self.android.read()
					if current and current != previous and len(current) <= self.limit:
						self.incoming.put(current)
					elif current and current != previous:
						logger.warning(f"Clipboard text exceeds {self.limit} characters")

					previous = current
					continue

				if text is None or self.stop.is_set():
					return

				self.android.write(text)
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

				if text and len(text) <= self.limit:
					self.outgoing.put(text.replace("\r\n", "\n"))
				elif text:
					logger.warning(f"Clipboard text exceeds {self.limit} characters")

			else:
				try:
					text = self.incoming.get_nowait()

				except queue.Empty:
					text = ""

				if text:
					self.copy(text)
					logger.debug("Clipboard synchronized: Android to Windows")

		self.timer = self.window.after(self.poll_ms, self.poll)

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
		refresh_ms (int, optional): Frame polling interval. Defaults to REFRESH_MS.
		stats_interval (float, optional): Statistics interval in seconds. Defaults to STATS_INTERVAL_SECS.
		screenshot_dir (Path, optional): PNG destination. Defaults to SCREENSHOT_DIR.
		clipboard_limit (int, optional): Maximum shared text length. Defaults to CLIPBOARD_LIMIT.
		clipboard_poll_ms (int, optional): Windows clipboard polling interval. Defaults to CLIPBOARD_POLL_MS.
		clipboard_poll_secs (float, optional): Android polling interval. Defaults to CLIPBOARD_POLL_SECS.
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
	refresh_ms: int
	stats_interval: float
	screenshot_dir: Path
	clipboard_limit: int
	clipboard_poll_ms: int
	clipboard_poll_secs: float
	resize_timer: str | None
	view_size: tuple[int, int]

	def __init__(self,
		adb: Path,
		serial: str | None = None,
		refresh_ms: int = REFRESH_MS,
		stats_interval: float = STATS_INTERVAL_SECS,
		screenshot_dir: Path = SCREENSHOT_DIR,
		clipboard_limit: int = CLIPBOARD_LIMIT,
		clipboard_poll_ms: int = CLIPBOARD_POLL_MS,
		clipboard_poll_secs: float = CLIPBOARD_POLL_SECS
	):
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
		self.refresh_ms = refresh_ms
		self.stats_interval = stats_interval
		self.screenshot_dir = screenshot_dir
		self.clipboard_limit = clipboard_limit
		self.clipboard_poll_ms = clipboard_poll_ms
		self.clipboard_poll_secs = clipboard_poll_secs
		self.resize_timer = None
		self.view_size = (0, 0)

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
		if elapsed >= self.stats_interval:
			fps = (self.displayed - self.reported_frames) / elapsed
			updates = (self.changed - self.reported_changes) / elapsed
			logger.debug(f"Display: {fps:.1f} FPS | Image changes: {updates:.1f}/s | Frames: {self.displayed}")
			self.reported_at = now
			self.reported_frames = self.displayed
			self.reported_changes = self.changed

	def display(self, window: tk.Tk, screen: ScreenLabel):
		self.display_timer = None
		try:
			frame = self.capture.frames.get_nowait()

		except queue.Empty:
			self.display_timer = window.after(self.refresh_ms, self.display, window, screen)
			return

		if isinstance(frame, str):
			screen.configure(text=frame, image="")
			return

		if frame != self.last_frame:
			width, height = map(int, frame[:32].split(b"\n", 2)[1].split())
			size = (width, height)
			if screen.source != size:
				screen.source = size
				window.minsize(160, max(1, round(160 * height / width)))
				if not window.attributes("-fullscreen"):
					self.original_size(window, screen)
					self.view_size = size

			self.draw(screen, frame)

		self.record_frame(frame)
		self.display_timer = window.after(self.refresh_ms, self.display, window, screen)

	def draw(self, screen: ScreenLabel, frame: bytes):
		width, height = screen.source
		available_width, available_height = self.view_size
		if not available_width or not available_height:
			available_width, available_height = width, height

		scale = min(available_width / width, available_height / height)
		screen.show(frame, max(1, round(width * scale)), max(1, round(height * scale)))

	def original_size(self, window: tk.Tk, screen: ScreenLabel):
		if not screen.source[0]:
			return

		window.attributes("-fullscreen", False)
		window.state("normal")
		width, height = screen.source
		window.geometry(f"{width}x{height}")
		logger.info(f"Original size: {width}x{height}")

	def configure(self, event: tk.Event, window: tk.Tk, screen: ScreenLabel):
		if event.widget != window or not self.last_frame:
			return

		if self.resize_timer:
			window.after_cancel(self.resize_timer)

		self.resize_timer = window.after(100, self.fit, window, screen)

	def fit(self, window: tk.Tk, screen: ScreenLabel):
		self.resize_timer = None
		if self.last_frame is None:
			return

		width, height = window.winfo_width(), window.winfo_height()
		source_width, source_height = screen.source
		if window.state() == "normal" and not window.attributes("-fullscreen"):
			if width != self.view_size[0] or height == self.view_size[1]:
				height = max(1, round(width * source_height / source_width))
			else:
				width = max(1, round(height * source_width / source_height))

			if (width, height) != (window.winfo_width(), window.winfo_height()):
				window.geometry(f"{width}x{height}")

		if (width, height) == self.view_size:
			return

		self.view_size = (width, height)
		logger.debug(f"Viewer size: {width}x{height}")
		self.draw(screen, self.last_frame)

	def screenshot(self, window: tk.Tk, copy: bool, save_as: bool = False):
		frame = self.last_frame
		if not frame:
			window.bell()
			return

		try:
			image = tk.PhotoImage(data=frame, format="PPM")
			if copy:
				copy_image(window, frame, image)
				logger.info("Screenshot copied to Windows clipboard")
			else:
				name = datetime.now().strftime("screen-%Y%m%d-%H%M%S-%f")
				if save_as:
					filename = filedialog.asksaveasfilename(
						parent=window,
						title="Save screenshot as",
						initialdir=str(self.screenshot_dir),
						initialfile=name,
						defaultextension=".png",
						filetypes=SCREENSHOT_FORMATS
					)
					if not filename:
						return

					path = Path(filename)
					if path.suffix.lower() not in (".png", ".bmp", ".gif", ".ppm"):
						messagebox.showerror("Screenshot", "Choose a PNG, BMP, GIF or PPM file.", parent=window)
						return
				else:
					self.screenshot_dir.mkdir(parents=True, exist_ok=True)
					path = self.screenshot_dir / f"{name}.png"

				save_image(path, frame, image)
				logger.info(f'Screenshot saved to "{path}"')
				messagebox.showinfo("Screenshot", f"Saved to {path}", parent=window)

		except (OSError, tk.TclError):
			logger.exception("Screenshot failed")
			messagebox.showerror("Screenshot", "Could not export the screenshot.", parent=window)

	def bind_screenshot_shortcut(self, window: tk.Tk, screen: ScreenLabel, action: Callable[[], None]):
		# A Windows hotkey can consume C before Tk receives it. Check the chord
		# only while both modifiers are held and the viewer is in the foreground.
		user = ctypes.windll.user32
		checking = False
		copied = False

		def copy(event: tk.Event | None = None) -> str:
			nonlocal copied
			if not copied:
				copied = True
				action()

			return "break"

		def reset(event: tk.Event):
			nonlocal copied
			copied = False

		def check():
			nonlocal checking, copied
			handle = user.GetAncestor(window.winfo_id(), 2)
			if user.GetForegroundWindow() != handle or not all(
				user.GetAsyncKeyState(key) & 0x8000 for key in (0x11, 0x10)
			):
				checking = copied = False
				return

			if user.GetAsyncKeyState(0x43) & 0x8000:
				copy()
			else:
				copied = False

			window.after(12, check)

		def start(event: tk.Event):
			nonlocal checking
			if not checking:
				checking = True
				check()

		for modifier in ("Control_L", "Control_R", "Shift_L", "Shift_R"):
			screen.bind(f"<KeyPress-{modifier}>", start)

		screen.bind("<Control-Shift-C>", copy)
		screen.bind("<Control-Shift-c>", copy)
		screen.bind("<KeyRelease-c>", reset)
		screen.bind("<KeyRelease-C>", reset)

	def setup_menu(self, window: tk.Tk, controls: Controls, clipboard: Clipboard):
		def add_action(menu: tk.Menu, label: str, action: Callable[[], object], shortcut: str = ""):
			def invoke():
				logger.info(f"Menu: {label}")
				action()

			menu.add_command(label=label, accelerator=shortcut, command=invoke)

		bar = tk.Menu(window, tearoff=False)
		window.configure(menu=bar)

		file_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="File", menu=file_menu, underline=0)
		save_screenshot = partial(self.screenshot, window, False)
		add_action(file_menu, "Save screenshot", save_screenshot, "Ctrl+S")
		controls.screen.bind("<Control-s>", lambda event: save_screenshot())
		save_as = partial(self.screenshot, window, False, save_as=True)
		add_action(file_menu, "Save screenshot as...", save_as, "Ctrl+Shift+S")
		controls.screen.bind("<Control-Shift-S>", lambda event: save_as())
		controls.screen.bind("<Control-Shift-s>", lambda event: save_as())
		file_menu.add_separator()
		add_action(file_menu, "Exit", window.quit, "Alt+F4")

		edit_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="Edit", menu=edit_menu, underline=0)
		add_action(edit_menu, "Select all", partial(controls.commands.put, Shortcut.SELECT_ALL), "Ctrl+A")
		add_action(edit_menu, "Copy", partial(controls.commands.put, Shortcut.COPY), "Ctrl+C")

		add_action(edit_menu, "Paste as keystrokes", controls.paste, "Ctrl+V")
		copy_screenshot = partial(self.screenshot, window, True)
		add_action(edit_menu, "Copy screenshot", copy_screenshot, "Ctrl+Shift+C")
		self.bind_screenshot_shortcut(window, controls.screen, copy_screenshot)
		edit_menu.add_separator()
		edit_menu.add_checkbutton(
			label="Shared clipboard",
			accelerator="F8",
			variable=clipboard.enabled,
			command=clipboard.toggle
		)

		view_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="View", menu=view_menu, underline=0)
		fullscreen = tk.BooleanVar(master=window, value=False)

		def toggle_fullscreen(event: tk.Event | None = None) -> str:
			if event is not None:
				fullscreen.set(not fullscreen.get())

			window.attributes("-fullscreen", fullscreen.get())
			logger.info(f"Fullscreen: {fullscreen.get()}")
			return "break"

		def original():
			fullscreen.set(False)
			self.original_size(window, controls.screen)

		view_menu.add_checkbutton(label="Fullscreen", accelerator="Ctrl+F", variable=fullscreen, command=toggle_fullscreen)
		add_action(view_menu, "Original size", original, "Ctrl+O")
		controls.screen.bind("<Control-f>", toggle_fullscreen)
		controls.screen.bind("<F11>", toggle_fullscreen)
		for key in ("o", "O", "0", "KP_0"):
			controls.screen.bind(f"<Control-{key}>", lambda event: original())

		controls.screen.bind("<Alt-F4>", lambda event: window.quit())
		window.bind("<Configure>", partial(self.configure, window=window, screen=controls.screen))

		for title, keys in (("Device", DEVICE_KEYS), ("Keyboard", KEYBOARD_KEYS)):
			menu = tk.Menu(bar, tearoff=False)
			bar.add_cascade(label=title, menu=menu, underline=0)
			for key, (label, code) in keys.items():
				if key in ("F5", "Return", "Home"):
					menu.add_separator()

				shortcut = "" if keys is KEYBOARD_KEYS else key
				add_action(menu, label, partial(controls.commands.put, code), shortcut)

			if keys is DEVICE_KEYS:
				menu.add_separator()
				add_action(menu, "Scroll up", partial(controls.scroll_center, 1))
				add_action(menu, "Scroll down", partial(controls.scroll_center, -1))

		info_menu = tk.Menu(bar, tearoff=False)
		bar.add_cascade(label="Info", menu=info_menu, underline=0)
		add_action(info_menu, "About", partial(
			messagebox.showinfo,
			"About",
			"Solar-Retro-Cottage USB viewer\nAndroid versions before 4.4\n\n"
			"Screen streaming and remote control over ADB.\n\n"
			f"Copyright 2026 Davide Scalisi\n{GITHUB_URL}",
			parent=window
		))

	def run(self):
		"Run the viewer synchronously until the window closes."

		self.started_at = time.monotonic()
		target = "USB device (-d)" if self.adb[1] == "-d" else "explicit serial (-s)"
		logger.info(f"Connection: ADB shell | Target: {target} | Display refresh interval: {self.refresh_ms} ms")

		window = tk.Tk()
		window.title("Android < 4.4 | USB")
		window.protocol("WM_DELETE_WINDOW", window.quit)
		window.configure(background="black")
		window.geometry("320x180")
		window.minsize(160, 96)
		screen = ScreenLabel(window)
		controls = Controls(screen, self.adb, self.clipboard_limit)
		clipboard = Clipboard(
			window, screen, self.adb, self.clipboard_limit, self.clipboard_poll_ms, self.clipboard_poll_secs
		)
		self.setup_menu(window, controls, clipboard)

		def copy_selection():
			try:
				clipboard.copy(controls.copies.get_nowait())

			except queue.Empty:
				pass

			window.after(self.clipboard_poll_ms, copy_selection)

		copy_selection()
		logger.info("Clipboard sharing disabled by default. Press F8 to toggle.")

		self.capture.worker.start()
		try:
			self.display_timer = window.after(self.refresh_ms, self.display, window, screen)
			window.mainloop()

		finally:
			if self.display_timer is not None:
				window.after_cancel(self.display_timer)

			if self.resize_timer:
				window.after_cancel(self.resize_timer)

			clipboard.close()
			controls.close()
			self.capture.close()
			window.destroy()
			now = time.monotonic()
			duration = now - self.started_at
			elapsed = self.last_frame_at - self.first_frame_at
			fps = (self.displayed - 1) / elapsed if elapsed > 0 else 0.0
			logger.debug(f"Session: {duration:.1f}s | Frames: {self.displayed} | Changed frames: {self.changed} | Average: {fps:.1f} FPS")
