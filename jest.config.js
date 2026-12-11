//** @type {import('ts-jest/dist/types').InitialOptionsTsJest} */
const { pathsToModuleNameMapper } = require('ts-jest');

module.exports = {
  preset: 'ts-jest/presets/js-with-babel',
  testEnvironment: 'node',
  moduleNameMapper: pathsToModuleNameMapper({ '@/*': ['./*'] }, { prefix: '<rootDir>/src' }),
  setupFiles: ['./jest.setup.ts']
};
