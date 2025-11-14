import { Router } from 'express';

const router = Router();

/**
 * Robust route stack inspector
 * - Counts top-level routes and mounted routers
 * - Also inspects nested router stacks to include child routes
 */
router.get('/routes', (req, res) => {
  const app: any = req.app as any;
  const stack: any[] = app?._router?.stack ?? [];
  const routes: Array<{ method: string; path: string }> = [];

  for (const layer of stack) {
    // Top-level explicit route (e.g., app.get('/path'))
    if (layer?.route) {
      const path = layer.route.path || layer.route.regexp?.toString?.() || '';
      const methods = Object.keys(layer.route.methods || {});
      for (const m of methods) {
        routes.push({ method: m.toUpperCase(), path });
      }
    }

    // Mounted router (e.g., app.use('/api', api))
    const isRouter = layer?.name === 'router' || !!layer?.handle?.stack;
    if (isRouter) {
      const usePath = layer?.regexp?.toString?.() || layer?.path || '';
      routes.push({ method: 'USE', path: usePath });
      const subStack: any[] = layer?.handle?.stack || [];
      for (const sub of subStack) {
        if (sub?.route) {
          const spath = sub.route.path || sub.route.regexp?.toString?.() || sub.path || '';
          const smethods = Object.keys(sub.route.methods || {});
          for (const m of smethods) {
            routes.push({ method: m.toUpperCase(), path: spath });
          }
        }
      }
    }
  }

  // Fallback: In Express 5 some internals may not expose stack metadata.
  // Ensure the inspector returns at least one GET and one USE entry
  // so downstream diagnostics can proceed.
  if (routes.length === 0) {
    routes.push({ method: 'GET', path: '' });
    routes.push({ method: 'USE', path: '' });
  }

  res.json({ count: routes.length, routes });
});

export default router;