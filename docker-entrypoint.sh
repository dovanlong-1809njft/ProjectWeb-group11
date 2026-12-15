#!/bin/sh
set -e

cd /var/www/html

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
fi

mkdir -p storage/framework/sessions storage/framework/views storage/framework/cache/data storage/logs bootstrap/cache
chmod -R 777 storage bootstrap/cache

if [ ! -d vendor/laravel ]; then
  composer install --no-interaction --optimize-autoloader --prefer-dist
elif [ ! -f vendor/autoload.php ]; then
  composer dump-autoload --optimize --no-interaction
fi

exec apache2-foreground
