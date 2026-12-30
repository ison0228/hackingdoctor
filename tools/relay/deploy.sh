#!/usr/bin/env bash
# hd-relay 앱 설치·갱신 (A방식: 대표님이 브라우저 SSH에서 `curl -fsSL https://raw.githubusercontent.com/ison0228/hackingdoctor/main/tools/relay/deploy.sh | sudo bash` 로 실행)
# 비밀값(/etc/hd-relay/env, mok_keyInfo.dat)은 건드리지 않음. 없으면 안내만 함.
set -euo pipefail
RAW=https://raw.githubusercontent.com/ison0228/hackingdoctor/main/tools/relay
install -d -m 755 /opt/hd-relay
for f in server.js mok.js package.json selftest.js; do curl -fsSL "$RAW/app/$f" -o "/opt/hd-relay/$f.new" && mv "/opt/hd-relay/$f.new" "/opt/hd-relay/$f"; done
chown -R root:root /opt/hd-relay && chmod 644 /opt/hd-relay/*
curl -fsSL "$RAW/app/hd-relay.service" -o /etc/systemd/system/hd-relay.service
install -d -m 700 -o hdrelay -g hdrelay /etc/hd-relay
if [ ! -f /etc/hd-relay/env ]; then
  curl -fsSL "$RAW/app/env.example" -o /etc/hd-relay/env && chown hdrelay:hdrelay /etc/hd-relay/env && chmod 600 /etc/hd-relay/env
  echo "※ /etc/hd-relay/env 를 만들었어요. MOK_PASSWORD, SUPABASE_SERVICE_KEY 를 채우고 mok_keyInfo.dat 를 /etc/hd-relay/ 에 넣은 뒤(소유 hdrelay, 권한 600) 다시 실행하세요."
fi
node /opt/hd-relay/selftest.js
systemctl daemon-reload
systemctl enable --now hd-relay >/dev/null 2>&1 || true
systemctl restart hd-relay
sleep 1
systemctl is-active hd-relay && curl -fsS http://127.0.0.1:8787/health && echo && echo "hd-relay 반영완료 (키 파일·env 가 비어 있으면 /mok/client-info 호출 때 오류가 남)"
