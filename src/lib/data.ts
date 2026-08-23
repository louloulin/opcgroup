export interface Community {
  id: string;
  name: string;
  city: string;
  province: string;
  description: string;
  tags: string[];
  price: string;
  image?: string;
  verified: boolean;
  established: string;
  capacity: number;
  tenants: number;
  address: string;
  faq: { q: string; a: string }[];
}

export interface Product {
  id: string;
  name: string;
  description: string;
  image?: string;
  author: string;
  likes: number;
}

export interface RadarItem {
  title: string;
  source: string;
  city: string;
}

export interface RadarIssue {
  id?: string;
  issue: number;
  title: string;
  date: string;
  summary: string;
  items: RadarItem[];
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  date: string;
  source: string;
  category: string;
}

export const communities: Community[] = [
  {
    id: "shenzhen-e-opc",
    name: "深圳E港OPC社区",
    city: "深圳",
    province: "广东",
    description: "位于深圳核心区域的OPC创业社区，提供一站式创业服务，涵盖AI、互联网、智能制造等领域。",
    tags: ["AI", "智能制造", "互联网"],
    price: "¥800-2000/月",
    verified: true,
    established: "2023年",
    capacity: 200,
    tenants: 85,
    address: "深圳市南山区科技园南路1号",
    faq: [
      { q: "入驻需要什么条件？", a: "持有有效的企业营业执照或个体工商户执照，项目方向符合社区产业定位。" },
      { q: "是否提供共享办公设施？", a: "社区配备共享会议室、打印机、茶水间、高速WiFi等基础设施，工位费已包含。" },
      { q: "最短租期是多久？", a: "最短租期为3个月，支持月付和季付，灵活调整。" },
    ],
  },
  {
    id: "tianxin-changsha-opc",
    name: "长沙天心OPC社区",
    city: "长沙",
    province: "湖南",
    description: "长沙天心区OPC创业社区，聚焦数字创意和新媒体，为一人公司创业者提供灵活办公空间。",
    tags: ["数字创意", "新媒体", "电商"],
    price: "¥600-1500/月",
    verified: true,
    established: "2024年",
    capacity: 150,
    tenants: 62,
    address: "长沙市天心区芙蓉中路三段420号",
    faq: [
      { q: "有直播间可以使用吗？", a: "社区配备2个专业直播间，入驻企业可免费预约使用，每次2小时。" },
      { q: "是否支持24小时办公？", a: "是的，社区提供24小时门禁，入驻企业可随时进入。" },
    ],
  },
  {
    id: "beijing-aispace-opc",
    name: "北京AI空间OPC社区",
    city: "北京",
    province: "北京",
    description: "专注AI领域的一人公司创业社区，与多家AI企业深度合作，提供算力和数据支持。",
    tags: ["AI", "大模型", "算力"],
    price: "¥1200-3000/月",
    verified: true,
    established: "2022年",
    capacity: 300,
    tenants: 120,
    address: "北京市海淀区中关村大街1号",
    faq: [
      { q: "算力资源如何获取？", a: "入驻企业可申请GPU算力配额，每月免费额度50小时，超出按优惠价计费。" },
      { q: "有哪些AI企业合作方？", a: "社区与多家头部AI企业建立合作关系，定期举办技术沙龙和项目对接会。" },
      { q: "是否支持远程入驻？", a: "支持虚拟入驻，在线享受社区资源和网络服务。" },
    ],
  },
  {
    id: "hangzhou-dream-opc",
    name: "杭州梦想OPC社区",
    city: "杭州",
    province: "浙江",
    description: "杭州梦想小镇OPC社区，电商和直播创业者的首选，配套直播设备和供应链资源。",
    tags: ["电商", "直播", "供应链"],
    price: "¥700-1800/月",
    verified: true,
    established: "2023年",
    capacity: 250,
    tenants: 95,
    address: "杭州市余杭区梦想小镇创业大街8号",
    faq: [
      { q: "直播设备需要自备吗？", a: "社区提供基础直播设备（补光灯、绿幕、麦克风），专业设备需自备或租赁。" },
      { q: "供应链资源如何使用？", a: "入驻企业可对接社区合作的供应链平台，享受优选货源和一件代发服务。" },
    ],
  },
  {
    id: "chengdu-tianfu-opc",
    name: "成都天府OPC社区",
    city: "成都",
    province: "四川",
    description: "成都天府新区OPC社区，以游戏和文创产业为特色，提供低成本创业环境。",
    tags: ["游戏", "文创", "设计"],
    price: "¥500-1200/月",
    verified: true,
    established: "2024年",
    capacity: 180,
    tenants: 70,
    address: "成都市天府新区天府大道南段888号",
    faq: [
      { q: "游戏开发有专项支持吗？", a: "社区与本地游戏产业联盟合作，提供版号申请指导、测试设备和发行渠道对接。" },
      { q: "是否有创业补贴？", a: "符合条件的入驻企业可申请成都市创业补贴和租金减免，详情请咨询社区运营。" },
    ],
  },
  {
    id: "shanghai-zhangjiang-opc",
    name: "上海张江OPC社区",
    city: "上海",
    province: "上海",
    description: "上海张江高科技园区OPC社区，生物医药和集成电路创业者的聚集地。",
    tags: ["生物医药", "集成电路", "科技"],
    price: "¥1500-3500/月",
    verified: true,
    established: "2021年",
    capacity: 400,
    tenants: 180,
    address: "上海市浦东新区张江高科技园区祖冲之路1500号",
    faq: [
      { q: "实验室设备可以使用吗？", a: "社区与园区共享实验室合作，入驻企业可预约使用生物医药和芯片测试设备。" },
      { q: "最低入驻人数是多少？", a: "一人即可入驻，社区支持1-10人团队灵活办公。" },
      { q: "是否有投融资对接服务？", a: "社区每季度举办投融资对接会，邀请头部VC和产业基金参与。" },
    ],
  },
  {
    id: "guangzhou-yuzhu-opc",
    name: "广州鱼珠OPC社区",
    city: "广州",
    province: "广东",
    description: "广州黄埔区鱼珠OPC社区，数字化和物联网创业社区，与多家科技企业毗邻。",
    tags: ["物联网", "数字化", "智能制造"],
    price: "¥800-2000/月",
    verified: false,
    established: "2023年",
    capacity: 120,
    tenants: 45,
    address: "广州市黄埔区鱼珠街道港湾路68号",
    faq: [
      { q: "物联网项目有硬件支持吗？", a: "社区与本地硬件孵化器合作，提供原型制作、PCB打样和小批量生产支持。" },
      { q: "未认证社区是否可靠？", a: "该社区正在认证审核中，建议入驻前实地考察并与运营方充分沟通。" },
    ],
  },
  {
    id: "nanjing-qincheng-opc",
    name: "南京青城OPC社区",
    city: "南京",
    province: "江苏",
    description: "南京青城OPC社区，软件和信息服务产业为主导，提供完善的创业辅导体系。",
    tags: ["软件", "SaaS", "企业服务"],
    price: "¥600-1600/月",
    verified: true,
    established: "2022年",
    capacity: 160,
    tenants: 72,
    address: "南京市江宁区秣周东路12号",
    faq: [
      { q: "有创业辅导服务吗？", a: "社区配备创业导师团队，提供商业模式梳理、融资BP撰写、路演技巧等辅导。" },
      { q: "SaaS创业者有什么特别支持？", a: "社区与多家云服务商合作，入驻企业可享受云资源折扣和技术架构咨询。" },
    ],
  },
  {
    id: "wuhan-guanggu-opc",
    name: "武汉光谷OPC社区",
    city: "武汉",
    province: "湖北",
    description: "武汉光谷OPC社区，聚焦光电子和AI智能体产业，配套完善的创业孵化和投融资服务。",
    tags: ["AI", "智能制造", "光电子"],
    price: "¥600-1500/月",
    verified: true,
    established: "2023年",
    capacity: 180,
    tenants: 68,
    address: "武汉市东湖高新区光谷大道77号",
    faq: [
      { q: "AI智能体方向有专项支持吗？", a: "社区设有AI智能体加速营，提供GPU算力和技术导师一对一辅导。" },
      { q: "投融资对接频率？", a: "每季度举办一次大型投融资路演活动，每月有小型闭门交流会。" },
    ],
  },
  {
    id: "suzhou-sip-opc",
    name: "苏州工业园OPC社区",
    city: "苏州",
    province: "江苏",
    description: "苏州工业园区OPC社区，纳米技术和生物医药方向，与中科院纳米所深度合作。",
    tags: ["生物医药", "科技", "纳米技术"],
    price: "¥800-2000/月",
    verified: true,
    established: "2022年",
    capacity: 220,
    tenants: 90,
    address: "苏州市工业园区独墅湖科教创新区",
    faq: [
      { q: "实验室设备可以使用吗？", a: "入驻企业可预约使用社区合作的共享实验室，涵盖PCR、电镜等设备。" },
      { q: "是否有海外人才引进政策？", a: "社区协助办理海外高层次人才引进计划，享最高200万创业资助。" },
    ],
  },
  {
    id: "xian-gaoxin-opc",
    name: "西安高新OPC社区",
    city: "西安",
    province: "陕西",
    description: "西安高新区OPC社区，硬科技和航空航天创业者的聚集地，配套军工资源。",
    tags: ["科技", "航空航天", "集成电路"],
    price: "¥500-1200/月",
    verified: true,
    established: "2023年",
    capacity: 150,
    tenants: 55,
    address: "西安市高新区锦业路1号",
    faq: [
      { q: "军工项目入驻有什么要求？", a: "需通过社区合作方的保密资质审核，社区协助办理手续。" },
      { q: "人才公寓有吗？", a: "社区配套人才公寓，入驻企业员工可享受8折优惠租房。" },
    ],
  },
  {
    id: "chongqing-liangjiang-opc",
    name: "重庆两江OPC社区",
    city: "重庆",
    province: "重庆",
    description: "重庆两江新区OPC社区，智能制造和新能源汽车方向的创业社区，靠近长安汽车总部。",
    tags: ["智能制造", "供应链", "物联网"],
    price: "¥500-1000/月",
    verified: true,
    established: "2024年",
    capacity: 130,
    tenants: 42,
    address: "重庆市两江新区金渝大道666号",
    faq: [
      { q: "有汽车产业链对接吗？", a: "社区与长安、赛力斯等车企保持供应链对接通道，入驻企业优先匹配。" },
      { q: "工位可以按天租吗？", a: "支持灵活日租，日租金30-80元不等，适合短期出差创业者。" },
    ],
  },
  {
    id: "xiamen-software-opc",
    name: "厦门软二OPC社区",
    city: "厦门",
    province: "福建",
    description: "厦门软件园二期OPC社区，游戏出海和跨境电商方向，靠近厦门港物流枢纽。",
    tags: ["游戏", "电商", "软件"],
    price: "¥600-1800/月",
    verified: false,
    established: "2023年",
    capacity: 100,
    tenants: 38,
    address: "厦门市思明区软件园二期望海路19号",
    faq: [
      { q: "游戏出海有什么渠道支持？", a: "社区与东南亚多国发行商建立合作，提供本地化和推广渠道。" },
      { q: "跨境电商物流有优惠吗？", a: "与厦门港物流企业合作，入驻企业可享国际物流费用8.5折。" },
    ],
  },
  {
    id: "tianjin-binhai-opc",
    name: "天津滨海OPC社区",
    city: "天津",
    province: "天津",
    description: "天津滨海新区OPC社区，金融科技和跨境贸易方向的创业社区，毗邻天津自贸区。",
    tags: ["金融科技", "企业服务", "SaaS"],
    price: "¥500-1200/月",
    verified: true,
    established: "2022年",
    capacity: 140,
    tenants: 50,
    address: "天津市滨海新区于家堡金融区",
    faq: [
      { q: "自贸区政策能否享受？", a: "入驻企业可根据业务性质申请自贸区优惠政策，社区协助申报。" },
      { q: "金融类项目有牌照支持吗？", a: "社区与天津金融局建立沟通机制，协助金融科技项目合规备案。" },
    ],
  },
  {
    id: "zhengzhou-longzihu-opc",
    name: "郑州龙子湖OPC社区",
    city: "郑州",
    province: "河南",
    description: "郑州龙子湖智慧岛OPC社区，大数据和智慧农业方向，配套国家超算中心算力。",
    tags: ["数字化", "大数据", "AI"],
    price: "¥400-1000/月",
    verified: true,
    established: "2024年",
    capacity: 120,
    tenants: 35,
    address: "郑州市郑东新区龙子湖智慧岛",
    faq: [
      { q: "超算资源怎么申请？", a: "入驻企业可通过社区通道申请国家超算郑州中心算力，享受优惠价。" },
      { q: "农业方向有产业对接吗？", a: "社区与河南省农科院合作，为智慧农业项目提供试验田和数据支持。" },
    ],
  },
  {
    id: "qingdao-lanshan-opc",
    name: "青岛蓝谷OPC社区",
    city: "青岛",
    province: "山东",
    description: "青岛蓝谷OPC社区，海洋科技和新能源方向的创业社区，配套海洋试点国家实验室资源。",
    tags: ["科技", "生物医药", "新能源"],
    price: "¥500-1500/月",
    verified: true,
    established: "2023年",
    capacity: 110,
    tenants: 40,
    address: "青岛市即墨区蓝谷创业中心",
    faq: [
      { q: "海洋实验室可以使用吗？", a: "入驻企业可预约海洋试点国家实验室设备，按项目评估开放程度。" },
      { q: "新能源项目有补贴吗？", a: "符合条件的海洋能、风能项目可申请青岛蓝色经济专项补贴。" },
    ],
  },
  {
    id: "hefei-kexuedao-opc",
    name: "合肥科学岛OPC社区",
    city: "合肥",
    province: "安徽",
    description: "合肥科学岛OPC社区，量子科技和人工智能方向的创业社区，毗邻中科大和量子实验室。",
    tags: ["AI", "科技", "大模型"],
    price: "¥600-1800/月",
    verified: true,
    established: "2024年",
    capacity: 160,
    tenants: 48,
    address: "合肥市高新区科学岛路100号",
    faq: [
      { q: "量子方向有技术支持吗？", a: "社区与中科大量子信息实验室合作，定期举办技术交流会。" },
      { q: "大模型训练算力如何？", a: "配套合肥先进计算中心算力，入驻企业享优先使用权。" },
    ],
  },
  {
    id: "dongguan-songshanhu-opc",
    name: "东莞松山湖OPC社区",
    city: "东莞",
    province: "广东",
    description: "东莞松山湖OPC社区，智能硬件和机器人方向的创业社区，供应链资源丰富。",
    tags: ["智能制造", "物联网", "供应链"],
    price: "¥600-1500/月",
    verified: true,
    established: "2023年",
    capacity: 200,
    tenants: 75,
    address: "东莞市松山湖高新技术产业开发区",
    faq: [
      { q: "硬件打样有配套吗？", a: "社区周边有完善硬件供应链，3D打印、CNC加工和SMT贴片均可快速对接。" },
      { q: "机器人项目有专项扶持吗？", a: "松山湖机器人产业基地提供最高500万元的天使投资。" },
    ],
  },
  {
    id: "kunming-chenggong-opc",
    name: "昆明呈贡OPC社区",
    city: "昆明",
    province: "云南",
    description: "昆明呈贡大学城OPC社区，面向东南亚的数字贸易和跨境电商创业社区。",
    tags: ["电商", "直播", "数字化"],
    price: "¥400-1000/月",
    verified: false,
    established: "2024年",
    capacity: 90,
    tenants: 28,
    address: "昆明市呈贡区大学城聚贤街",
    faq: [
      { q: "东南亚市场怎么进入？", a: "社区与磨憨口岸和昆明综保区合作，提供东南亚市场一站式通关服务。" },
      { q: "有小语种人才支持吗？", a: "依托呈贡大学城，社区对接东南亚小语种实习生和兼职人才。" },
    ],
  },
  {
    id: "fuzhou-mawei-opc",
    name: "福州马尾OPC社区",
    city: "福州",
    province: "福建",
    description: "福州马尾自贸区OPC社区，数字中国和物联网方向的创业社区，福建省数字经济核心区。",
    tags: ["物联网", "数字化", "科技"],
    price: "¥500-1300/月",
    verified: true,
    established: "2022年",
    capacity: 100,
    tenants: 45,
    address: "福州市马尾区江滨东大道",
    faq: [
      { q: "数字中国政策有什么优惠？", a: "入驻企业可享受福建省数字经济发展专项资金，最高100万元。" },
      { q: "物联网项目有测试环境吗？", a: "社区设有NB-IoT和LoRa物联网测试环境，免费供入驻企业使用。" },
    ],
  },
];

export const products: Product[] = [
  { id: "1", name: "AI写作助手", description: "基于大模型的智能写作工具，支持中英文内容生成和优化", author: "李明", likes: 128 },
  { id: "2", name: "小程序模板工厂", description: "一键生成微信小程序，覆盖电商、预约、展示等场景", author: "张薇", likes: 96 },
  { id: "3", name: "智能财务管家", description: "面向一人公司的智能记账和税务规划工具", author: "王强", likes: 85 },
  { id: "4", name: "短视频脚本生成器", description: "AI驱动的短视频脚本创作工具，支持多平台风格适配", author: "刘芳", likes: 72 },
  { id: "5", name: "远程协作白板", description: "轻量级在线协作白板，适合小型团队头脑风暴", author: "陈杰", likes: 64 },
  { id: "6", name: "PetRWD", description: "已完成项目前后端及数据库1.0版本搭建，正在完善数据库系统", author: "southport", likes: 45 },
];

export const latestRadar: RadarIssue = {
  issue: 32,
  title: "OPC 雷达 6月第11期",
  date: "2026年6月13日",
  summary: "武汉经开区AI智能体大赛吸引400余家OPC市场主体，晋江退役老兵获运营商定制算力优惠，宁波首个中东欧AI OPC园区7月开园。本期聚焦OPC社区落地与轻创业实战案例。",
  items: [
    { title: "「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行", source: "搜狐网", city: "武汉" },
    { title: "打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态", source: "佛山+", city: "佛山" },
    { title: "四川遂宁出台OPC专项培育方案 打造轻量化创业新生态", source: "中国科技网", city: "遂宁" },
  ],
};


export const newsItems: NewsItem[] = [
  { id: "1", title: "全国OPC社区发展白皮书2026发布", summary: "白皮书全面梳理了全国OPC社区的发展现状、趋势和政策支持，为创业者提供权威参考。", date: "2026-06-12", source: "OPC Group", category: "政策" },
  { id: "2", title: "一人公司税收优惠政策解读：这些减免你享受了吗？", summary: "详解一人公司可享受的税收优惠政策，包括小规模纳税人减免、研发费用加计扣除等。", date: "2026-06-11", source: "OPC Group", category: "税务" },
  { id: "3", title: "AI+OPC：大模型如何赋能一人公司创业", summary: "从内容创作到客户服务，大模型正在改变一人公司的运营方式，提升效率10倍以上。", date: "2026-06-10", source: "OPC Group", category: "技术" },
  { id: "4", title: "深圳率先推出OPC创业者社保补贴政策", summary: "深圳市人社局发布新政策，符合条件的OPC创业者可享受社保补贴，最高可达每月2000元。", date: "2026-06-09", source: "深圳人社", category: "政策" },
  { id: "5", title: "远程办公工具推荐：一人公司必备的10款SaaS", summary: "从项目管理到在线支付，精选10款适合一人公司的SaaS工具，助你高效运营。", date: "2026-06-08", source: "OPC Group", category: "工具" },
];


export const allRadarIssues: RadarIssue[] = [
  {
    id: "radar-32",
    issue: 32,
    title: "OPC 雷达 6月第11期",
    date: "2026年6月13日",
    summary: "武汉经开区AI智能体大赛吸引400余家OPC市场主体，晋江退役老兵获运营商定制算力优惠，宁波首个中东欧AI OPC园区7月开园。本期聚焦OPC社区落地与轻创业实战案例。",
    items: [
      { title: "「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行", source: "搜狐网", city: "武汉" },
      { title: "打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态", source: "佛山+", city: "佛山" },
      { title: "四川遂宁出台OPC专项培育方案 打造轻量化创业新生态", source: "中国科技网", city: "遂宁" },
    ],
  },
  {
    id: "radar-31",
    issue: 31,
    title: "OPC 雷达 6月第10期",
    date: "2026年6月6日",
    summary: "本期聚焦AI赋能一人公司的最新实践，以及多地OPC社区新政策解读。",
    items: [
      { title: "「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行", source: "搜狐网", city: "武汉" },
      { title: "打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态", source: "佛山+", city: "佛山" },
    ],
  },
  {
    id: "radar-30",
    issue: 30,
    title: "OPC 雷达 6月第9期",
    date: "2026年5月30日",
    summary: "全国OPC创业者大会回顾，新一批认证社区名单发布。",
    items: [
      { title: "「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行", source: "搜狐网", city: "武汉" },
      { title: "打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态", source: "佛山+", city: "佛山" },
    ],
  },
];

export const stats = {
  communities: 180,
  cities: 56,
  entrepreneurs: 12000,
  radarIssues: 32,
};
