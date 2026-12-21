# Wardrobe API

## 构建页面

安装 Node.js 22.12+ 和 npm 后，首次启动以及每次修改前端后，在仓库根目录运行 `python3 src/cloud_build.py`。登录版页面由 API 根路径提供，未提交构建产物。桌面预览使用同源 iframe，反向代理须允许 SAMEORIGIN。

## PostgreSQL 开发环境

在仓库根目录首次启动时生成随机十六进制密码。已有 .env 时，请在其中设置 POSTGRES_PASSWORD，使用 URL 安全字符。已有数据库卷需沿用原密码。

```sh
test -f .env || (umask 077 && echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env)
docker compose up --build
```

API 仅映射到本机 8000 端口。容器启动时执行迁移，数据库存放在命名卷中。使用 docker compose down 停止并保留数据。

## 无 Docker 快速启动

在 backend 目录使用 Python 3.12，默认数据库为本地 wardrobe.sqlite3。若切换数据库，需在迁移和启动前设置同一个 DATABASE_URL，例如 postgresql+psycopg://user:password@localhost/wardrobe。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
python sync_store.py
uvicorn main:app --reload
```

## 接口联调

打开 [交互文档](http://127.0.0.1:8000/docs)，展开对应接口，选择 Try it out 并执行。

1. POST /api/auth/register 注册。用户名为 3–40 位英文字母、数字、下划线或连字符，忽略大小写。密码为 8–128 个字符。
2. POST /api/auth/login 用相同凭据登录，浏览器自动保存 7 天有效的 HttpOnly 会话 Cookie。GET /api/users/me 查看账号。
3. POST /api/items 新增单品，例如 `{"name":"白衬衫","category":"上衣","price":"129.00","purchase_date":"2026-05-01"}`。价格以十进制字符串返回。
4. GET /api/items 使用 limit 和 offset 翻页。对 /api/items/{item_id} 使用 GET、PATCH、DELETE 查看、局部修改或永久删除自己的单品。
5. POST /api/auth/logout 注销会话。GET /api/health 检查数据库连接和用户表。

开发阶段仅供本机使用。登录版使用同源 /api。公网部署前需配置 HTTPS、代理转发原始 Host 和协议、COOKIE_SECURE=true、注册及登录限流和数据库备份。旧版浏览器本地数据不会自动上传。

## 测试和数据库变更

在 backend 目录激活虚拟环境后运行以下命令。测试默认使用临时 SQLite。可将 TEST_DATABASE_URL 指向隔离的 PostgreSQL 测试库，测试会写入数据。

```sh
python -m pip install -r requirements-test.txt
python -m pytest -q
alembic check
```

修改 db.py 后运行 `alembic revision --autogenerate -m "描述变更"`，审核生成的升级和回滚脚本，再执行 `alembic upgrade head`。

## 同步协议

登录版按账号和原单品编号写入 garments，独立保存名称、分类、删除状态、版本和扩展字段。打卡、排期、搭配、灵感和心愿单按记录存储。账号接口、同步协议第二版和升级步骤见 [P1 说明](P1.md)。旧 /api/items 接口仍使用独立的 items 表，登录版只读写下列同步接口。

- GET /api/wardrobe/sync 首次返回完整数据，后续通过 uid 和 since 请求变更。浏览器使用 sessionStorage 保存已验证的读取结果。每 15 秒检查更新，有变更时点击同步状态刷新。退出时清除缓存。
- PATCH /api/wardrobe/sync 按变更单品和模块上传，单次最多 4 MB。同一条记录并发写入会返回 409。不同单品可独立写入，收到 behind 时刷新获取对方的更改。未上传的编辑仅在当前页面保留。
- POST /api/wardrobe/images?uid=账号编号 接收不超过 6 MiB、1600 万像素的 JPEG、PNG 或 WebP 二进制。服务端压缩为最长边 1920 像素的 WebP，生成最长边 320 像素的缩略图，按用户去重，容量 200 MiB。GET /api/wardrobe/images/{key} 需要所有者会话，缩略图使用 ?thumb=true。回收站和未引用的文件暂时继续占用容量。
- Docker 使用 wardrobe_images 卷，本地默认 backend/private-images，可通过 MEDIA_DIR 指定。不得将图片目录公开为静态资源。反向代理放行 /api/wardrobe/*。旧快照接口返回 409，旧页面需刷新。

## 迁移与备份

部署前备份并停止旧版写入。容器自动运行 Alembic 和 sync_store.py。f101 迁移旧 sections，sync_store.py 处理未迁移的快照，保留原始 wardrobes 表供核对。开放写入前可运行 `docker exec -i wardrobe-test-api-1 python - < deploy/verify_migration.py`。上线后不要切回旧快照写入。参见 [备份与恢复](../deploy/README.md)。

HTTPS 测试部署需配置 COOKIE_SECURE=true 以及与浏览器地址完全匹配的 PUBLIC_ORIGIN（无尾部斜线），限制入口请求体大小。认证 POST 在每个进程按来源限流，失败登录另按账号限流。
