#!/bin/sh
set -eu
# L'import manuel demande la source. Le provisionnement par fichiers attend son UID.
mkdir -p /tmp/andon
for dashboard in /etc/andon/grafana*.json; do
  sed 's/[$]{DS_PROMETHEUS}/andon-prometheus/g' "$dashboard" > "/tmp/andon/${dashboard##*/}"
done
export GF_SECURITY_ADMIN_PASSWORD="$(cat /proc/sys/kernel/random/uuid)"
exec /run.sh
