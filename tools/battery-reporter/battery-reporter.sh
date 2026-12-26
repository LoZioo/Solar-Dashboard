#!/system/bin/sh
# Runs on the tablet as root. Sends the battery level to a Home Assistant
# webhook each time it changes.
#
# Usage: battery-reporter.sh [once|stop]

PID_FILE="${BATTERY_PID_FILE:-/data/local/battery-reporter.pid}"
# The address of the webhook, written by the installer.
URL_FILE="${BATTERY_URL_FILE:-/data/local/battery-reporter.url}"
CAPACITY_FILE="${BATTERY_CAPACITY_FILE:-/sys/class/power_supply/battery/capacity}"
# Seconds before a new try after a failed report, and the most a request may take.
RETRY=10
TIMEOUT=60
# Seconds after which an unchanged level is sent again, to show that the tablet is alive.
HEARTBEAT=600

# Set "level" without starting a process, because this runs every second.
read_level() {
	level=""
	read -r level 2>/dev/null < "$CAPACITY_FILE"
}

# Send the level read last.
report() {
	url=$(cat "$URL_FILE" 2>/dev/null)
	[ -n "$level" ] && [ -n "$url" ] || return 1

	busybox wget -q -O /dev/null "$url?level=$level" </dev/null >/dev/null 2>&1 &
	request=$!

	# This wget has no timeout of its own, and a stalled request would stop the loop.
	waited=0
	while kill -0 "$request" 2>/dev/null; do
		if [ "$waited" -ge "$TIMEOUT" ]; then
			kill "$request" 2>/dev/null
			break
		fi
		sleep 1
		waited=$((waited + 1))
	done

	wait "$request" 2>/dev/null
}

stop_reporter() {
	[ -f "$PID_FILE" ] || return 0
	pid=$(cat "$PID_FILE")

	# After a reboot the number may belong to another process, or to this one.
	[ "$pid" != "$$" ] && case "$(cat "/proc/$pid/cmdline" 2>/dev/null)" in
		*battery-reporter.sh*)
			ps | while read -r user child parent rest; do
				[ "$parent" = "$pid" ] && kill "$child" 2>/dev/null
			done
			kill "$pid" 2>/dev/null
			;;
	esac

	rm "$PID_FILE"
}

if [ "$1" = "stop" ]; then
	stop_reporter
	exit 0
fi

# A single report, to check the address. It prints whether it arrived.
if [ "$1" = "once" ]; then
	read_level
	if report; then
		echo "sent"
	else
		echo "failed"
	fi
	exit 0
fi

# Keep running when the ADB shell that started the script closes.
trap '' HUP

stop_reporter
echo $$ > "$PID_FILE"

# The level Home Assistant has received, and the seconds since then.
sent=""
age=0

while true; do
	read_level

	if [ -n "$level" ] && { [ "$level" != "$sent" ] || [ "$age" -ge "$HEARTBEAT" ]; }; then
		# A failed report is tried again until it arrives, such as at boot before
		# the Wi-Fi is connected. Each try sends the level of that moment.
		if report; then
			sent="$level"
			age=0
		else
			sleep "$RETRY"
			age=$((age + RETRY))
			continue
		fi
	fi

	sleep 1
	age=$((age + 1))
done
