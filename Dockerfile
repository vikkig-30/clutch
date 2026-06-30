# Use official Node.js runtime as the base image
FROM node:18-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package configuration files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev

# Copy the rest of the application files
COPY . .

# Cloud Run injects a PORT environment variable, which server.js listens on
EXPOSE 3000

# Run the Node.js Express proxy server
CMD ["node", "server.js"]
