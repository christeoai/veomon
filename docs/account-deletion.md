# 账户自助删除（Account deletion）

顾客可以在门店前台自己删除账户和个人数据。删除会保留会计要求的订单记录，把其中能识别个人的内容换成占位值。整个功能不依赖后台人工操作：顾客确认后由工作流一次跑完，商家在后台审计结果。

| 项目 | 值 |
| --- | --- |
| 顾客入口 | 账户 → Privacy → Delete my account（`/[countryCode]/account/privacy`） |
| 确认页 | 邮件链接 `/[countryCode]/delete-account?token=...` |
| 启动接口 | `POST /store/account/erasure`，需要顾客登录态和 publishable key，返回 202 |
| 确认接口 | `POST /store/account/erasure/confirm`，body `{ "token": "..." }`，不需要登录 |
| 工作流 | `apps/backend/src/workflows/request-customer-erasure.ts`、`erase-customer-data.ts` |
| 数据表 | `erasure_request`（模块 `apps/backend/src/modules/customer-erasure/`） |
| 后台页面 | `/app/erasure-requests`（Account deletions），接口 `GET /admin/erasure-requests` |
| 测试 | `apps/backend/integration-tests/http/erase-customer-data.spec.ts` |

首次部署要先跑 `pnpm exec medusa db:migrate` 建出 `erasure_request` 表。没有这张表时，请求删除会直接报错。

---

## 1. 工作方式

分两步，中间隔着一次邮件确认：

1. 顾客在 Privacy 页面点 **Delete my account**。前台调用 `POST /store/account/erasure`，顾客 id 只从登录态取，请求体里不接受顾客 id，所以只能删自己。
2. 后端生成一个 256 位随机令牌，把 **SHA-256 哈希**写进 `erasure_request`，明文只出现在邮件链接里。链接是 `<STOREFRONT_URL>/delete-account?token=...`，门店中间件会把它跳到当前地区前缀（例如 `/dk/delete-account`）。
3. 同一顾客此前还有未使用的链接时，旧的一律改成 `expired`，保证同时只有一个有效链接。
4. 顾客打开链接，确认页调用 `POST /store/account/erasure/confirm`，令牌即凭证，不需要登录，所以在手机上打开邮件也能用。
5. 后端按哈希找到 `pending` 且未过期的请求，运行 `erase-customer-data` 工作流，完成后把请求标为 `completed` 并写入 `completed_at`。
6. 前台清掉登录 cookie、购物车 id 和待注册 cookie，顾客回到未登录状态。

| 规则 | 值 | 位置 |
| --- | --- | --- |
| 链接有效期 | 30 分钟 | `ERASURE_TOKEN_TTL_MINUTES`（`src/lib/erasure-token.ts`） |
| 使用次数 | 一次。完成后请求变为 `completed`，再确认会得到“链接无效或已过期” | `load-erasure-request` 步骤 |
| 库里存什么 | 只存 `token_hash`，不存明文 | `erasure_request.token_hash` |
| 邮件发不出时 | 请求仍返回 202，`email_sent: false`，日志写一条警告 | `request-customer-erasure.ts` |
| 重复请求 | 旧的 pending 记录改为 `expired`，新建一条 | 同上 |

发邮件用 `MAILER_SMTP_*`，链接用 `STOREFRONT_URL`，店铺名用 `STORE_NAME`。`STOREFRONT_URL` 缺失或不是合法地址时不会发信，接口返回错误，不会发出坏链接。

---

## 2. 数据怎么处理

一个工作流按固定顺序跑完 12 个步骤。每一步都幂等，可以重跑。

| 步骤 | 处理 |
| --- | --- |
| `load-erasure-request` | 校验请求存在、状态为 `pending`、未过期；过期的标记为 `expired` 并报错 |
| `anonymize-orders` | 订单保留；顾客邮箱改成 `deleted+<订单 id>@example.invalid`，收货/账单地址改成占位值 |
| `delete-carts` | 删除该顾客的购物车 |
| `delete-return-requests` | 删除退货/换货申请（含备注、运单号等自由文本） |
| `revoke-digital-entitlements` | 删除数字下载权益；没装插件时跳过 |
| `anonymize-fulfillment-addresses` | 履约地址改占位值（见第 4 节，直接写表） |
| `anonymize-notifications` | 通知记录保留，收件人改成 `deleted+<通知 id>@example.invalid`，`data` 和 `provider_data` 置空 |
| `erase-account-holders` | 从顾客的 `account_holders` 关系取出账户持有者（已保存的支付账户），逐个删除；关系读不到时只写警告 |
| `remove-customer-groups` | 移除顾客与顾客分组的关联，分组本身不动 |
| `delete-auth-identities` | 删除登录用的 auth identity 和 provider identity，之后无法登录 |
| `delete-customer-profile` | 删除顾客地址簿；顾客行改写为占位值后软删除（`deleted_at`） |
| `complete-erasure-request` | 请求标记 `completed`，写 `completed_at` |

占位值统一在 `erase-customer-data.ts` 顶部：

| 字段 | 值 |
| --- | --- |
| 姓名、公司、街道、城市 | `Removed` |
| 邮编 | `0000` |
| 电话、地址第二行、公司名 | `null` |
| 国家 | 保留原值；为空时写 `XX` |
| 省份 | 保留原值 |
| 邮箱 | `deleted+<id>@example.invalid`（`example.invalid` 是保留域名，不会投递） |

两个安全边界：

- **后台管理员同邮箱时保留登录身份。** 如果某个后台用户用同一个邮箱，删除 auth identity 会把管理员锁在后台外，所以这一步跳过并写日志 `[account-erasure] Skipped deleting an auth identity...`。这种情况要人工复查。
- **支付账户删除失败不中断整单。** 已保存的支付方式可能阻止删除，日志写 `[account-erasure] One saved payment account could not be removed...`，流程继续。改完支付模块后手动处理。

---

## 3. 会计保留规则

订单是销售凭证，不能删。工作流对订单只做匿名化：

- **保留**：订单 id、下单时间、商品行与数量、金额、税、币种、国家、支付与履约状态、发货时间、履约记录、发票相关字段。
- **不改**：订单状态、金额、日期、商品行、税行。
- **改掉**：邮箱、收货地址与账单地址里的姓名/公司/街道/城市/邮编/电话。
- **保留国家**：税务和会计统计要按国家汇总，所以 `country_code` 不动。
- **保留省份**：只保留省份值，它不指认个人。
- **保留履约地址行**：履约记录要能对上发货记录，所以地址行不删，改成占位值。

保留多久：

- **代码不删除订单。** 仓库里没有按时间清理订单的任务，订单会一直在库里，直到商家自己按会计义务处理。
- **具体年限由商家的会计义务决定**，不同国家不同。门店隐私政策页写的是一般 5–7 年（`apps/storefront/src/modules/pages/content.ts`，Your rights 一节），改政策文案时要和实际做法一致。
- **`erasure_request` 记录一直保留**，用来审计“谁在什么时候要求删除、什么时候完成”。它只有顾客 id、状态和时间，不含姓名、邮箱、令牌明文。
- **过期请求不会自动清理。** 状态改为 `expired` 只发生在两种情况：顾客打开过期链接，或同一顾客再次申请。需要清理时按自己的审计要求手动处理。
- **未完成购物车另有规则**：`cleanup-stale-carts` 任务按 `STALE_CART_DAYS`（默认 30 天）删除未下单的购物车，和本功能无关，见 [aaPanel + PM2 部署指南](aapanel-pm2-deployment.md) 第 7.4 节。

---

## 4. 直接写表的那一步：`anonymize-fulfillment-addresses`

这是整个功能里唯一直接写数据库表的地方，其余步骤都走模块服务和查询图。

**为什么不能走公开方法。** Medusa 2.23 的 fulfillment 模块自己注入了地址仓储，但没有注册任何写地址的公开方法：`updateFulfillmentAddresses` 之类的接口不存在。履约地址又确实存着顾客的姓名、街道和电话，所以只能用 `ContainerRegistrationKeys.PG_CONNECTION` 执行一条 `update`。代码里在函数上方写了同样的原因。

**写哪一行，怎么保证只碰本顾客的数据。** 先用查询图取出该顾客订单的履约地址 id，再对每个地址执行一条带条件的 `update`：

```sql
update "fulfillment_address" set "<列>" = ?
where "id" = ?
  and exists (
    select 1
    from "fulfillment" f
    inner join "order_fulfillment" ofr on ofr."fulfillment_id" = f."id"
    inner join "order" o on o."id" = ofr."order_id"
    where f."delivery_address_id" = "fulfillment_address"."id"
      and o."customer_id" = ?
  )
returning "id"
```

- `fulfillment` 表没有 `order_id`，订单和履约的关系在关联表 `order_fulfillment` 里，所以条件要连三张表。
- 地址 id 已经在前面查过一次，这里仍然把顾客条件写进 SQL：直接写表时不能只靠调用方的过滤。
- 用 `returning "id"` 拿回受影响的行。返回不是 1 行就抛 `UNEXPECTED_STATE` 并中止，错误信息说明这个地址不属于本顾客的订单或行已不存在。不会出现“以为改了、其实没改”。
- `PG_CONNECTION` 始终是 knex 连接（`pg-connection-loader.js` 用 `createPgConnection` 注册），所以只用 `raw` 和 `?` 占位符，没有 pg `query` 分支。

**列变化时会停下来。** 每次运行前先读 `information_schema.columns` 里 `fulfillment_address` 的实际列，和代码里已知的列对比：

| 情况 | 结果 |
| --- | --- |
| 表不存在 | 报错，说明连接或迁移有问题，未改动任何行 |
| 缺少要写的列 | 报错，列出缺失的列 |
| 多出未知的列 | 报错，列出新增的列，并提示先复查这一步再跑删除 |
| 完全一致 | 继续执行 |

这样做是因为新列可能装着个人数据，静默跳过等于把数据留在库里。升级 Medusa 后如果报这个错，只看两件事：新列要不要一起匿名化，然后更新 `FULFILLMENT_ADDRESS_KNOWN_COLUMNS`。已知列里唯一可能装业务数据、但这一步不改的是 `metadata`，它保持原值。

**出错时的表现。** 各步骤没有补偿操作，失败就停在原地：前面的步骤已经生效，请求仍为 `pending`，确认页显示后端返回的错误文本。修好原因后用同一个链接再确认一次即可（链接 30 分钟内有效），重跑是安全的。

---

## 5. 运维与排查

- **日志**：所有本功能的警告都以 `[account-erasure]` 开头，看 `pm2 logs veomon-backend`（或 worker，视部署模式）。
- **后台审计**：`/app/erasure-requests` 列出每个请求的顾客 id、请求 id、状态（`pending` / `completed` / `expired`）、请求时间和完成时间，标题旁显示待处理数量。只读，不能在页面上改状态。接口支持 `?status=pending`、`?limit=`、`?offset=`。
- **确认链路实测**：`POST /store/account/erasure` 返回 202 后，把 `erasure_request.token_hash` 改成 `sha256("test-token")`，再 `POST /store/account/erasure/confirm` body `{"token":"test-token"}`，就能在开发环境跳过收邮件。
- **自动测试**：`cd apps/backend && pnpm run test:integration:http -- integration-tests/http/erase-customer-data.spec.ts`。测试会造两个顾客，各有一条已履约已发货的订单，删除其中一个，断言履约地址、通知、账户持有者、分组关联、订单和顾客的结果，并确认另一个顾客完全没变。测试库由测试框架自动创建和删除。
- **升级后要复查**：`anonymize-fulfillment-addresses` 依赖 `fulfillment_address`、`fulfillment`、`order_fulfillment`、`order` 四张表的列名。升级 Medusa 时先看第 4 节的列检查是否报错，再跑一次集成测试。

---

## 6. 已知限制

- 履约地址 `metadata` 列不清空。如果某个履约提供方往里写个人数据，要把它加进匿名化列表。
- 通知记录保留行，只清收件人和载荷；`receiver_id` 仍是顾客 id（顾客行已软删除且匿名化）。
- 支付账户持有者只从顾客的 `account_holders` 关系读取，不按邮箱匹配。关系里没有的持有者不会被删除，需要人工检查；删除单个持有者失败时也只写日志。
- 管理员与顾客同邮箱时保留登录身份，需要人工复查。
- 删除后顾客无法再登录，也无法访问历史订单；订单记录只留给商家和会计。
