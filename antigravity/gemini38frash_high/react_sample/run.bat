@echo off
chcp 65001 > nul
echo ====================================================
echo  MS-SQL 쇼핑몰 주문 내역 대시보드 실행 스크립트
echo ====================================================
echo.
echo [1/2] Express.js 백엔드 서버 시작 (포트 5000)...
start "Backend (Express)" cmd /k "cd backend && npm run dev"

echo [2/2] React 프론트엔드 개발 서버 시작 (포트 3000)...
start "Frontend (Vite React)" cmd /k "cd frontend && npm run dev"

echo.
echo 모든 서버가 새 창에서 시작되었습니다!
echo - 프론트엔드 웹 페이지: http://localhost:3000
echo - 백엔드 API: http://localhost:5000/api/orders
echo.
pause
