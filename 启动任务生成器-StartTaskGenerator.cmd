@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 三维任务生成器
echo 正在启动中文三维任务生成器……
node "智能任务生成服务-AITaskGeneratorServer.mjs"
if errorlevel 1 (
  echo.
  echo 启动失败，请确认已安装 Node.js，或将本窗口中的错误信息提供给维护人员。
  pause
)
