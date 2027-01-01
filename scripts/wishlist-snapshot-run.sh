#!/usr/bin/env bash
set -euo pipefail
mode="${1:-test}"
test "$mode" = test || test "$mode" = live
bundle="$(mktemp -d)"
image=mcr.microsoft.com/playwright:v1.66.1-noble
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
cp supabase/functions/wishlist-discovery/{model,guided-model,guided-source,finder-quality}.mjs "$bundle/supabase/functions/wishlist-discovery/"
cp -a node_modules "$bundle/"
docker pull "$image"
docker network create --internal --ipv6=false --subnet 172.30.54.0/24 --opt com.docker.network.bridge.gateway_mode_ipv4=isolated toolya-snapshot-net
docker run --detach --name toolya-snapshot-proxy --network toolya-snapshot-net --ip 172.30.54.2 --user pwuser --cap-drop ALL --security-opt no-new-privileges:true --read-only --tmpfs /tmp:rw,nosuid,size=64m --memory 256m --pids-limit 64 -v "$bundle:/work:ro" -w /work "$image" node scripts/wishlist-snapshot-isolated.mjs proxy
docker network connect bridge toolya-snapshot-proxy
# A detached container being started does not mean its HTTP proxy is listening.
# Probe only the internal listener, with bounded retries; never bypass isolation.
proxy_ready=0
for attempt in $(seq 1 30); do
 if docker exec toolya-snapshot-proxy node -e 'const net=require("node:net");const s=net.connect(8080,"172.30.54.2");s.setTimeout(1000,()=>s.destroy());s.once("connect",()=>{s.end();process.exitCode=0});s.once("error",()=>{process.exitCode=1});s.once("timeout",()=>{process.exitCode=1})' >/dev/null 2>&1; then
  proxy_ready=1
  break
 fi
 if test "$(docker inspect --format '{{.State.Running}}' toolya-snapshot-proxy)" != true; then break; fi
 sleep 1
done
if test "$proxy_ready" != 1; then
 echo "Snapshot proxy failed to become ready on its internal listener" >&2
 docker inspect --format '{{.State.Status}} exit={{.State.ExitCode}}' toolya-snapshot-proxy >&2 || true
 docker logs --tail 50 toolya-snapshot-proxy >&2 || true
 exit 1
fi
timeout 90 docker run --rm --init --network toolya-snapshot-net --dns 127.0.0.1 --user pwuser --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$seccomp" --read-only --tmpfs /tmp:rw,nosuid,size=512m --pids-limit 256 --memory 1g --cpus 1.5 --shm-size 256m -e HOME=/tmp -v "$bundle:/work:ro" -w /work "$image" node scripts/wishlist-snapshot-isolated.mjs self-test
if test "$mode" = live; then node scripts/wishlist-snapshot-coordinator.mjs "$bundle" "$seccomp"; fi
