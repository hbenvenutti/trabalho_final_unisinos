module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/testes'],
  testPathIgnorePatterns: process.env.PGHOST ? [] : ['/integracao/'],
};
