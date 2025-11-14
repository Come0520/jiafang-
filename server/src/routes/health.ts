import { Router } from 'express';
import path from 'path';

const router = Router();

function resolveVersion(): string {
  // 优先读取环境变量，其次回退到 package.json 的版本号
  const envVer = process.env.APP_VERSION;
  if (envVer && typeof envVer === 'string') return envVer;
  try {
    const pkg = require(path.join(__dirname, '../../', 'package.json')) as { version?: string };
    return typeof pkg.version === 'string' ? pkg.version : 'unknown';
  } catch {
    return 'unknown';
  }
}

router.get('/', (req, res) => {
  const traceId = (req as any).traceId || (res.locals as any)?.traceId;
  res.json({ status: 'ok', version: resolveVersion(), traceId });
});

// 调试端点：查看已注册路由堆栈
router.get('/routes', (req, res) => {
  const stack = (req.app as any)?._router?.stack ?? [];
  const routes: Array<{ layer: string; method?: string; path?: string }> = [];
  for (const layer of stack) {
    const name = layer.name || 'layer';
    if (layer.route) {
      const path = layer.route.path;
      const methods = Object.keys(layer.route.methods);
      for (const m of methods) {
        routes.push({ layer: name, method: m.toUpperCase(), path });
      }
    } else if (layer.name === 'router' && layer.regexp) {
      routes.push({ layer: name, path: String(layer.regexp) });
    } else {
      routes.push({ layer: name });
    }
  }
  res.json({ count: routes.length, routes });
});

export default router;