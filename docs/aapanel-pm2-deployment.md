# Veomon（Medusa DTC Starter）aaPanel + PM2 部署指南

本文档面向在 Linux 服务器上用 **aaPanel（宝塔国际版）+ Nginx + PM2** 部署本仓库的生产环境。

仓库是一个 pnpm + Turborepo 的工作区：

| 应用 | 包名 | 运行时 | 监听 | 说明 |
| --- | --- | --- | --- | --- |
| 后端 | `@dtc/backend` | Medusa 2.23.0 / Node >= 22.23.4 | 9000 | Store/Admin API，Admin 面板在 `/app`，健康检查 `/health` |
| 前台 | `@dtc/storefront` | Next.js 16 | 8000 | 独立域名，需要后端的 publishable key |
| 包 | `medusa-plugin-blog`、`medusa-plugin-cms`、`medusa-admin-media` | 构建产物 | - | 必须与后端一起构建 |

关键点（部署前先读）：

- 包管理器由 `package.json` 的 `packageManager` 固定为 **pnpm 10.33.2**，不要用 npm/yarn，也不要产生第二个 lockfile。
- 后端是 monorepo 的一部分，`medusa-plugin-blog` / `medusa-plugin-cms` / `medusa-admin-media` 必须先构建，后端才能加载它们，因此**在仓库根目录用 `pnpm run build`**，不要只构建 `apps/backend`。
- 生产环境的两个后端进程都以 `apps/backend/.medusa/server` 为工作目录（见第 7 节）。`.env` 由 `medusa-config.ts` 的 `loadEnv(..., process.cwd())` 读取，所以部署后必须把 `apps/backend/.env` 复制成 `.medusa/server/.env.production`。本地文件存储基于 `process.cwd()/static`，也就是 `.medusa/server/static`；构建不会复制它，每次构建后都要从 `apps/backend/static/` 同步（见第 6 节）。
- 前台的 `NEXT_PUBLIC_*` 变量在 **构建时内联**，值必须是最终的公网 HTTPS 地址；改域名后必须重新构建前台。
- PostgreSQL 和 Redis 既可以装在本机，也可以使用远程数据库和单独一台服务器的远程 Redis，只需要配置 `DATABASE_URL` 和 `REDIS_URL`（见第 4、5 节）。使用远程服务时注意 SSL、密码和防火墙白名单；改完连接串后同步 `.medusa/server/.env.production` 并重载两个后端进程。
- 生产环境用 HTTPS。前台 Cookie 在 `NODE_ENV=production` 时是 `secure` 的，纯 HTTP 会导致登录状态无法保存。

---

## 0. 推荐架构

```
浏览器
  │
  ├── https://shop.example.com ──► Nginx ──► 127.0.0.1:8000  (Next.js，PM2: veomon-storefront)
  │
  └── https://api.example.com  ──► Nginx ──► 127.0.0.1:9000  (Medusa API，PM2: veomon-backend)

后台进程：PM2: veomon-worker（127.0.0.1:9001，只开 /health）—— 定时任务、订阅者、长时间工作流

两个 Medusa 进程共用（本机或远程均可）：
  <数据库主机>:5432 PostgreSQL（支持远程库 + SSL）
  <Redis主机>:6379 Redis（单独一台服务器；事件、工作流状态、缓存、后台会话）
```

生产环境跑**两个** Medusa 进程，来自同一份构建产物：

| PM2 进程 | `MEDUSA_WORKER_MODE` | 职责 |
| --- | --- | --- |
| `veomon-backend` | `server` | 只处理 HTTP 请求（Store/Admin API），端口 9000 |
| `veomon-worker` | `worker` | 定时任务、事件订阅者、延迟/长时间工作流；端口 9001 只有 `/health` |

两者通过 Redis 共享事件、工作流状态和缓存，所以 **Redis 是生产必需的**（见第 5、7 节）。

推荐用两个站点/子域名：API 与前台分离，`/app`、`/static`、webhook 回调都不需要额外改写路径。若坚持单域名，需要额外的 Nginx 路径分流，超出本文范围。

服务器建议：2 vCPU / 4 GB 内存 / 40 GB 磁盘起步（构建 Next.js + Medusa Admin 比较吃内存，2 GB 机器请先加 2 GB swap）。

---

## 1. 服务器与面板准备

1. 安装 aaPanel，登录面板。
2. App Store 安装：**Nginx**（1.24+）、**Node.js Version Manager**。使用远程 PostgreSQL / Redis 时不需要安装 **PostgreSQL Manager** 和 Redis 管理器；只有把数据库或 Redis 装在本机时才安装它们（PostgreSQL 15/16，Redis >= 6.2）。
3. 应用服务器防火墙只放行 `80`、`443`（以及面板端口和你自己的 SSH 端口）。`9000`、`8000`、`9001`、`5432`、`6379` **不要**对公网开放。数据库或 Redis 在本机时只监听 `127.0.0.1`；在远程时，应用服务器需要能访问远程数据库的 `5432` 和远程 Redis 的 `6379` 出站端口，并在远程服务的防火墙/安全组里只放行应用服务器的 IP（见第 4 节）。

```bash
# 时区（可选，但影响订单时间与定时任务）
timedatectl set-timezone Asia/Shanghai
timedatectl
```

---

## 2. 安装 Node、pnpm、PM2

### 2.1 Node.js

用 aaPanel 的 Node.js Version Manager 安装 Node 22 的最新版，然后确认版本 **>= 22.23.4**（`package.json` 的 `engines` 要求）：

```bash
# aaPanel 的 Node 一般装在这里，按实际版本号替换
export PATH=/www/server/nodejs/v22.23.4/bin:$PATH
node -v      # 必须 >= v22.23.4
which node
```

如果面板提供的版本低于 22.23.4，用官方二进制包安装一个更新的 22.x，并把它的 `bin` 目录加入 PATH（或直接把 `node` 软链到 `/usr/local/bin/node`）。

### 2.2 pnpm

仓库固定 pnpm 10.33.2，用 corepack 激活：

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm -v      # 应为 10.33.2
```

### 2.3 PM2

```bash
npm install -g pm2
pm2 -v
```

> 注意：aaPanel 的“Node.js Project”功能内部也用 PM2，但它有自己的 `PM2_HOME`。**二选一**：要么用本文的手工 PM2（推荐，能精确控制两个进程），要么在面板里建两个 Node 项目。不要两边同时托管同一个端口，否则会端口冲突。

守护进程与开机自启：

```bash
pm2 startup systemd -u root --hp /root   # 按输出执行它给出的那条命令
pm2 save
```

---

## 3. 拉取代码

```bash
mkdir -p /www/wwwroot
cd /www/wwwroot
git clone <你的仓库地址> veomon
cd veomon
```

如果服务器不能直连 Git 仓库，就在本地 `git archive` 打包上传再解压，保持目录结构与仓库一致。

安装依赖（保留 lockfile，不要删）：

```bash
export PATH=/www/server/nodejs/v22.23.4/bin:$PATH
cd /www/wwwroot/veomon
pnpm install --frozen-lockfile
```

> `pnpm-workspace.yaml` 已经声明 `onlyBuiltDependencies: @medusajs/telemetry`，正常安装不需要额外审批脚本。若出现 build script 被忽略的提示，运行 `pnpm approve-builds` 后重装。

---

## 4. 准备 PostgreSQL 和 Redis（支持远程）

PostgreSQL 和 Redis 都可以放在远程，也可以装在本机；项目只读取 `.env` 里的 `DATABASE_URL` 和 `REDIS_URL`，不需要改代码。下面以「远程 PostgreSQL + 单独一台服务器的远程 Redis」为例；如果装在本机，把主机换成 `127.0.0.1` 即可。

### 4.1 远程 PostgreSQL（支持 SSL）

要求：

- PostgreSQL **15+**，应用服务器能通过 TCP 访问数据库端口（默认 `5432`）。
- 数据库账号是该库的 owner，或对库内 `public` schema 有 CREATE/ALTER 权限；`medusa db:migrate` 要建表和改表。
- 服务商若提供连接池（PgBouncer 等），使用 **Session 模式** 或直连端口，不要用 Transaction 模式。
- 数据库与服务器尽量在同一区域，减少每次请求的延迟。

在服务商控制台创建数据库和账号（云数据库、另一台服务器均可）：

- 数据库名：`veomon`
- 用户名：`veomon`
- 密码：强随机密码
- 访问权限：只允许应用服务器访问

如果在自建 PostgreSQL 上手动创建：

```bash
sudo -u postgres psql -c "CREATE DATABASE veomon;"
sudo -u postgres psql -c "CREATE USER veomon WITH ENCRYPTED PASSWORD '<密码>';"
sudo -u postgres psql -c "ALTER DATABASE veomon OWNER TO veomon;"
```

连接串（密码含 `@ : / # ? %` 等特殊字符时，必须做 URL 编码）：

```text
postgres://veomon:<URL编码后的密码>@<数据库主机>:5432/veomon?sslmode=require
```

- `sslmode=require`：加密连接，不校验证书；大多数云数据库用这一项。要求校验证书时改用服务商提供的 CA 文件：`?sslmode=verify-full&sslrootcert=/path/to/ca.pem`，并把 CA 文件放到应用服务器上。
- 服务商若明确要求其他 SSL 参数，按其连接串为准。

**防火墙/安全组白名单**：只放行应用服务器的出口 IP（同一 VPC 内可用内网 IP）访问数据库的 `5432` 端口，不要开放 `0.0.0.0/0`。应用服务器没有固定公网 IP 时，先绑定固定 IP 或 NAT 网关。自建 PostgreSQL 还要把 `listen_addresses` 设为可被应用服务器访问的地址，并在 `pg_hba.conf` 中允许应用服务器 IP 的 `hostssl` 连接。

在应用服务器上验证（需要 `postgresql-client`，Ubuntu/Debian 可 `apt install postgresql-client`）：

```bash
psql "postgres://veomon:<URL编码后的密码>@<数据库主机>:5432/veomon?sslmode=require" -c "select version()"
```

应返回 PostgreSQL 15+ 的版本行；连接超时或报 `no pg_hba.conf entry` / `SSL required` 时，按第 15 节排查。

> 如果使用本机 PostgreSQL：在 aaPanel 的 **Databases → PostgreSQL** 新建 `veomon` 库和同名用户，访问权限选 `localhost`，连接串写成 `postgres://veomon:<密码>@127.0.0.1:5432/veomon`。

### 4.2 单独一台服务器部署 Redis

Redis 可以放在单独一台服务器，供 API 进程、worker 和后台会话共享。要求：

- Redis **>= 6.2**（Medusa 后台会话会发 `HELLO 3`，低于 6.2 会报错）。
- 与应用服务器同区域、低延迟；只允许应用服务器访问 `6379`，不要对公网开放。
- 必须设置密码；开启持久化（`appendonly yes`）和开机自启。

在 Redis 服务器上安装并编辑 `/etc/redis/redis.conf`（Ubuntu/Debian 示例，系统源版本需 >= 6.2）：

```bash
apt install redis-server
```

```conf
bind <Redis服务器内网IP> 127.0.0.1
protected-mode yes
port 6379
requirepass <强密码>
appendonly yes
```

> 如果 Redis 服务器只有公网地址，或应用服务器与 Redis 之间需要跨公网连接，请启用 TLS（`tls-port` 与证书），并在连接串中使用 `rediss://`；更推荐把两台服务器放进同一内网/VPC 或通过 VPN 连接。

启动并设置开机自启：

```bash
systemctl enable --now redis-server
systemctl status redis-server
```

**防火墙/安全组白名单**：只放行应用服务器的 IP 访问 Redis 服务器的 `6379` 端口（或 TLS 端口），不要开放 `0.0.0.0/0`。

在应用服务器上验证：

```bash
redis-cli -h <Redis主机> -a '<密码>' ping          # 应返回 PONG
redis-cli -h <Redis主机> -a '<密码>' info server | grep redis_version   # 必须 >= 6.2
```

连接串（密码同样要做 URL 编码；启用 TLS 时把 `redis://` 改成 `rediss://`）：

```text
redis://:<URL编码后的密码>@<Redis主机>:6379/0
```

---

## 5. 后端环境变量

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env.template .env
```

编辑 `.env`，把示例值换成生产值。`NODE_ENV=production` 时 Medusa 会先读 `.env.production` 再读 `.env`。本项目只维护 `apps/backend/.env`，但 `medusa start` 从 `.medusa/server` 启动，所以每次构建后要把它复制成 `.medusa/server/.env.production`（见第 6 节）。

```dotenv
# ---------- 数据库 ----------
# 远程 PostgreSQL：只对应用服务器 IP 开放 5432，生产强制 SSL。
# 本机 PostgreSQL 时可改回 127.0.0.1:5432，并去掉 sslmode。
DATABASE_URL=postgres://veomon:<URL编码后的密码>@<数据库主机>:5432/veomon?sslmode=require

# ---------- CORS 与安全 ----------
# 前台域名（用于顾客侧接口）
STORE_CORS=https://shop.example.com
# 管理后台域名（Admin 面板、admin 接口）
ADMIN_CORS=https://api.example.com
# 登录/认证接口：后台与前台都要能调
AUTH_CORS=https://api.example.com,https://shop.example.com

# 用 openssl rand -base64 32 生成，两个值不同，且必须长期保存
JWT_SECRET=<随机32字节>
COOKIE_SECRET=<随机32字节>

# ---------- 前台联动 ----------
STOREFRONT_URL=https://shop.example.com
STOREFRONT_REVALIDATE_SECRET=<随机字符串，与前台 REVALIDATE_SECRET 一致>

# ---------- 邮件（@sam-ael/medusa-plugin-mailer） ----------
STORE_NAME=你的店铺名
MAILER_SMTP_HOST=smtp.example.com
MAILER_SMTP_PORT=587
MAILER_SMTP_SECURE=false
MAILER_SMTP_USER=noreply@example.com
MAILER_SMTP_PASS=<SMTP 密码>
MAILER_FROM_NAME_1=你的店铺名
MAILER_FROM_ADDRESS_1=noreply@example.com
MAILER_TEMPLATES_DIR=src/email_templates
MAILER_LOGO_URL=https://shop.example.com/logo.png

# ---------- 忘记密码 ----------
# 重置链接由 STOREFRONT_URL 拼成：<STOREFRONT_URL>/reset-password?token=...
# 邮件走上面的 MAILER_SMTP_*。STOREFRONT_URL 缺失或不是合法地址时不会发信，
# 只在日志里写一条警告。
# 可选：固定限流器指纹用的 HMAC 密钥；不填则每个进程随机生成。
PASSWORD_RESET_RATE_LIMIT_SECRET=

# ---------- 退货 / 换货申请 ----------
# 顾客在“我的账户 > Returns”提交申请，后台“Returns”页面审核。
# 只有已发货完成（delivered / partially_delivered）的订单可以申请。
# 从下单日起多少天内可申请，默认 30。
RETURN_WINDOW_DAYS=30
# 新申请会发邮件通知商家；多个地址用逗号分隔。不填则发给
# MAILER_FROM_ADDRESS_1。邮件里的后台链接用 MEDUSA_BACKEND_URL（+ 下面的
# MEDUSA_ADMIN_PATH）拼接；未配置时邮件仍会发送，只是没有链接。
RETURN_REQUEST_NOTIFICATION_EMAIL=owner@example.com

# ---------- PayPal ----------
# 凭证在 Admin > Settings > PayPal 里填写并存库，不写在 .env
PAYPAL_ENCRYPTION_KEY=<随机长字符串，丢失需重新连接 PayPal>
MEDUSA_BACKEND_URL=https://api.example.com

# ---------- MakePay（加密支付） ----------
MAKEPAY_BACKEND_URL=https://api.example.com
MAKEPAY_STOREFRONT_RETURN_URL=https://shop.example.com/gb/checkout/makepay/return
# 必须是「恰好 32 字节随机数」的 base64：openssl rand -base64 32
MAKEPAY_ENCRYPTION_KEY=<base64(32字节)>
MEDUSA_ADMIN_PATH=/app

# ---------- 数字下载（受保护文件） ----------
# 加密存库的许可码（license key）和激活指纹。必须是恰好 64 个十六进制字符
# （32 字节），用 openssl rand -hex 32 生成，生成后长期保存。
# 不填：插件自检为未就绪（encryption_key_missing），许可码功能不可用。
# 已有许可码后再修改：进程会报 rotation is blocked 并拒绝启动，需先做迁移。
DIGITAL_DOWNLOADS_ENCRYPTION_KEY=<64 位十六进制>
# 给下载令牌、访问会话和通知去重键签名，至少 32 字节，必须与上面不同。
# 不填：插件自检为未就绪（token_secret_missing），数字下载整体不可用。
# 已有令牌、上传或审计记录后再修改：进程会报 rotation is blocked 并拒绝启动。
DIGITAL_DOWNLOADS_TOKEN_SECRET=<随机长字符串>
# 本地文件下载 URL 的签名密钥，至少 32 字节。留空时回退到 TOKEN_SECRET；
# 两者都空时本地存储未就绪（local_signing_secret_missing），无法签名下载链接。
# 已有文件后再修改，之前发出的签名链接会失效。
DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET=<随机长字符串>
# 可选：给顾客 IP / User-Agent 哈希加固定盐。留空时每个进程随机生成，
# 进程重启后同一 IP 的哈希会变，跨重启的审计记录对不上；不影响下载。
DIGITAL_DOWNLOADS_PRIVACY_SALT=
# 必须写**绝对路径**。生产进程从 .medusa/server 启动，相对路径会解析到
# .medusa/server/uploads/...，与开发时的目录不同，插件会以「storage namespace
# is missing or changed」拒绝启动。
DIGITAL_DOWNLOADS_LOCAL_ROOT=/www/wwwroot/veomon/apps/backend/uploads/digital-downloads
# 默认 local。改用 S3 / Cloudflare R2 时设为 s3，并填写第 5.1 节的变量。
DIGITAL_DOWNLOADS_STORAGE_PROVIDER=local

# ---------- Redis ----------
# 生产必需：API 进程与 worker 进程靠它共享事件、工作流状态和缓存。
# 远程 Redis（单独一台服务器）必须设密码，只允许应用服务器 IP 访问 6379；
# 跨公网时启用 TLS 并改用 rediss://。本机 Redis 可用 redis://127.0.0.1:6379。
# 留空会退回进程内内存实现，两个进程就各看各的。
REDIS_URL=redis://:<URL编码后的密码>@<Redis主机>:6379/0

# ---------- 进程模式 ----------
# 这个值由第 7 节的 PM2 env 传入，每个进程不同，所以这里留空或注释掉。
# 只在一行命令里手动启动时才需要写，可选值见第 7 节。
# MEDUSA_WORKER_MODE=server

# ---------- 清理任务（定时删除未完成的购物车） ----------
# 购物车超过这么多天没有变化就删除，默认 30。
# 门店购物车页的“保留 N 天”提示也从这里取天数（见第 7.5 节），改完重启即可。
STALE_CART_DAYS=30
# 单次运行最多删多少个，剩下的等下一次调度，默认 2000。
STALE_CART_MAX_PER_RUN=2000

# ---------- 错误监控（OpenTelemetry） ----------
# 留空则完全不上报，也不影响性能。填写后，失败的 HTTP 请求和失败的
# workflow step 会作为 error span 上报。变量含义、前台配置和验证方法见第 5.2 节。
OTEL_EXPORTER_OTLP_ENDPOINT=
OTEL_EXPORTER_OTLP_HEADERS=
OTEL_SERVICE_NAME=veomon-backend
# 可选：设成 console 时把 span 打印到进程日志，不发往远端（用于快速确认）。
OTEL_TRACES_EXPORTER=

# ---------- 其它 ----------
DB_NAME=veomon
```

说明：

- `REDIS_URL` 配了值，`medusa-config.ts` 就会把事件总线、缓存、工作流引擎换成 Redis 版；不配则用进程内存版（仅适合开发）。启动日志里 “redisUrl not found. A fake redis instance will be used.” 说明 Redis 没生效，生产环境不要出现这句。
- `DATABASE_URL` / `REDIS_URL` 改动后，必须把 `.env` 复制成 `.medusa/server/.env.production` 并重载两个后端进程（见第 6 节）。远程连接失败时先按第 4.1、4.2 节验证连通性。
- `MEDUSA_WORKER_MODE` 由 PM2 的 `env` 传入时优先于 `.env` 里的同名变量，因此两个进程可以共用一个 `.env`。
- 忘记密码限流是**进程内固定窗口**：同一邮箱 15 分钟 3 次、12 小时 6 次；同一 IP 15 分钟 10 次、12 小时 30 次。超限仍返回 201 且不发信，前台提示不变。限流值写在 `apps/backend/src/lib/password-reset-rate-limit.ts`，改完要重启后端。多实例部署时每个进程各算各的；要跨实例统一，需要把计数换成共享存储（Redis）。
- `JWT_SECRET` / `COOKIE_SECRET` / `PAYPAL_ENCRYPTION_KEY` / `MAKEPAY_ENCRYPTION_KEY` / `DIGITAL_DOWNLOADS_ENCRYPTION_KEY` / `DIGITAL_DOWNLOADS_TOKEN_SECRET` / `DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET` **必须备份**。换掉支付相关的 `*_ENCRYPTION_KEY` 等于丢失已保存的支付凭据，只能重新在后台连接；换掉数字下载的三个密钥会让已存的许可码无法解密，或让插件拒绝启动。
- 生成随机值：

```bash
openssl rand -base64 32     # JWT_SECRET / COOKIE_SECRET / MAKEPAY_ENCRYPTION_KEY
                            # DIGITAL_DOWNLOADS_TOKEN_SECRET / DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET
openssl rand -hex 32        # STOREFRONT_REVALIDATE_SECRET / PAYPAL_ENCRYPTION_KEY
                            # DIGITAL_DOWNLOADS_ENCRYPTION_KEY / DIGITAL_DOWNLOADS_PRIVACY_SALT
```

- 文件权限收紧：

```bash
chmod 600 /www/wwwroot/veomon/apps/backend/.env
```

### 5.1 数字下载改用 S3 / Cloudflare R2

数字下载默认把受保护文件存在本机 `uploads/digital-downloads`。要存到私有 S3 兼容桶（AWS S3、Cloudflare R2 等），把 `DIGITAL_DOWNLOADS_STORAGE_PROVIDER` 改成 `s3`，再填下面的变量。插件使用 AWS SDK 的 S3 客户端，R2 不需要额外驱动。

**Cloudflare R2 准备**

1. Cloudflare Dashboard → R2 → Create bucket，例如 `veomon-files`。不要开启 Public access。
2. 创建 R2 API token，权限选 **Object Read & Write**，并限制到该 bucket。
3. 记下 Account ID、Access Key ID、Secret Access Key。endpoint 是 `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`。
4. 在 bucket 的 Settings → CORS 中允许 Admin 面板直传：

```json
[
  {
    "AllowedOrigins": ["https://api.example.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "if-none-match", "x-amz-checksum-sha256"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

**环境变量（R2）**

```dotenv
DIGITAL_DOWNLOADS_STORAGE_PROVIDER=s3
DIGITAL_DOWNLOADS_S3_BUCKET=veomon-files
DIGITAL_DOWNLOADS_S3_REGION=auto
DIGITAL_DOWNLOADS_S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
DIGITAL_DOWNLOADS_S3_ACCESS_KEY_ID=<R2 Access Key ID>
DIGITAL_DOWNLOADS_S3_SECRET_ACCESS_KEY=<R2 Secret Access Key>
DIGITAL_DOWNLOADS_S3_PREFIX=digital-downloads
DIGITAL_DOWNLOADS_S3_FORCE_PATH_STYLE=false
```

**环境变量（AWS S3）**

与上面相同，但改这三项：

```dotenv
DIGITAL_DOWNLOADS_S3_REGION=ap-southeast-1   # 换成 bucket 所在区域
DIGITAL_DOWNLOADS_S3_ENDPOINT=               # 留空，使用 AWS 区域 endpoint
DIGITAL_DOWNLOADS_S3_FORCE_PATH_STYLE=false
```

`DIGITAL_DOWNLOADS_S3_ENDPOINT` 和 `DIGITAL_DOWNLOADS_S3_SESSION_TOKEN` 留空等同于未设置：空 endpoint 会回退到 AWS 区域地址，空 session token 不会作为凭证发送。

说明：

- `DIGITAL_DOWNLOADS_LOCAL_ROOT` 仍要保留。即使当前用 S3，插件也要求本地配置存在。
- bucket 必须私有。顾客下载走插件的鉴权下载路由，不能使用公开对象 URL。
- `DIGITAL_DOWNLOADS_S3_PREFIX` 是桶内的私有目录。上传的对象形如 `digital-downloads/uploads/...`。
- 服务器必须能访问 `https://<ACCOUNT_ID>.r2.cloudflarestorage.com:443`。
- 改了 `.env` 后要同步到构建目录并重启**两个** Medusa 进程：

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production
pm2 reload veomon-backend --update-env
pm2 reload veomon-worker --update-env
```

- **已有本地文件时不要直接切到 S3/R2。** 插件会把 endpoint、bucket、prefix 和本地根目录写入存储命名空间指纹。命名空间一变，只要数据库里已有资产或上传记录，进程就会报 `Digital downloads storage namespace is missing or changed` 并拒绝启动。插件没有一键切换命令：已有文件的生产库要按插件文档做一次受控迁移（复制并核对全部对象、更新资产定位、再统一切换），或备份后用空库重新部署。全新部署可以在第一次上传前直接启用。
- 切换后不要随意改 endpoint、bucket 或 prefix。它们和已有对象的定位绑定。

**验证**

1. 重启后看日志，确认没有存储配置错误。
2. 在 Admin → Digital Downloads 创建测试 release，上传一个小文件。R2 bucket 里应出现 `<prefix>/uploads/...` 对象，Admin 显示上传完成。
3. 发布 release，用测试订单走一遍游客下载，确认文件字节和 SHA-256 与上传文件一致。

### 5.2 错误监控（OpenTelemetry）

后端已接入 OpenTelemetry：失败的 HTTP 请求、失败的 workflow step，以及数据库查询、远程查询和缓存操作都会形成 span。默认关闭，只有配置了 `OTEL_EXPORTER_OTLP_ENDPOINT` 才启用。

**接收端**

任何支持 OTLP/HTTP 的服务都行，例如 Grafana Tempo / Alloy、Sentry、Honeycomb，或自建 OpenTelemetry Collector。按服务的文档拿到基础 endpoint（导出器自己会加 `/v1/traces`）和鉴权头。

**后端变量（第 5 节的 `apps/backend/.env`）**

```dotenv
# 接收端基础地址；留空则完全不上报
OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp.example.com
# 接收端要求鉴权时填，格式 key=value，多组用逗号分隔
OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer <token>
# 在监控界面里区分进程和服务
OTEL_SERVICE_NAME=veomon-backend
# 可选：设成 console 时打印到进程日志，不发往远端（见下面的快速确认）
OTEL_TRACES_EXPORTER=
```

**前台变量（第 9 节的 `apps/storefront/.env.production`）**

```dotenv
OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp.example.com
OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer <token>
OTEL_SERVICE_NAME=veomon-storefront
```

前台这三个值在**运行时**读取，不需要重新 `build`。前台还会把每个服务端错误写成一行 JSON 到进程日志，即使不配 endpoint 也保留这一行。

**生效步骤：两个后端进程都要重载**

1. 修改 `apps/backend/.env`。
2. 同步到构建目录。`medusa start` 从 `.medusa/server` 启动，只改 `.env` 不会生效。
3. 重载 **API 和 worker 两个**进程。漏掉 worker，定时任务和订阅者就不会上报。

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production

cd /www/wwwroot/veomon
pm2 reload veomon-backend --update-env
pm2 reload veomon-worker --update-env
```

前台改完 `.env.production` 后同样要重载：

```bash
cd /www/wwwroot/veomon
pm2 reload veomon-storefront --update-env
```

**快速确认服务器上已经有数据上报**

1. 先确认进程内的追踪在跑，这一步不依赖接收端。把 `OTEL_TRACES_EXPORTER=console` 写进 `.env`，同步并重载两个进程，再发一次请求：

```bash
curl -s -o /dev/null http://127.0.0.1:9000/health
pm2 logs veomon-backend --lines 50 --nostream | grep -E "name: 'GET'|http.request.method"
```

能看到 `GET` span 就说明采集正常。确认完把 `OTEL_TRACES_EXPORTER` 清空，再同步、重载一次。

2. 配好 endpoint 并重载后，再发一次请求，然后在监控服务里按 `service.name = veomon-backend` 查最近的 trace，通常 1 分钟内出现。没有数据时按顺序查：`.medusa/server/.env.production` 里有没有这几个变量；`pm2 env <进程id> | grep OTEL` 里有没有值；`curl -I <endpoint>` 能否从服务器访问（443 出站）；`pm2 logs veomon-backend --lines 100 --nostream` 里有没有导出失败的错误。

3. worker 没有 HTTP 路由，只在跑定时任务、事件订阅者或工作流时产生 span，所以它可能比 API 晚出现。想马上验证，等一次购物车清理任务，或在后台做一次会走 workflow 的操作（例如保存商品）。

4. 前台：让一个页面返回 500 后，日志会多一行 `request_error` 的 JSON，监控服务里也会出现 `service.name = veomon-storefront` 的 error span：

```bash
pm2 logs veomon-storefront --lines 50 --nostream | grep request_error
```

说明：

- `OTEL_EXPORTER_OTLP_HEADERS` 里通常带 token，`.env` 和 `.medusa/server/.env.production` 都要保持 `chmod 600`。
- 只有在接收端要求 token 时才需要 headers。这种情况不填 headers 会被拒绝，表现为日志里的导出失败，不会影响店铺访问。
- API 和 worker 读同一份 `.env`，默认都用 `veomon-backend`，所以监控里算同一个服务。想分开看，在第 7 节 worker 的 PM2 `env` 里加 `OTEL_SERVICE_NAME: "veomon-worker"`（PM2 的 `env` 优先于 `.env`），再 `pm2 reload veomon-worker --update-env`。

### 5.3 接入一个接收端：Grafana Cloud（示例）

第 5.2 节的变量默认都是空的，不填就不会有任何上报。下面用一个具体接收端走一遍：Grafana Cloud 有免费层，接入后按 `service.name` 就能在 Explore 里查 trace。

**1. 拿到三个值**

1. 登录 https://grafana.com/auth/sign-in 。这是 grafana.com 门户，不是 `<你的stack>.grafana.net`。
2. 在组织的 Overview 里找到你的 stack，点 **OpenTelemetry** 卡片上的 **Configure**。
3. 这个页面给出：
   - **OTLP Endpoint**，形如 `https://otlp-gateway-prod-eu-west-2.grafana.net/otlp`（区域按你的 stack 而定）。它只是基础地址，导出器自己会加 `/v1/traces`，不要填成以 `/v1/traces` 结尾的地址。
   - **Instance ID**，一串数字，作为 Basic 认证的用户名。
   - 生成 token（access policy token）时勾上写入 trace 的权限；token 只显示一次，立刻存好。

**2. 拼出认证头**

Basic 认证的值是 `<Instance ID>:<token>` 的 base64，去掉换行：

```bash
printf '%s' '<Instance ID>:<token>' | base64 | tr -d '\n'
```

**3. 填进两端的环境变量**

后端 `apps/backend/.env`：

```dotenv
OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp-gateway-<你的区域>.grafana.net/otlp
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic <上一步的 base64>
OTEL_SERVICE_NAME=veomon-backend
```

前台 `apps/storefront/.env.production` 填同样的 endpoint 和 headers，只把 `OTEL_SERVICE_NAME` 改成 `veomon-storefront`。采样比例和数据库 span 开关只影响后端；后端那两项保持 5.2 节的默认值即可。

`OTEL_EXPORTER_OTLP_HEADERS` 的值里有一个空格（`Basic` 后面那个）。日志里如果出现 `Header format invalid`，把空格换成 `%20`。

**4. 生效并确认**

按 5.2 节同步 `.env` 到构建目录，重载两个后端进程和前台。然后访问一次店铺首页和 `http://127.0.0.1:9000/health`，在 Grafana 里：

- 打开 **Explore**，数据源选 Tempo（或 Traces Drilldown），按 `service.name = veomon-backend` 查最近的 trace。
- 一分钟内看不到数据时，先按 5.2 节第 2 步排查。最常见的原因是 headers 填错，或服务器访问不到 `otlp-gateway-*.grafana.net:443`：

```bash
curl -sI https://otlp-gateway-<你的区域>.grafana.net/otlp | head -1
```

只要返回了一行状态（例如 `401`）就说明网络可达，认证对错看变量本身；连接超时才是出站被挡。

说明：

- 不需要设 `OTEL_EXPORTER_OTLP_PROTOCOL`。本项目用的是 OTLP/HTTP 导出器，协议已经固定。
- endpoint 或 token 填错只会让导出失败，错误写在进程日志里，不影响店铺访问。
- 以后换接收端（例如换成 Sentry 或自建 Collector）只需改这两个变量并重载，代码不用动。

---

## 6. 构建后端、跑迁移、建管理员

构建顺序很重要：先构建工作区里的插件包，再构建后端（`pnpm -r` 会按依赖拓扑排序），最后构建 Admin。

```bash
export PATH=/www/server/nodejs/v22.23.4/bin:$PATH
cd /www/wwwroot/veomon

# 只构建后端及它依赖的工作区包（跳过前台，前台稍后单独构建）
pnpm --filter "@dtc/backend..." -r build
```

构建产物：

- `apps/backend/.medusa/server`：后端编译产物（含 `src/`、`public/admin`、`medusa-config.js`）
- `apps/backend/.medusa/server/email_templates`：由 `scripts/copy-email-templates.mjs` 复制，保证只发布构建目录时邮件模板也能找到
- Admin 面板：`apps/backend/.medusa/server/public/admin`，访问路径 `/app`
- `apps/backend/.medusa/server/static`：运行时本地文件存储目录（商品图、CMS/Blog 媒体）。构建不生成它，需要从 `apps/backend/static` 同步（见下）

构建完成后，把 `.env` 复制进构建目录（`medusa start` 从 `.medusa/server` 启动，读的是该目录下的 `.env` / `.env.production`）：

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production
```

本地文件存储读的是 `process.cwd()/static`，进程 cwd 是 `.medusa/server`，所以还要把 `static/` 搬进构建目录。首次部署和每次构建后都要做；`rsync --delete` 让目标与源目录保持一致：

```bash
cd /www/wwwroot/veomon/apps/backend
mkdir -p .medusa/server/static
rsync -a --delete static/ .medusa/server/static/
```

没有 `rsync` 时用 `cp -a static/. .medusa/server/static/`，但它不会删除目标目录里多余的文件。种子商品图在 `static/accessories/`，漏掉这一步会让这些图片在生产环境 404。

内存不足时（构建被 OOM kill）：

```bash
NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter "@dtc/backend..." -r build
```

先确认应用服务器能连到远程数据库（`.env` 里的 `DATABASE_URL` 已包含主机、端口和 SSL 参数；`psql` 需要 `postgresql-client`）：

```bash
cd /www/wwwroot/veomon/apps/backend
set -a; . ./.env; set +a
psql "$DATABASE_URL" -c "select version()"   # 期望 PostgreSQL 15+
```

执行数据库迁移（会同时运行 `src/migration-scripts` 里的初始化数据脚本：店铺、销售渠道、publishable key、区域、税费、商品等）。迁移在应用服务器上执行，通过 `DATABASE_URL` 连接远程库，不需要登录数据库服务器：

```bash
cd /www/wwwroot/veomon/apps/backend
NODE_ENV=production pnpm exec medusa db:migrate
```

> 迁移要建表和改表，数据库账号需要是该库的 owner（或对 `public` schema 有 CREATE/ALTER 权限）。报 `permission denied for schema public` 时，在数据库上用管理员账号执行 `ALTER DATABASE veomon OWNER TO veomon;`，并在 `veomon` 库内执行 `ALTER SCHEMA public OWNER TO veomon;`。

修改了 `DATABASE_URL` 或 `REDIS_URL` 后，要把 `.env` 同步到构建目录并重载两个进程，否则进程仍使用旧连接：

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production

cd /www/wwwroot/veomon
pm2 reload veomon-backend --update-env
pm2 reload veomon-worker --update-env
```

创建管理员账号：

```bash
cd /www/wwwroot/veomon/apps/backend
NODE_ENV=production pnpm exec medusa user -e admin@example.com -p '<强密码>'
```

需要额外种子数据时（可选）：

```bash
cd /www/wwwroot/veomon/apps/backend
NODE_ENV=production pnpm exec medusa exec ./src/scripts/seed-demo-products.ts
NODE_ENV=production pnpm exec medusa exec ./src/scripts/seed-blog.ts
```

> 已有生产数据后，不要再执行会重复插入的种子脚本；迁移脚本只会随 `db:migrate` 运行一次。

---

## 7. 用 PM2 启动后端（API + worker）

在仓库根目录创建 `ecosystem.config.js`。两个进程共用同一份构建产物和同一个 `.env`，只有 `MEDUSA_WORKER_MODE` 不同。

> 两个进程的 `cwd` 都必须是 **`apps/backend/.medusa/server`**，不是 `apps/backend`。Medusa 2 的 `medusa start` 只从构建目录里找 Admin 的 `index.html`；从 `apps/backend` 启动会报 `Could not find index.html in the admin build directory` 并退出。`script` 因此写成相对构建目录的 `../../node_modules/@medusajs/cli/cli.js`。
>
> cwd 同时决定本地文件存储的位置：上传会写到 `.medusa/server/static`，并由 `/static/...` 提供访问，所以第 6 节的 `static/` 同步步骤不能省。

```js
// /www/wwwroot/veomon/ecosystem.config.js
module.exports = {
  apps: [
    {
      name: "veomon-backend",
      // 必须是构建目录：medusa start 从这里读 .env.production 和 public/admin
      cwd: "/www/wwwroot/veomon/apps/backend/.medusa/server",
      // 直接指向 Medusa CLI 的入口，避免 PM2 找不到 corepack/pnpm 的 shim
      script: "../../node_modules/@medusajs/cli/cli.js",
      args: "start --port 9000 --host 127.0.0.1",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "9000",
        // HTTP 进程：不跑定时任务、订阅者、工作流
        MEDUSA_WORKER_MODE: "server",
      },
      max_memory_restart: "1500M",
      // Medusa 收到 SIGTERM 会优雅关停，给它时间
      kill_timeout: 15000,
      autorestart: true,
      exp_backoff_restart_delay: 2000,
      time: true,
      out_file: "/www/wwwlogs/veomon-backend.out.log",
      error_file: "/www/wwwlogs/veomon-backend.err.log",
      merge_logs: true,
    },
    {
      name: "veomon-worker",
      cwd: "/www/wwwroot/veomon/apps/backend/.medusa/server",
      script: "../../node_modules/@medusajs/cli/cli.js",
      // worker 也会开一个小端口（只有 /health），但不能和 API 抢 9000。
      // 这个端口不给 Nginx，也不对外开放。
      args: "start --port 9001 --host 127.0.0.1",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "9001",
        // 只跑定时任务、订阅者、工作流
        MEDUSA_WORKER_MODE: "worker",
      },
      max_memory_restart: "1500M",
      kill_timeout: 15000,
      autorestart: true,
      exp_backoff_restart_delay: 2000,
      time: true,
      out_file: "/www/wwwlogs/veomon-worker.out.log",
      error_file: "/www/wwwlogs/veomon-worker.err.log",
      merge_logs: true,
    },
  ],
}
```

启动与检查：

```bash
cd /www/wwwroot/veomon
pm2 start ecosystem.config.js
pm2 save
pm2 logs veomon-backend --lines 100
pm2 logs veomon-worker --lines 100
```

本机验证（此时还没有 Nginx）：

```bash
curl -i http://127.0.0.1:9000/health     # 期望 200 OK
curl -I http://127.0.0.1:9000/app        # 期望 200，返回 Admin 的 index.html
# worker 起来后只监听 9001 的 /health
curl -i http://127.0.0.1:9001/health
pm2 logs veomon-worker --lines 30 --nostream
```

### 7.1 `MEDUSA_WORKER_MODE` 的三个取值

由 `medusa-config.ts` 读取，PM2 `env` 里的值优先于 `.env`：

| 取值 | 行为 | 用在哪 |
| --- | --- | --- |
| `server` | 只处理 HTTP 请求；不跑定时任务、不跑订阅者、不执行延迟工作流 | `veomon-backend` |
| `worker` | 不挂 Store/Admin 路由；只跑定时任务、订阅者、工作流（仍会监听自己的端口，只有 `/health`） | `veomon-worker` |
| `shared` | 一个进程两者都跑 | 开发环境默认值；生产会与 worker 重复执行 |

- 生产环境必须是一个 `server` 加一个 `worker`。两个都用 `shared` 会让定时任务和订阅者执行两次（例如邮件发两次、清理任务被两个进程同时跑）。
- 非法值会退回 `shared`，不会报错，所以改完用日志确认。
- 只跑一个 `shared` 进程也能用，但重启 API 会中断正在跑的任务，且任务只能等到进程恢复后才继续。

### 7.2 `REDIS_URL` 的要求

两个进程能分工的前提是它们共享状态，这靠 Redis：

- 配了 `REDIS_URL`，`medusa-config.ts` 会载入 `event-bus-redis`、`cache-redis`、`workflow-engine-redis` 三个模块；事件、工作流状态和缓存都落到 Redis，API 发出的事件才能被 worker 收到。
- 没配时三个模块退回进程内存版：API 发出的 `order.placed` 等事件只在本进程内分发，worker 什么也收不到，定时任务的锁也不共享。
- Redis 可以放在单独一台服务器：写成 `redis://:<URL编码后的密码>@<Redis主机>:6379/0`，**必须设置密码**。Redis 的防火墙/安全组只放行 API 和 worker 所在服务器的 IP 访问 `6379`，不要对公网开放；跨公网时启用 TLS 并改用 `rediss://`。本机 Redis 可用 `redis://127.0.0.1:6379`。
- 远程 Redis 同样要开启持久化（`appendonly yes`）并配置开机自启（`systemctl enable redis-server`）。Redis 不是数据库的替代品，订单等业务数据仍在 PostgreSQL。
- **Redis 版本要 >= 6.2**。Medusa 的 Admin 会话存储使用 RESP3，会发 `HELLO 3`；旧版（例如 5.0.x）会持续报 `Redis session store error: ERR unknown command 'HELLO'`，后台登录态存不住。装好后先确认版本：

  ```bash
  redis-cli info server | grep redis_version   # 必须 >= 6.2
  ```

- 后台会话 cookie 在 `NODE_ENV=production` 时带 `Secure`，只有 HTTPS（或 Nginx 转发的 `X-Forwarded-Proto: https`）才会生效。直接在 `http://` 上打开后台，登录请求会成功但会话存不住，必须走第 8 节的 HTTPS 反代。
- 启动日志里出现 “redisUrl not found. A fake redis instance will be used.” 就说明 Redis 没生效：检查 `.env` 的 `REDIS_URL`（主机、端口、密码、结尾 `/0`）、远程 Redis 是否在跑且白名单放行应用服务器，并用 `redis-cli -h <Redis主机> -a '<密码>' ping` 确认返回 `PONG`。改完 `.env` 后同步并重载两个进程：

  ```bash
  cd /www/wwwroot/veomon/apps/backend
  cp .env .medusa/server/.env.production
  chmod 600 .medusa/server/.env.production

  cd /www/wwwroot/veomon
  pm2 reload veomon-backend --update-env
  pm2 reload veomon-worker --update-env
  ```
- Redis 不可用期间，页面仍可浏览，但下单事件、邮件、缓存失效会停住；建议把 Redis 加入开机自启（`systemctl enable redis` 或 aaPanel 的 Redis 管理器）。

本机实测（2026-12-10，Windows + Redis 8.12.2，替换掉原来的 5.0.14.1）：

| 检查项 | 实际结果 |
| --- | --- |
| Redis 版本 | `redis_version:8.12.2`，`127.0.0.1:6379` 返回 `PONG` |
| 两个进程 | 9000 和 9001 都打印 `Server is ready on port`，无端口冲突 |
| HELLO 报错 | 两个进程的日志中 0 条 `HELLO` |
| 登录 | `POST /auth/user/emailpass` 返回 token；`POST /auth/session` 返回 200 并下发 `connect.sid` |
| 会话持久化 | Redis 里出现 `sess:*` 键，TTL 36000 秒（10 小时） |
| 会话复用 | 重启 API 进程后，仅带 cookie 请求 `GET /admin/users/me` 仍返回 200 |

这次测试用的是 `NODE_ENV=production` 加 HTTP，所以会话请求额外带了 `X-Forwarded-Proto: https`，与 Nginx 反代的效果相同。未经反代的 `http://127.0.0.1:9000` 不会保存登录态，原因见上一条。

### 7.3 Windows 本机：把 Redis 8.12.2 做成开机服务

本机（Windows + Laragon）的复现步骤。Linux 服务器用 `systemctl enable redis`，不需要这一节。

本机位置：

| 项目 | 值 |
| --- | --- |
| 程序目录 | `D:\laragon\bin\redis\redis-x64-8.12.2`（MSYS2 构建，`msys-*.dll` 必须和 exe 同目录） |
| 旧版本 | 整体移到 `D:\laragon\backup\redis-x64-5.0.14.1`，`bin\redis` 下只留一个版本 |
| 配置文件 | `D:\laragon\bin\redis\redis-x64-8.12.2\redis.conf` |
| 数据目录 | `D:\laragon\data\redis`（`dump.rdb`、`appendonlydir\`、`redis.log`） |
| 服务包装 | NSSM 2.24：`D:\laragon\bin\nssm\nssm.exe` |
| 服务名 | `Redis`，显示名 `Redis 8.12.2`，启动类型 `AUTO_START`，登录账号 LocalSystem |

MSYS2 版没有 `--service-install`（会报 `Bad directive or wrong number of arguments`），必须用 NSSM 包装。

`redis.conf` 改三行，其余保持默认：

```conf
logfile "D:/laragon/data/redis/redis.log"
dir D:/laragon/data/redis
appendonly yes
```

安装（管理员 cmd；`.exe` 不在 PATH 里，所以写全路径）：

```bat
set REDIS_DIR=D:\laragon\bin\redis\redis-x64-8.12.2
set NSSM=D:\laragon\bin\nssm\nssm.exe
%NSSM% install Redis "%REDIS_DIR%\redis-server.exe"
%NSSM% set Redis AppParameters "redis.conf"
%NSSM% set Redis AppDirectory "%REDIS_DIR%"
%NSSM% set Redis DisplayName "Redis 8.12.2"
%NSSM% set Redis Start SERVICE_AUTO_START
%NSSM% set Redis AppStdout "D:\laragon\data\redis\service-stdout.log"
%NSSM% set Redis AppStderr "D:\laragon\data\redis\service-stderr.log"
%NSSM% set Redis AppRotateFiles 1
%NSSM% set Redis AppRotateOnline 1
%NSSM% set Redis AppRotateBytes 10485760
%NSSM% set Redis AppStopMethodConsole 5000
%NSSM% set Redis AppExit Default Restart
%NSSM% set Redis AppRestartDelay 2000
%NSSM% start Redis
```

两个注意点：

- `AppParameters` 用相对路径 `redis.conf`。用绝对路径时 MSYS2 会拼成 `/redis/redis-x64-8.12.2/D:\laragon\...\redis.conf`，Redis 退出并报 `can't open config file`。配置文件位置由 `AppDirectory` 决定。
- 停止要等约 5 秒（`AppStopMethodConsole 5000`）。用 `sc stop Redis` 和 `sc start Redis`；`nssm restart` 会卡在 `SERVICE_STOP_PENDING`。

Laragon 指向新版本（不改的话菜单和 PATH 还指 5.0.14.1）：

| 文件 | 设置 |
| --- | --- |
| `D:\laragon\usr\profile\default.ini` | `[redis]` 下 `Version=redis-x64-8.12.2` |
| `D:\laragon\bin\laragon\laragon.cmd` | PATH 里的 `D:\laragon\bin\redis\redis-x64-8.12.2` |
| `D:\laragon\usr\laragon.ini` | Laragon 启动时会重写这个文件，这次重启后 `Use` 从 `0` 变回 `-1`，所以不要靠它关 Redis。6379 由服务占用，启动和停止用 `sc start Redis`、`sc stop Redis`，不要再用 Laragon 的 Redis 启动项 |

验证（在程序目录里跑 `redis-cli`；`sc` 需要管理员权限）：

```bat
sc query Redis                                  :: RUNNING
sc qc Redis                                     :: AUTO_START
redis-cli ping                                  :: PONG
redis-cli info server | findstr redis_version   :: 8.12.2
redis-cli config get dir                        :: /cygdrive/d/laragon/data/redis
redis-cli set veomon:persist:check ok
redis-cli save
sc stop Redis
sc start Redis
redis-cli get veomon:persist:check              :: ok
redis-cli del veomon:persist:check
```

实测（2026-12-10，重启电脑后）：

| 检查项 | 实际结果 |
| --- | --- |
| 开机时间 | `2026-12-10 18:20:28`（`LastBootUpTime`） |
| Redis 进程 | `redis-server.exe` PID 8956，启动于 `18:20:50`，比开机晚 22 秒 |
| 服务 | `Redis`，`RUNNING`，`AUTO_START`，LocalSystem |
| 版本 | `redis_version:8.12.2`，`PONG` |
| 配置与数据目录 | `config_file` 为 `/redis/redis-x64-8.12.2/redis.conf`，`config get dir` 为 `/cygdrive/d/laragon/data/redis`，即 `D:\laragon\data\redis` |
| 开机加载数据 | `redis.log` 在 `18:20:50` 记录 `DB loaded from append only file` 和 `Ready to accept connections` |
| 持久化（重启前测） | 写 key，`sc stop` 加 `sc start`，读回 `ok` |
| Laragon | 重启后 `default.ini` 仍是 `Version=redis-x64-8.12.2`，`laragon.cmd` 的 PATH 仍是新目录；`laragon.ini` 被 Laragon 重写成 `[redis] Use=-1` |

### 7.4 定时任务：清理未完成的购物车

`src/jobs/cleanup-stale-carts.ts` 每天删一次超过 30 天没有变化、且从未下单完成的购物车。它在 **worker** 进程（`veomon-worker`）里跑，API 进程只把请求写进数据库，不会碰这个任务：

| 项目 | 值 | 说明 |
| --- | --- | --- |
| 执行时间 | 每天 03:00（服务器时区） | cron 表达式 `0 3 * * *`，写死在文件里；服务器时区见第 1 节 |
| 过期判定 | `updated_at` 早于 `STALE_CART_DAYS`（默认 30）天 | 用 `updated_at` 而不是 `created_at`，正在使用的购物车不会被删 |
| 单次上限 | `STALE_CART_MAX_PER_RUN`（默认 2000） | 超出部分留给下一次调度；每批 200 个 |
| 删除方式 | 硬删除 | 购物车行及其明细、税行、配送方式、地址、payment collection、payment session，以及关联表行 |

会被**跳过**的购物车（保留给人处理，每晚会再扫一次）：

- payment collection 状态为 `authorized` 或 `partially_authorized`；
- collection 下的 payment session 已经有 payment 记录（说明可能收过钱）。

被跳过时日志会打印 `kept N carts that still hold a payment` 和具体 id。处理完这些款项后再手动删除，或等状态变成未付款后自动清掉。

- `completed_at` 不为空的购物车（已转成订单的）永远不动，订单侧数据不受影响。
- 一批全是跳过项不会中断任务：已跳过的 id 会从下一次查询中排除，任务会继续向后找更旧的购物车。

验证：

```bash
# 看这一轮的日志（cron 触发后）
pm2 logs veomon-worker --lines 200 --nostream | grep cleanup-stale-carts
```

期望看到 `removing unfinished carts untouched since ...`，随后是 `deleted N carts`，最后 `done, deleted N carts, kept M carts with a payment`。手动跑一次也可以（这样会强制 `MEDUSA_WORKER_MODE=server`，但任务逻辑一样）：

```bash
cd /www/wwwroot/veomon/apps/backend && NODE_ENV=production pnpm exec medusa exec ./src/jobs/cleanup-stale-carts.ts
```

> 首次上线前如果库里已积了大量旧购物车，先备份数据库，再考虑把 `STALE_CART_MAX_PER_RUN` 临时调小（例如 200）观察一轮，确认无误后恢复默认。

关于进程模型：

- **不要**用 PM2 的 cluster 模式（`instances > 1` + `exec_mode: cluster`）：每个实例都会跑一遍订阅者和定时任务，邮件会重复发，清理任务会被同时执行。
- 已经单独跑了一个 `veomon-worker`，所以 **不要**再给 API 进程加 Medusa 自带的 `--workers` / `--cluster` 参数，否则会多出重复的 worker。要扩展并发时，只增加 API 侧实例，worker 始终保持一个。
- 首次上线用单实例最简单，后续再扩。

### 7.5 门店购物车页的保留天数：`GET /store/cart-retention`

购物车页顶部的提示条写着“商品保留 N 天，请在 N 天内付款”。这个 N 不写在前端，由后端接口返回，和 7.4 的清理任务读同一个 `STALE_CART_DAYS`，所以页面上的天数和实际清理天数不会不一致。

| 项目 | 值 |
| --- | --- |
| 路径 | `GET /store/cart-retention` |
| 请求头 | 需要 `x-publishable-api-key`，和其它 store 接口一样 |
| 返回 | `{"days": 30}`，JSON；天数取自 `STALE_CART_DAYS`，未配置时默认 30 |
| 代码 | `src/api/store/cart-retention/route.ts`；天数读取在 `src/lib/cart-retention.ts` |

前端的行为：

- 每次打开购物车页都调一次这个接口（`cache: "no-store"`），不缓存，所以改天数后不用重新构建门店。
- 接口取不到（网络失败、返回非 2xx 或后端版本较旧没有这个接口），或返回的天数不是正数时，页面**不显示提示条**，也不会回退到写死的天数。购物车其它部分照常工作。
- 提示条只在购物车有商品时显示，位置是左栏最上方、商品列表之前。

验证：

```bash
# 用门店的 publishable key 调一次，默认应返回 {"days":30}
curl -s -H "x-publishable-api-key: pk_..." https://api.example.com/store/cart-retention
```

不带 key 返回 400，属于正常。返回 404 说明后端没有这个接口（还没部署，或 PM2 没重启到新版本）。

改天数的步骤（运行中的进程读的是 `.medusa/server/.env.production`，所以要先同步）：

```bash
cd /www/wwwroot/veomon/apps/backend
# 1. 改 .env 里的 STALE_CART_DAYS
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production
# 2. 重启 API（提示条）和 worker（清理任务）
pm2 restart veomon-backend --update-env
pm2 restart veomon-worker --update-env
```

然后刷新购物车页确认提示条显示新天数。

---

## 8. aaPanel 站点：后端 API 反向代理 + HTTPS

1. 打开 **Website → Add site**，域名填 `api.example.com`，PHP 版本选“纯静态”，不要创建数据库/FTP。
2. 进入站点 **Settings → Reverse proxy**，目标 `http://127.0.0.1:9000`，发送域名 `$host`。
3. 进入 **SSL → Let's Encrypt** 申请证书并开启 **Force HTTPS**。

生成的配置在 `/www/server/panel/vhost/nginx/api.example.com.conf`。若想手工补充（例如上传体积、超时），在站点的 **Config** 里对应 server 块加入：

```nginx
client_max_body_size 100m;          # 商品图片/媒体上传，默认 1m 会导致 413
proxy_read_timeout 300s;
proxy_send_timeout 300s;
```

`proxy_set_header` 一项确保由 aaPanel 的反代模板提供以下头（缺了会导致 Cookie/重定向异常）：

```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
```

验证：

```bash
curl -I https://api.example.com/health
curl -I https://api.example.com/app
```

浏览器打开 `https://api.example.com/app`，用第 6 步的管理员账号登录。登录后到 **Settings → Publishable API key** 复制 `pk_...`（`db:migrate` 的初始数据脚本会创建一个，并关联到 Default Sales Channel）。

---

## 9. 前台环境变量、构建与启动

```bash
cd /www/wwwroot/veomon/apps/storefront
cp .env.template .env.production
chmod 600 .env.production
```

```dotenv
# 构建时内联进前端产物，必须是公网可达的 HTTPS 地址
NEXT_PUBLIC_MEDUSA_BACKEND_URL=https://api.example.com
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_<第8步复制>
NEXT_PUBLIC_BASE_URL=https://shop.example.com
NEXT_PUBLIC_DEFAULT_REGION=gb

# 服务端使用：数字下载代理等。不填时回退到 NEXT_PUBLIC_MEDUSA_BACKEND_URL。
MEDUSA_BACKEND_URL=https://api.example.com

# 运行时使用：CMS 保存后触发前台缓存刷新，需与后端 STOREFRONT_REVALIDATE_SECRET 相同
REVALIDATE_SECRET=<与后端一致>

# 可选支付渠道（只填后端已注册的渠道）
# NEXT_PUBLIC_STRIPE_KEY=
# NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY=
# NEXT_PUBLIC_ADYEN_CLIENT_KEY=
# NEXT_PUBLIC_ADYEN_ENVIRONMENT=live
# NEXT_PUBLIC_MAKEPAY_CHECKOUT_ORIGIN=
# MAKEPAY_CHECKOUT_ORIGIN=

# 可选：商品图放在 S3 兼容存储时，允许 next/image 加载该主机（两个一起填）
# MEDUSA_CLOUD_S3_HOSTNAME=
# MEDUSA_CLOUD_S3_PATHNAME=

# 可选：错误监控。运行时读取，改完重载即可，不需要重新 build。
# 变量含义与验证方法见第 5.2 节。
# OTEL_EXPORTER_OTLP_ENDPOINT=
# OTEL_EXPORTER_OTLP_HEADERS=
# OTEL_SERVICE_NAME=veomon-storefront
```

注意：

- `next.config.js` 会执行 `check-env-variables.js`，缺少 `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` 时**构建直接失败**。
- `NEXT_PUBLIC_MEDUSA_BACKEND_URL` 指向公网 API；构建阶段会通过该地址预渲染数据，所以**先确保第 8 步的 HTTPS 反代已可用**，否则构建会卡在 fetch 报错。
- 修改任何 `NEXT_PUBLIC_*` 或域名后必须重新 `build`。

构建：

```bash
export PATH=/www/server/nodejs/v22.23.4/bin:$PATH
cd /www/wwwroot/veomon/apps/storefront
pnpm build
```

启动：把前台追加进同一个 `ecosystem.config.js` 的 `apps` 数组：

```js
    {
      name: "veomon-storefront",
      cwd: "/www/wwwroot/veomon/apps/storefront",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 8000 -H 127.0.0.1",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "8000",
      },
      max_memory_restart: "1G",
      kill_timeout: 10000,
      autorestart: true,
      time: true,
      out_file: "/www/wwwlogs/veomon-storefront.out.log",
      error_file: "/www/wwwlogs/veomon-storefront.err.log",
      merge_logs: true,
    },
```

```bash
cd /www/wwwroot/veomon
pm2 reload ecosystem.config.js --update-env   # 首次可直接 start
pm2 save
curl -I http://127.0.0.1:8000/
```

---

## 10. aaPanel 站点：前台反向代理 + HTTPS

同第 8 步：新建站点 `shop.example.com`（纯静态），反向代理到 `http://127.0.0.1:8000`，申请 Let's Encrypt 证书并强制 HTTPS。

前台的 `client_max_body_size` 用默认值即可；如后续有上传功能再调大。

---

## 11. 收尾：CORS、验收清单

回到后端 `.env`，确认三项 CORS 使用的是**最终公网域名**（不能带结尾 `/`）：

```dotenv
STORE_CORS=https://shop.example.com
ADMIN_CORS=https://api.example.com
AUTH_CORS=https://api.example.com,https://shop.example.com
```

改完后先把 `.env` 同步到构建目录（进程从 `.medusa/server` 启动，读的是那里的 `.env.production`），再重启后端：

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env .medusa/server/.env.production
chmod 600 .medusa/server/.env.production
pm2 restart veomon-backend veomon-worker --update-env
```

验收清单：

```bash
# 后端与服务
curl -i https://api.example.com/health                       # 200 OK
curl -i https://api.example.com/store/regions -H "x-publishable-api-key: pk_..."  # 200 + 区域 JSON
curl -I https://api.example.com/app                          # 200，Admin 的 HTML

# 前台
curl -I https://shop.example.com/                            # 200
curl -s https://shop.example.com/ | head                   # 能看到 HTML

# 进程
pm2 list
pm2 logs veomon-backend --lines 50 --nostream
pm2 logs veomon-worker --lines 50 --nostream
pm2 logs veomon-storefront --lines 50 --nostream

# 清理任务是否在 worker 里跑过（cron 触发后）
pm2 logs veomon-worker --lines 200 --nostream | grep cleanup-stale-carts

# 两个后端进程的 worker 模式
pm2 env <id> | grep MEDUSA_WORKER_MODE   # id 见 pm2 list
```

浏览器再走一遍：`https://shop.example.com` 切换国家/区域 → 加购 → 进入结算 → 用测试支付方式下单；`https://api.example.com/app` 登录后台能看到该订单。

---

## 12. 后台业务初始化

Admin 面板（`https://api.example.com/app`）里还需要完成：

1. **Settings → Regions / Currencies / Tax**：确认区域、国家、货币、税率（迁移脚本会创建一个 EUR 区域 `Europe`，包含 7 个国家 `gb`、`de`、`dk`、`se`、`fr`、`es`、`it`；执行 `src/scripts/setup-uk-region.ts` 后，`gb` 会移到单独的 `United Kingdom` 区域并使用 `gbp`，其余 6 个国家留在 EUR 区域，按业务调整）。
2. **Settings → Publishable API key**：确认 key 关联了正确的 Sales Channel，前台商品才能查到。
3. **Settings → PayPal**：填写 PayPal 凭证（加密存库）。webhook 地址使用 `MEDUSA_BACKEND_URL`，必须为公网 HTTPS。
4. **Settings → MakePay**：连接商户账号（OAuth）。回调与 webhook 依赖 `MAKEPAY_BACKEND_URL`（HTTPS）。
5. **Settings → Mailer**：确认 SMTP 连通，并为需要的事件（下单、发货、退款等）启用 ACTIVE 的模板映射——插件只有在存在激活映射时才会发信。
6. **CMS / Blog**：媒体库上传的图片保存在进程 cwd 下的 `static/`，即 `.medusa/server/static/`，通过 `https://api.example.com/static/...` 访问。构建前就放在 `apps/backend/static/` 的图片要先同步过去（第 6 节）。该目录要纳入备份，且不要对它做 Nginx 拒绝规则。

### 12.1 自助删除账户（Account deletion）

顾客在门店“账户 → Privacy → Delete my account”发起删除。后端发一封带一次性链接的邮件，顾客打开链接并确认后，工作流立即删除数据，不需要商家操作。完整规则见 [account-deletion.md](account-deletion.md)。

上线前确认四件事：

1. **数据表**：`NODE_ENV=production pnpm exec medusa db:migrate` 会创建 `erasure_request` 表。没有这张表时，顾客点删除会直接报错。升级后端时按第 13 节跑迁移。
2. **SMTP 可用**：确认邮件用 `MAILER_SMTP_*` 直发，不走 Mailer 插件的事件映射，所以后台 Mailer 里没有对应模板也能发出。SMTP 没配或发信失败时，请求仍会保存（接口返回 202、`email_sent: false`），日志写一条 `[account-erasure]` 警告，顾客收不到链接。
3. **门店地址**：`STOREFRONT_URL` 必须是合法的公网 HTTPS 地址，链接由它拼成。缺失或不是合法地址时接口直接报错，不会发出坏链接。
4. **后台页面**：登录 Admin，左侧菜单 **Account deletions**（`/app/erasure-requests`）。页面只读，列出顾客 id、请求 id、状态（`pending` / `completed` / `expired`）、请求时间和完成时间，标题旁显示待处理数量。

日常跟进：

- **`pending`**：顾客还没点邮件里的链接（链接 30 分钟有效），或工作流在中途失败。先看日志里有没有 `[account-erasure]` 开头的行和具体错误；常见原因是数据库表/列变化或连接问题。原因修好后，让顾客在 30 分钟内用同一链接再确认一次即可，重跑是安全的。链接过期后只能让顾客重新发起。
- **`completed`**：无需处理。订单保留为销售记录，只把姓名、地址、电话等换成占位值；记录本身留作审计，不要手动删除。
- **管理员与顾客同邮箱**：工作流会保留登录身份（否则管理员会被锁在后台外），并写警告 `[account-erasure] Skipped deleting an auth identity...`。看到这条日志要人工处理这个账号。
- **支付账户持有者**：只从顾客的 `account_holders` 关系读取。关系里没有的持有者、或删除失败的持有者不会被处理，日志会有 `[account-erasure] One saved payment account could not be removed...`，需要到支付模块人工核对。
- **`expired`**：旧链接被新请求替换或顾客打开过过期链接。系统不会自动清理这些行，按自己的审计要求处理。
- **订单不删除**：工作流不按时间清理订单，具体保留年限由商家的会计义务决定，到期后由商家自行处理。

验证：用一个测试顾客走一遍删除，确认收到邮件、后台出现 `pending`，打开链接后变成 `completed`；或看日志中没有 `[account-erasure]` 警告。

> 前台 CMS 保存后需要刷新缓存：后端 `STOREFRONT_URL` + `STOREFRONT_REVALIDATE_SECRET` 与前台 `REVALIDATE_SECRET` 必须一致，否则保存后前台内容不更新。

---

## 13. 日常更新发布流程

```bash
export PATH=/www/server/nodejs/v22.23.4/bin:$PATH
cd /www/wwwroot/veomon

# 1. 备份数据库（见第 14 节，务必先做）

# 2. 拉代码 + 安装依赖
git pull
pnpm install --frozen-lockfile

# 3. 构建（后端 + 工作区插件）
pnpm --filter "@dtc/backend..." -r build

# 3.1 把 apps/backend/static 同步到构建目录（构建不会复制它）
cd apps/backend && mkdir -p .medusa/server/static && rsync -a --delete static/ .medusa/server/static/ && cd ../..

# 4. 数据库迁移（有新模块/模型时必须执行）
cd apps/backend && NODE_ENV=production pnpm exec medusa db:migrate && cd ../..

# 4.1 把 .env 同步到构建目录（启动目录是 .medusa/server）
cd apps/backend && cp .env .medusa/server/.env.production && cd ../..

# 5. 重启后端（API 和 worker 都要）
pm2 reload veomon-backend --update-env
pm2 reload veomon-worker --update-env

# 6. 如果前台有改动（或改了 NEXT_PUBLIC_* / 域名）
cd apps/storefront && pnpm build && cd ../..
pm2 reload veomon-storefront --update-env

pm2 save
```

补充：

- 只有新增了迁移（新模块、新模型或升级 Medusa）才需要 `db:migrate`；重复执行是安全的。只改前台样式则跳过第 4 步。
- 使用远程 PostgreSQL 时，第 4 步同样在应用服务器上执行，连接的是 `.env` 里的 `DATABASE_URL`；执行前先确认 `psql "$DATABASE_URL" -c "select 1"` 成功，且应用服务器的出口 IP 仍在数据库白名单里。
- 改动了 `.env` 里的运行期变量后，必须先 `cp .env .medusa/server/.env.production`，再 `pm2 reload <name> --update-env`，否则进程读的还是旧值。改了 `DATABASE_URL` 或 `REDIS_URL` 时要重载 `veomon-backend` 和 `veomon-worker` 两个进程。
- 回滚：`git checkout <上一个 tag/commit>` → `pnpm install --frozen-lockfile` → 重新构建 → 重启。数据库迁移不会自动回滚，重大变更前先备份。

---

## 14. 备份

需要备份的东西只有四类：

```bash
# 1. 数据库（远程库同样从这里执行，连接串已含主机和 SSL；需先装 postgresql-client）
cd /www/wwwroot/veomon/apps/backend
set -a; . ./.env; set +a
pg_dump -Fc "$DATABASE_URL" > /www/backup/veomon-$(date +%F).dump

# 2. 本地文件：商品图与 CMS/Blog 媒体（进程 cwd 下的 static）
tar -czf /www/backup/veomon-static-$(date +%F).tar.gz \
  -C /www/wwwroot/veomon/apps/backend/.medusa/server static

# 2.1 数字下载的本地文件（DIGITAL_DOWNLOADS_LOCAL_ROOT）
tar -czf /www/backup/veomon-digital-$(date +%F).tar.gz \
  -C /www/wwwroot/veomon/apps/backend/uploads digital-downloads
#    用 S3/R2 时跳过 2.1：对象在桶里，要在桶上开启版本控制/保留策略，
#    并按 Cloudflare 的备份方式另行备份。第 2 条与数字下载的存储选择无关。

# 3. 环境变量与加密密钥（离线保存，泄露即等于凭据泄露）
#    /www/wwwroot/veomon/apps/backend/.env
#    /www/wwwroot/veomon/apps/storefront/.env.production

# 4. 代码与构建产物（可选，代码在 Git 里）
```

可用 aaPanel 的 **Cron** 任务每天执行第 1、2、2.1 条，并把 `/www/backup` 同步到异地（面板的 S3/Google Drive 备份插件）。使用云数据库时，优先开启服务商提供的自动备份/时间点恢复（PITR），本地 `pg_dump` 作为额外副本。自建 Redis 的持久化文件在 Redis 服务器的数据目录（开启 `appendonly yes` 后是 `appendonlydir/`），它只保存缓存和队列状态，不是业务数据的主要备份。

特别提醒：`MAKEPAY_ENCRYPTION_KEY`、`PAYPAL_ENCRYPTION_KEY`、`JWT_SECRET`、`COOKIE_SECRET` 丢失会导致已保存的支付凭据无法解密或所有登录态失效。数据库备份必须和这些密钥一起才能完整恢复。

---

## 15. 故障排查

| 现象 | 原因与处理 |
| --- | --- |
| 日志报 `Could not find index.html in the admin build directory` | 启动目录不对：`medusa start` 必须在 `apps/backend/.medusa/server` 里跑，见第 6、7 节；确认 `public/admin/index.html` 存在。 |
| 日志报 `Digital downloads storage namespace is missing or changed` | 本地根目录用了相对路径，或切换/修改了 S3/R2 的 endpoint、bucket、prefix。先恢复原来的存储配置；确认要迁移时按第 5.1 节处理，不要在已有资产时直接改。 |
| 后台数字下载上传被浏览器拦截，报 CORS | R2 bucket 的 CORS 没允许 Admin 域名。按第 5.1 节添加 `PUT` 和 `content-type`、`if-none-match`、`x-amz-checksum-sha256` 头，并暴露 `ETag`。 |
| R2/S3 上传返回 403 或 `InvalidAccessKeyId` | Access Key、Secret、Account ID 或 endpoint 写错；确认 R2 API token 有该 bucket 的 Object Read & Write 权限。 |
| 502 Bad Gateway | 进程没起来或端口不对：`pm2 list`、`pm2 logs veomon-backend --lines 200`、`ss -lntp \| grep 9000`。常见是构建失败或 `.env` 里 `DATABASE_URL` 连不上。 |
| 后端起不来，日志提示数据库连接错误 | 在应用服务器上执行 `psql "$DATABASE_URL" -c "select 1"`：确认远程库运行、账号密码/库名正确、安全组/防火墙白名单包含应用服务器出口 IP、`sslmode=require`（或服务商要求的 SSL 参数）正确；自建库检查 `pg_hba.conf` 是否允许应用服务器 IP。改完 `.env` 后同步到 `.medusa/server/.env.production` 并重载两个进程。 |
| 数据库连接超时、`no pg_hba.conf entry` 或 `SSL required` | 远程库的安全组/白名单没放行应用服务器 IP，或自建 PostgreSQL 的 `listen_addresses` / `pg_hba.conf` 不允许远程连接，或连接串没带 SSL 参数。按第 4.1 节检查，并确认应用服务器能访问数据库的 `5432` 端口。 |
| 迁移报 `permission denied for schema public` | 数据库账号没有 DDL 权限。让该账号成为库的 owner，或对库内 `public` schema 授予 CREATE/ALTER（见第 4.1、6 节）。 |
| `https://api.example.com/app` 404 或白屏 | Admin 没构建：重新执行 `pnpm --filter "@dtc/backend..." -r build`；确认 `apps/backend/.medusa/server/public/admin/index.html` 存在；Nginx 不要对 `/app` 做 rewrite。 |
| 前台构建报 “Missing required environment variables” | 缺少 `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`，补到 `apps/storefront/.env.production` 后重新 `pnpm build`。 |
| 前台能打开但商品为空 / 401 | publishable key 错误或未关联 Sales Channel；或 `NEXT_PUBLIC_MEDUSA_BACKEND_URL` 不是公网地址（构建时写死）。 |
| 浏览器报 CORS 错误 | `STORE_CORS` / `AUTH_CORS` 未包含前台域名（注意协议、端口、无结尾斜杠），改完先 `cp .env .medusa/server/.env.production`，再 `pm2 restart veomon-backend --update-env`（见第 11 节）。 |
| 登录后刷新就掉登录态 | 必须走 HTTPS；同时确认 Nginx 传了 `X-Forwarded-Proto`。生产 Cookie 带 `secure`。 |
| 上传商品图片 413 | Nginx `client_max_body_size` 太小，加到 `100m` 并 reload。 |
| 图片 404 | 文件在进程 cwd 下的 `static/`，即 `.medusa/server/static`。确认第 6 节的同步步骤执行过（`apps/backend/static` 的内容已复制过去），并确认 PM2 的 `cwd` 是 `.medusa/server`；备份/迁移时该目录要一起搬。 |
| CMS 保存后前台不更新 | 后端 `STOREFRONT_URL`、`STOREFRONT_REVALIDATE_SECRET` 与前台 `REVALIDATE_SECRET` 不一致，或前台域名不可达。 |
| 启动日志 “redisUrl not found. A fake redis instance will be used.” | 生产环境说明 `REDIS_URL` 没生效：`.env` 为空、地址或密码写错、或远程 Redis 不可达。在应用服务器上执行 `redis-cli -h <Redis主机> -a '<密码>' ping`，并确认 Redis 安全组/防火墙放行了应用服务器 IP、Redis 正在运行。改完 `.env` 后同步到 `.medusa/server/.env.production` 并重载两个进程。不修的话 worker 收不到 API 的事件，定时任务也不按预期执行。 |
| Redis 报 `NOAUTH`、`WRONGPASS` 或连接被拒绝 | 密码错误、密码里的特殊字符没做 URL 编码，或 `redis.conf` 没配 `requirepass`；确认 `REDIS_URL` 格式为 `redis://:<密码>@<Redis主机>:6379/0`。连接被拒绝时检查 Redis 的 `bind` 地址、端口和防火墙白名单（第 4.2 节）。 |
| 定时任务没执行 / 邮件发两份 | worker 没起，或两个进程都是 `shared`：`pm2 list` 应有 `veomon-backend` 和 `veomon-worker`；用 `pm2 env <id> \| grep MEDUSA_WORKER_MODE` 确认分别是 `server` 和 `worker`。 |
| worker 日志里定时任务提前结束 | 在 worker 进程里看；`medusa exec` 手动跑会强制 `server` 模式，跟 cron 行为不同。 |
| `Unsupported engine` / Node 版本报错 | 服务器 Node 低于 22.23.4，换版本并把 `node` 指向新路径（PM2 用其 `interpreter` 启动，需重启 PM2 守护进程：`pm2 update`）。 |
| PM2 显示 `errored` 且没日志 | `script` 路径或 `cwd` 写错；用 `pm2 describe <name>` 检查 `script path` / `exec cwd`；也可临时改用 `cwd` + `script: "pnpm", args: "start"` 验证。 |
| 构建时被 killed（OOM） | 加 swap 或 `NODE_OPTIONS=--max-old-space-size=4096`；也可分开构建：先 `pnpm --filter medusa-admin-media build`、`pnpm --filter medusa-plugin-blog build`、`pnpm --filter medusa-plugin-cms build`，最后 `pnpm --filter @dtc/backend build`。 |
| 订阅者/定时任务重复执行 | 用了 PM2 cluster 或多实例；改回 `instances: 1, exec_mode: "fork"`。 |
| Windows 上 Redis 服务起不来，日志 `can't open config file '/redis/.../D:\...\redis.conf'` | NSSM 的 `AppParameters` 写了绝对路径，被 MSYS2 改写。改成相对路径 `redis.conf`，并确认 `AppDirectory` 指向 `D:\laragon\bin\redis\redis-x64-8.12.2`（第 7.3 节）。 |
| `sc stop Redis` 卡住，或 `nssm restart` 报 `SERVICE_STOP_PENDING` | MSYS2 版 Redis 响应停止较慢。设 `AppStopMethodConsole 5000`，并用 `sc stop` / `sc start`，等约 5 秒（第 7.3 节）。 |

日志位置：

```bash
pm2 logs veomon-backend
pm2 logs veomon-storefront
tail -f /www/wwwlogs/nginx_error.log
tail -f /www/wwwlogs/access.log
```

---

## 16. 命令速查

```bash
# 版本
node -v && pnpm -v && pm2 -v

# 安装
cd /www/wwwroot/veomon && pnpm install --frozen-lockfile

# 构建（不含前台）
pnpm --filter "@dtc/backend..." -r build

# 构建（前台）
cd apps/storefront && pnpm build

# 迁移与管理员
cd apps/backend && NODE_ENV=production pnpm exec medusa db:migrate
cd apps/backend && NODE_ENV=production pnpm exec medusa user -e admin@example.com -p '<密码>'

# 远程连接检查（把占位符换成实际值）
psql "postgres://veomon:<密码>@<数据库主机>:5432/veomon?sslmode=require" -c "select 1"
redis-cli -h <Redis主机> -p 6379 -a '<密码>' ping

# 同步 .env 到构建目录并重载两个后端进程
cd /www/wwwroot/veomon/apps/backend && cp .env .medusa/server/.env.production && chmod 600 .medusa/server/.env.production
cd /www/wwwroot/veomon

# 进程
pm2 start ecosystem.config.js
pm2 reload ecosystem.config.js --update-env
pm2 restart veomon-backend veomon-worker --update-env
pm2 save
pm2 list

# 健康检查
curl -I https://api.example.com/health
curl -I https://shop.example.com/
```
