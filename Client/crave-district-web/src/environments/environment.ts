// Development defaults. The Angular client calls the local ASP.NET Core API directly
// (see Server/CraveDistrict.API/Properties/launchSettings.json). The API allows
// http://localhost:4200 through its "Frontend" CORS policy.
export const environment = {
  production: false,
  apiBaseUrl: 'https://localhost:7100',
  hubBaseUrl: 'https://localhost:7100',
} as const;
