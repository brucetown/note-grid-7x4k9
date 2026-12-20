/* 《破阵：秦俑》V2：四大关卡、三大流派技能、新增杂兵与终极首领配置 */
(function (global) {
  'use strict';

  const ROUTE_META = {
    legion: { name: '兵家 · 军团人海', color: '#e0533c', badge: '军团' },
    general: { name: '武将 · 大将军衔', color: '#f0b941', badge: '将军' },
    mohist: { name: '墨家 · 机关秘术', color: '#38d9a9', badge: '机关' },
    duo: { name: '双系 · 合击虎符', color: '#ffdf6b', badge: '合击' }
  };

  const RANK_TITLES = [
    '轻装步卒',
    '锐士执戈',
    '公乘队率',
    '五百军吏',
    '中级军吏',
    '车骑大将'
  ];

  // 3大流派 × 3项核心技能（最高 5 级）
  const SKILLS = [
    // ===== 路线 1：兵家 · 军团人海 =====
    {
      id: 'legion_infantry',
      route: 'legion',
      name: '唤醒秦卒',
      icon: '卒',
      maxLevel: 5,
      dmgKey: 'legion_infantry',
      dmgLabel: '护卫步兵俑',
      shortDesc: (lv) =>
        lv === 1
          ? '召唤 2 名护卫步兵俑结阵刺敌；背后竖起秦军战旗；可收编残俑（上限16）'
          : `再增 2 名步兵俑，步卒攻伤提升，战旗更威严（LV.${lv}）`
    },
    {
      id: 'legion_crossbow',
      route: 'legion',
      name: '秦弩方阵',
      icon: '弩',
      maxLevel: 5,
      dmgKey: 'legion_crossbow',
      dmgLabel: '秦弩方阵',
      shortDesc: (lv) =>
        lv === 1
          ? '军团后排加入 2 名持弩俑，齐射穿透青铜弩箭'
          : `再增 2 名弩兵俑，箭矢伤害与穿透提升（LV.${lv}）`
    },
    {
      id: 'legion_banner',
      route: 'legion',
      name: '蒙恬·战阵虎符',
      icon: '阵',
      maxLevel: 5,
      dmgKey: 'legion_charge',
      dmgLabel: '锋矢冲锋',
      shortDesc: (lv) =>
        lv < 5
          ? `全体士兵攻速 +20%，阵型更稳健（LV.${lv}；LV.5 解锁锋矢冲锋）`
          : '满级质变【锋矢冲锋】！移动时全军排成箭头撞飞敌潮！'
    },

    // ===== 路线 2：武将 · 大将军军衔 =====
    {
      id: 'general_rank',
      route: 'general',
      name: '军阶晋升',
      icon: '将',
      maxLevel: 5,
      dmgKey: 'general_bash',
      dmgLabel: '巨躯冲撞',
      shortDesc: (lv) =>
        `体型暴涨+黄金肩甲鹖冠，生命 +35 并回血，撞退小怪（LV.${lv}）`
    },
    {
      id: 'general_halberd',
      route: 'general',
      name: '白起·巨戈横扫',
      icon: '戈',
      maxLevel: 5,
      dmgKey: 'halberd',
      dmgLabel: '青铜巨戈',
      shortDesc: (lv) =>
        lv < 5
          ? `手持巨戈升级、弧度扩大、伤害 +35%、击退更猛（LV.${lv}）`
          : '满级质变【360° 旋风巨戈】！清屏金色弧光横扫八方！'
    },
    {
      id: 'general_aura',
      route: 'general',
      name: '武安血煞',
      icon: '煞',
      maxLevel: 5,
      dmgKey: 'general_shock',
      dmgLabel: '震地冲击波',
      shortDesc: (lv) =>
        `暴击率 +12%；暴击或每击杀 10 敌释放金色震地冲击波（LV.${lv}）`
    },

    // ===== 路线 3：墨家 · 机关秘术 =====
    {
      id: 'mohist_turret',
      route: 'mohist',
      name: '墨家连弩塔',
      icon: '塔',
      maxLevel: 5,
      dmgKey: 'mohist_turret',
      dmgLabel: '墨家连弩塔',
      shortDesc: (lv) =>
        lv < 5
          ? `每 4s 在脚下组装旋转弩塔，背后生出青铜齿轮，上限 ${lv} 座`
          : '满级质变【雷霆矩阵】！弩塔上限 5 座，塔间拉出青铜导雷电链！'
    },
    {
      id: 'mohist_kite',
      route: 'mohist',
      name: '公输木鸢',
      icon: '鸢',
      maxLevel: 5,
      dmgKey: 'mohist_kite',
      dmgLabel: '公输木鸢爆弹',
      shortDesc: (lv) =>
        lv === 1
          ? '召唤 1 架绕场盘旋的机关飞鸟，定时向怪群投火油爆弹'
          : `增加至 ${lv} 架机关木鸢，爆破范围与伤害提升`
    },
    {
      id: 'mohist_mercury',
      route: 'mohist',
      name: '秦陵水银引',
      icon: '汞',
      maxLevel: 5,
      dmgKey: 'mohist_mercury',
      dmgLabel: '水银毒池',
      shortDesc: (lv) =>
        `身周周期泄漏幽蓝水银毒池，敌人减速 40% 并高频掉血（LV.${lv}）`
    },

    // ===== 双系 · 跨流派合击虎符（需前置双技能均 >= LV.1） =====
    {
      id: 'duo_venom_legion',
      route: 'duo',
      name: '合击·淬毒秦军',
      icon: '淬',
      maxLevel: 1,
      requires: ['legion_infantry', 'mohist_mercury'],
      dmgKey: 'duo_venom',
      dmgLabel: '淬毒秦军毒伤',
      shortDesc: () => '【兵家+墨家】所有秦卒武器淬染水银，攻击附加毒伤与 40% 减速！'
    },
    {
      id: 'duo_crit_crossbow',
      route: 'duo',
      name: '合击·爆裂秦弩',
      icon: '爆',
      maxLevel: 1,
      requires: ['legion_crossbow', 'general_aura'],
      dmgKey: 'duo_xbow_blast',
      dmgLabel: '爆裂秦弩AOE',
      shortDesc: () => '【兵家+武将】秦弩箭继承暴击率，暴击时炸开金色范围破片！'
    },
    {
      id: 'duo_ricochet_blade',
      route: 'duo',
      name: '合击·机关旋刃',
      icon: '刃',
      maxLevel: 1,
      requires: ['general_halberd', 'mohist_turret'],
      dmgKey: 'duo_blade',
      dmgLabel: '弹射机关刃',
      shortDesc: () => '【武将+墨家】每次挥戈自动甩出 2 道高速青铜旋刃在敌群间弹射！'
    }
  ];

  // 怪物模板（彻底避免使用亮金/青翠色，与发光掉落物强烈隔离）
  const ENEMIES = {
    beetle: {
      id: 'beetle',
      name: '墓穴尸蟞',
      shape: 'beetle',
      radius: 10,
      hp: 20,
      speed: 74,
      dmg: 8,
      xp: 5,
      color: '#7a2f4b',
      eyeColor: '#ff7b7b',
      knockResist: 0
    },
    guard: {
      id: 'guard',
      name: '失控重盾甲士',
      shape: 'hex',
      radius: 14,
      hp: 62,
      speed: 58,
      dmg: 14,
      xp: 10,
      color: '#4e3f39',
      eyeColor: '#ff9d5c',
      knockResist: 0.45
    },
    thrower: {
      id: 'thrower',
      name: '百戏掷刃俑',
      shape: 'thrower',
      radius: 13,
      hp: 56,
      speed: 62,
      dmg: 12,
      xp: 11,
      color: '#8a3529',
      eyeColor: '#ffd4a3',
      knockResist: 0.25,
      isRanged: true
    },
    crane: {
      id: 'crane',
      name: '青铜飞鹤兽',
      shape: 'crane',
      radius: 13,
      hp: 48,
      speed: 108,
      dmg: 13,
      xp: 11,
      color: '#3c4c63',
      eyeColor: '#98d6ff',
      knockResist: 0.15
    },
    alchemist: {
      id: 'alchemist',
      name: '炼丹方士',
      shape: 'alchemist',
      radius: 15,
      hp: 96,
      speed: 48,
      dmg: 15,
      xp: 14,
      color: '#513163',
      eyeColor: '#d9a4ff',
      knockResist: 0.55,
      isRanged: true
    },
    elite: {
      id: 'elite',
      name: '百戏大力士俑',
      shape: 'pentagon',
      radius: 26,
      hp: 480,
      speed: 62,
      dmg: 22,
      xp: 48,
      color: '#9c2d5c',
      eyeColor: '#ffeb99',
      knockResist: 0.85,
      isElite: true
    },
    // ===== 四大关卡首领 =====
    boss_chariot: {
      id: 'boss_chariot',
      name: '秦陵铜车马',
      shape: 'chariot',
      radius: 38,
      hp: 2200,
      speed: 68,
      dmg: 26,
      xp: 120,
      color: '#b87f24',
      eyeColor: '#fff3bf',
      knockResist: 0.96,
      isBoss: true
    },
    boss_titan: {
      id: 'boss_titan',
      name: '扛鼎霸王力士俑',
      shape: 'titan',
      radius: 42,
      hp: 3400,
      speed: 74,
      dmg: 30,
      xp: 160,
      color: '#9b3528',
      eyeColor: '#ffd43b',
      knockResist: 0.98,
      isBoss: true
    },
    boss_bird: {
      id: 'boss_bird',
      name: '护陵机关玄鸟',
      shape: 'bird',
      radius: 40,
      hp: 4400,
      speed: 88,
      dmg: 28,
      xp: 200,
      color: '#2e5778',
      eyeColor: '#74c0fc',
      knockResist: 0.97,
      isBoss: true
    },
    boss_colossus: {
      id: 'boss_colossus',
      name: '镇陵十二金人·玄甲巨神',
      shape: 'colossus',
      radius: 48,
      hp: 6200,
      speed: 64,
      dmg: 34,
      xp: 300,
      color: '#3f3224',
      eyeColor: '#ff5c4d',
      knockResist: 0.99,
      isBoss: true
    },
    colossus_guard: {
      id: 'colossus_guard',
      name: '金甲盾卫',
      shape: 'hex',
      radius: 17,
      hp: 260,
      speed: 86,
      dmg: 18,
      xp: 16,
      color: '#9c7826',
      eyeColor: '#fff3bf',
      knockResist: 0.85
    }
  };

  // 四大关卡配置（每关 90~100 秒高密度爽快节奏）
  const STAGES = [
    {
      id: 1,
      name: '外藏兵俑坑',
      shortName: '第一关',
      subtitle: '秦砖地宫 · 铜车马',
      bossId: 'boss_chariot',
      bossTime: 90,
      eliteTime: 45,
      freeUpgrades: 0,
      hazard: 'none',
      theme: {
        bg: '#15120e',
        line: 'rgba(138, 108, 72, 0.16)',
        accent: 'rgba(107, 83, 50, 0.18)',
        vig: 'rgba(6,4,2,0.58)',
        badgeColor: '#e0a958'
      },
      waves: [
        { start: 0, end: 32, interval: 0.65, pool: { beetle: 1 }, hpScale: 1.0, phase: '俑坑初启' },
        { start: 32, end: 64, interval: 0.44, pool: { beetle: 0.68, guard: 0.32 }, hpScale: 1.24, phase: '甲士苏醒' },
        { start: 64, end: 90, interval: 0.30, pool: { beetle: 0.56, guard: 0.44 }, hpScale: 1.48, phase: '尸潮围阵' }
      ]
    },
    {
      id: 2,
      name: '百戏机关道',
      shortName: '第二关',
      subtitle: '暗弩陷阱 · 霸王力士',
      bossId: 'boss_titan',
      bossTime: 95,
      eliteTime: 48,
      freeUpgrades: 2,
      hazard: 'crossbow_traps',
      theme: {
        bg: '#18100f',
        line: 'rgba(168, 74, 58, 0.18)',
        accent: 'rgba(140, 48, 38, 0.2)',
        vig: 'rgba(14,4,4,0.62)',
        badgeColor: '#ff7b61'
      },
      waves: [
        { start: 0, end: 34, interval: 0.58, pool: { beetle: 0.58, thrower: 0.24, guard: 0.18 }, hpScale: 1.35, phase: '暗道机括' },
        { start: 34, end: 68, interval: 0.40, pool: { beetle: 0.40, guard: 0.32, thrower: 0.28 }, hpScale: 1.62, phase: '百戏袭阵' },
        { start: 68, end: 95, interval: 0.28, pool: { guard: 0.42, thrower: 0.34, beetle: 0.24 }, hpScale: 1.92, phase: '狂刀火网' }
      ]
    },
    {
      id: 3,
      name: '水银江河殿',
      shortName: '第三关',
      subtitle: '水银暗河 · 机关玄鸟',
      bossId: 'boss_bird',
      bossTime: 95,
      eliteTime: 48,
      freeUpgrades: 4,
      hazard: 'mercury_river',
      theme: {
        bg: '#0d141b',
        line: 'rgba(72, 136, 184, 0.18)',
        accent: 'rgba(42, 96, 140, 0.22)',
        vig: 'rgba(3,8,14,0.64)',
        badgeColor: '#74c0fc'
      },
      waves: [
        { start: 0, end: 34, interval: 0.52, pool: { crane: 0.38, guard: 0.34, alchemist: 0.28 }, hpScale: 1.75, phase: '玄鸟惊渡' },
        { start: 34, end: 68, interval: 0.36, pool: { crane: 0.36, alchemist: 0.32, guard: 0.32 }, hpScale: 2.05, phase: '丹火缭绕' },
        { start: 68, end: 95, interval: 0.26, pool: { crane: 0.38, alchemist: 0.32, thrower: 0.15, guard: 0.15 }, hpScale: 2.38, phase: '汞浪翻涌' }
      ]
    },
    {
      id: 4,
      name: '咸阳皇陵祭坛',
      shortName: '第四关',
      subtitle: '帝王祭坛 · 十二金人',
      bossId: 'boss_colossus',
      bossTime: 65,
      eliteTime: 32,
      freeUpgrades: 6,
      hazard: 'imperial_altar',
      theme: {
        bg: '#14110b',
        line: 'rgba(240, 185, 65, 0.16)',
        accent: 'rgba(184, 132, 34, 0.16)',
        vig: 'rgba(8,6,2,0.64)',
        badgeColor: '#ffdf6b'
      },
      waves: [
        { start: 0, end: 34, interval: 0.42, pool: { guard: 0.35, thrower: 0.25, crane: 0.22, alchemist: 0.18 }, hpScale: 2.15, phase: '禁卫列阵' },
        { start: 34, end: 65, interval: 0.28, pool: { guard: 0.30, thrower: 0.24, crane: 0.24, alchemist: 0.22 }, hpScale: 2.55, phase: '天子震怒' }
      ]
    }
  ];

  const GAME_CONSTANTS = {
    WIDTH: 450,
    HEIGHT: 800,
    ARENA_HALF_W: 460,
    ARENA_HALF_H: 690,
    MAX_ENEMIES: 120,
    MAX_LEGION: 16,
    INITIAL_RELICS: 5
  };

  global.QIN_DATA = {
    ROUTE_META,
    RANK_TITLES,
    SKILLS,
    ENEMIES,
    STAGES,
    GAME_CONSTANTS
  };
})(window);
