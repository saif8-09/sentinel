#!/bin/bash
set -e
NAME="$1"
install -m 755 /home/saif/sentinel-agent /usr/local/bin/sentinel-agent
cat > /etc/systemd/system/sentinel-agent.service <<EOF
[Unit]
Description=Sentinel agent
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/sentinel-agent -name $NAME
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now sentinel-agent
systemctl is-active sentinel-agent