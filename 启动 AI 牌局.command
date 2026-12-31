#!/bin/zsh
cd "${0:A:h}"
echo "牌局运行期间请保留此窗口。退出请按 Control + C。"
exec /usr/bin/python3 bridge/server.py
