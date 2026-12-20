FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
ENV PORT=8080
RUN mkdir -p /etc/nginx/templates && printf 'server {\n  listen ${PORT};\n  listen [::]:${PORT};\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  location /assets/ {\n    expires 1y;\n    add_header Cache-Control "public, immutable";\n  }\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
