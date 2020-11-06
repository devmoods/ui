const path = require('path');

module.exports = {
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-actions', '@storybook/addon-links'],
  webpackFinal: async config => {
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

    return config;
  }
};
