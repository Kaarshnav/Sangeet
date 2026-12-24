const preset = require('@react-native/jest-preset/jest-preset');

module.exports = {
  ...preset,
  setupFiles: [...(preset.setupFiles ?? []), '@shopify/flash-list/jestSetup'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@shopify/flash-list)/)',
  ],
};
