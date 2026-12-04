module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/testes'],
  setupFilesAfterEnv: ['<rootDir>/testes/preparacao.ts'],
  // Sem isto o ambiente do navegador carrega as versões em módulos ES, que o Jest não executa.
  testEnvironmentOptions: { customExportConditions: ['require', 'node', 'default'] },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: { jsx: 'react-jsx', module: 'commonjs', moduleResolution: 'node10' } }],
  },
};
