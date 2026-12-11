const fs = require('fs');
const path = require('path');

function resolveProjectRoot(functionDirectory, workingDirectory) {
  const candidates = [
    functionDirectory,
    path.resolve(functionDirectory, '..', '..'),
    workingDirectory
  ];
  const projectRoot = candidates.find((candidate) =>
    fs.existsSync(path.join(candidate, 'views', 'pages', 'error.ejs'))
    && fs.existsSync(path.join(candidate, 'public'))
  );

  if (!projectRoot) {
    throw new Error('Unable to locate the project views and public directories.');
  }

  return projectRoot;
}

module.exports = resolveProjectRoot;
