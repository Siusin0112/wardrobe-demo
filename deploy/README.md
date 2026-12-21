# 测试环境备份与恢复

备份包含数据库、密码哈希、会话和私人照片。仅允许部署管理员读取。建议另行加密复制到异地存储。当前定时任务在同机生成备份。

默认使用 wardrobe-test-db-1 和 wardrobe-test-api-1，数据库名和用户均为 wardrobe。其他环境通过 DB_CONTAINER、API_CONTAINER、BACKUP_DIR 覆盖容器名及路径。服务器需要 Docker、bash、flock 和 systemd。

安装时把 backup.sh 放在 /opt/wardrobe-test/p0/ 下，权限设为 700。复制两个 unit 到 /etc/systemd/system/ 后执行以下命令。

```sh
systemctl daemon-reload
systemctl enable --now wardrobe-backup.timer
systemctl start wardrobe-backup.service
systemctl list-timers wardrobe-backup.timer
```

每天 UTC 03:15 先导出数据库，再打包只增不改的图片，生成校验文件。默认路径 /opt/wardrobe-test/backups/，按 14 天保留每日备份。失败时检查 journalctl -u wardrobe-backup.service。

## 恢复演练

在目标备份目录内执行，使用新的空数据库名和独立的图片目录。恢复前避免开放该实例的外部访问。

```sh
set -eu
sha256sum -c SHA256SUMS
docker exec wardrobe-test-db-1 createdb -U wardrobe wardrobe_restore
docker exec -i wardrobe-test-db-1 pg_restore -e -O -x -U wardrobe -d wardrobe_restore < wardrobe.dump
restore_dir=$(mktemp -d)
tar xf images.tar -C "$restore_dir"
chown -R 1000:1000 "$restore_dir"
```

使用相同版本的应用镜像，DATABASE_URL 指向恢复库，将 restore_dir 挂载至 /app/private-images。核对用户、单品和照片后再安排切换，保留当前库和文件。verify_migration.py 只适用于迁移刚完成且旧账号尚未产生新编辑的时刻。
