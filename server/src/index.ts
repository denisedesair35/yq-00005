import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import apiRouter from './routes/api';
import { initializeDatabase, isDatabaseInitialized } from './database/init';
import { closeDb } from './database/connection';

const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';

async function bootstrap(): Promise<void> {
  const dbInitialized = isDatabaseInitialized();
  if (!dbInitialized) {
    console.log('[DB] 数据库未初始化，开始自动初始化...');
    initializeDatabase(false);
  } else {
    console.log('[DB] 数据库已就绪');
  }

  const app = express();

  app.use(cors({
    origin: true,
    credentials: false,
    methods: ['GET', 'POST', 'OPTIONS'],
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.use('/api', apiRouter);

  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist) && fs.existsSync(path.join(clientDist, 'index.html'))) {
    console.log('[Static] 发现前端构建产物，启用静态资源托管:', clientDist);
    app.use(express.static(clientDist));
    app.get('*', (_req, res, next) => {
      if (_req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[Error]', err);
    res.status(500).json({ code: 500, message: err.message || 'Internal Server Error' });
  });

  const server = app.listen(PORT, HOST, () => {
    console.log('========================================');
    console.log('  🚀 电商实时经营大屏 - 后端服务已启动');
    console.log(`  监听地址: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
    console.log(`  API 前缀: /api`);
    console.log(`  健康检查: http://localhost:${PORT}/api/health`);
    console.log(`  大屏数据:   http://localhost:${PORT}/api/dashboard`);
    console.log('========================================');
  });

  function shutdown(signal: string) {
    console.log(`[${signal}] 正在优雅关闭...`);
    server.close(() => {
      closeDb();
      console.log('服务已关闭');
      process.exit(0);
    });
    setTimeout(() => {
      closeDb();
      process.exit(1);
    }, 5000);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (e) => {
    console.error('[uncaughtException]', e);
    closeDb();
  });
}

bootstrap().catch((e) => {
  console.error('[Bootstrap Failed]', e);
  try { closeDb(); } catch { /* ignore */ }
  process.exit(1);
});
