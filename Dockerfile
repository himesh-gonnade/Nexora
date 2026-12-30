# Multi-stage build for Nexora Spring Boot Backend
FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /app

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw dependency:go-offline -B

ENV MAVEN_OPTS="-Xms128m -Xmx512m"
COPY src/ src/
RUN ./mvnw package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S nexora && adduser -S nexora -G nexora
USER nexora

COPY --from=build /app/target/*.jar app.jar

ENV JAVA_OPTS="-Xms128m -Xmx512m -XX:MaxMetaspaceSize=192m -XX:+UseG1GC"

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "if [ -n \"$DATABASE_URL\" ] && [ -z \"$DB_URL\" ]; then proto_removed=\"${DATABASE_URL#*://}\"; creds=\"${proto_removed%%@*}\"; host_db=\"${proto_removed#*@}\"; export DB_USERNAME=\"${DB_USERNAME:-${creds%%:*}}\"; export DB_PASSWORD=\"${DB_PASSWORD:-${creds#*:}}\"; export DB_URL=\"jdbc:postgresql://${host_db}\"; fi; exec java $JAVA_OPTS -jar /app/app.jar"]
