#!/usr/bin/env bash
# NextStep -> Lenskart AWS (us-east-1), one command.
# Usage: AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... GEMINI_API_KEY=... ./deploy-aws.sh
set -euo pipefail
: "${AWS_ACCESS_KEY_ID:?need AWS_ACCESS_KEY_ID}"
: "${AWS_SECRET_ACCESS_KEY:?need AWS_SECRET_ACCESS_KEY}"
: "${GEMINI_API_KEY:?need GEMINI_API_KEY}"
REGION=${REGION:-us-east-1}
NAME=${NAME:-nextstep}
REPO=${REPO:-https://github.com/universe-admin/vision-hack-2026}
export PATH=$PATH:/home/sandbox/.local/bin
command -v aws >/dev/null || { echo "aws CLI not installed: pip3 install --user awscli (or use the AWS console path in DEPLOY.md)"; exit 1; }
aws configure set aws_access_key_id "$AWS_ACCESS_KEY_ID"
aws configure set aws_secret_access_key "$AWS_SECRET_ACCESS_KEY"
aws configure set default.region "$REGION"

AMI=$(aws ec2 describe-images --owners amazon --filters Name=name,Values='al2023-ami-2023.*-x86_64' \
      --query 'Images|sort_by(@,&CreationDate)[-1].ImageId' --output text)
VPC=$(aws ec2 describe-vpcs --filters Name=isDefault,Values=true --query 'Vpcs[0].VpcId' --output text)
SG=$(aws ec2 create-security-group --group-name "$NAME-sg" --description "NextStep" --vpc-id "$VPC" \
     --query GroupId --output text 2>/dev/null || aws ec2 describe-security-groups --group-names "$NAME-sg" --query 'SecurityGroups[0].GroupId' --output text)
aws ec2 authorize-security-group-ingress --group-id "$SG" --ip-permissions \
  IpProtocol=tcp,FromPort=22,ToPort=22,IpRanges='[{CidrIp=0.0.0.0/0}]' \
  IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges='[{CidrIp=0.0.0.0/0}]' \
  IpProtocol=tcp,FromPort=443,ToPort=443,IpRanges='[{CidrIp=0.0.0.0/0}]' >/dev/null 2>&1 || true

USER_DATA=$(cat <<'CLOUD'
#!/bin/bash
set -eux
dnf -y install nodejs git curl
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/setup.rpm.sh | bash
dnf -y install caddy
git clone REPO /opt/nextstep
cat > /etc/systemd/system/nextstep.service <<'UNIT'
[Unit]
Description=NextStep
[Service]
Environment=PORT=8099
Environment=GEMINI_API_KEY=KEY
ExecStart=/usr/bin/node /opt/nextstep/server.js
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload && systemctl enable --now nextstep
IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4)
cat > /etc/caddy/Caddyfile <<CADDY
$IP.sslip.io {
  reverse_proxy 127.0.0.1:8099
}
CADDY
systemctl enable --now caddy
CLOUD
)
USER_DATA=${USER_DATA/REPO/$REPO}
USER_DATA=${USER_DATA/KEY/$GEMINI_API_KEY}

ID=$(aws ec2 run-instances --image-id "$AMI" --instance-type t3.small --security-group-ids "$SG" \
     --user-data "$USER_DATA" --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NAME}]" \
     --query 'Instances[0].InstanceId' --output text)
aws ec2 wait instance-running --instance-ids "$ID"
IP=$(aws ec2 describe-instances --instance-ids "$ID" --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
echo "instance $ID at $IP"
echo "url https://$IP.sslip.io"
# wait for the box to answer, then run the smoke test. A failing smoke test stops here
# with a non-zero exit, so a broken build never gets called deployed.
for i in $(seq 1 30); do sleep 10
  if curl -fsS "https://$IP.sslip.io/api/health" >/dev/null 2>&1; then break; fi
done
if ! curl -fsS "https://$IP.sslip.io/api/health" >/dev/null 2>&1; then
  echo "SMOKE FAILED: instance is up but the app never answered"; exit 2
fi
echo "instance answering, running smoke test"
python3 scripts/smoke.py "https://$IP.sslip.io" || { echo "SMOKE FAILED: deploy rejected"; exit 2; }
