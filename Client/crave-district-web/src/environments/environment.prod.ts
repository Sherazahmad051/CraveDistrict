// Production build. Change these to your deployed API/hub origin (and add the web
// origin to Cors:AllowedOrigins on the API), or set both to '' when the API serves
// this web app from the same origin so requests stay relative.
export const environment = {
  production: true,
  apiBaseUrl: 'https://localhost:7100',
  hubBaseUrl: 'https://localhost:7100',
} as const;
