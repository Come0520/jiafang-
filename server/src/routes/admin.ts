import { Router } from 'express';
import path from 'path';
import helmet from 'helmet';

const router = Router();

// 为 /admin 页面设置较宽松的 CSP（仅限该页面），使用 helmet 的路由级别配置确保覆盖全局默认值
router.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  })
);

router.get('/', (_req, res) => {
  const filePath = path.resolve(process.cwd(), 'public/admin.html');
  res.sendFile(filePath);
});

// 登录入口：用于引导管理员进行登录
router.get('/login', (_req, res) => {
  const filePath = path.resolve(process.cwd(), 'public/admin_login.html');
  res.sendFile(filePath);
});

export default router;