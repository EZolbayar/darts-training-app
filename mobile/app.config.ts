import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json holds the shared config; this adds what differs per EAS build
 * profile (APP_VARIANT is set in eas.json):
 * - development / preview get their own app id and name, so they install next
 *   to the store app, and may call an http:// API on the local network.
 * - production talks to an https:// API only.
 */
const variant = process.env.APP_VARIANT ?? 'development';
const isProduction = variant === 'production';
const suffix = isProduction ? '' : `.${variant}`;
const nameSuffix = isProduction ? '' : variant === 'preview' ? ' (Preview)' : ' (Dev)';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `${config.name}${nameSuffix}`,
  slug: config.slug ?? 'darts-trainer',
  ios: { ...config.ios, bundleIdentifier: `${config.ios?.bundleIdentifier}${suffix}` },
  android: { ...config.android, package: `${config.android?.package}${suffix}` },
  plugins: [
    ...(config.plugins ?? []),
    ['expo-build-properties', { android: { usesCleartextTraffic: !isProduction } }],
  ],
  extra: {
    ...config.extra,
    appVariant: variant,
    // `eas init` writes the project id here; keep it when it does.
    eas: { ...config.extra?.eas },
  },
});
