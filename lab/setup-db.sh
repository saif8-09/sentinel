set -e
apt-get update
apt-get install -y postgresql
echo "listen_addresses = '*'" > "$(ls -d /etc/postgresql/*/main)/conf.d/listen.conf"
systemctl restart postgresql
ss -ltn | grep 5432
