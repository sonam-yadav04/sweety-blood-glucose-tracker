from node:22-alpine
WORKDIR /app

COPY package*.json ./
# Install production dependencies
RUN npm ci --omit=dev

# Copy backend source code
COPY . .

# Backend port
EXPOSE 5000

# Start Express server
CMD ["npm", "start"]