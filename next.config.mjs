/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  webpack: (config, { dev, isServer }) => {
      if (!dev && !isServer) {
          config.optimization.minimize = true
      }
      config.module.rules.push({
        test: /\.md$/,
        use: 'raw-loader',
      })
      return config
  }
};

export default nextConfig;
