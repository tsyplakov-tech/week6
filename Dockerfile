FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY app.js index.js ./
COPY test ./test
RUN npm test

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build /app/package.json /app/app.js /app/index.js ./
COPY --from=build /app/node_modules ./node_modules
USER node
EXPOSE 3000
CMD ["node", "index.js"]
