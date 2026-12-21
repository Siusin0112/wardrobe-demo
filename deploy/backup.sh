#!/usr/bin/env bash
# Run as the Docker operator. Files are immutable; take the DB snapshot first.
set -euo pipefail
umask 077
dest=${BACKUP_DIR:-/opt/wardrobe-test/backups}
db=${DB_CONTAINER:-wardrobe-test-db-1}
api=${API_CONTAINER:-wardrobe-test-api-1}
mkdir -p "$dest"
exec 9>"$dest/.backup.lock"
flock -n 9
part=$(mktemp -d "$dest/.partial.XXXXXX")
trap 'rm -rf -- "$part"' EXIT
docker exec "$db" pg_dump -U wardrobe -Fc wardrobe > "$part/wardrobe.dump"
docker exec -i "$db" pg_restore --list < "$part/wardrobe.dump" >/dev/null
docker exec "$api" tar -C /app/private-images -cf - . > "$part/images.tar"
tar -tf "$part/images.tar" >/dev/null
(cd "$part"; sha256sum wardrobe.dump images.tar > SHA256SUMS)
mv -T "$part" "$dest/wardrobe-$(date -u +%Y%m%dT%H%M%SZ)"
trap - EXIT
find "$dest" -mindepth 1 -maxdepth 1 -type d -name 'wardrobe-????????T??????Z' -mtime +13 -exec rm -rf -- {} +
