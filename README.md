# Solar-Dashboard

Davide Scalisi ([LoZioo on GitHub](https://github.com/LoZioo)) vibe-coded this project using agentic AI.

Solar-Dashboard is a project to display photovoltaic readings on older tablets using native HTML, CSS, and JavaScript. The dashboard is in development and shows sample readings: the Home Assistant connection is not implemented yet. The interface is inspired by the Solplanet app.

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

The optional `--serial` argument takes precedence over `ANDROID_SERIAL`. Run the following command to see the available settings and defaults.

```powershell
python .\tools\streaming_android_pre_4.4.py --help
```

Close the window to stop streaming. The viewer writes debug logs to the terminal and to `logs/streaming_android_pre_4.4.log`.

On the rooted Miia MT-700A, the viewer can use LLVM for Windows with ARM support and LLD to compile a temporary capture program. It reads the active framebuffer and compresses the image before sending it over USB. The viewer checks for `clang.exe` under `%ProgramFiles%\LLVM\bin` and falls back to `screencap` if fast capture is unavailable.

## Configure the dashboard

Copy the example file, then edit `www/config.js`. Git ignores it. Without this file the dashboard shows an alert and reloads when you press OK.

```powershell
Copy-Item .\www\config.example.js .\www\config.js
```

The settings are in two groups, `api` and `dashboard`. The following `dashboard` settings work now.

| Key | Values | Effect |
| --- | --- | --- |
| `language` | `en`, `it` | Language until someone taps the flag. The tablet remembers that choice. |
| `theme` | `auto`, `dawn`, `morning`, `day`, `sunset`, `dusk`, `night` | Theme when the page opens. |
| `autoTheme` | `true`, `false` | Change the theme by itself during the day. With `false`, only the arrows change it. |

The `api` group is for the Home Assistant connection, which is not implemented yet. The dashboard still shows sample readings. Do not write a Home Assistant token in `config.js`, because anyone who opens the page can read it.

## Serve the dashboard

Run the following command from the repository root to serve the `www/` folder, then open `http://<computer address>:5500/` on the tablet. Press Ctrl+C to stop it.

```powershell
python .\tools\serve.py
```

Use `--port` to change the port. Prefer this server to VS Code Live Server on the tablet: the reload script that Live Server adds to the page keeps the tablet CPU busy.

## Tablet compatibility

The viewer targets Android versions before 4.4. On the Miia MT-700A, the screen is 800 × 480 pixels in landscape. With the system bar visible, Android gives apps 800 × 432 pixels in landscape and 480 × 752 pixels in portrait. Measure the actual page area in the stock browser before setting the dashboard layout.

On other tablets, check that `screencap` returns RGBA pixels and the ADB shell inserts two carriage returns before each line feed. The viewer relies on both behaviors.

## System bar button

The stock browser cannot hide the Android system bar, so the dashboard button relies on a small script on the tablet. See [navbar-hider](tools/navbar-hider/README.md) to install it.

## License

Copyright 2026 Davide Scalisi (LoZioo). Licensed under the [Apache License 2.0](LICENSE).
