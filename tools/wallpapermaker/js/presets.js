/**
 * Presets & Random Wallpaper Generator for Wallpaper Maker
 */

export const RESOLUTION_PRESETS = [
  // PC
  { id: 'pc_fhd', name: 'Full HD (1080p)', width: 1920, height: 1080, category: 'pc' },
  { id: 'pc_wqhd', name: 'WQHD (1440p)', width: 2560, height: 1440, category: 'pc' },
  { id: 'pc_4k', name: '4K UHD (2160p)', width: 3840, height: 2160, category: 'pc' },
  { id: 'pc_5k', name: '5K Retina', width: 5120, height: 2880, category: 'pc' },
  { id: 'pc_hd', name: 'HD (720p)', width: 1280, height: 720, category: 'pc' },
  { id: 'pc_uw_1440', name: 'UltraWide (3440×1440)', width: 3440, height: 1440, category: 'pc' },
  { id: 'pc_uw_1080', name: 'UltraWide (2560×1080)', width: 2560, height: 1080, category: 'pc' },
  // Mobile
  { id: 'sp_1080_1920', name: 'スマホ 16:9 (1080×1920)', width: 1080, height: 1920, category: 'mobile' },
  { id: 'sp_1080_2340', name: 'スマホ FHD+ (1080×2340)', width: 1080, height: 2340, category: 'mobile' },
  { id: 'sp_1080_2400', name: 'スマホ 20:9 (1080×2400)', width: 1080, height: 2400, category: 'mobile' },
  { id: 'sp_1170_2532', name: 'iPhone 12/13/14 (1170×2532)', width: 1170, height: 2532, category: 'mobile' },
  { id: 'sp_1290_2796', name: 'iPhone Pro Max (1290×2796)', width: 1290, height: 2796, category: 'mobile' },
  { id: 'sp_1440_3200', name: 'Android WQHD+ (1440×3200)', width: 1440, height: 3200, category: 'mobile' },
  // Common Ratios
  { id: 'ratio_square', name: '正方形 1:1 (2048×2048)', width: 2048, height: 2048, category: 'other' },
  { id: 'ratio_16_9', name: '標準 16:9 (1920×1080)', width: 1920, height: 1080, category: 'other' },
  { id: 'ratio_9_16', name: '縦長 9:16 (1080×1920)', width: 1080, height: 1920, category: 'other' },
  { id: 'ratio_4_3', name: 'タブレット 4:3 (2048×1536)', width: 2048, height: 1536, category: 'other' },
  { id: 'ratio_3_2', name: '3:2 (2160×1440)', width: 2160, height: 1440, category: 'other' },
  { id: 'ratio_21_9', name: '映画比率 21:9 (2560×1080)', width: 2560, height: 1080, category: 'other' }
];

export const TEMPLATES = [
  {
    id: 'minimal_dark',
    name: 'ミニマリズム・ダーク',
    category: 'minimal',
    setup: (w, h) => ({
      background: {
        type: 'gradient',
        subType: 'linear',
        angle: 135,
        stops: [{ color: '#090d16', pos: 0 }, { color: '#1a2238', pos: 1 }]
      },
      layers: [
        {
          id: 'shape_1',
          name: 'アクセントリング',
          type: 'shape',
          shapeType: 'circle',
          x: w * 0.5,
          y: h * 0.5,
          width: Math.min(w, h) * 0.45,
          height: Math.min(w, h) * 0.45,
          fill: 'transparent',
          stroke: 'rgba(56, 189, 248, 0.4)',
          strokeWidth: 4,
          opacity: 1,
          rotation: 0
        },
        {
          id: 'text_1',
          name: 'シンプルテキスト',
          type: 'text',
          text: 'STAY FOCUSED',
          x: w * 0.5,
          y: h * 0.5,
          fontSize: Math.round(Math.min(w, h) * 0.05),
          fontFamily: 'sans-serif',
          fontWeight: 'bold',
          color: '#ffffff',
          letterSpacing: 8,
          align: 'center',
          opacity: 0.9,
          rotation: 0
        }
      ]
    })
  },
  {
    id: 'cyberpunk_neon',
    name: 'サイバーパンク・ネオン',
    category: 'neon',
    setup: (w, h) => ({
      background: {
        type: 'pattern',
        patternType: 'grid',
        baseColor: '#0a0a14',
        patternColor: 'rgba(0, 240, 255, 0.15)',
        size: 40,
        opacity: 0.8
      },
      layers: [
        {
          id: 'neon_glow',
          name: 'ネオン円弧',
          type: 'shape',
          shapeType: 'circle',
          x: w * 0.5,
          y: h * 0.48,
          width: Math.min(w, h) * 0.5,
          height: Math.min(w, h) * 0.5,
          fill: 'transparent',
          stroke: '#ff007f',
          strokeWidth: 12,
          shadowColor: '#ff007f',
          shadowBlur: 30,
          opacity: 0.9,
          rotation: 0
        },
        {
          id: 'neon_text',
          name: 'サイバータイトル',
          type: 'text',
          text: 'N E O N  C I T Y',
          x: w * 0.5,
          y: h * 0.5,
          fontSize: Math.round(Math.min(w, h) * 0.06),
          fontFamily: 'sans-serif',
          fontWeight: 'bold',
          color: '#00f0ff',
          shadowColor: '#00f0ff',
          shadowBlur: 20,
          letterSpacing: 10,
          align: 'center',
          opacity: 1,
          rotation: 0
        }
      ]
    })
  },
  {
    id: 'aurora_sky',
    name: 'オーロラ・スカイ',
    category: 'nature',
    setup: (w, h) => ({
      background: {
        type: 'gradient',
        subType: 'radial',
        stops: [{ color: '#00f2fe', pos: 0 }, { color: '#4facfe', pos: 0.5 }, { color: '#000c24', pos: 1 }]
      },
      layers: [
        {
          id: 'star_pattern',
          name: '星々',
          type: 'shape',
          shapeType: 'star',
          x: w * 0.3,
          y: h * 0.25,
          width: Math.min(w, h) * 0.08,
          height: Math.min(w, h) * 0.08,
          fill: '#ffffff',
          stroke: 'transparent',
          strokeWidth: 0,
          opacity: 0.85,
          rotation: 15
        },
        {
          id: 'star_2',
          name: '星々2',
          type: 'shape',
          shapeType: 'star',
          x: w * 0.75,
          y: h * 0.35,
          width: Math.min(w, h) * 0.05,
          height: Math.min(w, h) * 0.05,
          fill: '#ffffff',
          stroke: 'transparent',
          strokeWidth: 0,
          opacity: 0.7,
          rotation: 30
        }
      ]
    })
  },
  {
    id: 'sunset_calm',
    name: 'サンセット・グラデーション',
    category: 'gradient',
    setup: (w, h) => ({
      background: {
        type: 'gradient',
        subType: 'linear',
        angle: 180,
        stops: [
          { color: '#2b1055', pos: 0 },
          { color: '#75225b', pos: 0.35 },
          { color: '#b93e50', pos: 0.65 },
          { color: '#f97e3a', pos: 1 }
        ]
      },
      layers: [
        {
          id: 'sun',
          name: '夕陽',
          type: 'shape',
          shapeType: 'circle',
          x: w * 0.5,
          y: h * 0.65,
          width: Math.min(w, h) * 0.3,
          height: Math.min(w, h) * 0.3,
          fill: '#fde047',
          stroke: 'transparent',
          strokeWidth: 0,
          opacity: 0.9,
          shadowColor: '#f97e3a',
          shadowBlur: 40,
          rotation: 0
        }
      ]
    })
  },
  {
    id: 'zen_japanese',
    name: '和風・禅ミニマル',
    category: 'culture',
    setup: (w, h) => ({
      background: {
        type: 'solid',
        color: '#1a1917'
      },
      layers: [
        {
          id: 'red_circle',
          name: '日の丸・朱印',
          type: 'shape',
          shapeType: 'circle',
          x: w * 0.5,
          y: h * 0.45,
          width: Math.min(w, h) * 0.4,
          height: Math.min(w, h) * 0.4,
          fill: '#b91c1c',
          stroke: 'transparent',
          strokeWidth: 0,
          opacity: 0.88,
          rotation: 0
        },
        {
          id: 'kanji_text',
          name: '漢字テキスト',
          type: 'text',
          text: '静 寂',
          x: w * 0.5,
          y: h * 0.47,
          fontSize: Math.round(Math.min(w, h) * 0.12),
          fontFamily: 'serif',
          fontWeight: 'normal',
          color: '#ffffff',
          letterSpacing: 16,
          align: 'center',
          opacity: 0.95,
          rotation: 0
        }
      ]
    })
  }
];

export class RandomGenerator {
  // Deterministic PRNG with seed
  static xorshift32(seed) {
    let s = (seed === undefined || seed === 0) ? Math.floor(Math.random() * 2147483647) : seed;
    return () => {
      s ^= s << 13;
      s ^= s >> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }

  static generate(width, height, options = {}) {
    const seed = options.seed || Math.floor(Math.random() * 1000000);
    const rng = this.xorshift32(seed);

    const theme = options.theme || 'modern';
    const complexity = options.complexity || 3; // 1-5

    const colorPalettes = [
      ['#0f172a', '#1e293b', '#38bdf8', '#818cf8', '#c084fc'],
      ['#0b0f19', '#111827', '#ec4899', '#8b5cf6', '#3b82f6'],
      ['#18181b', '#27272a', '#f59e0b', '#ef4444', '#f43f5e'],
      ['#022c22', '#064e3b', '#10b981', '#34d399', '#6ee7b7'],
      ['#1e1b4b', '#312e81', '#4338ca', '#6366f1', '#a5b4fc']
    ];

    const palette = colorPalettes[Math.floor(rng() * colorPalettes.length)];
    const bgAngle = Math.floor(rng() * 360);

    const background = {
      type: 'gradient',
      subType: rng() > 0.3 ? 'linear' : 'radial',
      angle: bgAngle,
      stops: [
        { color: palette[0], pos: 0 },
        { color: palette[1], pos: 0.6 },
        { color: palette[2], pos: 1 }
      ]
    };

    const layers = [];
    const shapeTypes = ['circle', 'rect', 'star', 'triangle'];

    const numShapes = complexity * 2;
    for (let i = 0; i < numShapes; i++) {
      const sType = shapeTypes[Math.floor(rng() * shapeTypes.length)];
      const size = Math.min(width, height) * (0.1 + rng() * 0.35);
      const color = palette[2 + Math.floor(rng() * (palette.length - 2))];

      layers.push({
        id: 'rand_shape_' + (i + 1),
        name: '図形 ' + (i + 1),
        type: 'shape',
        shapeType: sType,
        x: rng() * width,
        y: rng() * height,
        width: size,
        height: size,
        fill: rng() > 0.4 ? color : 'transparent',
        stroke: rng() > 0.4 ? 'transparent' : color,
        strokeWidth: 2 + Math.floor(rng() * 6),
        opacity: 0.3 + rng() * 0.5,
        rotation: Math.floor(rng() * 360),
        shadowColor: color,
        shadowBlur: rng() > 0.5 ? 20 : 0
      });
    }

    return {
      seed,
      background,
      layers
    };
  }
}
