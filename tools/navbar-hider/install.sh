#!/usr/bin/env bash
# Install the system bar listener on the tablet and start it.

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

check_device

# Android must run the boot script, or the listener would not survive a reboot.
case "$(device "cat /init*.rc")" in
	*"$BOOT_PATH"*) ;;
	*) fail "this firmware does not run $BOOT_PATH at boot" ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"; system_read_only' EXIT

tr -d '\r' < "$REPO_DIR/tools/navbar-hider/navbar-hider.sh" > "$work/navbar-hider.sh"
system_writable

push_file "$work/navbar-hider.sh" "$SCRIPT_PATH"

read_boot_script "$work/boot.sh"
[ -s "$work/boot.sh" ] || echo "#!/system/bin/sh" > "$work/boot.sh"
{
	echo "$BEGIN_MARK"
	echo "/system/bin/sh $SCRIPT_PATH </dev/null >/dev/null 2>&1 &"
	echo "$END_MARK"
} >> "$work/boot.sh"
push_file "$work/boot.sh" "$BOOT_PATH"

# Stop the old listener first, so that the PID file below can only be a new one.
device "/system/bin/sh $SCRIPT_PATH stop"
file_exists /data/local/navbar-hider.pid && fail "cannot stop the old listener"
device "/system/bin/sh $SCRIPT_PATH </dev/null >/dev/null 2>&1 &"
sleep 2
file_exists /data/local/navbar-hider.pid || fail "installed, but the listener did not start"

echo "Installed. Reboot the tablet to check that it also starts at boot."
