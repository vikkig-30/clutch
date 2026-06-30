# Simple Nginx container to host the static CLUTCH application on Google Cloud Run
FROM nginx:alpine
COPY . /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
