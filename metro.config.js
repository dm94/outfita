const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/** @type {import('metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);

// Register 'web' as a first-class platform so Metro knows about it.
// This prevents Metro from resolving 'react-native/Libraries/...' paths
// (which don't exist in react-native-web) when platform=web.
const config = {
  resolver: {
    sourceExts: [...defaultConfig.resolver.sourceExts, 'web.jsx', 'web.js', 'web.ts', 'web.tsx'],

    resolveRequest: (context, moduleName, platform) => {
      if (platform === 'web' && moduleName === 'react-native') {
        return {
          type: 'sourceFile',
          filePath: require.resolve('react-native-web'),
        };
      }
      if (platform === 'web' && (moduleName.startsWith('./') || moduleName.startsWith('../'))) {
        return context.resolveRequest(
          { ...context, preferNativePlatform: false },
          moduleName,
          platform,
        );
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(defaultConfig, config);
