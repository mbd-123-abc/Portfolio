/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["uncoined-subcruciform-zenobia.ngrok-free.dev"],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        port: '',
        pathname: `/images/${process.env.NEXT_PUBLIC_SANITY_PROJECT_ID}/${process.env.NEXT_PUBLIC_SANITY_DATASET}/**`,
      },
    ],
  },
};

export default nextConfig;
