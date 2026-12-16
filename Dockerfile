
# ==========================================
# 1. Dependencies
# ==========================================
FROM node:20-alpine AS deps

WORKDIR /app

RUN apk add --no-cache openssl

COPY package.json package-lock.json ./

RUN npm ci


# ==========================================
# 2. Build
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Temporary URL for Prisma Client generation.
# No live database connection is required.
RUN DATABASE_URL="postgresql://blossoms:blossoms@localhost:5432/db_blossoms?schema=public" npx prisma generate

# Compile NestJS application
RUN npm run build


# ==========================================
# 3. Production
# ==========================================
FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl

ENV NODE_ENV=production
ENV PORT=4000

# Application dependencies and Prisma CLI
COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules

# Prisma configuration and schema
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/prisma ./prisma

# Compiled NestJS application
COPY --from=builder /app/dist ./dist

EXPOSE 4000

# Apply database migrations before starting API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/prisma/seed-admin.js && node dist/src/main.js"]
