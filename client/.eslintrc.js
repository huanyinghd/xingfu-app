module.exports = {
  extends: ['expo'],
  rules: {
    // 允许emoji在这个创意应用中使用
    'forbidEmoji/no-emoji': 'off',
    // 允许空函数（用于回调等场景）
    '@typescript-eslint/no-empty-function': 'warn',
    // 允许effect中调用setState（这是必要的模式）
    'react-hooks/set-state-in-effect': 'warn',
  },
};
