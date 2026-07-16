@echo off
title Crisis Intelligence Engine Launcher
echo ==========================================================
echo   Real-Time Multi-Modal Crisis Intelligence Engine Launcher
echo ==========================================================
echo.

echo [1/2] Launching Backend FastAPI Service on http://127.0.0.1:8000 ...
start "Crisis Backend API" cmd /k "cd /d %~dp0\backend && .venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

echo [2/2] Launching Frontend Next.js App on http://localhost:3000 ...
start "Crisis Frontend App" cmd /k "cd /d %~dp0\frontend && npm run dev"

echo.
echo ==========================================================
echo   Both services are starting in separate windows.
echo   - Backend Docs:   http://localhost:8000/docs
echo   - Frontend Board: http://localhost:3000
echo   - operator login: admin / admin123
echo ==========================================================
echo.
pause
