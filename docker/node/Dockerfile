FROM node:22-slim

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

COPY pnpm-lock.yaml package.json pnpm-workspace.yaml ./
COPY packages/ packages/

RUN pnpm install --frozen-lockfile

COPY . .

RUN mkdir -p public/assets && pnpm build && cp -r resources/js/ Components/ public/assets/ 2>/dev/null; true

CMD ["pnpm", "dev"]
