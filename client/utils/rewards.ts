// 奖励系统 - 冷知识和肯定句

export interface Reward {
  id: string;
  type: 'fact' | 'affirmation';
  content: string;
  emoji: string;
}

// 冷知识库
const FACTS: Reward[] = [
  { id: '1', type: 'fact', content: '章鱼有三颗心脏，两颗负责给鳃供血，一颗负责给全身供血。', emoji: '🐙' },
  { id: '2', type: 'fact', content: '蜜蜂可以感知花朵周围的电场，以此来寻找花蜜。', emoji: '🐝' },
  { id: '3', type: 'fact', content: '人的大脑在做梦时无法学习新的东西，但可以巩固记忆。', emoji: '🧠' },
  { id: '4', type: 'fact', content: '水獭睡觉时会手牵手，防止被水流冲散。', emoji: '🦦' },
  { id: '5', type: 'fact', content: '太阳光到达地球需要大约8分20秒。', emoji: '☀️' },
  { id: '6', type: 'fact', content: '蜗牛可以睡上三年，它们的新陈代谢非常缓慢。', emoji: '🐌' },
  { id: '7', type: 'fact', content: '银河系中大约有1000亿到4000亿颗恒星。', emoji: '🌌' },
  { id: '8', type: 'fact', content: '猫头鹰是唯一能分辨蓝色的鸟类。', emoji: '🦉' },
  { id: '9', type: 'fact', content: '大脑消耗的能量占全身的20%，即使在休息时也是如此。', emoji: '💡' },
  { id: '10', type: 'fact', content: '土星可以浮在水上，因为它的密度比水低。', emoji: '🪐' },
  { id: '11', type: 'fact', content: '葡萄在微波炉里会像火花一样爆炸，因为葡萄内部会积累能量。', emoji: '🍇' },
  { id: '12', type: 'fact', content: '海马的雄性负责怀孕和分娩，这在动物界非常罕见。', emoji: '🦭' },
  { id: '13', type: 'fact', content: '冥王星表面的心形冰原被称为"旅行者的心"。', emoji: '💜' },
  { id: '14', type: 'fact', content: '番茄原产于南美洲，最初被欧洲人视为有毒的。', emoji: '🍅' },
  { id: '15', type: 'fact', content: '每个人的指纹都是独一无二的，即使是同卵双胞胎也不一样。', emoji: '👆' },
  { id: '16', type: 'fact', content: '月亮正在以每年约3.8厘米的速度远离地球。', emoji: '🌙' },
  { id: '17', type: 'fact', content: '香蕉是浆果，而草莓不是。', emoji: '🍌' },
  { id: '18', type: 'fact', content: '人类的 DNA 与香蕉有约60%的相似度。', emoji: '🍌' },
  { id: '19', type: 'fact', content: '金星上的一天比一年还要长。', emoji: '🌟' },
  { id: '20', type: 'fact', content: '眼泪的成分因情绪类型而异，难过的眼泪含有更多蛋白质。', emoji: '💧' },
  { id: '21', type: 'fact', content: '火星的日落是蓝色的，与地球相反。', emoji: '🔴' },
  { id: '22', type: 'fact', content: '世界上最古老的种子在2000多年后成功发芽。', emoji: '🌱' },
  { id: '23', type: 'fact', content: '灯塔水母可以永生不死，它在繁殖后会回到幼年阶段。', emoji: '🪼' },
  { id: '24', type: 'fact', content: '地球上的树木每年产生约1.5亿吨氧气。', emoji: '🌳' },
  { id: '25', type: 'fact', content: '蓝鲸的心脏比一辆小汽车还大。', emoji: '🐋' },
  { id: '26', type: 'fact', content: '火星上的奥林匹斯山是太阳系最高的山。', emoji: '🏔️' },
  { id: '27', type: 'fact', content: '舌头是人体唯一一块只靠骨骼支撑的肌肉。', emoji: '👅' },
  { id: '28', type: 'fact', content: '银河系的中心有一个超大质量黑洞。', emoji: '🕳️' },
  { id: '29', type: 'fact', content: '世界上最深的海沟是马里亚纳海沟，深达11034米。', emoji: '🌊' },
  { id: '30', type: 'fact', content: '宇航员在太空中会长高约5厘米，因为没有重力压缩脊椎。', emoji: '🚀' },
];

// 肯定句库
const AFFIRMATIONS: Reward[] = [
  { id: 'a1', type: 'affirmation', content: '你比昨天更接近想要的自己。', emoji: '✨' },
  { id: 'a2', type: 'affirmation', content: '每一个灵感都值得被记录，你正在这样做。', emoji: '💫' },
  { id: 'a3', type: 'affirmation', content: '你的想法独一无二，这个世界需要它们。', emoji: '🌟' },
  { id: 'a4', type: 'affirmation', content: '今天的小进步，累积成明天的大改变。', emoji: '📈' },
  { id: 'a5', type: 'affirmation', content: '你比自己想象的更有创造力。', emoji: '🎨' },
  { id: 'a6', type: 'affirmation', content: '每一个不曾起舞的日子都是对生命的辜负。', emoji: '💃' },
  { id: 'a7', type: 'affirmation', content: '你已经走了很远，别忘了给自己鼓掌。', emoji: '👏' },
  { id: 'a8', type: 'affirmation', content: '灵感总是青睐有准备的头脑，你就是。', emoji: '🧠' },
  { id: 'a9', type: 'affirmation', content: '今天记录下的每一个想法，都可能改变明天。', emoji: '🌈' },
  { id: 'a10', type: 'affirmation', content: '坚持是一种力量，你正在拥有它。', emoji: '💪' },
  { id: 'a11', type: 'affirmation', content: '你的时间很宝贵，你值得在这里度过。', emoji: '⏰' },
  { id: 'a12', type: 'affirmation', content: '完成比完美更重要，你已经在路上。', emoji: '🛤️' },
  { id: 'a13', type: 'affirmation', content: '这个世界因为你的思考而多了一份可能。', emoji: '🌍' },
  { id: 'a14', type: 'affirmation', content: '你的直觉很棒，相信它。', emoji: '🎯' },
  { id: 'a15', type: 'affirmation', content: '每一步都在书写属于你的故事。', emoji: '📖' },
  { id: 'a16', type: 'affirmation', content: '今日份的灵感已送达，请查收。', emoji: '📬' },
  { id: 'a17', type: 'affirmation', content: '你的坚持本身就是一种成功。', emoji: '🏆' },
  { id: 'a18', type: 'affirmation', content: '不要怀疑，你正在创造奇迹。', emoji: '🌠' },
  { id: 'a19', type: 'affirmation', content: '最好的时间是开始，其次是现在。', emoji: '⏳' },
  { id: 'a20', type: 'affirmation', content: '你的努力终将发光，照亮自己也温暖他人。', emoji: '💡' },
  { id: 'a21', type: 'affirmation', content: '今天是属于你的日子，去拥抱它。', emoji: '🌤️' },
  { id: 'a22', type: 'affirmation', content: '你比自己以为的更强大。', emoji: '🦾' },
  { id: 'a23', type: 'affirmation', content: '每一个创意都值得被认真对待，你就是证明。', emoji: '💎' },
  { id: 'a24', type: 'affirmation', content: '今天的你比昨天更懂得如何爱自己。', emoji: '❤️' },
  { id: 'a25', type: 'affirmation', content: '你的星空因每一个记录而更加璀璨。', emoji: '⭐' },
  { id: 'a26', type: 'affirmation', content: '别让任何人熄灭你的光芒。', emoji: '🔥' },
  { id: 'a27', type: 'affirmation', content: '你正在成为自己想成为的人。', emoji: '🦋' },
  { id: 'a28', type: 'affirmation', content: '感谢你选择在这里与自己相遇。', emoji: '🤝' },
  { id: 'a29', type: 'affirmation', content: '生活不在别处，就在此刻你的笔下。', emoji: '✍️' },
  { id: 'a30', type: 'affirmation', content: '你是自己人生的主角，值得最好的故事。', emoji: '🎬' },
];

// 随机获取一个奖励
export const getRandomReward = (): Reward => {
  // 50%概率冷知识，50%概率肯定句
  const isFact = Math.random() < 0.5;
  const pool = isFact ? FACTS : AFFIRMATIONS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
};

// 获取随机冷知识
export const getRandomFact = (): Reward => {
  const index = Math.floor(Math.random() * FACTS.length);
  return FACTS[index];
};

// 获取随机肯定句
export const getRandomAffirmation = (): Reward => {
  const index = Math.floor(Math.random() * AFFIRMATIONS.length);
  return AFFIRMATIONS[index];
};

// 根据类型获取奖励
export const getRewardByType = (type: 'fact' | 'affirmation'): Reward => {
  const pool = type === 'fact' ? FACTS : AFFIRMATIONS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
};

// 获取奖励列表（用于展示）
export const getAllRewards = (): Reward[] => {
  return [...FACTS, ...AFFIRMATIONS];
};

// 每日一言（根据时间变化）
export const getDailyQuote = (): Reward => {
  const today = new Date();
  const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000);
  const index = dayOfYear % (FACTS.length + AFFIRMATIONS.length);
  
  if (index < FACTS.length) {
    return FACTS[index];
  } else {
    return AFFIRMATIONS[index - FACTS.length];
  }
};

// 连续完成任务后的奖励池
export const getMilestoneRewards = (streak: number): Reward | null => {
  const milestoneReward = Math.floor(streak / 7) * 7; // 每7天里程碑
  
  if (milestoneReward === 0) return null;
  
  // 里程碑奖励通常是特别励志的肯定句
  const milestoneAffirmations: Reward[] = [
    { id: 'm1', type: 'affirmation', content: `${milestoneReward}天的坚持！你已经成为自己的英雄。`, emoji: '🦸' },
    { id: 'm2', type: 'affirmation', content: `连续${milestoneReward}天的努力，星光为你加冕。`, emoji: '👑' },
    { id: 'm3', type: 'affirmation', content: `${milestoneReward}天！你的光芒已经照亮了整个星空。`, emoji: '✨' },
    { id: 'm4', type: 'affirmation', content: `坚持${milestoneReward}天，你正在创造传奇。`, emoji: '🌟' },
  ];
  
  const index = Math.floor(Math.random() * milestoneAffirmations.length);
  return milestoneAffirmations[index];
};
