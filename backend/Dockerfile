FROM eclipse-temurin:21-jdk-noble AS build
WORKDIR /app

COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN ./mvnw -B -DskipTests dependency:go-offline || true

COPY src src
RUN ./mvnw -B -DskipTests clean package

FROM eclipse-temurin:21-jre-noble
WORKDIR /app
COPY --from=build /app/target/backend-*.jar app.jar
EXPOSE 10000
CMD ["java", "-XX:MaxRAMPercentage=70.0", "-jar", "app.jar"]