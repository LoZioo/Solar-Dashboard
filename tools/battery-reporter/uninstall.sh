#!/usr/bin/env bash
# Stop the battery reporter and remove it from the tablet.

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

check_device

work=$(mktemp -d)
trap 'rm -rf "$work"; system_read_only' EXIT

if file_exists "$SCRIPT_PATH"; then
	device "/system/bin/sh $SCRIPT_PATH stop"
fi

if file_exists "$URL_PATH"; then
	device "rm $URL_PATH"
fi

system_writable

if file_exists "$BOOT_PATH"; then
	read_boot_script "$work/boot.sh"
	# Delete the file when nothing but the first line is left.
	if [ -z "$(sed '/^#!/d; /^[[:space:]]*$/d' "$work/boot.sh")" ]; then
		device "rm $BOOT_PATH"
	else
		push_file "$work/boot.sh" "$BOOT_PATH"
	fi
fi

if file_exists "$SCRIPT_PATH"; then
	device "rm $SCRIPT_PATH"
fi

echo "Uninstalled."
