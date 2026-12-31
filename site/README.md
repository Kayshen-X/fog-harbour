# GitHub Pages 与 Firebase Analytics

[在线试玩](https://kayshen-x.github.io/fog-harbour/) · [游戏源码](https://github.com/Kayshen-X/fog-harbour)

## 网站范围

官方 Pages 使用 OP Nova 导出的游戏，直接进入首轮。在线版支持单人玩法和 2–4 人好友局，不要求登录。好友房所有空位默认使用普通人机。只有房主可为指定空位启用模型，其他席位不受影响。

## 房主模型配置

房主点空位的「配置」时才会加载独立的 `npc.html`。它运行在仅开放脚本的沙盒 iframe 中，不含 Firebase、游戏引擎或联机代码。配置只在该文档内存中保存，主页面通过独立的消息端口查询席位是否启用及获取已解析的行动。真人昵称、对方暗牌和连接令牌不在模型请求中。

浏览器直接请求房主填写的 HTTPS 网关，不经 GitHub Pages 中转。该网关需支持浏览器跨域及其所选协议需要的请求头。沙盒会使用不透明来源，部分网关会拒绝。不要为此降低现有服务的访问限制。只使用受信任的网关与短期、限额令牌。需要常规供应商鉴权时，请用[本机运行版](../README.md#ai)开房。

## 统计范围

默认在官方 Pages 开启 Firebase Analytics。右上角「牌桌设置」关闭「允许对局统计」即可停止后续统计。偏好保存在当前浏览器，刷新后继续生效。启用 GPC 或发送 Do Not Track 的浏览器默认不加载统计。离线文件、本机服务器、Mac 应用和其他域名不会加载 Firebase。

网站通过 Firebase Web SDK 向 Google Analytics 发送下表中的事件。SDK 也可能自动产生首次访问、会话启动和互动事件，并处理设备信息、安装标识和 Cookie。停用广告存储、广告个性化和 Google Signals。页面使用固定路径和空来源字段，不将查询参数或牌局内容作为事件参数。关闭统计不会删除已汇总的数据。

| 事件 | 触发条件 | 自定义信息 |
| --- | --- | --- |
| page_view | 已开启统计的页面初始化 | 游戏标识、固定页面地址 |
| game_start | 本局玩家第一次实际出牌 | 每局一次 |
| peek_used | 玩家点击窥潮并生效 | 轮次 |
| challenge_made | 玩家主动质疑，不含末手自动验牌 | 轮次、是否识破 |
| game_end | 结算时确定玩家胜负 | 总轮次、胜或负 |
| ai_guide_open | 打开 AI 版运行说明 | 只代表点击说明 |

统计不发送昵称、房间码、手牌内容、发言、接口网址、模型名或密钥。邀请通过 URL 片段传递，页面在统计启动前移除邀请片段。联机同步独立使用 WebRTC，房主处理各席的操作和牌面，详见[好友房说明](../README.md#好友房与战报)。事件参数由 [events.mjs](events.mjs) 逐项选择。模型服务、本机代理与 Pages 统计互相独立。

## 构建

1. 使用 Node.js 22 或更高版本运行 `npm ci` 和 `npm test`。
2. `npm run build:pages` 只将白名单中的文件写入 `site-out/`。部署时会把贴图转成 WebP，并将 Nova 原始顶点与索引独立打包为压缩文件，与界面并行加载。在该目录启动静态服务器即可预览。浏览器需要支持 WebGL 和 DecompressionStream。运行 `npm run test:pages` 测试站点资源、出牌和统计开关。测试使用本地 Chrome 和模拟的统计端点，可用 `CHROME_BIN` 指定浏览器。
3. 仓库设置中将 Pages 来源设为 GitHub Actions。推送 main 后，工作流完成验证并发布。默认不提交生成目录。
4. 官方站点在构建时从仓库变量 `FIREBASE_WEB_API_KEY` 读取 Firebase 的[公开 Web 客户端配置](https://firebase.google.com/docs/projects/api-keys)。此值随网页发送给浏览器，绝不能用服务账号、模型密钥或管理凭证代替。派生项目如需统计，请替换 [analytics.mjs](analytics.mjs) 中的 Firebase 标识、[pages.js](pages.js) 中的主机与路径以及构建和测试内的固定网址。勿复用本项目统计数据流。
