#!/bin/zsh
cd "${0:A:h}"
for nova in "${NOVA_BIN:-}" "../op-nova/target/release/op-nova" "/Applications/OP Nova.app/Contents/MacOS/op-nova" "$HOME/Applications/OP Nova.app/Contents/MacOS/op-nova"; do
  if [[ -n "$nova" && -x "$nova" ]]; then exec "$nova" --project "$PWD/project" gui; fi
done
echo "请在 OP Nova 的打开项目菜单选择 $PWD/project"
