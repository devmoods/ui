module.exports = {
  presets: [
    '@babel/preset-env',
    '@babel/preset-typescript',
    '@babel/preset-react'
  ],
  plugins: [
    ['@babel/proposal-class-properties', { loose: true }],
    '@babel/proposal-object-rest-spread'
  ]
};
