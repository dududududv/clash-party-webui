# Clash Party WebUI · NAS

独立的 React 管理页面，由无头 Mihomo 在同一端口提供。Docker 构建只读取本目录中的 web 源码。Node 仅用于编译，运行时无需 Electron、Node、桌面环境或特权模式。采用标准 Mihomo，未移植桌面版的 Smart 覆写、系统代理、插件和 TUN。

## 启动

在安装了 Docker Compose v2、OpenSSL 和 Git 的 NAS 上运行。首次构建需要连接 Docker Hub 和 npm。

```sh
git clone --single-branch -b webui https://github.com/dududududv/clash-party-webui.git
cd clash-party-webui/deploy/nas
sh setup.sh
```

1. 在 .env 中把 NAS_IP 从 127.0.0.1 改为 NAS 的固定局域网 IPv4。保留默认值时只能从本机访问。WEB_PORT 和 PROXY_PORT 可分别修改发布端口。
2. 查看 config.yaml。secret 为随机管理密钥，authentication 中 nas 后面是独立的代理密码。请勿分享该文件。重复执行 setup.sh 会保留已有配置。
3. 默认只有 DIRECT（直连）和 REJECT（拒绝）。添加订阅时，取消 proxy-providers 区块及 use 行的注释，把示例链接换成可信的 Mihomo 节点订阅地址。只导入节点，不导入订阅的规则和策略组。默认每六小时更新，也可以在网页中刷新。
4. 在当前目录执行以下命令。

```sh
docker compose up -d --build
docker compose logs --tail 30
```

浏览器打开 `http://<NAS_IP>:9090/ui/`，输入 secret。管理密钥只保存在当前页面内存，刷新页面需重新登录。选择“规则”并在“节点选择”中选取节点。HTTP 或 SOCKS5 客户端使用 NAS 地址和 TCP 7890 端口，用户名 nas。当前配置未发布 UDP。

管理 API 与代理端口只应开放给可信设备。HTTP 会明文传输凭据，请在受信任的隔离网络内使用，远程访问通过 VPN 或 HTTPS 反向代理。代理管理页面时需要同时代理站点根路径下的 API。不要把端口直接映射到公网。

## 维护

- 修改 config.yaml 后执行 `docker compose up -d --force-recreate`。节点选择和缓存存放在 data 目录。运行时切换的模式重启后回到配置文件的设定。
- 遇到权限错误，请确认 .env 中的 NAS_USER 与本目录下 config.yaml 和 data 的所有者匹配。
- 停止服务用 `docker compose down`。更新代码后重新构建。备份时安全保存 .env、config.yaml 和 data。
- 单独构建前端可在 web 目录运行 `npm ci && npm run build`。静态文件输出至 dist。界面使用上游图标和 Figtree 字体，字体许可见 web/OFL.txt。

## 验证

首次部署后检查未登录的 /version 返回 401，/ui/ 返回 200。用错误密钥检查提示，再用真实密钥登录。测试环境可切换代理模式和节点并核对刷新结果，生产环境请避免切换到 REJECT。退出后应回到登录页。
