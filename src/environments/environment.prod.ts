import packageInfo from '../../package.json';

export const environment = {
  appVersion: packageInfo.version,
  production: true,
  // Adjust this for your production API endpoint
  apiBaseUrl: 'http://127.0.0.1:8000/api'
};
