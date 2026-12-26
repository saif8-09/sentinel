set -e
mkdir -p /opt/demo-api
echo '{"status":"ok"}' > /opt/demo-api/health
cat > /etc/systemd/system/demo-api.service <<EOF
[Unit]
Description=Demo API
[Service]
ExecStart=/usr/bin/python3 -m http.server 8000 --directory /opt/demo-api
Restart=on-failure
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now demo-api
sleep 2
curl -s http://localhost:8000/health
