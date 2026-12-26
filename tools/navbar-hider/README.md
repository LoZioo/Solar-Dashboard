# navbar-hider

Show or hide the Android system bar from a button on the dashboard. The stock browser has no way to do it, so a script on the tablet does it.

This script is needed because Android versions as old as the one on the reference tablet (4.2.2) cannot keep the navigation bar hidden. Immersive mode, which lets an app do that, arrived in Android 4.4.

The button, the installer, the uninstaller, the wallpaper restore and the start at boot were tested on the tablet on 2026-12-26.

## How it works

1. The dashboard button writes `NAVBAR_HIDE` to the browser console.
2. The stock browser copies console messages to the Android log with the `browser` tag.
3. `navbar-hider.sh` runs on the tablet as root, reads that log, and hides or shows the bar. It asks the Android window manager whether the bar is visible, so the button works even if the bar was shown or hidden in another way.

Presses made while the bar is changing are ignored.

Hiding the bar force-stops the Android system UI, which also draws the home screen wallpaper. Android then deletes the picture and shows the factory one, so the script saves a copy first, puts it back and reconnects the wallpaper.

Showing the bar restarts the Android system UI. On the Miia firmware the new bar lacks the menu key (three dots), so the script then makes the screen one pixel taller and resets it, which brings the key back. This takes a few seconds. It also clears any screen size set with `am display-size`.

## Requirements

- A tablet with a root ADB shell. The Miia MT-700A firmware provides it, so no root manager is needed.
- Firmware that runs `/system/etc/install-recovery.sh` at boot. The installer checks this.
- USB debugging enabled.
- Git Bash, and `platform-tools/adb.exe` in the repository root.

## Install

Run the installer from the repository root. It also starts the script, so you can try the button right away.

```bash
./tools/navbar-hider/install.sh
```

If you have multiple devices, set `ANDROID_SERIAL` first. To use another copy of ADB, set `ADB` to its path.

The installer changes two things in `/system`:

- It copies the script to `/system/xbin/navbar-hider.sh`.
- It adds a marked block to `/system/etc/install-recovery.sh` to start the script at boot, creating the file if needed.

## Check

1. Reload the dashboard on the tablet and press the system bar button twice.
2. With the bar hidden, check that touch still works.
3. Reboot the tablet and press the button again.

If nothing happens, watch the log while you press the button. A line with `NAVBAR_HIDE` should appear.

```bash
./platform-tools/adb.exe logcat -s browser
```

Private browsing is expected to keep console messages out of the log.

## Uninstall

```bash
./tools/navbar-hider/uninstall.sh
```

This stops the script, removes it and its boot block, and shows the system bar. Other lines in the boot script are kept.

## Without the dashboard

While the bar is hidden there are no Back and Home buttons. If the dashboard is not available, show the bar from the PC.

```bash
./platform-tools/adb.exe shell /system/bin/sh /system/xbin/navbar-hider.sh show
```

Any page open in the stock browser can send the message. It can only show or hide the bar.
