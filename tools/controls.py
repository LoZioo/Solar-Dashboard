
# Imports
# --------------------------------------------------------------------- #

import logging, queue, re, shlex, subprocess, threading
import tkinter as tk

# Constants
# --------------------------------------------------------------------- #

KEY_CODES = {
	"Escape": 4, "F1": 3, "F2": 82, "F3": 187, "F4": 84,
	"F5": 24, "F6": 25, "F7": 164,
	"Up": 19, "Down": 20, "Left": 21, "Right": 22,
	"Return": 66, "KP_Enter": 66, "Tab": 61, "BackSpace": 67,
	"Delete": 112, "Home": 122, "End": 123, "Prior": 92, "Next": 93
}

# Types
# --------------------------------------------------------------------- #

touch_t = tuple[str, int, int, int, int]
command_t = touch_t | str | int | None

# Classes
# --------------------------------------------------------------------- #

class Controls:
	screen: tk.Label
	adb: list[str]
	logger: logging.Logger
	commands: queue.Queue[command_t]
	worker: threading.Thread
	pressed: bool
	device: str | None
	orientation: int | None
	start: tuple[int, int] | None
	closed: threading.Event

	def __init__(self, screen: tk.Label, adb: list[str], logger: logging.Logger):
		self.screen = screen
		self.adb = adb
		self.logger = logger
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
		# Only use raw events for the verified multitouch protocol and axis ranges.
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
			self.logger.warning("Android input supports ASCII text only")
			self.screen.bell()
			return

		for character in text.replace("\r\n", "\n"):
			if character in "\r\n\t":
				self.commands.put(61 if character == "\t" else 66)

			elif character.isprintable():
				self.commands.put(character)

	def send_text(self, text: str):
		# Android 4.2 expands %s to a space. Keep literal percent signs separate.
		for part in re.findall(r"[^%*]+|[%*]", text):
			if part == "*":
				self.shell("input keyevent 17")
			else:
				# Older Android versions inject each character as a separate key event.
				self.shell("input text " + shlex.quote(part.replace(" ", "%s")), timeout=15)

	def raw_touch(self, action: str, x: int, y: int):
		if self.orientation is None:
			return

		# SurfaceOrientation is relative to the touch sensor, not the LCD panel.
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
		# Batch typed characters and skip stale motion events, preserving key and button order.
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
			# A timed-out command may have partially succeeded. Never replay it.
			if isinstance(e, subprocess.TimeoutExpired):
				self.logger.warning(f"ADB input timed out after {e.timeout}s. Continuing with the next command.")
			else:
				self.logger.error(f"ADB input failed: {type(e).__name__}. Continuing with the next command.")

			self.release_touch()

	def run(self):
		try:
			try:
				self.device = self.detect_touch()

			except (OSError, RuntimeError, subprocess.TimeoutExpired):
				self.logger.warning("Touch detection failed, using standard ADB input")

			self.logger.info("Native touch enabled" if self.device else "Using standard ADB input")
			command = self.commands.get()
			while command is not None and not self.closed.is_set():
				command = self.dispatch(command)

		except Exception:
			self.logger.exception("Remote input failed")

		finally:
			self.release_touch()

	def release_touch(self):
		try:
			if self.orientation is not None:
				self.raw_touch("cancel", 0, 0)

		except (OSError, RuntimeError, subprocess.TimeoutExpired):
			self.logger.warning("Could not confirm touch release")

		finally:
			self.start = None
			self.orientation = None

	def close(self):
		self.closed.set()
		self.commands.put(None)
		self.worker.join(timeout=2)
