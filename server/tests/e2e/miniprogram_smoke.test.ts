import fs from 'fs';
import path from 'path';

describe('MiniProgram smoke: app routes and config', () => {
  const baseDir = path.resolve(__dirname, '../../../miniprogram');
  const appJsonPath = path.join(baseDir, 'app.json');
  const configJsPath = path.join(baseDir, 'config.js');

  test('app.json exists and contains required pages', () => {
    expect(fs.existsSync(appJsonPath)).toBe(true);
    const raw = fs.readFileSync(appJsonPath, 'utf8');
    const json = JSON.parse(raw);
    expect(Array.isArray(json.pages)).toBe(true);

    const required = [
      'pages/login/index',
      'pages/home/index',
      'pages/health/index',
      'pages/me/index',
      'pages/orders/list/index',
      'pages/orders/detail/index',
      'pages/orders/create/index',
      'pages/orders/voucher/index',
    ];
    for (const p of required) {
      expect(json.pages).toContain(p);
    }
  });

  test('config.js exports BASE_URL', () => {
    expect(fs.existsSync(configJsPath)).toBe(true);
    const raw = fs.readFileSync(configJsPath, 'utf8');
    // very light check: ensure export const BASE_URL = '...'
    expect(/export\s+const\s+BASE_URL\s*=\s*['"][^'"]+['"]/m.test(raw)).toBe(true);
  });
});