<p align="center"><img src="bridge/badge.png" width="96" alt="白枭船长"></p>

# 雾港夜局 · Fog Harbour

[在线试玩](https://kayshen-x.github.io/fog-harbour/) · [在 X 上关注作者 @kayshen_xu](https://x.com/kayshen_xu) · [AI 牌手](#ai) · [OP Nova](https://github.com/ZSeven-W/op-nova) · [MIT](LICENSE)

用 OP Nova 制作的 3D 诈唬游戏。支持 2–4 人好友房、二维码邀请和战报分享。好友房的空位默认是普通人机，房主可以逐席接入 Chat Completions、OpenAI Responses 和 Anthropic Messages。

![雾港夜局实机画面](qa/mac.png)


在雾港的酒馆里，跟铜耳、白枭和老角围坐一桌。每轮只有一种牌算真，手里没有真牌也能跟。下一家会不会翻开你的牌，决定了今晚谁还能亮着灯回港。

## 好友房与战报

1. [打开游戏](https://kayshen-x.github.io/fog-harbour/)点上方「好友房」，或按 **F**。填一个最多四字的称呼，选择「创建好友房」。
2. 点击「分享邀请」或「复制链接」，也可以让好友直接扫码。好友打开链接后点击「加入房间」。还可以手动粘贴链接或输入 16 位房间码。无需注册，任何拿到邀请的人都可在未满员时入座，请只发给好友。
3. 至少两人在线即可由房主开局，最多四人。不配置时所有空位使用普通人机，不会调用模型。房主可以单独设置任一空位。每手限时 45 秒，超时由电脑代打。开局后不接收新牌手，掉线者可以回到原座位。熄灯出局的玩家可留桌观战。
4. 结局页点「分享战绩」，可预览和保存 1024 × 1536 PNG，调用系统分享或复制文字。**战报二维码只包含公开试玩地址**，不含房间码、昵称或暗牌。下一局可以从同一房间继续。

### 给好友房的空位配模型

例如两位真人同桌时，房主可以让白枭调用模型，老角保留普通人机。也可以让两位 NPC 各自使用不同的服务。

1. 创建房间后，在「当前牌手」里点某个空位的「配置」。只有房主有这个入口。
2. 选择协议，输入可信的接口地址、模型名称，以及服务需要的凭据。点「测试连接」成功后会自动启用，也可直接打开开关。最后点「应用到此席」。
3. 其他座位保持原设置。点「改回普通人机」可清除该席的配置。默认的普通人机不联网请求模型。出牌和质疑由房主端裁判核对，非法行动或 12 秒无响应时仅当次回退到普通人机。强制验牌、真人超时和掉线代打均不使用模型。
4. 好友优先坐普通人机的位置。没有普通空位时会接替一名 AI 并清除该席的配置。开局后可点上方「房间 · 房主」继续调整。正在请求的座位若更改配置，旧回复作废，本手交给普通人机。
5. 模型只收到本席可见的信息，真人昵称会替换成玩家代号。访客只能看到席位类型和公开行动。地址、模型名、密钥不随邀请、联机消息、战报、Firebase 事件或重连存档传递。房主刷新或解散房间会清除模型配置，原有 AI 空位恢复为普通人机。

**网页版** 使用隔离的配置窗口，适用于允许浏览器跨域请求的 HTTPS 网关。请使用限额、短期令牌，不要填写长期服务商密钥。接口不兼容时，在 Mac 或本机服务版开房，其他好友仍然可以用网页加入。本机版好友房默认不继承单人配置，已有单人模型可在对应位置点「沿用该席单人配置」。

![模拟网关配置示例](qa/room-ai.png)

![好友局实机](qa/friends-table.png)
![战报预览](qa/score-preview.png)

**房主需要保持在线。** 这是信任房主的熟人局。房主浏览器掌握发牌和判定所需的全桌数据，向各玩家分别发送只含自己手牌的视图。房主侧的玩家界面也只显示本人的手牌。通过开发者工具修改房主端可能破坏公平性，请勿用于竞技排名。房间数据不写入 Firebase。刷新时尝试通过原标签页的会话存储重连，关闭标签页、清空会话或房主解散都可能导致无法恢复。不要在不信任的设备上保留房主标签页。

好友房使用 [PeerJS](https://peerjs.com/client/getting-started) 的官方信令服务和 WebRTC 数据通道。连接时对端、发现或中继服务可能获知网络地址。部分公司网络、运营商网络或内置浏览器会阻断连接，可尝试切换网络或用系统浏览器打开。单人离线玩法不依赖这些服务。

## 开局

- **GitHub Pages**　[打开网页版](https://kayshen-x.github.io/fog-harbour/)直接开局。首手使用可直接操作的轻量 3D 场景，高清模型在后台加载。可以单人试玩或邀请好友。房主可在好友房按席配置跨域网关。
- **Mac**　在项目根目录运行 `tools/mac.sh` 构建，再双击 `雾港夜局.app`。支持 Apple 芯片、macOS 14 或更高版本，运行不需要另装引擎或 Python。应用使用本地临时签名，未做 Apple 公证。
- **浏览器连接 AI**　双击 `启动 AI 牌局.command`。使用 Python 3 标准库在 127.0.0.1 随机端口启动服务，默认打开本机浏览器。也可以在本目录执行 `python3 bridge/server.py`。终端按 Control + C 关闭服务。
- **纯离线**　双击 `game/index.html`，在支持 WebGL 的浏览器中玩完整牌局。单人游戏可离线玩，好友房需要联网。直接打开文件不能接入模型。
- **OP Nova**　双击 `在 OP Nova 中打开.command`，或从编辑器打开 `project` 目录，按 F5。工程可修改船灯数量和对手思考时间。编辑器的 QuickJS 试玩环境使用本地对手。

Mac 应用和带本机服务的 Web 版采用同一套 OP Nova 导出代码，额外提供 AI 设置、接口、桌面灯光和音效。好友房与分享功能在浏览器和桌面应用中提供。Nova 编辑器 F5 使用单人试玩模式。

## 怎么赢

每人起始两盏灯。每轮从船锚、弯月、帆船中选一个目标，重新洗牌，每人发五张。整副牌中这三种牌各六张，另有两张百搭罗盘。人数变少时，余牌不发。

1. 看左上角。轮到你时，点 1–3 张手牌，再按出牌。每次都自动报本轮的目标牌。譬如本轮认船锚，扣两张弯月就是在谎称自己出了两张船锚。
2. 也可以直接质疑上家。只翻上家刚出的那一手。只要有一张假牌，出牌者灭一灯。全是真牌，质疑者灭一灯。
3. 拿不准时可用「窥潮」，随机偷看刚扣下的一张牌。每人每**局**只有一次。看到假牌就能确定上家在说谎，看到真牌还得考虑其余暗牌。
4. 打空手牌会触发下家自动验牌。每次验牌后重新发牌，由失去船灯的人先出。灯灭光的玩家离桌，顺延下一位先出。单人模式中，你若离桌，本局结束。若只剩你亮着灯，你就获胜。

| 键位 | 操作 |
| --- | --- |
| 1–5 | 选牌或取消选中，也可以直接点牌 |
| 空格 | 出牌、确认结算或再来一局 |
| Q | 质疑 |
| E | 窥潮 |
| H / L | 查看规则或牌谱，再按一次返回 |
| M | Mac 和增强 Web 版切换音效 |
| F | 打开好友房 |

<a id="ai"></a>
## 本机单人模式与模型接口

克隆项目或[下载源码](https://github.com/Kayshen-X/fog-harbour/archive/refs/heads/main.zip)并解压。已包含 OP Nova 导出的 Web 版，无需编译引擎。用 Python 3.9+ 在项目根目录启动本机服务。

```sh
git clone https://github.com/Kayshen-X/fog-harbour.git
cd fog-harbour
python3 bridge/server.py
```

![三种协议配置示例，使用本机模拟接口](qa/ledger.png)

1. 打开 Mac 应用或使用本机服务。点右上角「AI 接入」，选一位牌手。
2. 每席可独立选择 Chat Completions、Responses 或 Anthropic Messages。填对应的接口地址、模型名称和密钥。可填以 `/v1` 结尾的基础地址，或填下表中的完整端点。只填主机时，游戏会按当前协议自动补上路径。远程服务使用 HTTPS。本机服务可填例如 `http://127.0.0.1:1234/v1`，无需鉴权时密钥留空。
   密钥框右侧可切换显示状态。切换牌手、关闭设置或离开窗口时自动恢复遮罩。
3. 点「测试连接」，它使用一手模拟牌，成功后会勾选该席。也可以手动勾选「启用 AI」。同一套配置可点「同步到另外两席」，或者逐席设置不同协议、模型和密钥。最后点「应用并回桌」。新的设置从该座位下次开始决策时生效。
4. 「AI」标记代表模型作出了合法行动。「托管」代表连接异常、等待超时或返回了非法行动，本地策略接手本次行动。当前轮的公开行动可在牌谱中回看。每次测试和每个启用模型的自主决策都会请求对应接口，可能产生费用。强制验牌由规则执行。

三位对手各有性格。铜耳喜欢冒险，白枭偏爱稳妥，老角善于质疑。模型收到自己的手牌、自己扣过的牌、已公开的出牌张数与顺序、每人余灯和余牌、历史揭穿次数，以及本席已窥见的那一张。模型不会收到其他人的完整手牌、暗牌内容或牌堆。窥潮的时机由本地策略决定，模型负责出牌、质疑和简短发言。使用同一个服务商时，同一服务商会分别收到各启用席位的请求。

密钥由你输入，游戏不把它写入工程、存档或浏览器本地存储。可点「清除全部配置」立即清除，关闭应用或刷新页面后要重新填写。请只使用信任的接口。浏览器版的请求由本机 Python 服务转发，Mac 版由应用内 URLSession 发送。

### 对接格式

三种协议可同时使用。所有请求均为非流式，走独立的单次决策。模型只接收当前座位的牌局视图与角色说明。对应的协议转换在 `bridge/protocol.js`，鉴权由 Mac 或 Web 本机服务按席位添加。

| 协议 | 默认路径 | 请求结构 | 读取文本 |
|---|---|---|---|
| Chat Completions | `/v1/chat/completions` | Bearer、system 和 user 消息 | `choices[0].message.content` |
| [OpenAI Responses](https://developers.openai.com/api/docs/guides/text) | `/v1/responses` | Bearer、`instructions`、`input`、`store:false` | 从 `output` 的 message 中取 output_text，也接受顶层 `output_text` |
| [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create) | `/v1/messages` | `x-api-key`、`anthropic-version: 2023-06-01`、顶层 `system`、`messages`、`max_tokens` | 合并 `content` 中的 text 块 |

模型返回的文本应为下列两种 JSON 行动之一。

```json
{"action":"play","cards":[0,2],"say":"这一手，敢翻吗？"}
```
```json
{"action":"challenge","say":"这笔账对不上。"}
```

下标从 0 开始，不重复且最多三个。只允许对上一手质疑。12 秒内未收到有效回复时本地策略接管。测试使用本机模拟接口，未使用真实服务商或付费密钥。

## 在线版与统计

`game/` 是可直接使用的本机版本。GitHub Pages 构建脚本只选取运行网页需要的文件，用独立的页面脚本替换本机接口设置，不会上传 Python 服务、Mac 应用或用户配置。网页设置内提供 AI 版说明和源码链接。官方试玩页默认开启 Firebase Analytics。点右上角「牌桌设置」可以关闭统计，选择会保存在当前浏览器。详见 [Pages 部署与 Firebase 事件](site/README.md)。

## 工程与复现

Node.js 22+。对已导出的本机游戏，只有重新打包图集、跑测试或生成 Pages 网站才需要执行 `npm ci`。重新导出游戏时也需要这些依赖。

- `project/plan.json` 包含完整 Nova 玩法和美术绑定。11 个 GLB 由 `tools/sculpt.py` 生成。三位角色各有头部、服饰、握牌手模型，手部使用独立的左右变换。桌面、风灯、酒杯与酒瓶合并为同一静态网格。牌背是复用的立体模型。
- 内置 ImageGen 生成[白枭船长图标](品牌/白枭船长.png)、[牌面](美术/faces.png)、[按钮和名牌](美术/plates.png)、[座位头像](美术/portraits.png)、[设置页插画](美术/settings.png)、[接口协议图标](美术/insignia.png)、[海图底纹](美术/logbook.png)和[酒馆背景](project/harbour.png)。提示词见[图标](品牌/图标提示词.txt)、[界面](美术/ImageGen提示词.md)和[场景](tools/background-prompt.txt)。
- `bridge/atlas.json` 保存图集坐标。已随工程提供单帧资源，修改图集后在可加载 sharp 的 Node 环境运行 `node tools/atlas.cjs`，刷新编辑器使用的单帧文件。图标改动后在 Mac 上运行 `tools/icon.sh`。增强版 WebGL 2 的眨眼、视线变化由 `bridge/expression.py` 和重新建模时生成的 `bridge/eyes.json` 驱动。
- `src/rules.js` 管理轮转、可见信息与本地决策。`src/world.js` 编排三维动作。`src/hud.js` 负责交互。`src/dims.js` 为建模工具生成的轴心表。
- `social/` 实现联机、房主裁判、私人视图和分享。执行 `node tools/bundle-social.mjs` 可重新打包此模块。第三方声明见 [SOCIAL-LICENSES.txt](game/SOCIAL-LICENSES.txt)。[战报底图](美术/report.png) 由内置 ImageGen 生成，提示词位于[美术记录](美术/ImageGen提示词.md)。
- `bridge` 包含 Mac 外壳、Web 本机服务、AI 面板和 Web 增强脚本。编辑器 F5 读取附加美术绑定。只用 Nova 的默认导出会使用本地对手和程序绘制的备用牌面。要重建完整的增强版请用下方项目构建脚本。
- 本次使用 OP Nova 0.3.2 的本机工作区版本 e44666f。引擎保持原样。设计源码和 Nova 工程同时提供。运行构建命令会从 src 再生成 plan.json，请先另存直接在编辑器中做的修改。
- 使用 Python 3 和 Nova CLI 构建。脚本默认取相邻的 `../op-nova/target/release/op-nova`，也可以用环境变量 `NOVA_BIN` 指定可执行文件。仅在修改造型时才需要 NumPy 和第一条命令。最后一条命令需要 Apple 芯片 Mac 与 Xcode。

```sh
python3 tools/sculpt.py
python3 tools/build.py
tools/mac.sh
```

### 验收

- `npm test` 同时测试单机牌局与房主裁判的状态、座位权限、窥潮可见性和出局观战。
- `npm run build:pages` 和 `npm run test:pages` 在本地验证公开站点、房间入口、战报二维码与统计开关。
- `npm run test:rooms` 启动两套独立浏览器，用真实 PeerJS 信令验证入座、断线重连、揭牌、战报与重开。测试会加速后半程的回合计时。`node tools/four-seats.cjs` 验证四人轮转和满员拒绝。以上两项会连接外网，不会向他人发送邀请。
- `npm run test:room-ai` 用真实联机和模拟模型，检查三种协议、房主权限、单席恢复和两席 AI 行动。加 `-- --local` 检查本机页面。测试中生成的接口、模型 ID 和凭据均为虚拟数据。

`node tools/matches.cjs` 用固定随机序列跑 1,200 局，覆盖 1–3 盏灯、16,513 个出牌或验牌回合和 4,682 次结算。另可运行 `node tools/balance.cjs` 比较本地策略。测试结果用于发现卡局和规则错误，不能预测真人胜率。

本机运行 `python3 tools/mock.py mac` 做离屏应用验证。运行 `python3 tools/mock.py` 使用本地 Chrome 和 Playwright 检查同一牌桌三席混用不同协议和模型、出牌、质疑、窥潮、非法下标、超时与自动接管。测试请求仅针对临时回环端口。测试使用的密钥是虚构字符串。浏览器测试可通过 NODE_PATH 指定 Playwright 所在的 node_modules。实机截图在 `qa` 目录。

项目采用 [MIT 许可](LICENSE)。OP Nova 导出的运行时代码保留其 [上游 MIT 声明](OP-Nova-LICENSE.txt)。网页统计模块使用 Firebase JavaScript SDK，见 [其许可声明](site/Firebase-LICENSE.txt)。

设置页排版与遮罩回归测试可运行 `tools/check-panel.sh`。测试以模拟凭据和本地请求拦截运行，生成[配置区近景](qa/ledger.png)及[完整面板](qa/player-settings.png)。
