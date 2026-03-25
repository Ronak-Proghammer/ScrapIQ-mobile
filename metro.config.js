const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

config.resolver.unstable_enablePackageExports = false

// Tell Metro to prefer native modules over web ones
config.resolver.resolverMainFields = [
  'react-native',
  'browser',
  'main',
]

module.exports = config