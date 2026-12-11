require('./algorithms.test');

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const resolveProjectRoot = require('../config/projectRoot');

const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'splitmate-netlify-root-'));
const functionDirectory = path.join(temporaryRoot, 'netlify', 'functions');
fs.mkdirSync(path.join(functionDirectory, 'views', 'pages'), { recursive: true });
fs.mkdirSync(path.join(functionDirectory, 'public'));
fs.mkdirSync(path.join(temporaryRoot, 'views', 'pages'), { recursive: true });
fs.mkdirSync(path.join(temporaryRoot, 'public'));
fs.writeFileSync(path.join(temporaryRoot, 'views', 'pages', 'error.ejs'), '');
assert.equal(resolveProjectRoot(functionDirectory, functionDirectory), temporaryRoot);
fs.rmSync(temporaryRoot, { recursive: true, force: true });
console.log('PASS Netlify function locates project assets outside its bundle directory');

function checkDatabaseDialect(env, expectedDialect, label) {
  const result = spawnSync(process.execPath, ['-e', "const { sequelize } = require('./config/database'); process.stdout.write(sequelize.getDialect()); sequelize.close();"], {
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, expectedDialect);
  console.log(`PASS ${label}`);
}

checkDatabaseDialect(
  { NETLIFY: 'true', AWS_LAMBDA_FUNCTION_NAME: 'api', DB_DIALECT: 'postgres', DATABASE_URL: 'postgres://example:example@localhost/splitmate', DATABASE_SSL: 'false' },
  'postgres',
  'Netlify database configuration selects PostgreSQL'
);

checkDatabaseDialect(
  { NETLIFY: '', AWS_LAMBDA_FUNCTION_NAME: '', DB_DIALECT: '', DATABASE_URL: '' },
  'sqlite',
  'local database configuration remains SQLite by default'
);

const missingNetlifyDatabase = spawnSync(process.execPath, ['-e', "require('./config/database')"], {
  cwd: process.cwd(),
  env: { ...process.env, NETLIFY: 'true', AWS_LAMBDA_FUNCTION_NAME: '', DB_DIALECT: '', DATABASE_URL: '' },
  encoding: 'utf8'
});
assert.notEqual(missingNetlifyDatabase.status, 0);
assert.match(missingNetlifyDatabase.stderr, /DATABASE_URL must be configured/);
console.log('PASS Netlify refuses to silently use ephemeral SQLite');
