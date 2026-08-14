import nextJest from "next/jest.js";

// next/jest carga el entorno de Next.js (SWC, alias de tsconfig, .env) para las pruebas.
const createJestConfig = nextJest({ dir: "./" });

/** @type {import('jest').Config} */
const config = {
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // jsdom por defecto para unidad/componentes; las pruebas de Route Handlers
  // (integración) pueden usar el docblock `@jest-environment node` por archivo.
  testEnvironment: "jest-environment-jsdom",
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/tests/**/*.test.tsx"],
  clearMocks: true,
};

export default createJestConfig(config);
