module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    'no-void': ['error', { allowAsStatement: true }],
    'prettier/prettier': 'off',
    'react-native/no-inline-styles': 'off',
  },
  ignorePatterns: [
    'node_modules/',
    'android/',
    'ios/',
    'web/dist/',
    'artifacts/',
    'coverage/',
    '*.config.js',
    'babel.config.js',
    'metro.config.js',
    'jest.config.js',
  ],
};
