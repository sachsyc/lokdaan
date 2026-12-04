import { Menu } from './types';

// Starting menu. Replace with the shop's own menu; it can also be edited in the app (菜單 tab).
export const seedMenu: Menu = {
  currency: '£',
  groups: [
    { id: 'temp', name: '冷熱', min: 1, max: 1, choices: [
      { id: 'hot', name: '熱', price: 0 },
      { id: 'cold', name: '凍', price: 50 },
    ] },
    { id: 'sweet', name: '甜度', min: 0, max: 1, choices: [
      { id: 'less', name: '少甜', price: 0 },
      { id: 'none', name: '走甜', price: 0 },
      { id: 'more', name: '多甜', price: 0 },
    ] },
    { id: 'ice', name: '冰', min: 0, max: 1, choices: [
      { id: 'less-ice', name: '少冰', price: 0 },
      { id: 'no-ice', name: '走冰', price: 0 },
    ] },
    { id: 'drink-set', name: '跟餐飲品', min: 1, max: 1, choices: [
      { id: 'mt', name: '奶茶', price: 0 },
      { id: 'lt', name: '檸茶', price: 0 },
      { id: 'cf', name: '咖啡', price: 0 },
      { id: 'cold-drink', name: '凍飲', price: 50 },
    ] },
    { id: 'rice-extra', name: '加配', min: 0, max: 3, choices: [
      { id: 'egg', name: '加蛋', price: 100 },
      { id: 'more-rice', name: '加飯', price: 80 },
      { id: 'veg', name: '加菜', price: 150 },
    ] },
  ],
  categories: [
    { id: 'drinks', name: '飲品', items: [
      { id: 'milk-tea', name: '港式奶茶', price: 350, groupIds: ['temp', 'sweet', 'ice'] },
      { id: 'lemon-tea', name: '檸檬茶', price: 380, groupIds: ['temp', 'sweet', 'ice'] },
      { id: 'yuenyeung', name: '鴛鴦', price: 380, groupIds: ['temp', 'sweet', 'ice'] },
      { id: 'coffee', name: '咖啡', price: 320, groupIds: ['temp', 'sweet', 'ice'] },
    ] },
    { id: 'rice', name: '飯類', items: [
      { id: 'pork-chop-rice', name: '焗豬扒飯', price: 1280, groupIds: ['drink-set', 'rice-extra'] },
      { id: 'char-siu-rice', name: '叉燒飯', price: 1080, groupIds: ['drink-set', 'rice-extra'] },
    ] },
    { id: 'noodles', name: '粉麵', items: [
      { id: 'wonton-noodle', name: '雲吞麵', price: 950, groupIds: [] },
      { id: 'beef-ho-fun', name: '乾炒牛河', price: 1180, groupIds: ['drink-set'] },
    ] },
    { id: 'snacks', name: '小食', items: [
      { id: 'pineapple-bun', name: '菠蘿油', price: 380, groupIds: [] },
      { id: 'egg-tart', name: '蛋撻', price: 250, groupIds: [] },
      { id: 'french-toast', name: '西多士', price: 650, groupIds: [] },
    ] },
  ],
};
