@echo off
REM Starts the backend on http://localhost:8080
REM   run-dev.cmd       -> uses PostgreSQL (settings in src\main\resources\application.yml or env DB_URL / DB_USERNAME / DB_PASSWORD)
REM   run-dev.cmd h2    -> uses an in-memory demo database (no PostgreSQL needed, data is lost on restart)
setlocal
cd /d "%~dp0"
REM The Maven wrapper fails when the Windows user folder has a space (e.g. C:\Users\Arun M),
REM so we point it at the short 8.3 form of the path.
if not defined MAVEN_USER_HOME for %%I in ("%USERPROFILE%") do set "MAVEN_USER_HOME=%%~sI\.m2"
if /I "%~1"=="h2" (
  call "%~dp0mvnw.cmd" spring-boot:run -Dspring-boot.run.profiles=h2
) else (
  call "%~dp0mvnw.cmd" spring-boot:run
)
