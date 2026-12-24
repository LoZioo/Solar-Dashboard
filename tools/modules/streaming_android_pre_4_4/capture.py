"Capture Android screen frames over USB and convert them to PPM images."

# Imports
# --------------------------------------------------------------------- #

import io, os, queue, struct, subprocess, tempfile, threading, zlib

from pathlib import Path
from typing import final

# Local imports
# --------------------------------------------------------------------- #

from ..log import logger

# Constants
# --------------------------------------------------------------------- #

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
		clang = Path(os.getenv("ProgramFiles", "C:/Program Files")) / "LLVM" / "bin" / "clang.exe"
		if not clang.is_file() or self.adb_output("shell", "getprop ro.product.model").strip() != b"MT-700A":
			return False

		if not self.adb_output("shell", "id").startswith(b"uid=0("):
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
				logger.info("Using compressed framebuffer capture")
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
			logger.info("Using screencap")
			self.stream("while true; do screencap || break; done", compressed=False)

	def receive(self):
		try:
			self.capture()

		except Exception as e:
			logger.exception("Screen capture failed")
			self.frames.put(str(e))
