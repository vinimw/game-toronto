# Spec 0126: the local database. The official Firestore emulator with its web console, everything downloaded at build time.
FROM node:22-bookworm-slim
COPY --from=eclipse-temurin:21-jre /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk PATH=/opt/java/openjdk/bin:$PATH
RUN npm install -g firebase-tools@14.27.0 && firebase setup:emulators:firestore && firebase setup:emulators:ui
WORKDIR /srv
COPY docker/firestore/firebase.json docker/firestore/start.sh ./
HEALTHCHECK --interval=3s --timeout=3s --start-period=60s --retries=20 \
  CMD node -e "fetch('http://127.0.0.1:8085/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["sh", "start.sh"]
