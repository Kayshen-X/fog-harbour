#!/bin/zsh
set -eu
cd "${0:A:h:h}"
exec node tools/check-panel.cjs
