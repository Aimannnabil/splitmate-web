const path = require('path');
const { Sequelize } = require('sequelize');

const runningOnNetlify = process.env.NETLIFY === 'true'
  || process.env.NETLIFY === '1'
  || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const dialect = process.env.DB_DIALECT || (runningOnNetlify ? 'postgres' : 'sqlite');
if (runningOnNetlify && dialect !== 'postgres') {
  throw new Error('Netlify deployment requires PostgreSQL; SQLite storage is not persistent there.');
}
const commonOptions = {
  logging: false,
  define: {
    timestamps: true
  }
};
let sequelize;

if (dialect === 'postgres') {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be configured when using PostgreSQL.');
  }

  const ssl = process.env.DATABASE_SSL === 'true'
    ? { require: true, rejectUnauthorized: true }
    : undefined;

  sequelize = new Sequelize(process.env.DATABASE_URL, {
    ...commonOptions,
    dialect: 'postgres',
    dialectOptions: ssl ? { ssl } : {},
    pool: {
      max: 1,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  });
} else if (dialect === 'sqlite') {
  const databasePath = process.env.DATABASE_PATH
    ? path.resolve(process.env.DATABASE_PATH)
    : path.join(__dirname, '..', 'database', 'splitmate.sqlite');

  sequelize = new Sequelize({
    ...commonOptions,
    dialect: 'sqlite',
    storage: databasePath
  });
} else {
  throw new Error(`Unsupported database dialect: ${dialect}`);
}

module.exports = { sequelize };
