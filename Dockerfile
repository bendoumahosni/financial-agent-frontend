# --- Étape 1 : construction ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Étape 2 : service ---
# Image finale sans Node ni node_modules : quelques dizaines de Mo
# au lieu de plusieurs centaines.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html