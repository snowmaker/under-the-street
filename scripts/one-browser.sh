#!/bin/bash
# Runs a browser test. During development this also waited for other
# headless browsers on a shared machine; on your own machine it just runs it.
set -eu
exec "$@"
