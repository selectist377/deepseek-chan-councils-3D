#!/bin/sh
set -eu
exec python "$(dirname "$0")/../tools/package-native.py" --target android "$@"
