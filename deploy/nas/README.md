# Clash Party WebUI · NAS

React WebUI 与 Node.js 管理服务共用 9090 端口，Mihomo 控制器只在容器内的回环地址监听。容器不需要 Electron、桌面环境、特权模式或 Docker 套接字。宿主机无需安装 Node.js。

## 功能范围

| 页面             | 可用操作                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| 代理组           | 规则、全局、直连模式，节点切换，单节点及整组延时测试，按延迟排序，搜索和折叠                      |
| 订阅管理         | 导入 URL 或本地 YAML，选择、更新和删除配置。每 15 分钟检查一次超过 6 小时未更新的远程订阅         |
| 连接与日志       | 查看实时速率、累计流量与活动连接，断开单条或全部连接。最近 400 条内核输出支持搜索、级别过滤和暂停 |
| 规则、覆写和资源 | 检索有效规则，在规则列表前追加 YAML 规则，刷新 HTTP 代理和规则资源                                |
| DNS 与内核       | 启用内置 DNS，配置上游服务器，查询 A 记录，设置嗅探和日志级别                                     |
| 界面             | 桌面侧栏、手机抽屉、明暗主题、减少动态效果                                                        |

当前使用标准 Mihomo。没有移植 Smart Core、Sub-Store、脚本覆写、完整分组和规则编辑、插件、内核在线升级、系统代理及 TUN。9090 提供本界面所需的接口子集，不能作为通用外部控制器使用。

## 启动

解压独立包后进入 deploy/nas，执行下方的 sh setup.sh 即可初始化。也可在安装了 Docker Compose v2、OpenSSL 和 Git 的 NAS 上从仓库部署。首次构建需要连接 Docker Hub 和 npm。

```sh
git clone --single-branch -b webui https://github.com/dududududv/clash-party-webui.git
cd clash-party-webui/deploy/nas
sh setup.sh
```

1. 在 .env 中把 NAS_IP 从 127.0.0.1 改为 NAS 的固定局域网 IPv4。保留默认值时只能从本机访问。WEB_PORT 和 PROXY_PORT 可分别修改发布端口。
2. 查看 config.yaml。secret 为随机管理密钥，authentication 中 nas 后面是独立的代理密码。请勿分享该文件。重复执行 setup.sh 会保留已有配置。
3. 在当前目录启动服务。

```sh
docker compose up -d --build
docker compose logs --tail 30
```

浏览器打开 `http://<NAS_IP>:9090/ui/`，输入 secret。管理密钥只保存在当前页面内存，刷新页面需重新登录。首次启动仅有直连和拒绝策略。点击“导入配置”，填写名称并输入订阅地址或选择本地文件。通过校验的配置将立即启用。在“代理组”中切换节点。HTTP 或 SOCKS5 客户端使用 NAS 地址和 TCP 7890 端口，用户名 nas。当前配置未发布 UDP。

管理 API 与代理端口只应开放给可信设备。HTTP 会明文传输凭据，请在受信任的隔离网络内使用，远程访问通过 VPN 或 HTTPS 反向代理。代理管理页面时需要同时代理站点根路径下的 API。不要把端口直接映射到公网。

## 导入与升级

仅导入可信的 Clash YAML，文件和远程响应限制为 4 MB。支持 proxies 或 HTTP(S) proxy-providers、proxy-groups、rules 和 HTTP(S) rule-providers。仅提供节点时自动创建选择组。纯链接列表和 Base64 需要预先转换。导入不会接管本机监听、认证、DNS 和 TUN 设置。远程订阅由容器下载，请确认 NAS 可访问源地址。测速向 Google 的 generate_204 端点发请求。

旧版 config.yaml 可继续作为默认配置。启用网页导入的配置时，它会替换基础代理、策略组和规则。切回默认配置即可恢复。覆写和内核设置跨配置生效。切换配置或保存设置会重载内核，可能中断现有连接。若覆写引用某个订阅独有的分组，切换前请先移除该覆写。

## 维护

- 修改 config.yaml 后执行 `docker compose up -d --force-recreate`。data/party.json 保存订阅原文、地址、模式和网页设置，data/runtime.yaml 是生成的运行配置。两者均包含敏感信息，不要公开。用网页修改过的设置优先于基础配置。
- 遇到权限错误，请确认 .env 中的 NAS_USER 与本目录下 config.yaml 和 data 的所有者匹配。
- 停止服务用 `docker compose down`。更新代码后重新构建。备份时安全保存 .env、config.yaml 和 data。
- 单独构建管理服务和前端可在 web 目录运行 `npm ci && npm run build`。静态文件输出至 dist，管理服务输出至 server.cjs。界面使用上游图标和 Figtree 字体，字体许可见 web/OFL.txt。

## 验证

首次部署后检查未登录的 /version 返回 401，/ui/ 返回 200。用错误密钥检查提示，再用真实密钥登录。测试环境可切换代理模式和节点并核对刷新结果，生产环境请避免切换到 REJECT。退出后应回到登录页。

在构建主机上运行 `python3 smoke.py nas-clash-party` 可启动临时容器，验证鉴权、配置导入、无效规则回退、重启持久化和删除。若 Compose 生成了其他镜像名，请替换最后一个参数。测试使用随机密钥和独立临时目录。
