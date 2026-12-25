#!/system/bin/sh
# Runs on the tablet as root. Shows or hides the system bar when the dashboard
# writes NAV_BAR_SHOW or NAV_BAR_HIDE to the browser console.
#
# Usage: navbar-hider.sh [stop]

PID_FILE="${NAV_BAR_PID_FILE:-/data/local/navbar-hider.pid}"

show_bar() {
	am startservice -n com.android.systemui/.SystemUIService </dev/null >/dev/null 2>&1
}

hide_bar() {
	service call activity 42 s16 com.android.systemui </dev/null >/dev/null 2>&1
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

# Keep running when the ADB shell that started the script closes.
trap '' HUP

stop_listener
echo $$ > "$PID_FILE"

while true; do
	# Old messages must not be run again.
	logcat -c

	logcat -s browser | while read -r line; do
		case "$line" in
			*NAV_BAR_SHOW*) show_bar ;;
			*NAV_BAR_HIDE*) hide_bar ;;
		esac
	done

	sleep 5
done
