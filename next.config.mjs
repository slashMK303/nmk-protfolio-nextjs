const isDevelopment = process.env.NODE_ENV === 'development';
const cspHeader = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${isDevelopment ? "'unsafe-eval' " : ''}https://www.googletagmanager.com https://cloud.umami.is https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://media.licdn.com https://www.googletagmanager.com https://www.google-analytics.com",
    "font-src 'self' data:",
    `connect-src 'self' ${isDevelopment ? 'ws: wss: ' : ''}https://challenges.cloudflare.com https://cloud.umami.is https://gateway.umami.is https://api-gateway.umami.dev https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com`,
    "frame-src 'self' https://challenges.cloudflare.com https://www.googletagmanager.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(!isDevelopment ? ['upgrade-insecure-requests'] : []),
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
    async headers() {
        return [{
            source: '/(.*)',
            headers: [
                { key: 'Content-Security-Policy', value: cspHeader },
                { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
                { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
            ],
        }, {
            source: '/',
            headers: [
                {
                    key: 'Link',
                    value: '</llms.txt>; rel="describedby", </api/markdown?path=%2F>; rel="alternate"; type="text/markdown"',
                },
            ],
        }, {
            source: '/works',
            headers: [
                {
                    key: 'Link',
                    value: '</llms.txt>; rel="describedby", </api/markdown?path=%2Fworks>; rel="alternate"; type="text/markdown"',
                },
            ],
        }];
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'media.licdn.com',
                pathname: '/**',
            },
        ],
    },
};

export default nextConfig;
