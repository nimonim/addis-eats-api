const { spawnSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

mkdirSync(resolve(process.cwd(), 'reports'), { recursive: true });

const customerPassword = process.env.CUSTOMER_PASSWORD || 'CustomerPass123!';
const staffPassword = process.env.STAFF_PASSWORD || 'StaffPass123!';

const args = [
  'newman',
  'run',
  'postman/addis-eats.postman_collection.json',
  '-e',
  'postman/local.postman_environment.json',
  '-d',
  'postman/orders-data.json',
  '--env-var',
  `customerPassword=${customerPassword}`,
  '--env-var',
  `staffPassword=${staffPassword}`,
  '-r',
  'cli,htmlextra',
  '--reporter-htmlextra-export',
  'reports/newman-report.html',
];

const isWindows = process.platform === 'win32';
const result = spawnSync(isWindows ? 'npx.cmd' : 'npx', args, {
  stdio: 'inherit',
  shell: isWindows,
});

process.exit(result.status ?? 1);
