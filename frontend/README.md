# 登录同步版

使用 Node.js 22.12+ 和 npm。在 frontend 目录执行 `npm ci` 安装锁定的依赖。按 [后端说明](../backend/README.md) 启动本地 API 后，执行 `npm run dev`，开发服务器会将 /api 转发到本机 8000 端口。

`npm run build` 先运行 vue-tsc，再由 Vite 打包，最后由 publish.mjs 计算脚本的 CSP 哈希并生成 backend/cloud.html。从仓库根目录运行 `python3 src/cloud_build.py` 也可以完成构建。更新依赖后需要重新执行 `npm ci`。

## 代码结构

- src/views 和 src/components 负责页面、桌面预览和表单。
- src/api.ts、sync.ts 和 useSync.ts 处理登录、图片、同步与冲突。保持原有存储键和 API 协议，避免旧客户端的数据失效。
- src/domain 包含日历和打卡逻辑。搭配算法、部分弹层及统计仍复用 JavaScript 模块。迁移弹层时需同时检查事件委托和 Vue 挂载、卸载时机。
- 根目录 index.html 由原有 src/build.py 独立生成。登录版不会读取或上传离线演示数据。

## 回归测试

构建后，在装有 Chrome 和 Python Playwright 的环境中，从仓库根目录执行 `python3 frontend/tests/calendar_flow.py`。测试拦截全部请求，使用虚构数据检查排期保存、打卡选衣和版本冲突提示。
