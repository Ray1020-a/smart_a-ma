// pm2 設定檔：同時啟動後端 API 與前端伺服器
// 用法：pm2 start ecosystem.config.cjs
// （package.json 是 "type": "module"，所以這個檔案用 .cjs 副檔名）

module.exports = {
  apps: [
    {
      name: 'ama-backend',
      script: 'backend/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      time: true, // log 加上時間
      env: {
        NODE_ENV: 'development',
        BACKEND_PORT: 3188,
      },
      env_production: {
        NODE_ENV: 'production',
        BACKEND_PORT: 3188,
      },
    },
    {
      name: 'ama-frontend',
      script: 'frontend/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '200M',
      time: true,
      env: {
        NODE_ENV: 'development',
        FRONTEND_PORT: 3187,
        BACKEND_URL: 'http://127.0.0.1:3188',
      },
      env_production: {
        NODE_ENV: 'production',
        FRONTEND_PORT: 3187,
        BACKEND_URL: 'http://127.0.0.1:3188',
      },
    },
  ],
};
