#!/usr/bin/env bash
# Install the battery reporter on the tablet and start it.
#
# Usage: install.sh http://<address>:8123/api/webhook/<id>

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

url="${1:-}"
# The wget of the tablet speaks HTTP only.
[[ "$url" =~ ^http://[A-Za-z0-9._-]+(:[0-9]+)?/api/webhook/[A-Za-z0-9_-]+$ ]] ||
	fail "give the webhook address, such as http://192.168.1.10:8123/api/webhook/<id>"

check_device

# Android must run the boot script, or the reporter would not survive a reboot.
case "$(device "cat /init*.rc")" in
	*"$BOOT_PATH"*) ;;
	*) fail "this firmware does not run $BOOT_PATH at boot" ;;
esac

[ -n "$(device "cat /sys/class/power_supply/battery/capacity")" ] || fail "cannot read the battery level"

work=$(mktemp -d)
trap 'rm -rf "$work"; system_read_only' EXIT

tr -d '\r' < "$REPO_DIR/tools/battery-reporter/battery-reporter.sh" > "$work/battery-reporter.sh"
echo "$url" > "$work/url"
system_writable

push_file "$work/battery-reporter.sh" "$SCRIPT_PATH"
push_file "$work/url" "$URL_PATH"
# The address works as a password: only root reads it.
device "chmod 600 $URL_PATH"

read_boot_script "$work/boot.sh"
[ -s "$work/boot.sh" ] || echo "#!/system/bin/sh" > "$work/boot.sh"
{
	echo "$BEGIN_MARK"
	echo "/system/bin/sh $SCRIPT_PATH </dev/null >/dev/null 2>&1 &"
	echo "$END_MARK"
} >> "$work/boot.sh"
push_file "$work/boot.sh" "$BOOT_PATH"

result=$(device "/system/bin/sh $SCRIPT_PATH once")

# Stop the old reporter first, so that the PID file below can only be a new one.
device "/system/bin/sh $SCRIPT_PATH stop"
file_exists "$PID_PATH" && fail "cannot stop the old reporter"
device "/system/bin/sh $SCRIPT_PATH </dev/null >/dev/null 2>&1 &"
sleep 2
file_exists "$PID_PATH" || fail "installed, but the reporter did not start"

[ "$result" = "sent" ] || fail "installed, but Home Assistant did not receive the first report: check the address"

echo "Installed. Check the helper in Home Assistant."
