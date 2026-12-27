// Where the app under test is served. E2E_PORT moves it when another program holds the default port.
export const E2E_PORT = Number(process.env.E2E_PORT || 3100);
export const E2E_ORIGIN = `http://127.0.0.1:${E2E_PORT}`;
