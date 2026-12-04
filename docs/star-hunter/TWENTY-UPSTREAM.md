# Twenty 上游：源码、启动与 CRM 操作

`app-twenty-veithly` 是参赛模板。本文的 `packages/twenty-*` 路径都在 [上游 `twentyhq/twenty`][repo]。参赛运行时另见 [Dopame 开发手册](DOPAME-DEV.md)，验收步骤另见 [验收单](ACCEPTANCE.md)。

## 版本候选和许可证

- 北京时间 **2026-12-04 00:32**（UTC 12-03 16:32）查到 [GitHub 最新正式发行 API][latest] 返回 [`twenty/v2.66.2`][release]，非草稿、非预发行；`published_at=2026-12-03T10:58:43Z`，即北京时间 12-03 18:58:43。[tag ref][tag] 指向提交 [`7c12ee0fc66233679778ac97d7e5ca6b16d1ea95`][commit]；`target_commitish: main` 不是这次发行的固定提交。`sdk/*` 是另一类发行。
- [Docker Hub 镜像 `twentycrm/twenty:v2.66.2`][image] 有 `linux/amd64` 和 `linux/arm64`。这是已观察到的**候选**，未选定、未构建、未启动、未验证 Dopame 兼容性。本文源码链接固定到候选提交；[线上文档索引][index] 随上游更新，版本差异以所用提交的源码为准，别把 `main` 的 Compose、浮动 `latest` 和固定发行混用。
- [该提交的 LICENSE][license]：核心大部分为 **AGPLv3**，标注 `/* @license Enterprise */` 的文件另走商业许可（[后端示例][ee-server]、[前端示例][ee-front]，不只在某个 `ee/` 目录）。商业条款允许为开发和测试复制、修改相关代码；生产使用和再分发不能按 AGPL 推定有权。公开提交源码或发包前逐文件核查，保留许可证和版权声明，并按 AGPL §§4–6、13 履行相应源码义务。CLI、SDK、`twenty-shared`、`twenty-ui` 等有 MIT 包；只经公开接口交互且不纳入或修改核心源码的独立应用另有应用例外，不覆盖改版 Twenty。[商标政策][trademark] 独立于源码许可。[官方自托管计划][plans]区分免费核心和 Organization（如 SSO、行级权限）；看得到源码不等于可用或可分发 EE。

## 跑一份上游发布镜像作对照

[官方 Self-Host][selfhost] → [Docker Compose][compose-doc]（Docker + Compose v2，官方要求至少 2 GB RAM）→ [配置][setup]、[安全][security]、[升级][upgrade]、[故障排查][trouble]。下列命令按候选 [Compose][compose]、[`.env.example`][compose-env] 手工组装，命令和参数只做了文档／源码核对。供接手者在独立测试机执行，须有空闲的 3000 端口；仅将发布端口的绑定收窄到本机，不运行远程安装脚本：

```bash
(
  set -euo pipefail
  umask 077
  mkdir twenty-upstream-2662
  cd twenty-upstream-2662
  base=https://raw.githubusercontent.com/twentyhq/twenty/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker
  curl -fsSL "$base/docker-compose.yml" |
    sed 's/"3000:3000"/"127.0.0.1:3000:3000"/' > docker-compose.yml
  pg_password="$(openssl rand -hex 32)"
  encryption_key="$(openssl rand -base64 32)"
  printf '%s\n' TAG=v2.66.2 SERVER_URL=http://localhost:3000 STORAGE_TYPE=local \
    "PG_DATABASE_PASSWORD=$pg_password" "ENCRYPTION_KEY=$encryption_key" > .env
  export COMPOSE_PROJECT_NAME=twenty-upstream-2662
  docker compose config --quiet
  docker compose up -d --wait
  docker compose ps
  curl -fsS http://localhost:3000/healthz
  docker compose exec -T db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dx"'
)
```

打开 `http://localhost:3000` 创建首个工作区，再导出少量测试记录，确认 worker 能处理任务；`/healthz` [只返回 HTTP 健康状态][health]，不证明队列消费、迁移或业务流程成功。失败先在上面的目录看 `docker compose -p twenty-upstream-2662 logs server worker db redis`。保留 `.env` 和数据卷；`down -v` 会删库和文件。镜像初次拉取需要网络，且默认 Compose 的数据库、Redis 镜像并未固定到不可变 digest。

### 进程与数据依赖

| 官方 Compose 角色 | 候选源码中的行为 |
| --- | --- |
| `server` | 同镜像默认 `node dist/main`，`NODE_PORT=3000`。NestJS/Express 提供 `/graphql`、`/metadata`、`/rest` 等 API，同源提供构建后的 React 前端。等 `db` 和 `redis` 健康才启动。 |
| `worker` | 等 `db` 和 `server` 健康，运行 `yarn worker:prod` → `node dist/queue-worker/queue-worker`，无 HTTP 前端。消费 [BullMQ + Redis][queue] 任务，例如 [CSV 导出生成][export-job]、工作流和同步。Compose 对它设置 `DISABLE_DB_MIGRATIONS=true` 和 `DISABLE_CRON_JOBS_REGISTRATION=true`；不是让它停止消费。 |
| `db` | 官方示例是 `postgres:16`；[升级文档][upgrade]标明从 v2.34 起最低 PostgreSQL 15。Compose 用 `PG_DATABASE_USER`、`PG_DATABASE_PASSWORD`、`PG_DATABASE_HOST`、`PG_DATABASE_PORT`、`PG_DATABASE_NAME` 拼成 `PG_DATABASE_URL`，默认连 `db:5432/default`。 |
| `redis` | 示例是未锁版本的 `redis`，`--maxmemory-policy noeviction`。`REDIS_URL` 默认 `redis://redis:6379`，用于缓存、会话和队列；可按 [队列连接源码][redis-client] 单设 `REDIS_QUEUE_URL`，需显式传入容器。 |

- **数据库扩展：** [初始化脚本][db-init]建 `public`、`core`，无条件启用 `uuid-ossp`、`unaccent`、`citext`，并定义 `public.unaccent_immutable(text)`。目标库须有这些扩展文件，初始化角色须有创建 schema、扩展和函数的权限。`postgres_fdw`、`wrappers`、`mysql_fdw` 只在 `IS_FDW_ENABLED=true` 分支；默认初始化未要求 `pg_trgm`、`vector`（pgvector）或 `pgcrypto`。
- **首次启动和升级：** [容器 entrypoint][entry]发现没有 `core` 时才跑 `yarn database:init:prod`（`setup-db.js` + `run-instance-commands --force --include-slow`）；常规启动另有 `cache:flush`、`upgrade`、`cron:register:all`，最后 `exec` 主进程。部分失败只记警告，须看日志。开发的 reset/seed 不属于发布镜像初始化。[生产 scripts][server-pkg]、[cron 注册入口][cron]。
- **环境与持久化：** 两进程共用 PG、Redis、`SERVER_URL`、密钥与 `server-local-data` 卷（`STORAGE_TYPE=local`，容器内 `.local-storage`）；数据库另用 `db-data` 卷。`SERVER_URL` 填浏览器实际访问地址，影响生成的链接和安全 Cookie。新安装设独立 `ENCRYPTION_KEY`；`APP_SECRET` 是旧版兼容，`FALLBACK_ENCRYPTION_KEY` 用于轮换。Compose `.env` 只做插值，额外变量要显式传入所需容器。Admin Panel 可改存在数据库中的应用设置；连接串等基础设施配置仍从环境读取。见 [配置表源码][config] 和 [Setup][setup]（含 S3、分域部署）。
- 默认 Compose 没有 ClickHouse，`ANALYTICS_ENABLED` 默认关闭。另有 [Twenty CLI 本地开发镜像][cli-local]（`twenty local start`，默认 2020；Dockerfile 的 `twenty-app-dev` 目标另带 PostgreSQL、Redis、ClickHouse 和开发种子）；它不等于发布用 `twenty` 镜像，更不是原生包。普通 Redis + PostgreSQL 是这里的参考基线。

## 改上游源码时的开发基线

[Local Setup][local]、[Commands][commands]。在另一个上游 checkout 根目录操作，用候选 [`.nvmrc`][nvm]（Node **26.13.1**）、[根 `package.json`][root-pkg]（Node `^26.5.1`、Yarn **4.18.1**、Nx **24.0.6**）和 [`.yarnrc.yml`][yarn]。Node 26 不自带 Corepack；官方用 `npm install -g corepack`、`corepack enable` 启用 Yarn，项目依赖用 Yarn，不用 `npm install`/pnpm/Bun。先确认 `node -v`、`yarn -v`，准备独立的开发数据库和 Redis。

```bash
# 候选源码根目录；全新的隔离开发环境，空闲 5432/6379/3000/3001
# 此 Compose 仅启动 PostgreSQL 16、Redis 7；已有隔离实例则可改 .env 连接串
docker compose -f packages/twenty-docker/docker-compose.dev.yml up -d --wait
cp packages/twenty-front/.env.example packages/twenty-front/.env
(
  umask 077
  grep -v '^APP_SECRET=' packages/twenty-server/.env.example
  printf '\nENCRYPTION_KEY=%s\n' "$(openssl rand -base64 32)"
) > packages/twenty-server/.env
yarn install
npx nx run twenty-server:database:init  # 只对新开发库：建 schema/扩展，跑迁移，无演示数据
yarn start                            # HTTP + Vite；等 3000 开通再启动 worker
```

- [开发 Compose][dev-compose]只创建 `default` 库；要跑集成测试再按 [Local Setup][local] 准备独立 `test` 库。配置见 [front `.env.example`][front-env]、[server `.env.example`][server-env]；开发前端 `http://localhost:3001`、API `http://localhost:3000`，Vite 将 API 请求转发至 `REACT_APP_SERVER_BASE_URL`（见 [Vite 配置][vite]）。也可分三个终端运行 `npx nx start twenty-server`、`npx nx run twenty-server:worker`、`npx nx start twenty-front`。
- 官方开发指南的 `npx nx database:reset twenty-server` 会删 schema、刷新缓存并填充开发数据（含文档中的 `tim@apple.dev` 演示用户），只能用于可丢弃的开发库，和空白安装的注册流程分开。[后端 Nx targets][server-nx]、[开发初始化 helper][dev-init]。
- 构建：在根运行 `npx nx build twenty-shared`、`npx nx build twenty-front`、`npx nx build twenty-server`。前端 Vite 输出 `packages/twenty-front/build`，后端 Nest/SWC 输出 `packages/twenty-server/dist`。参照 [Dockerfile][dockerfile] 补齐 Lingui 编译及工作区依赖；生产 `twenty` 目标用 Node 26 / Alpine 3.23，复制前端到后端 `dist/front`，由 [FrontendModule][frontend-module] 提供。`twenty-server` 镜像目标不含前端；镜像里的 PostgreSQL 18 **客户端**也不是 Compose 的 PostgreSQL 16 **服务端**。

| 从哪里读 | 源码入口 |
| --- | --- |
| 前端 | [`twenty-front/index.html`][front-html] → [`src/index.tsx`][front-entry] → [`src/modules/app/components/App.tsx`][front-app]；页面和功能在 `src/pages/`、`src/modules/`；[前端 Nx targets][front-nx]。 |
| 后端 | [`twenty-server/src/main.ts`][server-main] → [`app.module.ts`][app-module]；`src/engine/{api,core-modules,metadata-modules,workspace-manager}` 管 API、配置及元数据，`src/modules/` 放业务模块；[`src/queue-worker/queue-worker.ts`][worker] 和 [`src/command/command.ts`][command-entry] 分别是 worker 与 CLI。 |
| 共享与运维 | [上游 `packages/`][packages] 中的 `twenty-shared` / `twenty-ui` / `twenty-emails` 是共享类型与工具、UI、邮件模板；`twenty-docker` 是部署参考，`twenty-docs` 是官方文档源码。 |

在所查的 Twenty 资料中没有 Dopame 原生打包说明。原生依赖 ABI、服务与数据目录的生命周期、WebView 登录 Cookie／文件下载与离线首启均待目标机实测。若用跨源嵌入，还须核对 [发布前端的框架限制][frontend-service]（默认 `frame-ancestors 'self'`）；普通浏览器打开成功不能替代这些检查。

## CRM 官方操作入口

| 要操作什么 | 对照官方文档 |
| --- | --- |
| 账号、工作区 | [自托管单工作区模式][single]：空实例的首个注册用户创建工作区并成为管理员，之后加入走邀请；候选 [配置表][config]默认允许邮箱密码，不强制邮箱验证，也不默认启用计费。官方 [Quickstart][quickstart] 的 `app.twenty.com`、试用和第三方邮箱连接是云端流程。改工作区名称用 [Settings → General][workspace]；个人用 [Settings → Profile][profile]；成员用 [Settings → Members → Invite][members]。 |
| 公司、联系人、商机及关系 | [标准对象][objects]有 Companies、People、Opportunities 等；[关系字段][relations]中 People → Company、Opportunity → Company 和 Opportunity → People 都是多对一（商机的联系人字段 [`pointOfContact`][opportunity]）。可在 [Settings → Data Model → Add object][custom-object] 建自定义对象，用 Relation 连接已有对象。 |
| 看板和阶段 | [销售漏斗][sales]：Opportunities 选择 [**By Stage**][stage-view] 或新增 Kanban，按 **Stage** 单选字段分列；拖卡即更新记录阶段。在 Settings → Data Model → Opportunities → Stage 改选项。指南的推荐阶段不是默认值；[候选源码][stage]是 `NEW / SCREENING / MEETING / PROPOSAL / CUSTOMER`，默认 `NEW`。[看板操作][kanban]。 |
| 自定义字段 | [Settings → Data Model → 对象 → New Field][custom-field] 选类型并保存；数据表用 Options → Fields 显示隐藏列。Select 导入值优先用 Show API values 显示的值；CSV 不会新增字段或选项。 |
| CSV 导入 | [导入总览][import]：对象视图的 `⋮`／命令菜单 → **Import [Object]** → 下载样例 → 上传、映射列、处理错误并确认。建议 UTF‑8、首行为列名、每文件一种对象且最多 10,000 条，需要 Import CSV 权限。按 [公司][import-company] → [联系人][import-people] → 商机顺序，先导入被引用方，用域名、主邮箱或 UUID 等唯一值匹配；[CSV 关系导入][import-rel]只支持单目标的一对多关系（从「多」侧导入引用），不支持多目标关系。[更新已有记录][import-update]时空单元格跳过，非空 Multi-Select 覆盖而不合并。 |
| CSV 导出 | [Export Your Data][export]：选对象和字段、筛选记录 → `⋮` → **Export View**，需要 Export CSV 权限。只导出当前筛选结果与可见列；多方可带关系 ID，不含附件。超过 1 GB 或 1 小时会停止。 |

[repo]: https://github.com/twentyhq/twenty
[latest]: https://api.github.com/repos/twentyhq/twenty/releases/latest
[release]: https://github.com/twentyhq/twenty/releases/tag/twenty/v2.66.2
[tag]: https://api.github.com/repos/twentyhq/twenty/git/ref/tags/twenty/v2.66.2
[commit]: https://github.com/twentyhq/twenty/commit/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95
[image]: https://hub.docker.com/v2/repositories/twentycrm/twenty/tags/v2.66.2
[index]: https://docs.twenty.com/llms.txt
[license]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/LICENSE
[ee-server]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/enterprise/services/enterprise-plan.service.ts#L1
[ee-front]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/src/modules/auth/sign-in-up/hooks/useSso.ts#L1
[trademark]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/.github/TRADEMARK.md
[plans]: https://docs.twenty.com/user-guide/billing/capabilities/pricing-plans#self-hosted-plans
[selfhost]: https://docs.twenty.com/developers/self-host/self-host
[compose-doc]: https://docs.twenty.com/developers/self-host/capabilities/docker-compose
[setup]: https://docs.twenty.com/developers/self-host/capabilities/setup
[security]: https://docs.twenty.com/developers/self-host/capabilities/security
[upgrade]: https://docs.twenty.com/developers/self-host/capabilities/upgrade-guide
[trouble]: https://docs.twenty.com/developers/self-host/capabilities/troubleshooting
[compose]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker/docker-compose.yml
[compose-env]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker/.env.example
[health]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/health/controllers/health.controller.ts#L8-L17
[queue]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/message-queue/message-queue.module-factory.ts#L12-L38
[export-job]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/record-export/jobs/generate-record-export.job.ts#L39-L93
[redis-client]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/redis-client/redis-client.service.ts#L17-L47
[db-init]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/database/scripts/setup-db.ts#L5-L61
[entry]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker/twenty/entrypoint.sh
[server-pkg]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/package.json
[cron]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/database/commands/cron-register-all.command.ts
[config]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts
[cli-local]: https://docs.twenty.com/developers/extend/apps/getting-started/local-server
[local]: https://docs.twenty.com/developers/contribute/capabilities/local-setup
[commands]: https://docs.twenty.com/developers/contribute/commands
[nvm]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/.nvmrc
[root-pkg]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/package.json
[yarn]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/.yarnrc.yml
[dev-compose]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker/docker-compose.dev.yml
[front-env]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/.env.example
[server-env]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/.env.example
[vite]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/vite.config.ts#L77-L110
[server-nx]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/project.json
[dev-init]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-utils/setup-dev-env.sh
[dockerfile]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-docker/twenty/Dockerfile
[frontend-module]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/frontend/frontend.module.ts
[frontend-service]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/core-modules/frontend/frontend.service.ts#L150-L220
[front-html]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/index.html#L88-L90
[front-entry]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/src/index.tsx
[front-app]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/src/modules/app/components/App.tsx
[front-nx]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-front/project.json
[server-main]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/main.ts
[app-module]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/app.module.ts
[worker]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/queue-worker/queue-worker.ts
[command-entry]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/command/command.ts
[packages]: https://github.com/twentyhq/twenty/tree/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages
[single]: https://docs.twenty.com/developers/self-host/capabilities/setup#single-workspace-mode-default
[quickstart]: https://docs.twenty.com/getting-started/quickstart
[workspace]: https://docs.twenty.com/user-guide/settings/capabilities/workspace-settings
[profile]: https://docs.twenty.com/user-guide/settings/capabilities/profile-settings
[members]: https://docs.twenty.com/user-guide/settings/capabilities/member-management
[objects]: https://docs.twenty.com/user-guide/data-model/capabilities/objects
[relations]: https://docs.twenty.com/user-guide/data-model/capabilities/relation-fields
[opportunity]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/modules/opportunity/standard-objects/opportunity.workspace-entity.ts#L24-L27
[custom-object]: https://docs.twenty.com/user-guide/data-model/how-tos/create-custom-objects
[sales]: https://docs.twenty.com/user-guide/views-pipelines/how-tos/set-up-a-sales-pipeline
[stage-view]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/view/compute-standard-opportunity-views.util.ts#L29-L41
[stage]: https://github.com/twentyhq/twenty/blob/7c12ee0fc66233679778ac97d7e5ca6b16d1ea95/packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/field-metadata/compute-opportunity-standard-flat-field-metadata.util.ts#L203-L270
[kanban]: https://docs.twenty.com/user-guide/views-pipelines/capabilities/kanban-views
[custom-field]: https://docs.twenty.com/user-guide/data-model/how-tos/create-custom-fields
[import]: https://docs.twenty.com/user-guide/data-migration/overview
[import-company]: https://docs.twenty.com/user-guide/data-migration/how-tos/import-companies-via-csv
[import-people]: https://docs.twenty.com/user-guide/data-migration/how-tos/import-contacts-via-csv
[import-rel]: https://docs.twenty.com/user-guide/data-migration/how-tos/import-relations-between-objects-via-csv
[import-update]: https://docs.twenty.com/user-guide/data-migration/how-tos/update-existing-records-via-import
[export]: https://docs.twenty.com/user-guide/data-migration/how-tos/export-your-data
