#!/usr/bin/env bash
# 해킹닥터 본인확인 릴레이 서버(hd-relay, AWS Lightsail 서울) 초기 보안 설정.
# 실행: Lightsail 브라우저 SSH 창에서
#   curl -fsSL https://raw.githubusercontent.com/ison0228/hackingdoctor/main/tools/relay/bootstrap.sh | sudo bash
# 여러 번 실행해도 안전함. 비밀값은 이 스크립트에 없음(키는 나중에 /etc/hd-relay/env 에 대표님이 직접 입력).
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
echo "== 1/7 시간대·패키지 업데이트"
timedatectl set-timezone Asia/Seoul || true
apt-get update -y
apt-get -o Dpkg::Options::=--force-confold upgrade -y
apt-get install -y unattended-upgrades ufw fail2ban curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

echo "== 2/7 자동 보안 업데이트(새벽 4시 필요 시 재부팅)"
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'C'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
C
cat >/etc/apt/apt.conf.d/52hd-unattended <<'C'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
C

echo "== 3/7 메모리 부족 대비 스왑 1GB"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== 4/7 SSH 잠금(비밀번호 로그인·root 로그인 금지, 키만 허용)"
mkdir -p /etc/ssh/sshd_config.d
cat >/etc/ssh/sshd_config.d/90-hd.conf <<'C'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
X11Forwarding no
MaxAuthTries 3
C
systemctl reload ssh || systemctl reload sshd || true

echo "== 5/7 방화벽(22·80·443만) + 무차별 대입 차단"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
systemctl enable --now fail2ban

echo "== 6/7 로그 최소화(개인정보가 로그에 오래 남지 않게 7일·100MB)"
mkdir -p /etc/systemd/journald.conf.d
cat >/etc/systemd/journald.conf.d/90-hd.conf <<'C'
[Journal]
SystemMaxUse=100M
MaxRetentionSec=7day
C
systemctl restart systemd-journald

echo "== 7/7 실행 환경(Node.js 22, Caddy 웹서버·자동 HTTPS)"
if ! command -v node >/dev/null || ! node -v | grep -q '^v22'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi
id -u hdrelay >/dev/null 2>&1 || useradd --system --home /opt/hd-relay --shell /usr/sbin/nologin hdrelay
mkdir -p /opt/hd-relay /etc/hd-relay && chown hdrelay:hdrelay /opt/hd-relay && chmod 700 /etc/hd-relay
# 임시 응답: 도메인 연결 전 상태 확인용(개인정보 처리 없음)
cat >/etc/caddy/Caddyfile <<'C'
:80 {
  respond /health "hd-relay ok" 200
  respond "hd-relay" 200
}
C
systemctl reload caddy || systemctl restart caddy

echo
echo "완료 ✅  node $(node -v) · caddy $(caddy version | cut -d' ' -f1) · ufw $(ufw status | head -1)"
echo "확인: 브라우저에서 http://$(curl -s https://checkip.amazonaws.com)/health → 'hd-relay ok'"
