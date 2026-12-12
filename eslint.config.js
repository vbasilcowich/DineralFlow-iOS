// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // React Native's own `Text` can lose its last line on iOS. The app's
    // `Text` (components/ui/text.tsx) is the same component with the fix.
    files: ['app/**/*.tsx', 'components/**/*.tsx'],
    ignores: ['components/ui/text.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message: "Use Text from '@/components/ui/text', which keeps the last line of a text from being clipped.",
            },
          ],
        },
      ],
    },
  },
]);
