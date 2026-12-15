FROM node:22-alpine AS build
WORKDIR /site
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM nginx:alpine
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV API_HOST=host.docker.internal:8013
COPY --from=build /site/dist /usr/share/nginx/html
EXPOSE 80