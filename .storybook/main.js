const path = require('path');
const postcssPresetEnv = require('postcss-preset-env');

module.exports = {
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-actions', '@storybook/addon-links'],
  webpackFinal: async config => {
    config.module.rules.push({
      test: /\.(ts|tsx)$/,
      loader: require.resolve('babel-loader')
    });

    // Remove default CSS loader
    // TODO: Make it a bit more resitant
    // to index changes.
    config.module.rules.splice(2, 1);

    config.module.rules.push({
      test: /\.module\.css$/,
      include: path.resolve(__dirname, '../src'),
      use: [
        require.resolve('style-loader'),
        {
          loader: require.resolve('css-loader'),
          options: {
            modules: true,
            importLoaders: 1
          }
        },
        require.resolve('postcss-loader')
      ]
    });

    config.module.rules.push({
      test: /\.module\.scss$/,
      include: path.resolve(__dirname, '../src'),
      use: [
        require.resolve('style-loader'),
        {
          loader: require.resolve('css-loader'),
          options: {
            modules: true,
            importLoaders: 1
          }
        },
        require.resolve('postcss-loader'),
        require.resolve('sass-loader')
      ]
    });

    config.resolve.extensions.push('.ts', '.tsx');
    return config;
  }
};
