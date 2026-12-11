// `wrangler dev` listens here by default. A build for TestFlight or the App
// Store must set EXPO_PUBLIC_API_BASE_URL to the deployed Worker.
const LOCAL_API_BASE_URL = 'http://127.0.0.1:8787';

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return (configured || LOCAL_API_BASE_URL).replace(/\/+$/, '');
}
