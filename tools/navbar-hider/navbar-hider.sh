#!/system/bin/sh
# Runs on the tablet as root. Shows or hides the system bar each time the
# dashboard writes NAVBAR_HIDE to the browser console.
#
# Usage: navbar-hider.sh [show|stop]

PID_FILE="${NAV_BAR_PID_FILE:-/data/local/navbar-hider.pid}"
# This file exists while the bar is being shown or hidden.
BUSY_FILE="$PID_FILE.busy"
WALLPAPER_FILE="/data/system/users/0/wallpaper"
WALLPAPER_BACKUP="$PID_FILE.wallpaper"

# The system bar of this firmware shows its menu key (three dots) only after some
# events that a restart does not bring back. A configuration change is one of them:
# make the screen one pixel taller and put it back.
restore_menu_key() {
	size=$(dumpsys window </dev/null | grep 'init=')
	size=${size#*init=}
	size=${size%% *}
	[ -n "$size" ] || return 0
	am display-size "${size%x*}x$((${size#*x} + 1))" </dev/null >/dev/null 2>&1
	am display-size reset </dev/null >/dev/null 2>&1
}

# Ask the window manager, because the bar can also change without this script.
# The bar is hidden when the area left free by the system covers the whole screen.
bar_hidden() {
	policy=$(dumpsys window policy </dev/null)

	screen=${policy#*"mUnrestrictedScreen=(0,0) "}
	screen=${screen%%[!0-9x]*}

	stable=${policy#*"mStable=(0,0)-("}
	stable=${stable%%")"*}

	[ "$screen" = "${stable%,*}x${stable#*,}" ]
}

# Hiding the bar force-stops the system UI, which also draws the wallpaper. Android
# then deletes the picture chosen by the user, so keep a copy of it.
save_wallpaper() {
	if [ -f "$WALLPAPER_FILE" ]; then
		cat "$WALLPAPER_FILE" > "$WALLPAPER_BACKUP"
	elif [ -f "$WALLPAPER_BACKUP" ]; then
		rm "$WALLPAPER_BACKUP"
	fi
}

restore_wallpaper() {
	if [ -f "$WALLPAPER_BACKUP" ]; then
		cat "$WALLPAPER_BACKUP" > "$WALLPAPER_FILE"
		chown system.system "$WALLPAPER_FILE"
		chmod 600 "$WALLPAPER_FILE"
	fi

	# Android does not reconnect a static wallpaper by itself. Setting an empty
	# component does it, but it would also replace a live wallpaper.
	case "$(dumpsys wallpaper </dev/null)" in
		*com.android.systemui.ImageWallpaper*)
			service call wallpaper 2 i32 0 </dev/null >/dev/null 2>&1
			;;
	esac
}

show_bar() {
	am startservice -n com.android.systemui/.SystemUIService </dev/null >/dev/null 2>&1
	# The new bar needs a moment before it can take the change.
	sleep 4
	restore_menu_key
}

hide_bar() {
	save_wallpaper
	service call activity 42 s16 com.android.systemui </dev/null >/dev/null 2>&1
	# Android needs a moment to delete the wallpaper and report the new state.
	sleep 2
	restore_wallpaper
}

toggle_bar() {
	if bar_hidden; then
		show_bar
	else
		hide_bar
	fi
}

# Toggle in the background, so that the messages sent in the meantime are read
# and dropped now instead of being run afterwards.
request_toggle() {
	[ -f "$BUSY_FILE" ] && return 0
	: > "$BUSY_FILE"

	{
		toggle_bar
		rm "$BUSY_FILE"
	} </dev/null &
}

stop_listener() {
	[ -f "$PID_FILE" ] || return 0
	pid=$(cat "$PID_FILE")

	# After a reboot the number may belong to another process, or to this one.
	[ "$pid" != "$$" ] && case "$(cat "/proc/$pid/cmdline" 2>/dev/null)" in
		*navbar-hider.sh*)
			ps | while read -r user child parent rest; do
				[ "$parent" = "$pid" ] && kill "$child" 2>/dev/null
			done
			kill "$pid" 2>/dev/null
			;;
	esac

	rm "$PID_FILE"
}

if [ "$1" = "stop" ]; then
	stop_listener
	exit 0
fi

if [ "$1" = "show" ]; then
	show_bar
	exit 0
fi

# Keep running when the ADB shell that started the script closes.
trap '' HUP

stop_listener
echo $$ > "$PID_FILE"
# A reboot or a stop may have interrupted a toggle.
[ -f "$BUSY_FILE" ] && rm "$BUSY_FILE"

while true; do
	# Old messages must not be run again.
	logcat -c

	logcat -s browser | while read -r line; do
		case "$line" in
			*NAVBAR_HIDE*) request_toggle ;;
		esac
	done

	sleep 5
done
