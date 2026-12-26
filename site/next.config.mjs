/** @type {import('next').NextConfig} */
const nextConfig = {
  // Several people build in this folder at once: NEXT_DIST_DIR=.next-a keeps their output apart.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
