#!/usr/bin/env bash
set -euo pipefail

image=${1:?}
port=${2:?}
name=week6
backup=week6-previous
[[ "$image" =~ ^week6:[a-f0-9]{40}$ ]]
[[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] && (( port <= 65535 )) || exit 1

if docker container inspect "$backup" >/dev/null 2>&1; then
  printf 'Resolve the previous deployment first: %s\n' "$backup" >&2
  exit 1
fi

if docker container inspect "$name" >/dev/null 2>&1; then
  docker rename "$name" "$backup"
fi

rollback() {
  docker rm -f "$name" >/dev/null 2>&1 || true
  if docker container inspect "$backup" >/dev/null 2>&1; then
    docker rename "$backup" "$name"
    docker start "$name"
  fi
}

trap rollback ERR
if docker container inspect "$backup" >/dev/null 2>&1; then
  docker stop "$backup"
fi

docker run -d --name "$name" --restart unless-stopped -p "127.0.0.1:$port:3000" "$image"

for attempt in {1..15}; do
  if [[ "$(curl --fail --silent --max-time 2 "http://127.0.0.1:$port/login/")" == mrrufrus ]]; then
    trap - ERR
    if docker container inspect "$backup" >/dev/null 2>&1; then
      docker rm "$backup"
    fi
    exit 0
  fi
  sleep 1
done

docker logs "$name" >&2
rollback
exit 1
