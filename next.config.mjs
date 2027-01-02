/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [{ source: "/my-rules", destination: "/trading-rules", permanent: true }];
  },
  async rewrites() {
    // fallback: App Router handlers such as /api/backend/news/* run first.
    // Unmatched /api/backend/* paths still proxy to Cloud Run.
    return {
      fallback: [
        {
          source: '/api/backend/:path*',
          destination:
            `${(process.env.BACKEND_URL || 'https://stock-dashboard-backend-634072894074.us-west4.run.app').replace(/\/$/, '')}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
