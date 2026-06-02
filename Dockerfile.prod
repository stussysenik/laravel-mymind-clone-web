FROM node:22-slim AS frontend

RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY pnpm-lock.yaml package.json pnpm-workspace.yaml ./
COPY packages/ packages/

RUN pnpm install --frozen-lockfile --ignore-scripts

COPY vite.config.ts tsconfig.json postcss.config.js tailwind.config.js uno.config.ts ./
COPY resources/ resources/

RUN pnpm build

FROM php:8.3-fpm

RUN apt-get update && apt-get install -y \
    nginx supervisor libpq-dev libzip-dev unzip curl \
    && docker-php-ext-install pdo_pgsql pgsql zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

WORKDIR /var/www

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --optimize-autoloader --no-scripts

COPY . .
COPY --from=frontend /app/public/build/ public/build/

RUN mkdir -p storage/logs storage/framework/cache/data storage/framework/sessions \
    storage/framework/views bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

COPY docker/nginx/production.conf /etc/nginx/conf.d/default.conf

COPY docker/supervisord.conf /etc/supervisor/supervisord.conf
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 8080

ENTRYPOINT ["/entrypoint.sh"]
