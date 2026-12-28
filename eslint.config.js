// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { files: ['scripts/**'], languageOptions: { globals: { Buffer: 'readonly' } } },
  { ignores: ['dist/*', 'public/*', 'src/ui/icons.gen.ts', 'server/*', '.expo/*'] },
]);
