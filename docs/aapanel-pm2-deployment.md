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
- 后端进程的工作目录必须是 `apps/backend`：`.env` 由 `medusa-config.ts` 里的 `loadEnv(..., process.cwd())` 读取，本地文件存储（商品图片等）也基于该目录下的 `static/`。
- 前台的 `NEXT_PUBLIC_*` 变量在 **构建时内联**，值必须是最终的公网 HTTPS 地址；改域名后必须重新构建前台。
- 生产环境用 HTTPS。前台 Cookie 在 `NODE_ENV=production` 时是 `secure` 的，纯 HTTP 会导致登录状态无法保存。

---

## 0. 推荐架构

```
浏览器
  │
  ├── https://shop.example.com ──► Nginx ──► 127.0.0.1:8000  (Next.js，PM2: veomon-storefront)
  │
  └── https://api.example.com  ──► Nginx ──► 127.0.0.1:9000  (Medusa API，PM2: veomon-backend)
                                              └── 127.0.0.1:5432 PostgreSQL (本机或云数据库)
```

推荐用两个站点/子域名：API 与前台分离，`/app`、`/static`、webhook 回调都不需要额外改写路径。若坚持单域名，需要额外的 Nginx 路径分流，超出本文范围。

服务器建议：2 vCPU / 4 GB 内存 / 40 GB 磁盘起步（构建 Next.js + Medusa Admin 比较吃内存，2 GB 机器请先加 2 GB swap）。

---

## 1. 服务器与面板准备

1. 安装 aaPanel，登录面板。
2. App Store 安装：**Nginx**（1.24+）、**PostgreSQL Manager**（15 或 16）、**Node.js Version Manager**。
3. 防火墙只放行 `80`、`443`（以及面板端口和你自己的 SSH 端口）。`9000`、`8000`、`5432` **不要**对公网开放，后两者只监听 `127.0.0.1`。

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
export PATH=/www/server/nodejs/v22.22.0/bin:$PATH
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
export PATH=/www/server/nodejs/v22.22.0/bin:$PATH
cd /www/wwwroot/veomon
pnpm install --frozen-lockfile
```

> `pnpm-workspace.yaml` 已经声明 `onlyBuiltDependencies: @medusajs/telemetry`，正常安装不需要额外审批脚本。若出现 build script 被忽略的提示，运行 `pnpm approve-builds` 后重装。

---

## 4. 创建 PostgreSQL 数据库

在 aaPanel 的 **Databases → PostgreSQL** 中新建：

- 数据库名：`veomon`
- 用户名：`veomon`
- 密码：强随机密码
- 访问权限：`localhost`

记下连接串（密码中含特殊字符时要做 URL 编码）：

```
postgres://veomon:<密码>@127.0.0.1:5432/veomon
```

也可以手写：

```bash
sudo -u postgres psql -c "CREATE DATABASE veomon;"
sudo -u postgres psql -c "CREATE USER veomon WITH ENCRYPTED PASSWORD '<密码>';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE veomon TO veomon;"
```

> 数据库不要放在公网可达的地址上；如果使用云数据库，请在安全组里只放行本机 IP。

---

## 5. 后端环境变量

```bash
cd /www/wwwroot/veomon/apps/backend
cp .env.template .env
```

编辑 `.env`，把示例值换成生产值。`NODE_ENV=production` 时 Medusa 会先读 `.env.production` 再读 `.env`，本项目只需要维护 `.env` 即可。

```dotenv
# ---------- 数据库 ----------
DATABASE_URL=postgres://veomon:<密码>@127.0.0.1:5432/veomon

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
MAKEPAY_STOREFRONT_RETURN_URL=https://shop.example.com/dk/checkout/makepay/return
# 必须是「恰好 32 字节随机数」的 base64：openssl rand -base64 32
MAKEPAY_ENCRYPTION_KEY=<base64(32字节)>
MEDUSA_ADMIN_PATH=/app

# ---------- 清理任务（定时删除未完成的购物车） ----------
# 购物车超过这么多天没有变化就删除，默认 30。
# 门店购物车页的“保留 N 天”提示也从这里取天数（见第 7.5 节），改完重启即可。
STALE_CART_DAYS=30
# 单次运行最多删多少个，剩下的等下一次调度，默认 2000。
STALE_CART_MAX_PER_RUN=2000

# ---------- 其它 ----------
DB_NAME=veomon
```

说明：

- `REDIS_URL` 可以不填。当前 `medusa-config.ts` 没有注册 Redis 模块，启动日志里的 “redisUrl not found. A fake redis instance will be used.” 属于正常提示。
- `JWT_SECRET` / `COOKIE_SECRET` / `PAYPAL_ENCRYPTION_KEY` / `MAKEPAY_ENCRYPTION_KEY` **必须备份**。换掉 `*_ENCRYPTION_KEY` 等于丢失已保存的支付凭据，只能重新在后台连接。
- 生成随机值：

```bash
openssl rand -base64 32     # JWT_SECRET / COOKIE_SECRET / MAKEPAY_ENCRYPTION_KEY
openssl rand -hex 32        # STOREFRONT_REVALIDATE_SECRET / PAYPAL_ENCRYPTION_KEY
```

- 文件权限收紧：

```bash
chmod 600 /www/wwwroot/veomon/apps/backend/.env
```

---

## 6. 构建后端、跑迁移、建管理员

构建顺序很重要：先构建工作区里的插件包，再构建后端（`pnpm -r` 会按依赖拓扑排序），最后构建 Admin。

```bash
export PATH=/www/server/nodejs/v22.22.0/bin:$PATH
cd /www/wwwroot/veomon

# 只构建后端及它依赖的工作区包（跳过前台，前台稍后单独构建）
pnpm --filter "@dtc/backend..." -r build
```

构建产物：

- `apps/backend/.medusa/server`：后端编译产物（含 `src/`、`public/admin`、`medusa-config.js`）
- `apps/backend/.medusa/server/email_templates`：由 `scripts/copy-email-templates.mjs` 复制，保证只发布构建目录时邮件模板也能找到
- Admin 面板：`apps/backend/.medusa/server/public/admin`，访问路径 `/app`

内存不足时（构建被 OOM kill）：

```bash
NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter "@dtc/backend..." -r build
```

执行数据库迁移（会同时运行 `src/migration-scripts` 里的初始化数据脚本：店铺、销售渠道、publishable key、区域、税费、商品等）：

```bash
cd /www/wwwroot/veomon/apps/backend
NODE_ENV=production pnpm exec medusa db:migrate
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

## 7. 用 PM2 启动后端

在仓库根目录创建 `ecosystem.config.js`：

```js
// /www/wwwroot/veomon/ecosystem.config.js
module.exports = {
  apps: [
    {
      name: "veomon-backend",
      cwd: "/www/wwwroot/veomon/apps/backend",
      // 直接指向 Medusa CLI 的入口，避免 PM2 找不到 corepack/pnpm 的 shim
      script: "node_modules/@medusajs/cli/cli.js",
      args: "start --port 9000 --host 127.0.0.1",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "9000",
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
  ],
}
```

启动与检查：

```bash
cd /www/wwwroot/veomon
pm2 start ecosystem.config.js
pm2 save
pm2 logs veomon-backend --lines 100
```

本机验证（此时还没有 Nginx）：

```bash
curl -i http://127.0.0.1:9000/health     # 期望 200 OK
curl -I http://127.0.0.1:9000/app        # 期望 200，返回 Admin 的 index.html
```

关于进程模型：

- **不要**用 PM2 的 cluster 模式（`instances > 1` + `exec_mode: cluster`）。Medusa 的订阅者、定时任务在共享模式下会被多份实例重复执行。多核请用 Medusa 自带的集群参数，例如：
  `args: "start --port 9000 --host 127.0.0.1 --cluster 2 --servers 1 --workers 1"`（PM2 仍保持 `instances: 1, exec_mode: "fork"`，由 Medusa 自己 fork）。
- 首次上线用单实例最简单，后续再扩。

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

改天数的步骤：改 `.env` 里的 `STALE_CART_DAYS` → `pm2 restart veomon-backend --update-env` → 刷新购物车页确认提示条显示新天数。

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
# 前台没有 .env.template，直接新建（变量见下表）
chmod 600 .env.production
```

```dotenv
# 构建时内联进前端产物，必须是公网可达的 HTTPS 地址
NEXT_PUBLIC_MEDUSA_BACKEND_URL=https://api.example.com
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_<第8步复制>
NEXT_PUBLIC_BASE_URL=https://shop.example.com
NEXT_PUBLIC_DEFAULT_REGION=dk

# 运行时使用：CMS 保存后触发前台缓存刷新，需与后端 STOREFRONT_REVALIDATE_SECRET 相同
REVALIDATE_SECRET=<与后端一致>

# 可选支付渠道
# NEXT_PUBLIC_STRIPE_KEY=
# NEXT_PUBLIC_ADYEN_CLIENT_KEY=
# NEXT_PUBLIC_ADYEN_ENVIRONMENT=live
# NEXT_PUBLIC_MAKEPAY_CHECKOUT_ORIGIN=
```

注意：

- `next.config.js` 会执行 `check-env-variables.js`，缺少 `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` 时**构建直接失败**。
- `NEXT_PUBLIC_MEDUSA_BACKEND_URL` 指向公网 API；构建阶段会通过该地址预渲染数据，所以**先确保第 8 步的 HTTPS 反代已可用**，否则构建会卡在 fetch 报错。
- 修改任何 `NEXT_PUBLIC_*` 或域名后必须重新 `build`。

构建：

```bash
export PATH=/www/server/nodejs/v22.22.0/bin:$PATH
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

改完必须重启后端：

```bash
pm2 restart veomon-backend --update-env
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
pm2 logs veomon-storefront --lines 50 --nostream
```

浏览器再走一遍：`https://shop.example.com` 切换国家/区域 → 加购 → 进入结算 → 用测试支付方式下单；`https://api.example.com/app` 登录后台能看到该订单。

---

## 12. 后台业务初始化

Admin 面板（`https://api.example.com/app`）里还需要完成：

1. **Settings → Regions / Currencies / Tax**：确认区域、国家、货币、税率（迁移脚本会创建 7 个国家区域，按业务调整）。
2. **Settings → Publishable API key**：确认 key 关联了正确的 Sales Channel，前台商品才能查到。
3. **Settings → PayPal**：填写 PayPal 凭证（加密存库）。webhook 地址使用 `MEDUSA_BACKEND_URL`，必须为公网 HTTPS。
4. **Settings → MakePay**：连接商户账号（OAuth）。回调与 webhook 依赖 `MAKEPAY_BACKEND_URL`（HTTPS）。
5. **Settings → Mailer**：确认 SMTP 连通，并为需要的事件（下单、发货、退款等）启用 ACTIVE 的模板映射——插件只有在存在激活映射时才会发信。
6. **CMS / Blog**：媒体库上传的图片保存在后端本地 `apps/backend/static/`，通过 `https://api.example.com/static/...` 访问，注意纳入备份，且不要在该目录上做 Nginx 拒绝规则。

> 前台 CMS 保存后需要刷新缓存：后端 `STOREFRONT_URL` + `STOREFRONT_REVALIDATE_SECRET` 与前台 `REVALIDATE_SECRET` 必须一致，否则保存后前台内容不更新。

---

## 13. 日常更新发布流程

```bash
export PATH=/www/server/nodejs/v22.22.0/bin:$PATH
cd /www/wwwroot/veomon

# 1. 备份数据库（见第 14 节，务必先做）

# 2. 拉代码 + 安装依赖
git pull
pnpm install --frozen-lockfile

# 3. 构建（后端 + 工作区插件）
pnpm --filter "@dtc/backend..." -r build

# 4. 数据库迁移（有新模块/模型时必须执行）
cd apps/backend && NODE_ENV=production pnpm exec medusa db:migrate && cd ../..

# 5. 重启后端
pm2 reload veomon-backend --update-env

# 6. 如果前台有改动（或改了 NEXT_PUBLIC_* / 域名）
cd apps/storefront && pnpm build && cd ../..
pm2 reload veomon-storefront --update-env

pm2 save
```

补充：

- 只有改了后端代码才需要 `db:migrate`；只改前台样式则跳过第 4 步。
- 改动了 `.env` 里的运行期变量后，必须 `pm2 reload <name> --update-env` 才会生效。
- 回滚：`git checkout <上一个 tag/commit>` → `pnpm install --frozen-lockfile` → 重新构建 → 重启。数据库迁移不会自动回滚，重大变更前先备份。

---

## 14. 备份

需要备份的东西只有四类：

```bash
# 1. 数据库
pg_dump -h 127.0.0.1 -U veomon -Fc veomon > /www/backup/veomon-$(date +%F).dump

# 2. 上传文件（本地存储）
tar -czf /www/backup/veomon-static-$(date +%F).tar.gz \
  -C /www/wwwroot/veomon/apps/backend static

# 3. 环境变量与加密密钥（离线保存，泄露即等于凭据泄露）
#    /www/wwwroot/veomon/apps/backend/.env
#    /www/wwwroot/veomon/apps/storefront/.env.production

# 4. 代码与构建产物（可选，代码在 Git 里）
```

可用 aaPanel 的 **Cron** 任务每天执行第 1、2 条，并把 `/www/backup` 同步到异地（面板的 S3/Google Drive 备份插件）。

特别提醒：`MAKEPAY_ENCRYPTION_KEY`、`PAYPAL_ENCRYPTION_KEY`、`JWT_SECRET`、`COOKIE_SECRET` 丢失会导致已保存的支付凭据无法解密或所有登录态失效。数据库备份必须和这些密钥一起才能完整恢复。

---

## 15. 故障排查

| 现象 | 原因与处理 |
| --- | --- |
| 502 Bad Gateway | 进程没起来或端口不对：`pm2 list`、`pm2 logs veomon-backend --lines 200`、`ss -lntp \| grep 9000`。常见是构建失败或 `.env` 里 `DATABASE_URL` 连不上。 |
| 后端起不来，日志提示数据库连接错误 | 检查 PostgreSQL 是否运行、账号密码/库名、`pg_hba.conf` 是否允许 `127.0.0.1`；可在 `apps/backend` 用 `NODE_ENV=production pnpm exec medusa db:migrate` 复现。 |
| `https://api.example.com/app` 404 或白屏 | Admin 没构建：重新执行 `pnpm --filter "@dtc/backend..." -r build`；确认 `apps/backend/.medusa/server/public/admin/index.html` 存在；Nginx 不要对 `/app` 做 rewrite。 |
| 前台构建报 “Missing required environment variables” | 缺少 `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`，补到 `apps/storefront/.env.production` 后重新 `pnpm build`。 |
| 前台能打开但商品为空 / 401 | publishable key 错误或未关联 Sales Channel；或 `NEXT_PUBLIC_MEDUSA_BACKEND_URL` 不是公网地址（构建时写死）。 |
| 浏览器报 CORS 错误 | `STORE_CORS` / `AUTH_CORS` 未包含前台域名（注意协议、端口、无结尾斜杠），改完 `pm2 restart veomon-backend --update-env`。 |
| 登录后刷新就掉登录态 | 必须走 HTTPS；同时确认 Nginx 传了 `X-Forwarded-Proto`。生产 Cookie 带 `secure`。 |
| 上传商品图片 413 | Nginx `client_max_body_size` 太小，加到 `100m` 并 reload。 |
| 图片 404 | 上传文件在 `apps/backend/static/`，确认 PM2 的 `cwd` 是 `apps/backend`（路径 `baseDir/static`）；确认备份/迁移时该目录一起搬了。 |
| CMS 保存后前台不更新 | 后端 `STOREFRONT_URL`、`STOREFRONT_REVALIDATE_SECRET` 与前台 `REVALIDATE_SECRET` 不一致，或前台域名不可达。 |
| 启动日志 “redisUrl not found. A fake redis instance will be used.” | 正常。当前配置未注册 Redis 模块，无需处理。 |
| `Unsupported engine` / Node 版本报错 | 服务器 Node 低于 22.23.4，换版本并把 `node` 指向新路径（PM2 用其 `interpreter` 启动，需重启 PM2 守护进程：`pm2 update`）。 |
| PM2 显示 `errored` 且没日志 | `script` 路径或 `cwd` 写错；用 `pm2 describe <name>` 检查 `script path` / `exec cwd`；也可临时改用 `cwd` + `script: "pnpm", args: "start"` 验证。 |
| 构建时被 killed（OOM） | 加 swap 或 `NODE_OPTIONS=--max-old-space-size=4096`；也可分开构建：先 `pnpm --filter medusa-admin-media build`、`pnpm --filter medusa-plugin-blog build`、`pnpm --filter medusa-plugin-cms build`，最后 `pnpm --filter @dtc/backend build`。 |
| 订阅者/定时任务重复执行 | 用了 PM2 cluster 或多实例；改回 `instances: 1, exec_mode: "fork"`。 |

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

# 进程
pm2 start ecosystem.config.js
pm2 reload ecosystem.config.js --update-env
pm2 restart veomon-backend --update-env
pm2 save
pm2 list

# 健康检查
curl -I https://api.example.com/health
curl -I https://shop.example.com/
```
