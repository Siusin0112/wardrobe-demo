# Wardrobe API

## 构建页面

首次启动以及每次修改前端后，在仓库根目录运行 `python3 src/cloud_build.py`。登录版页面由 API 根路径提供，未提交构建产物。桌面预览使用同源 iframe，反向代理须允许 SAMEORIGIN。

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
uvicorn main:app --reload
```

## 接口联调

打开 [交互文档](http://127.0.0.1:8000/docs)，展开对应接口，选择 Try it out 并执行。

1. POST /api/auth/register 注册。用户名为 3–40 位英文字母、数字、下划线或连字符，忽略大小写。密码为 8–128 个字符。
2. POST /api/auth/login 用相同凭据登录，浏览器自动保存 7 天有效的 HttpOnly 会话 Cookie。GET /api/users/me 查看账号。
3. POST /api/items 新增单品，例如 `{"name":"白衬衫","category":"上衣","price":"129.00","purchase_date":"2026-05-01"}`。价格以十进制字符串返回。
4. GET /api/items 使用 limit 和 offset 翻页。对 /api/items/{item_id} 使用 GET、PATCH、DELETE 查看、局部修改或永久删除自己的单品。
5. POST /api/auth/logout 注销会话。GET /api/health 检查数据库连接和用户表。

开发阶段仅供本机使用。登录版使用同源 /api。公网部署前需配置 HTTPS、代理转发原始 Host 和协议、COOKIE_SECURE=true、注册及登录限流和数据库备份。暂未提供独立图片存储和旧数据导入。

## 测试和数据库变更

在 backend 目录激活虚拟环境后运行以下命令。测试默认使用临时 SQLite。可将 TEST_DATABASE_URL 指向隔离的 PostgreSQL 测试库，测试会写入数据。

```sh
python -m pip install -r requirements-test.txt
python -m pytest -q
alembic check
```

修改 db.py 后运行 `alembic revision --autogenerate -m "描述变更"`，审核生成的升级和回滚脚本，再执行 `alembic upgrade head`。

## 同步协议

登录版使用 GET /api/wardrobe 读取当前账号的状态，PUT 提交 uid、revision 和 state。state 保存本应用各存储键的序列化值，含内嵌图片，总计最多 10 MB。写入通过版本条件更新，账号切换或版本不符返回 409。每 15 秒检查版本号，有更新时由用户刷新。网络失败时待提交内容仅保留在当前页面。回收站保留图片，仍占用容量。原先的 /api/items 独立接口不读写此快照。

HTTPS 测试部署需配置 COOKIE_SECURE=true 以及与浏览器地址完全匹配的 PUBLIC_ORIGIN（无尾部斜线），限制入口请求体大小。当前注册和登录共享每进程每分钟 60 次的测试限额。
