#!/bin/bash
set -e
NAME="$1"
install -m 755 /home/saif/sentinel-agent /usr/local/bin/sentinel-agent
install -m 644 /home/saif/sentinel.crt /etc/sentinel-agent.crt
install -m 600 /home/saif/agent.env /etc/sentinel-agent.env
rm /home/saif/agent.env
cat > /etc/systemd/system/sentinel-agent.service <<EOF
[Unit]
Description=Sentinel agent
After=network-online.target
Wants=network-online.target

[Service]
EnvironmentFile=/etc/sentinel-agent.env
ExecStart=/usr/local/bin/sentinel-agent -name $NAME
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable sentinel-agent
systemctl restart sentinel-agent
sleep 2
systemctl is-active sentinel-agent
