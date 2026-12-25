#!/system/bin/sh
# Runs on the tablet as root. Shows or hides the system bar each time the
# dashboard writes NAVBAR_HIDE to the browser console.
#
# Usage: navbar-hider.sh [show|stop]

PID_FILE="${NAV_BAR_PID_FILE:-/data/local/navbar-hider.pid}"
# This file exists while the bar is hidden.
HIDDEN_FILE="$PID_FILE.hidden"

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

show_bar() {
	am startservice -n com.android.systemui/.SystemUIService </dev/null >/dev/null 2>&1
	# The new bar needs a moment before it can take the change.
	sleep 4
	restore_menu_key
}

hide_bar() {
	service call activity 42 s16 com.android.systemui </dev/null >/dev/null 2>&1
}

toggle_bar() {
	if [ -f "$HIDDEN_FILE" ]; then
		show_bar
		rm "$HIDDEN_FILE"
	else
		hide_bar
		: > "$HIDDEN_FILE"
	fi
}

stop_listener() {
	[ -f "$PID_FILE" ] || return 0
	pid=$(cat "$PID_FILE")

	# After a reboot the number may belong to another process.
	case "$(cat "/proc/$pid/cmdline" 2>/dev/null)" in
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
	[ -f "$HIDDEN_FILE" ] && rm "$HIDDEN_FILE"
	exit 0
fi

# Keep running when the ADB shell that started the script closes.
trap '' HUP

stop_listener
echo $$ > "$PID_FILE"
# The bar is visible after a boot, and the installer shows it before starting.
[ -f "$HIDDEN_FILE" ] && rm "$HIDDEN_FILE"

while true; do
	# Old messages must not be run again.
	logcat -c

	logcat -s browser | while read -r line; do
		case "$line" in
			*NAVBAR_HIDE*) toggle_bar ;;
		esac
	done

	sleep 5
done
