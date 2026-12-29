#!/usr/bin/env node

const { execSync } = require('child_process');
const path = require('path');

const androidDir = path.join(__dirname, '..', 'android');
const isWin = process.platform === 'win32';

const gradlew = isWin ? 'gradlew.bat' : './gradlew';
const task =
  process.argv[2] === 'bundle'
    ? ':app:bundleRelease'
    : process.argv[2] === 'debug'
    ? ':app:assembleDebug'
    : ':app:assembleRelease';

try {
  execSync(`${gradlew} ${task}`, {
    cwd: androidDir,
    stdio: 'inherit',
  });
} catch (err) {
  console.error('\nAndroid build failed:', err.message);
  process.exit(1);
}
