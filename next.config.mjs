/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: { unoptimized: true },
  experimental: {
    // 题目里的图片来自 /public/uploads，无需优化管线
  },
};

export default nextConfig;
