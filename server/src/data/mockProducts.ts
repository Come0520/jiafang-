import { createProduct, Product, Sku } from '../models/product';

// 开发用商品Mock数据（价格单位：分）
// 图片使用公共占位图，确保在本地可直接访问
const img = (id: number) => `https://picsum.photos/id/${id}/800/600`;

const makeSku = (sku: string, spec: string, price: number, stock: number, extra: Partial<Sku> = {}): Sku => ({
  sku,
  spec,
  price,
  stock,
  ...extra,
});

export const mockProducts: Product[] = [
  createProduct({
    name: '云柔棉四件套',
    brand: '罗莱家纺',
    unit: '套',
    category: '床品套件',
    images: [img(1011), img(1021)],
    gallery: [img(1011), img(1021), img(1031)],
    subtitle: '亲肤透气 · 四季适用',
    description: '精选长绒棉面料，柔软细腻，支持多规格床铺。',
    detailBlocks: [
      { type: 'text', content: '高支高密面料，触感柔和，吸湿透气。' },
      { type: 'image', url: img(1041), alt: '细节展示' },
      { type: 'table', rows: [
        { label: '面料', value: '100%棉' },
        { label: '适用季节', value: '四季' },
      ] },
    ],
    skus: [
      makeSku('YRC-1.5M', '1.5米床', 29900, 36, { compareAtPrice: 35900, barcode: '6900000000015' }),
      makeSku('YRC-1.8M', '1.8米床', 35900, 24, { compareAtPrice: 39900, barcode: '6900000000018' }),
    ],
  }),

  createProduct({
    name: '真丝枕套',
    brand: '罗莱臻选',
    unit: '件',
    category: '枕套',
    images: [img(1051)],
    gallery: [img(1051), img(1061)],
    subtitle: '减少摩擦 · 护肤护发',
    description: '桑蚕丝面料，细腻顺滑，呵护肌肤与发丝。',
    detailBlocks: [
      { type: 'text', content: '丝滑亲肤，帮助减少睡眠摩擦对皮肤和头发的损伤。' },
      { type: 'table', rows: [
        { label: '材质', value: '100%桑蚕丝' },
        { label: '尺寸', value: '48×74cm' },
      ] },
    ],
    skus: [
      makeSku('ZS-STD', '标准款', 6900, 80, { compareAtPrice: 9900, barcode: '6900000000101' }),
      makeSku('ZS-LUX', '加厚款', 12900, 50, { compareAtPrice: 15900, barcode: '6900000000102' }),
    ],
  }),

  createProduct({
    name: '鹅绒被',
    brand: '罗莱臻品',
    unit: '件',
    category: '被芯',
    images: [img(1071), img(1081)],
    gallery: [img(1071), img(1081), img(1091)],
    subtitle: '轻盈保暖 · 柔软蓬松',
    description: '优选高品质鹅绒填充，冬季保暖，春秋亦可用。',
    detailBlocks: [
      { type: 'text', content: '蓬松度高，保暖性好，同时兼顾透气与轻盈。' },
      { type: 'image', url: img(1101), alt: '绒朵细节' },
      { type: 'table', rows: [
        { label: '填充', value: '95%鹅绒' },
        { label: '克重', value: '1200g' },
      ] },
    ],
    skus: [
      makeSku('ERB-LIGHT', '轻暖型', 69900, 15, { compareAtPrice: 79900, barcode: '6900000000201' }),
      makeSku('ERB-WARM', '加暖型', 89900, 10, { compareAtPrice: 99900, barcode: '6900000000202' }),
    ],
  }),

  createProduct({
    name: '抗菌毛巾两条装',
    brand: '罗莱家居',
    unit: '套',
    category: '毛巾',
    images: [img(1111)],
    gallery: [img(1111), img(1121)],
    subtitle: '抑菌清爽 · 柔软吸水',
    description: '添加抗菌纤维，抑制细菌滋生，守护家庭健康。',
    detailBlocks: [
      { type: 'text', content: '柔软亲肤，吸水性强，快干不易潮。' },
    ],
    skus: [
      makeSku('MT-PAIR', '两条装', 5900, 120, { compareAtPrice: 8900, barcode: '6900000000301' }),
    ],
  }),

  createProduct({
    name: '乳胶枕',
    brand: '罗莱优眠',
    unit: '件',
    category: '枕头',
    images: [img(1131)],
    gallery: [img(1131), img(1141)],
    subtitle: '贴合颈部 · 释压支撑',
    description: '天然乳胶材质，贴合颈部，舒缓压力，提升睡眠质量。',
    detailBlocks: [
      { type: 'text', content: '开放式气孔结构，透气不闷热。' },
      { type: 'table', rows: [
        { label: '尺寸', value: '60×40×12cm' },
      ] },
    ],
    skus: [
      makeSku('RLZ-NAT', '标准款', 15900, 60, { compareAtPrice: 19900, barcode: '6900000000401' }),
      makeSku('RLZ-ERG', '护颈款', 19900, 40, { compareAtPrice: 23900, barcode: '6900000000402' }),
    ],
  }),

  // 6
  createProduct({
    name: '全棉床笠',
    brand: '罗莱家纺',
    unit: '件',
    category: '床笠',
    images: [img(1151)],
    gallery: [img(1151), img(1152)],
    subtitle: '贴合床垫 · 舒适透气',
    description: '高支高密纯棉床笠，柔软亲肤，包裹床垫更服帖。',
    detailBlocks: [
      { type: 'text', content: '松紧包边设计，轻松安装不易移位。' },
      { type: 'table', rows: [
        { label: '材质', value: '100%棉' },
        { label: '高度', value: '30cm' },
      ] },
    ],
    skus: [
      makeSku('CF-1.5M', '1.5米床', 9900, 100, { compareAtPrice: 12900, barcode: '6900000000501' }),
      makeSku('CF-1.8M', '1.8米床', 12900, 80, { compareAtPrice: 15900, barcode: '6900000000502' }),
    ],
  }),

  // 7
  createProduct({
    name: '防螨床垫保护罩',
    brand: '罗莱优护',
    unit: '件',
    category: '床垫保护',
    images: [img(1161)],
    gallery: [img(1161), img(1162)],
    subtitle: '防螨抑菌 · 透气耐用',
    description: '有效阻隔尘螨与过敏原，呵护敏感人群睡眠健康。',
    detailBlocks: [
      { type: 'text', content: '全包围拉链设计，清洗便捷。' },
      { type: 'table', rows: [
        { label: '防螨标准', value: 'GB/T 30144' },
        { label: '透气指数', value: '高' },
      ] },
    ],
    skus: [
      makeSku('CMP-STD', '标准款', 14900, 50, { compareAtPrice: 17900, barcode: '6900000000601' }),
      makeSku('CMP-PLUS', '加厚款', 19900, 30, { compareAtPrice: 22900, barcode: '6900000000602' }),
    ],
  }),

  // 8
  createProduct({
    name: '法兰绒毛毯',
    brand: '罗莱家居',
    unit: '件',
    category: '毛毯',
    images: [img(1171)],
    gallery: [img(1171), img(1172)],
    subtitle: '柔软细腻 · 轻暖舒适',
    description: '细腻绒毛，保暖不压身，四季皆宜搭配。',
    detailBlocks: [
      { type: 'text', content: '不易掉毛，耐久耐洗。' },
    ],
    skus: [
      makeSku('FLR-SM', '小号', 9900, 70, { compareAtPrice: 11900, barcode: '6900000000701' }),
      makeSku('FLR-LG', '大号', 12900, 40, { compareAtPrice: 15900, barcode: '6900000000702' }),
    ],
  }),

  // 9
  createProduct({
    name: '清凉空调被',
    brand: '罗莱清凉',
    unit: '件',
    category: '空调被',
    images: [img(1181)],
    gallery: [img(1181), img(1182)],
    subtitle: '轻薄透气 · 夏季优选',
    description: '采用冷感纤维，带来清爽的入睡体验。',
    detailBlocks: [
      { type: 'text', content: '机洗不变形，易打理。' },
      { type: 'table', rows: [
        { label: '适用季节', value: '夏季' },
      ] },
    ],
    skus: [
      makeSku('KTB-150', '150×200cm', 15900, 60, { compareAtPrice: 18900, barcode: '6900000000801' }),
      makeSku('KTB-200', '200×230cm', 18900, 35, { compareAtPrice: 21900, barcode: '6900000000802' }),
    ],
  }),

  // 10
  createProduct({
    name: '婴儿睡袋',
    brand: '罗莱亲子',
    unit: '件',
    category: '婴童',
    images: [img(1191)],
    gallery: [img(1191), img(1192)],
    subtitle: '安全包裹 · 柔软亲肤',
    description: '适合婴幼儿夜间安睡，保暖不捂汗。',
    detailBlocks: [
      { type: 'text', content: '拉链防夹设计，贴心守护。' },
    ],
    skus: [
      makeSku('BESG-S', 'S码', 12900, 50, { compareAtPrice: 14900, barcode: '6900000000901', attributes: { season: '春夏' } }),
      makeSku('BESG-M', 'M码', 14900, 40, { compareAtPrice: 16900, barcode: '6900000000902', attributes: { season: '秋冬' } }),
    ],
  }),

  // 11
  createProduct({
    name: '记忆棉腰靠',
    brand: '罗莱健康',
    unit: '件',
    category: '靠垫',
    images: [img(1201)],
    gallery: [img(1201), img(1202)],
    subtitle: '贴合腰部 · 支撑减压',
    description: '记忆棉填充，缓慢回弹，办公居家皆宜。',
    detailBlocks: [
      { type: 'text', content: '可拆洗外套，卫生便捷。' },
    ],
    skus: [
      makeSku('JY-STD', '标准款', 9900, 90, { compareAtPrice: 11900, barcode: '6900000001001', weight: 0.8 }),
      makeSku('JY-PRO', '加强款', 13900, 60, { compareAtPrice: 16900, barcode: '6900000001002', weight: 1.0 }),
    ],
  }),

  // 12
  createProduct({
    name: '加厚保暖床裙',
    brand: '罗莱家居',
    unit: '件',
    category: '床裙',
    images: [img(1211)],
    gallery: [img(1211), img(1212)],
    subtitle: '遮盖床体 · 保暖装饰',
    description: '柔软面料，提升卧室整体感与保暖性。',
    detailBlocks: [
      { type: 'text', content: '多尺寸可选，适配不同床体。' },
    ],
    skus: [
      makeSku('CSK-150', '1.5米床', 12900, 80, { compareAtPrice: 15900, barcode: '6900000001101' }),
      makeSku('CSK-180', '1.8米床', 15900, 60, { compareAtPrice: 18900, barcode: '6900000001102' }),
    ],
  }),
];

export default mockProducts;