# Solar-Dashboard

Solar-Dashboard is a project to display photovoltaic readings on older tablets using native HTML, CSS, and JavaScript. The dashboard and Home Assistant integration are in development. The connection method and sensor entities are still open.

The repository includes a Windows tool to view and control an Android tablet over USB. The reference device is a Miia MT-700A running Android 4.2.2 with the stock Android browser.

## USB setup on Windows

The viewer was tested with Python 3.12.3. It uses Tkinter and the Python standard library. No extra Python packages are required.

1. Install Python with Tkinter and add it to your system PATH.
2. Download [Android SDK Platform-Tools for Windows](https://developer.android.com/tools/releases/platform-tools) and extract the ZIP in the repository root. Check that `platform-tools/adb.exe` exists.
3. Enable USB debugging in the tablet's developer options and connect it with a USB data cable.
4. Open PowerShell in the repository root and check the connection.

```powershell
.\platform-tools\adb.exe devices
```

If the tablet shows as `unauthorized`, unlock it and accept the USB debugging prompt. Run the command again and check that the status is `device`.

## Start the viewer

The viewer selects the connected USB tablet by default. If you have multiple devices, set `ANDROID_SERIAL` to the serial number shown by `adb devices` in the same PowerShell session.

```powershell
$env:ANDROID_SERIAL = "YOUR_TABLET_SERIAL"
```

Run the viewer from the repository root.

```powershell
python .\tools\streaming_android_pre_4.4.py
```

Close the window to stop streaming. The viewer logs startup, shutdown, and errors in the terminal and in `logs/streaming_android_pre_4.4.log`.

On the rooted Miia MT-700A, the viewer can use LLVM for Windows with ARM support and LLD to compile a temporary capture program. It reads the active framebuffer and compresses the image before sending it over USB. The viewer checks for `clang.exe` under `%ProgramFiles%\LLVM\bin` and falls back to `screencap` if fast capture is unavailable.

## Remote controls

Use the mouse and keyboard in the viewer window. Click a text field on the tablet before typing.

| Input | Android action |
| --- | --- |
| Left click | Tap |
| Hold or drag with the left button | Long press or drag with native touch |
| Mouse wheel | Scroll |
| Right click or `Esc` | Back |
| Middle click or `F1` | Home |
| `F2`, `F3`, `F4` | Menu, recent apps, search |
| `F5`, `F6`, `F7` | Volume up, volume down, mute |
| Arrow keys, `Tab`, `Enter`, `Backspace`, `Delete` | Navigate and edit |
| Typing or `Ctrl+V` | Send ASCII text |

Use the tablet's on-screen keyboard for accented characters. Native touch requires root access and the supported touch controller. With standard ADB input, the viewer sends taps and swipes when you release the mouse button.

## Tablet compatibility

The viewer targets Android versions before 4.4. On the Miia MT-700A, the screen is 800 × 480 pixels in landscape. With the system bar visible, Android gives apps 800 × 432 pixels in landscape and 480 × 752 pixels in portrait. Measure the actual page area in the stock browser before setting the dashboard layout.

On other tablets, check that `screencap` returns RGBA pixels and the ADB shell inserts two carriage returns before each line feed. The viewer relies on both behaviors.
