/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameId, GameMetadata } from './types';

export const GAMES_METADATA: Record<GameId, GameMetadata> = {
  [GameId.SCHULTE]: {
    id: GameId.SCHULTE,
    title: '舒尔特方格 (Schulte Grid)',
    subtitle: '视觉专注力与搜索视野训练',
    description: '通过随机排布的数字，以最快速度按顺序寻找到所有数字。这是国际公认最简单、最有效的注意力训练法。',
    category: 'focus',
    categoryLabel: '专注力',
    iconName: 'Grid3X3',
    scientificBasis: '培养注意力集中、分配与控制能力；拓展周边视野（余光视角）；提高视觉扫视和快速信息检索速度。',
    instructions: [
      '眼睛尽量注视方格的中心，不要仅仅盯着单个方块。',
      '用余光（周边视觉）去搜寻下一个数字。',
      '按从 1 到最大数字（如 25）的升序，依次点击屏幕上的数字。',
      '尽量保持呼吸平稳，心无旁骛，用最快速度点完！'
    ]
  },
  [GameId.STROOP]: {
    id: GameId.STROOP,
    title: '文字颜色挑战 (Stroop Challenge)',
    subtitle: '抗干扰与意志抑制控制训练',
    description: '文字代表一种颜色，但字体显示为另一种颜色。迅速辨别出字体实际的“物理颜色”，抗拒文字字义的强干扰。',
    category: 'control',
    categoryLabel: '认知控制',
    iconName: 'Sparkles',
    scientificBasis: '基于著名的斯特鲁普效应（Stroop Effect）。训练大脑前额叶皮层对优势反应（阅读字义）的抑制能力，提高工作记忆和抗分心干扰能力。',
    instructions: [
      '屏幕中央会显示一个有颜色的汉字（例如：显示蓝色字体的“红”字）。',
      '你需要忽略这个字的意思（“红”），只看它的【字体颜色】（蓝色）。',
      '在底部的颜色选项中，快速点击与【字体颜色】匹配的按钮。',
      '在限定的倒计时内，争取获得最高得分，连续答对有加分！'
    ]
  },
  [GameId.SPATIAL]: {
    id: GameId.SPATIAL,
    title: '空间记忆网格 (Spatial Memory)',
    subtitle: '工作记忆与空间感知训练',
    description: '短暂记住网格中亮起的方块位置，在它们熄灭后，凭记忆将它们一一重新点亮，挑战大脑的瞬间存储极限。',
    category: 'memory',
    categoryLabel: '瞬间记忆',
    iconName: 'Brain',
    scientificBasis: '基于科西块敲击实验（Corsi Block-Tapping Task），专门锻炼大脑的视觉-空间工作记忆（Visual-Spatial Working Memory）和短期记忆容量。',
    instructions: [
      '开始关卡后，网格中会有数个随机方块亮起（变为蓝色或紫色）。',
      '请仔细凝视并记住这些亮起方块的位置。',
      '亮起结束后方块会复原，请凭记忆点击刚才亮起的方块。',
      '回答正确会晋级到更难的关卡（网格更大或需要记忆的方块更多），答错则扣除生命值。'
    ]
  },
  [GameId.REACTION]: {
    id: GameId.REACTION,
    title: '快速反应力 (Reflex Challenge)',
    subtitle: '毫秒级瞬时反应与认知抑制控制',
    description: '屏幕上出现【绿色闪电】时以极速点击，出现【红色警告】时绝对不要触碰。这是训练大脑主动刹车与抉择速度的经典范式。',
    category: 'control',
    categoryLabel: '认知控制',
    iconName: 'Zap',
    scientificBasis: '基于认知心理学经典的 Go/No-Go 实验范式，专门评估并训练大脑的执行功能与反应抑制力（Response Inhibition）。有助于强化前额叶皮层的“紧急制动”控制，提高瞬时注意力高度聚焦。',
    instructions: [
      '点击“开始挑战”后，屏幕将进入“预备”状态。请保持全神贯注。',
      '当中央呈现【绿色闪电】（GO 信号）时，请在【最短时间内】点击屏幕任意位置或点击中央靶标。',
      '反应速度将精确到毫秒。反应越快，奖励分值越高！',
      '若呈现的是【红色警示】（NO-GO 信号），请千万【保持克制，绝对不要点击】。',
      '在信号亮起前提前点击（抢跑）或在红色警示时点击（误触）均算作失误，总共进行 10 次随机测试。'
    ]
  },
};
