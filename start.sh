#!/bin/sh
# SeedPage on this computer, in the browser (as AEM's quickstart): double-click it, or run it.
# Settings of this computer, if any, in seedpage.env beside it (KEY=value lines, see seedpage.env.example).
# Closing this window or Ctrl+C stops SeedPage.
cd "$(dirname "$0")" || exit 1
pause() { printf '\nPress Enter to close. '; read -r _; }
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "SeedPage needs Node.js 20 or later, with npm: https://nodejs.org"
  pause
  exit 1
fi
# cms.env: the file's name before SeedPage
for settings in cms.env seedpage.env; do
  if [ -f "$settings" ]; then
    set -a
    . "./$settings"
    set +a
  fi
done
# a recent enough Node, and its packages installed as package-lock.json has them (npm install when due)
node scripts/check-setup.js
case $? in
  0) ;;
  3) npm install || { pause; exit 1; } ;;
  *) pause; exit 1 ;;
esac
node src/start.js "$@" || pause
