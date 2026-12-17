import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/dashboard.html', destination: '/#/dashboard', permanent: true },
      { source: '/admin.html', destination: '/#/admin', permanent: true },
      { source: '/settings.html', destination: '/#/settings', permanent: true },
      { source: '/collaborators.html', destination: '/#/collaborators', permanent: true },
      { source: '/register.html', destination: '/#/register', permanent: true },
      { source: '/memehub-done.html', destination: '/#/dashboard', permanent: true },
    ];
  },
};

export default nextConfig;
