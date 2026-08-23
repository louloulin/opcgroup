## crawl-pipeline-enhance

### Requirement: 增强爬取页面类型
系统 SHALL 支持爬取 opcquan.com 的以下新增页面类型：
- **reports**：原创报告（REPORT 章节），提取 title/author/date/summary/content
- **weekly-signal**：AI 周报，提取 issue/date/summary/signals[]
- **city-ambassadors**：城市主理人，提取 name/city/bio/skills/tags
- **policies**：政策库，提取 title/region/category/content
- **demands**：广场需求，提取 title/description/city/category

#### Scenario: 爬取原创报告
- **GIVEN** opcquan.com 有原创报告内容
- **WHEN** POST /api/crawl with `{"pages": ["reports"]}`
- **THEN** 报告数据被提取并写入 extracted_items（target_type=report）

#### Scenario: 爬取 AI 周报
- **GIVEN** opcquan.com 有 Weekly Signal 内容
- **WHEN** POST /api/crawl with `{"pages": ["weekly-signal"]}`
- **THEN** 周报数据被提取并写入 extracted_items（target_type=weekly_signal）

### Requirement: 自动排版管道
系统 SHALL 实现 autoFormatItem() 函数，将 extracted_items 中 quality_score >= 0.7 的数据自动发布到目标表。

#### Scenario: 高置信度自动发布
- **GIVEN** extracted_items 中有 quality_score >= 0.7 的记录
- **WHEN** auto-format pipeline 执行
- **THEN** 记录被自动排版并插入目标表（products/news/communities/radar_issues）

#### Scenario: 低置信度进入审核
- **GIVEN** extracted_items 中有 quality_score < 0.7 的记录
- **WHEN** auto-format pipeline 执行
- **THEN** 记录进入 review_queue 等待人工审核

### Requirement: 增量去重
系统 SHALL 基于 url_hash + source_post_id 双重检查实现增量去重。

#### Scenario: 重复爬取不产生重复数据
- **GIVEN** extracted_items 中已存在 url_hash 为 X 的记录
- **WHEN** 再次爬取相同 URL 的内容
- **THEN** 不产生新的 extracted_items 记录
