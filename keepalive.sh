#!/bin/sh
# keeps the NextStep node server up on 8099; the cloudflared tunnel forwards to it.
while true; do
  if ! pgrep -f "node /home/sandbox/station/server.js" >/dev/null 2>&1; then
    PORT=8099 nohup node /home/sandbox/station/server.js >> /tmp/srv.log 2>&1 &
  fi
  sleep 20
done
