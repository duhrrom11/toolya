#!/usr/bin/env bash
set -euo pipefail
mode="${1:-test}"
test "$mode" = test || test "$mode" = live
bundle="$(mktemp -d)"
image=mcr.microsoft.com/playwright:v1.65.2-noble
seccomp="$PWD/scripts/snapshot-renderer-seccomp.json"
cleanup(){
 docker rm -f toolya-snapshot-proxy >/dev/null 2>&1 || true
 docker network rm toolya-snapshot-net >/dev/null 2>&1 || true
 rm -rf "$bundle"
}
trap cleanup EXIT
mkdir -p "$bundle/scripts" "$bundle/supabase/functions/wishlist-discovery"
chmod 755 "$bundle"
cp scripts/wishlist-snapshot-{worker,isolated}.mjs "$bundle/scripts/"
cp supabase/functions/wishlist-discovery/{model,guided-model,guided-source}.mjs "$bundle/supabase/functions/wishlist-discovery/"
cp -a node_modules "$bundle/"
docker pull "$image"
docker network create --internal --ipv6=false --subnet 172.30.54.0/24 --opt com.docker.network.bridge.gateway_mode_ipv4=isolated toolya-snapshot-net
docker run --detach --rm --name toolya-snapshot-proxy --network toolya-snapshot-net --ip 172.30.54.2 --user pwuser --cap-drop ALL --security-opt no-new-privileges:true --read-only --tmpfs /tmp:rw,nosuid,size=64m --memory 256m --pids-limit 64 -v "$bundle:/work:ro" -w /work "$image" node scripts/wishlist-snapshot-isolated.mjs proxy
docker network connect bridge toolya-snapshot-proxy
timeout 90 docker run --rm --init --network toolya-snapshot-net --dns 127.0.0.1 --user pwuser --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$seccomp" --read-only --tmpfs /tmp:rw,nosuid,size=512m --pids-limit 256 --memory 1g --cpus 1.5 --shm-size 256m -e HOME=/tmp -v "$bundle:/work:ro" -w /work "$image" node scripts/wishlist-snapshot-isolated.mjs self-test
if test "$mode" = live; then node scripts/wishlist-snapshot-coordinator.mjs "$bundle" "$seccomp"; fi
