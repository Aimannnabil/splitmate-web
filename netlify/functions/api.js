const serverless = require('serverless-http');
const { app, initializeDatabase } = require('../../app');

const expressHandler = serverless(app);
let databaseReady;

exports.handler = async (event, context) => {
  if (!databaseReady) {
    databaseReady = initializeDatabase().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }

  await databaseReady;
  return expressHandler(event, context);
};
