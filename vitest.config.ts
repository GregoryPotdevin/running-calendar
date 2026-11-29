import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // les tests de règles partagent l'émulateur : pas de parallélisme
    fileParallelism: false,
    server: { deps: { inline: ['@firebase/rules-unit-testing'] } }
  }
});
