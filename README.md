# Solar Retro Cottage

This project was built in close collaboration with agentic AI.

Solar Retro Cottage is a project to display photovoltaic readings on older tablets using native HTML, CSS, and JavaScript. The dashboard is in development. It reads the data from the Home Assistant REST API. The interface is inspired by the Solplanet app.

| Dawn in spring | Morning in winter |
| --- | --- |
| ![Dashboard at dawn in spring](images/dawn.png) | ![Dashboard on a winter morning](images/morning.png) |
| **Day in summer** | **Sunset in autumn** |
| ![Dashboard by day in summer](images/day.png) | ![Dashboard at sunset in autumn](images/sunset.png) |
| **Evening in summer** | **Christmas night** |
| ![Dashboard on a summer evening](images/evening.png) | ![Dashboard on a snowy Christmas night](images/night.png) |

The screenshots show sample readings, rendered at 800 × 480 in a desktop browser.

The repository includes a Windows tool to view and control an Android tablet over USB. The reference device is a Miia MT-700A running Android 4.2.2 with the stock Android browser.

## USB setup on Windows

The viewer was tested with Python 3.12.3. It uses Tkinter and the Python standard library. No extra Python packages are required.

1. Install Python with Tkinter and add it to your system PATH.
2. Download [Android SDK Platform-Tools for Windows](https://developer.android.com/tools/releases/platform-tools) and extract the ZIP in the repository root. Check that `platform-tools/adb.exe` exists.
3. Enable USB debugging in the tablet's developer options and connect it with a USB data cable.
4. Open Git Bash in the repository root and check the connection.

```bash
./platform-tools/adb.exe devices
```

If the tablet shows as `unauthorized`, unlock it and accept the USB debugging prompt. Run the command again and check that the status is `device`.

## Start the viewer

The viewer selects the connected USB tablet by default. If you have multiple devices, set `ANDROID_SERIAL` to the serial number shown by `adb devices` in the same shell session.

```bash
export ANDROID_SERIAL="YOUR_TABLET_SERIAL"
```

Run the viewer from the repository root.

```bash
python tools/streaming_android_pre_4.4.py
```

The optional `--serial` argument takes precedence over `ANDROID_SERIAL`. Run the following command to see the available settings and defaults.

```bash
python tools/streaming_android_pre_4.4.py --help
```

Close the window to stop streaming. The viewer writes debug logs to the terminal and to `logs/streaming_android_pre_4.4.log`.

On the rooted Miia MT-700A, the viewer can use LLVM for Windows with ARM support and LLD to compile a temporary capture program. It reads the active framebuffer and compresses the image before sending it over USB. The viewer checks for `clang.exe` under `%ProgramFiles%\LLVM\bin` and falls back to `screencap` if fast capture is unavailable.

## Project layout

The dashboard is in `www/`. There is no build step: `index.html` loads the scripts in order.

| Path | Content |
| --- | --- |
| `js/config.js` | Your settings. |
| `js/index.js` | Readings on screen, clock, buttons and start of the page. |
| `js/update.js` | Reload of the page when its files change. |
| `js/dashboard/` | Home Assistant, texts, cable flows, themes and weather. |
| `js/effects/` | Sky animations, holiday decorations and the mascot. |
| `css/` | Styles of the readings and controls, with the styles of the effects in `css/effects/`. |
| `images/` | Graphics. |

## Configure the dashboard

Copy the example file, then edit `www/js/config.js`. Git ignores it. Without this file the dashboard shows an alert and reloads when you press OK.

```bash
cp www/js/config.example.js www/js/config.js
```

The settings describe your Home Assistant. Everything else is automatic.

| Key | Meaning |
| --- | --- |
| `url` | Home Assistant address. Use the IP address: old tablets cannot resolve `.local` names. Leave it empty when Home Assistant serves the dashboard. |
| `entities` | Entity IDs of the solar, grid, battery and house powers, the battery level and the weather. `loadPower` and `weather` are optional. |
| `gridPositive` | `import` or `export`: what a positive grid power means. |
| `batteryPositive` | `discharge` or `charge`: what a positive battery power means. |

The page works without touching any setting. The language follows the device until someone taps the flag. The colours follow the time of day, and the sky follows the weather entity. The trees and the fields follow the season, the scene is decorated for the holidays, and a mascot lives around the house. Touch things to get an answer.

The gear button opens the settings, which each device keeps in its own browser:

| Tab | Settings |
| --- | --- |
| Look | Language, theme (automatic or one time of day) and the vehicle in the garage. |
| Animations | All, reduced or none. Mascot, holiday decorations and animated weather on or off. Use fewer animations to lighten an old tablet. |
| Connection | Seconds between two readings (5 by default) and access token of Home Assistant. |
| Tablet | Entity with the battery level of the tablet, none by default. See [battery-reporter](tools/battery-reporter/README.md). |
| Info | Time of the last reading and date of the dashboard. |

Changes to animations and connection apply when the window is closed, by reloading the page.

The guides describe it all:

- [Scene](docs/scene.md): time of day, weather, seasons, holidays and touch.
- [Mascot](docs/mascot.md): every activity and when it happens.

### Token and access

On each device, the dashboard asks for a Home Assistant long-lived access token and keeps it in the browser. Create it in your Home Assistant profile, preferably with a user that is not an administrator. Do not write it in `config.js`, because anyone who opens the page can read that file.

If the dashboard is not served by Home Assistant, add its address to the allowed CORS origins, without a trailing slash, for example `http://192.168.1.20:5500`.

- From Home Assistant 2026.8, use Settings > System > Network > HTTP server. Save and confirm the change when Home Assistant asks.
- On older versions, add the following to `configuration.yaml`, then restart Home Assistant.

```yaml
http:
  cors_allowed_origins:
    - http://192.168.1.20:5500
```

## Serve the dashboard

Run the following command from the repository root to serve the `www/` folder, then open `http://<computer address>:5500/` on the tablet. Press Ctrl+C to stop it.

```bash
python tools/serve.py
```

Use `--port` to change the port. Prefer this server to VS Code Live Server on the tablet: the reload script that Live Server adds to the page keeps the tablet CPU busy.

The page reloads by itself after its files change on the server, usually within two minutes. It asks for the date of one file every two seconds, so any HTTP server that sends `Last-Modified` or `ETag` works.

## Tablet compatibility

The viewer targets Android versions before 4.4. On the Miia MT-700A, the screen is 800 × 480 pixels in landscape. With the system bar visible, Android gives apps 800 × 432 pixels in landscape and 480 × 752 pixels in portrait. Measure the actual page area in the stock browser before setting the dashboard layout.

On other tablets, check that `screencap` returns RGBA pixels and the ADB shell inserts two carriage returns before each line feed. The viewer relies on both behaviors.

## System bar button

The stock browser cannot hide the Android system bar, so the dashboard button relies on a small script on the tablet. See [navbar-hider](tools/navbar-hider/README.md) to install it.

## Battery charge

A script on the tablet can report its battery level to Home Assistant, so that an automation switches the charger off and on. See [battery-reporter](tools/battery-reporter/README.md) to install it.

## License

Copyright 2026 Davide Scalisi (LoZioo). Licensed under the [Apache License 2.0](LICENSE).

This is an unofficial project, not affiliated with or endorsed by Anthropic. Claude and the Claude Code mascot, Clawd, belong to Anthropic, and the license of this repository does not cover them.
