# --- Build: compila la SPA. Las VITE_* salen del .env y quedan fijas en el bundle ---
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Final: nginx sirviendo dist/ ---
FROM nginx:1.31.11-alpine
COPY nginx/conf.d/ /etc/nginx/conf.d/
COPY nginx/snippets/ /etc/nginx/snippets/
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80 443
