import nextConfig from 'eslint-config-next';

const config = [
  ...nextConfig,
  {
    // Reading window.location.hash on mount and calling setState is intentional
    // in components that consume one-time URL fragment values (e.g. token reveal).
    files: ['components/workspaces/TokenList.tsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];

export default config;
