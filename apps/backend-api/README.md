# Umpier Backend API (Spring Boot 3.4 + Java 21 + PostgreSQL 16)

## Quick Start (Local Development)

1. **Start PostgreSQL 16** (Docker):
   ```powershell
   docker compose -f ..\..\infra\docker\docker-compose.yml up -d
   ```

2. **Run Unit, Golden Vector & Architecture Tests** (no DB required!):
   ```powershell
   mvn test
   ```

3. **Start the Spring Boot API** (Flyway runs migrations automatically):
   ```powershell
   mvn spring-boot:run "-Dspring-boot.run.profiles=local"
   ```

- Health check: `http://localhost:8080/actuator/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- WebSocket STOMP: `ws://localhost:8080/ws`

## Architecture Notes
- `com.umpier.scoring` is a **100% pure Java scoring engine** (zero Spring/JPA/SQL imports — enforced by ArchUnit).
- Golden JSON test vectors live in `packages/test-vectors/` and are shared between Java and TypeScript.
- Flyway migrations in `src/main/resources/db/migration/` create the complete PostgreSQL 16 schema.
