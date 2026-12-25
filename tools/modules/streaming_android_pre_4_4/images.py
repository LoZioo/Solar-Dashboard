
# Imports
# --------------------------------------------------------------------- #

import ctypes, struct
import tkinter as tk

from ctypes import wintypes
from pathlib import Path

# Functions
# --------------------------------------------------------------------- #

def resize(frame: bytes, width: int, height: int) -> bytes:
	"Scale a binary PPM frame using nearest-neighbor sampling."

	_, size, _, pixels = frame.split(b"\n", 3)
	source_width, source_height = map(int, size.split())
	if (width, height) == (source_width, source_height):
		return frame

	columns = [3 * (x * source_width // width) for x in range(width)]
	rows = []
	last = -1
	for y in range(height):
		start = 3 * source_width * (y * source_height // height)
		if start == last:
			rows.append(rows[-1])
			continue

		row = pixels[start:start + 3 * source_width]
		rows.append(b"".join(row[x:x + 3] for x in columns))
		last = start

	return f"P6\n{width} {height}\n255\n".encode() + b"".join(rows)

def bitmap_data(frame: bytes, width: int, height: int) -> bytes:
	"Encode RGB pixels as a bottom-up 24-bit Windows bitmap."

	pixels = frame.split(b"\n", 3)[-1]
	stride = width * 3
	padding = bytes(-stride % 4)
	bgr = bytearray(len(pixels))
	bgr[0::3] = pixels[2::3]
	bgr[1::3] = pixels[1::3]
	bgr[2::3] = pixels[0::3]
	bitmap = struct.pack("<IiiHHIIiiII", 40, width, height, 1, 24, 0, 0, 0, 0, 0, 0)
	bitmap += b"".join(bgr[i:i + stride] + padding for i in range(len(bgr) - stride, -1, -stride))
	return bitmap

def save_image(path: Path, frame: bytes, image: tk.PhotoImage):
	"Save a screenshot using the format specified by its extension."

	format_name = path.suffix.lower()[1:]
	if format_name == "bmp":
		bitmap = bitmap_data(frame, image.width(), image.height())
		header = struct.pack("<2sIHHI", b"BM", 14 + len(bitmap), 0, 0, 54)
		path.write_bytes(header + bitmap)
	else:
		image.write(str(path), format=format_name)

def copy_image(window: tk.Tk, frame: bytes, image: tk.PhotoImage):
	"Publish PNG and a compatible 24-bit bitmap to the Windows clipboard."

	png = image.tk.call(str(image), "data", "-format", "png")
	if isinstance(png, str):
		png = png.encode("latin-1")

	bitmap = bitmap_data(frame, image.width(), image.height())

	user = ctypes.WinDLL("user32", use_last_error=True)
	memory = ctypes.WinDLL("kernel32", use_last_error=True)
	memory.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
	memory.GlobalAlloc.restype = wintypes.HGLOBAL
	memory.GlobalLock.argtypes = memory.GlobalUnlock.argtypes = memory.GlobalFree.argtypes = [wintypes.HGLOBAL]
	memory.GlobalLock.restype = ctypes.c_void_p
	user.OpenClipboard.argtypes = [wintypes.HWND]
	user.SetClipboardData.argtypes = [wintypes.UINT, wintypes.HANDLE]
	user.SetClipboardData.restype = wintypes.HANDLE
	png_format = user.RegisterClipboardFormatW("PNG")
	if not png_format or not user.OpenClipboard(window.winfo_id()):
		raise ctypes.WinError(ctypes.get_last_error())

	try:
		if not user.EmptyClipboard():
			raise ctypes.WinError(ctypes.get_last_error())

		for format_id, data in ((png_format, png), (8, bitmap)):
			handle = memory.GlobalAlloc(2, len(data))
			if not handle:
				raise ctypes.WinError(ctypes.get_last_error())

			try:
				address = memory.GlobalLock(handle)
				if not address:
					raise ctypes.WinError(ctypes.get_last_error())

				ctypes.memmove(address, data, len(data))
				memory.GlobalUnlock(handle)
				if not user.SetClipboardData(format_id, handle):
					raise ctypes.WinError(ctypes.get_last_error())

				handle = None

			finally:
				if handle:
					memory.GlobalFree(handle)

	finally:
		user.CloseClipboard()
