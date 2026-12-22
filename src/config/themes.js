/**
 * Section 23 configurable rose colour themes.
 * Colours are interpolated smoothly inside the fragment shader without regenerating geometry.
 */
export const FLOWER_THEMES = [
  {
    id: 'romantic-pink',
    name: 'Romantic Pink',
    shadow: '#7D1748',
    deep: '#C92C68',
    primary: '#F05293',
    outer: '#FF83B5',
    highlight: '#FFC1DA',
    edge: '#FFD6E8',
  },
  {
    id: 'crimson-rose',
    name: 'Crimson Rose',
    shadow: '#54061B',
    deep: '#8E0D2B',
    primary: '#C6163E',
    outer: '#E6385C',
    highlight: '#FF6687',
    edge: '#FFA8BB',
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream',
    shadow: '#3E1C6B',
    deep: '#6D3EB5',
    primary: '#9865DE',
    outer: '#BE94F5',
    highlight: '#E0BDFF',
    edge: '#F2E3FF',
  },
  {
    id: 'golden-bloom',
    name: 'Golden Bloom',
    shadow: '#6E3F05',
    deep: '#B87212',
    primary: '#E9A633',
    outer: '#F7C868',
    highlight: '#FFE9A3',
    edge: '#FFF5CF',
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    shadow: '#0E245C',
    deep: '#244CB0',
    primary: '#447EEA',
    outer: '#7AA8FF',
    highlight: '#AFCBFF',
    edge: '#DCE9FF',
  },
  {
    id: 'pearl-white',
    name: 'Pearl White',
    shadow: '#5C525C',
    deep: '#A399A2',
    primary: '#E8E3E7',
    outer: '#F4F0F3',
    highlight: '#FFFFFF',
    edge: '#FFFFFF',
  },
  {
    id: 'peach-blossom',
    name: 'Peach Blossom',
    shadow: '#7D2C26',
    deep: '#C95A4B',
    primary: '#FF917E',
    outer: '#FFB4A1',
    highlight: '#FFD2BD',
    edge: '#FFE9DE',
  },
];

export function getThemeById(id) {
  return FLOWER_THEMES.find((t) => t.id === id) || FLOWER_THEMES[0];
}
