# Shared by install.sh and uninstall.sh. Source it, do not run it.

# The helpers that talk to the tablet are those of navbar-hider.
source "$(dirname "${BASH_SOURCE[0]}")/../navbar-hider/common.sh"

SCRIPT_PATH="/system/xbin/battery-reporter.sh"
URL_PATH="/data/local/battery-reporter.url"
PID_PATH="/data/local/battery-reporter.pid"
BEGIN_MARK="# >>> solar-retro-cottage battery-reporter >>>"
END_MARK="# <<< solar-retro-cottage battery-reporter <<<"
