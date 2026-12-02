#!/bin/sh
# macOS: Finder opens this in Terminal on a double-click.
exec sh "$(dirname "$0")/start.sh" "$@"
