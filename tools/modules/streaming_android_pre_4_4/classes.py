"Display the tablet screen and forward mouse and keyboard events over ADB."

# Imports
# --------------------------------------------------------------------- #

import io, os, queue, re, shlex, struct, subprocess, tempfile, threading, time, zlib
import tkinter as tk

from pathlib import Path
from typing import final

# Local imports
# --------------------------------------------------------------------- #

from ..log import logger

# Constants
# --------------------------------------------------------------------- #

REFRESH_MS = 25
STATS_INTERVAL_SECS = 10
KEY_CODES = {
	"Escape": 4, "F1": 3, "F2": 82, "F3": 187, "F4": 84,
	"F5": 24, "F6": 25, "F7": 164,
	"Up": 19, "Down": 20, "Left": 21, "Right": 22,
	"Return": 66, "KP_Enter": 66, "Tab": 61, "BackSpace": 67,
	"Delete": 112, "Home": 122, "End": 123, "Prior": 92, "Next": 93
}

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
		screen.bind("<Button-3>", lambda event: self.commands.put(4))
		screen.bind("<Button-2>", lambda event: self.commands.put(3))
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
		if not self.screen.cget("image") or self.pressed:
			return

		_, x, y, _, height = self.point(event, "scroll")
		distance = height // 4
		direction = 1 if event.delta > 0 else -1
		start = max(distance, min(y, height - distance - 1))
		self.commands.put(("swipe", x, start, x, start + direction * distance))

	def key(self, event: tk.Event) -> str:
		if event.keysym in KEY_CODES:
			self.commands.put(KEY_CODES[event.keysym])

		elif int(event.state) & 4 and event.keysym.lower() == "v":
			try:
				self.write(self.screen.clipboard_get())

			except tk.TclError:
				self.screen.bell()

		elif event.char and event.char.isprintable():
			self.write(event.char)

		return "break"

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
		try:
			frame = self.capture.frames.get_nowait()

		except queue.Empty:
			window.after(REFRESH_MS, self.display, window, screen)
			return

		if isinstance(frame, str):
			screen.configure(text=frame, image="")
			return

		screen.image = tk.PhotoImage(data=frame, format="PPM")
		screen.configure(image=screen.image)
		self.record_frame(frame)
		window.after(REFRESH_MS, self.display, window, screen)

	def run(self):
		"Run the viewer synchronously until the window closes."

		self.started_at = time.monotonic()
		target = "USB device (-d)" if self.adb[1] == "-d" else "explicit serial (-s)"
		logger.info(f"Connection: ADB shell | Target: {target} | Display refresh interval: {REFRESH_MS} ms")

		window = tk.Tk()
		window.title("Android < 4.4 | USB")
		screen = ScreenLabel(window, text="Connessione ADB...", borderwidth=0)
		screen.pack()
		controls = Controls(screen, self.adb)

		self.capture.worker.start()
		try:
			window.after(REFRESH_MS, self.display, window, screen)
			window.mainloop()

		finally:
			controls.close()
			self.capture.close()
			now = time.monotonic()
			duration = now - self.started_at
			elapsed = self.last_frame_at - self.first_frame_at
			fps = (self.displayed - 1) / elapsed if elapsed > 0 else 0.0
			logger.info(f"Session: {duration:.1f}s | Frames: {self.displayed} | Changed frames: {self.changed} | Average: {fps:.1f} FPS")
