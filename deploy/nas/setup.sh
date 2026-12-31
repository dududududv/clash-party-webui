#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p data
if [ ! -e .env ]; then
  printf 'NAS_IP=127.0.0.1\nWEB_PORT=9090\nPROXY_PORT=7890\n' > .env
  echo "NAS_USER=$(id -u):$(id -g)" >> .env
fi
if [ ! -e config.yaml ]; then
  secret=$(openssl rand -hex 24)
  password=$(openssl rand -hex 16)
  sed -e "s/WEB_SECRET/$secret/" -e "s/PROXY_PASSWORD/$password/" config.example.yaml > config.yaml.tmp
  mv config.yaml.tmp config.yaml
fi
echo '请检查 .env 和 config.yaml 后启动。'
