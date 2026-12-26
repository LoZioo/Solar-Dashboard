# Solar-Dashboard

This project was built in close collaboration with agentic AI.

Solar-Dashboard is a project to display photovoltaic readings on older tablets using native HTML, CSS, and JavaScript. The dashboard is in development. It reads the data from the Home Assistant REST API. The interface is inspired by the Solplanet app.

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

```powershell
Copy-Item .\www\js\config.example.js .\www\js\config.js
```

The settings describe your Home Assistant. Everything else is automatic.

| Key | Meaning |
| --- | --- |
| `url` | Home Assistant address. Use the IP address: old tablets cannot resolve `.local` names. Leave it empty when Home Assistant serves the dashboard. |
| `pollSeconds` | Seconds between two readings. The default is 5. Keep 5 or more on old tablets. |
| `entities` | Entity IDs of the solar, grid, battery and house powers, the battery level and the weather. `loadPower` and `weather` are optional. |
| `gridPositive` | `import` or `export`: what a positive grid power means. |
| `batteryPositive` | `discharge` or `charge`: what a positive battery power means. |

The page needs no settings:

- The language is the one of the device, Italian or English, until someone taps the flag. The browser remembers that choice.
- The theme follows the time of day. A theme chosen with the arrows lasts until the next time of day. Add `?theme=<name>` to the address to open with `dawn`, `morning`, `day`, `sunset`, `dusk` or `night`.
- Clouds, birds, fireflies and the weather are always animated.
- The scene is decorated for Christmas, New Year, Epiphany, Valentine's Day, Carnival, Easter and Halloween. Add `?holiday=halloween` to the address to try one.

The sky follows the weather entity. Clouds gather when it is partly cloudy. With overcast, rain, storm, fog or snow the sun, the moon and the stars disappear behind a grey sky, and snow also whitens the ground. Rain leaves puddles on the ground, and snow leaves small piles.

The mascot walks around the house, reacts to the weather and the readings, and goes indoors, where the upper windows show what it does. It also reacts to the plant: it dozes off when the battery is low, celebrates a full one, switches lights off when the house uses a lot, sends parcels to the grid and fries eggs on sunny panels. Visitors and hobbies depend on the weather and the hour, happen at random, and are spaced out, with a short rest between one and the next. Touch the mascot and it waves, somersaults or blushes, and too many touches offend it. Touch the house to knock, or the lawn to call the mascot there. The sun winks, the moon drops a star, a cloud rains on its own, a tree sheds its leaves, the panels tell what they make and the garage honks. A drone delivers parcels, a balloon crosses the sky, a hedgehog passes in the evening, and there is laundry to hang. An owl watches at night, a snail and a frog come out after the rain, chicks hatch in spring and birds eat at the feeder in winter. There is a sled and an ice rink for the snow, a bench to read on, a lemonade stand in summer and letters from the sweetheart. It pedals when the battery runs low, has dinner by candlelight when nothing comes from the grid, and a pinwheel turns faster the more the panels produce. It wakes up in the morning, runs to bed after midnight, wears pyjamas on Sunday and parties on Friday night. Friends and a sweetheart come to visit. The garage opens onto a workshop and a car, which gets washed, repaired, charged with spare solar power and taken shopping. A vegetable garden, a puppy, a tree house, solar records and medals for a day without grid power build up over time: each device remembers them in its browser. The trees and the fields follow the season: blossom in spring, fruit and sunflowers in summer, red leaves, mushrooms and pumpkins in autumn, snow caps and holly in winter. Add `?season=spring`, `summer`, `autumn` or `winter` to try one. To watch one behaviour, add `?mascot=<name>` to the address, for example `sleep`, `clean`, `football`, `balloon`, `snowman` or `cook`. To try an effect, add `?weather=<condition>`, for example `snowy` or `lightning-rainy`. Snow also replaces rain at Christmas time, from 1 December to 6 January, and at 2° or less all year. The icon next to the date keeps showing the real weather.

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

Add `?demo=1`, `2`, `3` or `4` to the address to see sample readings without Home Assistant.

## Serve the dashboard

Run the following command from the repository root to serve the `www/` folder, then open `http://<computer address>:5500/` on the tablet. Press Ctrl+C to stop it.

```powershell
python .\tools\serve.py
```

Use `--port` to change the port. Prefer this server to VS Code Live Server on the tablet: the reload script that Live Server adds to the page keeps the tablet CPU busy.

The page reloads by itself after its files change on the server, usually within two minutes. It asks for the date of one file every two seconds, so any HTTP server that sends `Last-Modified` or `ETag` works.

## Tablet compatibility

The viewer targets Android versions before 4.4. On the Miia MT-700A, the screen is 800 × 480 pixels in landscape. With the system bar visible, Android gives apps 800 × 432 pixels in landscape and 480 × 752 pixels in portrait. Measure the actual page area in the stock browser before setting the dashboard layout.

On other tablets, check that `screencap` returns RGBA pixels and the ADB shell inserts two carriage returns before each line feed. The viewer relies on both behaviors.

## System bar button

The stock browser cannot hide the Android system bar, so the dashboard button relies on a small script on the tablet. See [navbar-hider](tools/navbar-hider/README.md) to install it.

## License

Copyright 2026 Davide Scalisi (LoZioo). Licensed under the [Apache License 2.0](LICENSE).
