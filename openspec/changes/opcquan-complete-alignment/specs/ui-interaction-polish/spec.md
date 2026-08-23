## ui-interaction-polish

### Requirement: 首页品牌故事区
系统 SHALL 在首页 Hero 区下方展示品牌故事区，平衡 Agent 导向和人类友好的内容呈现。

#### Scenario: 品牌故事展示
- **GIVEN** 用户访问首页
- **WHEN** 页面加载完成
- **THEN** Hero 下方显示品牌故事区，包含 OPC Group 的定位描述和核心价值主张

### Requirement: SEO 元数据完善
系统 SHALL 补充 keywords、og:image、og:type、twitter:card 等社交元数据。

#### Scenario: 搜索引擎抓取
- **GIVEN** 搜索引擎爬虫访问页面
- **WHEN** 解析 HTML head
- **THEN** 包含 keywords、og:title、og:description、og:image、twitter:card 等元数据标签

### Requirement: 移动端交互优化
系统 SHALL 优化 Tab 切换和筛选组件在移动端的交互体验。

#### Scenario: 移动端 Tab 滑动
- **GIVEN** 用户在移动端访问广场页
- **WHEN** 用户在 Tab 区域左右滑动
- **THEN** Tab 内容跟随切换（支持触摸滑动）

#### Scenario: 移动端筛选展开
- **GIVEN** 用户在移动端查看筛选组件
- **WHEN** 用户点击筛选按钮
- **THEN** 筛选选项以底部弹出层形式展示

### Requirement: 社区页城市筛选
系统 SHALL 在社区页提供城市筛选功能。

#### Scenario: 按城市筛选社区
- **GIVEN** 社区页加载完成
- **WHEN** 用户选择城市"北京"
- **THEN** 列表仅展示北京地区的 OPC 社区
