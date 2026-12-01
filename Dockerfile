# One container serves everything: Angular site + Spring Boot API + WebSocket.
# Used by Render (render.yaml) but works on any Docker host.

# ---------- 1. Build the Angular frontend ----------
FROM node:22-bookworm-slim AS web
WORKDIR /web
ENV NG_CLI_ANALYTICS=false
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npx ng build --configuration production

# ---------- 2. Build the Spring Boot jar (with the Angular files inside) ----------
FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /api
COPY backend/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY backend/src ./src
COPY --from=web /web/dist/frontend/browser ./src/main/resources/static
RUN mvn -q -B -DskipTests package

# ---------- 3. Small runtime image ----------
FROM eclipse-temurin:21-jre
# fonts are needed by the Excel export (column auto-size) and PDF generation
RUN apt-get update \
 && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --create-home app
WORKDIR /app
COPY --from=api /api/target/logitrack-backend-1.0.0.jar app.jar
USER app
# Tuned for small (512 MB) instances such as Render's free plan
ENV JAVA_OPTS="-XX:MaxRAMPercentage=65 -XX:+UseSerialGC -Xss512k -XX:TieredStopAtLevel=1 -Djava.awt.headless=true"
# Render provides PORT; the app reads it (default 8080)
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
