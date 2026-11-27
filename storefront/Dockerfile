# Aaromaley storefront (Next.js 15) for the server.
# Dependencies are installed when the image is built. `next build` runs when the container starts,
# because pre-rendering pages needs the Bagisto API, which is only reachable on the compose network.
FROM node:22-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1 PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "pnpm build && pnpm start -p 3000"]
