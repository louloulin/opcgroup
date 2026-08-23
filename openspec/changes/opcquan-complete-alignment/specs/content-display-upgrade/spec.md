## content-display-upgrade

### Requirement: 资讯页增强展示
系统 SHALL 在资讯页支持"原创报告"和"Weekly Signal"两个分区，报告卡片支持富文本摘要渲染。

#### Scenario: 查看原创报告
- **GIVEN** 数据库中有 report_type=REPORT 的记录
- **WHEN** 用户访问 /news 并切换到"原创报告"Tab
- **THEN** 展示原创报告列表，包含标题/作者/日期/富文本摘要

#### Scenario: 查看 AI 周报
- **GIVEN** 数据库中有 report_type=WEEKLY_SIGNAL 的记录
- **WHEN** 用户访问 /news 并切换到"Weekly Signal"Tab
- **THEN** 展示周报列表，包含期号/日期/signals 列表

### Requirement: 广场页供需匹配
系统 SHALL 在广场页支持"产品"和"需求"Tab 切换，以及城市下拉筛选。

#### Scenario: 切换需求Tab
- **GIVEN** 数据库中有需求（DEMAND）类型的记录
- **WHEN** 用户访问 /plaza 并切换到"需求"Tab
- **THEN** 展示需求列表，包含标题/描述/城市/分类

#### Scenario: 城市筛选
- **GIVEN** 广场页有产品/需求列表
- **WHEN** 用户选择某个城市（如"深圳"）
- **THEN** 列表过滤只显示该城市的产品/需求

### Requirement: 雷达页分类归档
系统 SHALL 在雷达页提供侧边栏分类归档导航，支持按政策/动态/赛事/案例/观点分类浏览。

#### Scenario: 按分类筛选
- **GIVEN** 雷达页显示最新一期内容
- **WHEN** 用户点击侧边栏"政策动向"分类
- **THEN** 雷达页面滚动到政策分类区域，高亮该分类的 items

#### Scenario: RSS 订阅入口
- **GIVEN** 雷达页加载完成
- **WHEN** 用户查看页面
- **THEN** 页面显示 RSS 订阅链接

### Requirement: 同城页主理人展示
系统 SHALL 在同城页按城市分组展示城市主理人卡片，包含头像/bio/skills/社群入口。

#### Scenario: 查看主理人信息
- **GIVEN** 数据库中有城市主理人数据
- **WHEN** 用户访问 /local
- **THEN** 页面按城市分组展示主理人卡片，每个卡片包含姓名/城市/bio/skills
