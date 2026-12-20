FROM nginx:1.31.11-alpine
COPY nginx/conf.d/ /etc/nginx/conf.d/
COPY nginx/snippets/ /etc/nginx/snippets/
COPY dist/ /usr/share/nginx/html/
EXPOSE 80 443
