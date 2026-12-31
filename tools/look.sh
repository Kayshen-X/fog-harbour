#!/bin/zsh
set -eu
cd "${0:A:h:h}"
node tools/look.cjs "$@"
