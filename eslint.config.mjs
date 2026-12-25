import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'public/**', 'contributors/**', 'tools/**', 'tests/**', 'backend/**']
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
