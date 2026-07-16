FROM node:18-alpine

WORKDIR /workspace

COPY package*.json ./

RUN npm install

COPY . .

# Build the production bundle
ENV NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
