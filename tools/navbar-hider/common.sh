# Shared by install.sh and uninstall.sh. Source it, do not run it.

# Git Bash would otherwise rewrite the tablet paths passed to adb.exe.
export MSYS_NO_PATHCONV=1

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ADB="${ADB:-$REPO_DIR/platform-tools/adb.exe}"

SCRIPT_PATH="/system/xbin/navbar-hider.sh"
BOOT_PATH="/system/etc/install-recovery.sh"
BEGIN_MARK="# >>> solar-dashboard navbar-hider >>>"
END_MARK="# <<< solar-dashboard navbar-hider <<<"

fail() {
	echo "Error: $*" >&2
	exit 1
}

# This Android version ends lines with extra CRs and does not return exit codes.
device() {
	"$ADB" shell "$1" | tr -d '\r'
}

check_device() {
	command -v "$ADB" >/dev/null || fail "adb not found: $ADB"
	"$ADB" get-state >/dev/null 2>&1 || fail "no tablet connected (with more devices set ANDROID_SERIAL)"
	case "$(device id)" in
		uid=0*) ;;
		*) fail "the ADB shell is not root" ;;
	esac
}

file_exists() {
	[ "$(device "[ -f $1 ] && echo yes")" = "yes" ]
}

# Push a local file and check that it arrived with the same size.
push_file() {
	"$ADB" push "$(cygpath -w "$1" 2>/dev/null || echo "$1")" "$2" >/dev/null 2>&1 || fail "cannot copy to $2"
	local size
	size=$(wc -c < "$1" | tr -d ' ')
	case " $(device "ls -l $2") " in
		*" $size "*) ;;
		*) fail "$2 was not copied completely" ;;
	esac
	device "chmod 755 $2"
}

# "adb remount" is not used: on this tablet it reports success but does nothing once
# /system has been made read-only again from the shell.
remount_system() {
	local block
	block=$(device "cat /proc/mounts" | awk '$2 == "/system" { print $1; exit }')
	[ -n "$block" ] && device "mount -o remount,$1 $block /system" >/dev/null
}

system_writable() {
	remount_system rw
	device "cat /proc/mounts" | awk '$2 == "/system" && $4 ~ /^rw/ { found = 1 } END { exit !found }' ||
		fail "cannot make /system writable"
}

system_read_only() {
	remount_system ro
}

# Copy the boot script without our block to the file given as argument.
read_boot_script() {
	: > "$1"
	if file_exists "$BOOT_PATH"; then
		device "cat $BOOT_PATH" | sed "/^$BEGIN_MARK\$/,/^$END_MARK\$/d" > "$1"
	fi
}
