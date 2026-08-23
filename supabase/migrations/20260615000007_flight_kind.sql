-- OPC Group 第 7 次迁移：data_sources.kind 加 flight
-- Next.js RSC 页面（opcquan.com）数据在 __next_f Flight payload 里，不是 HTML DOM

ALTER TABLE data_sources DROP CONSTRAINT IF EXISTS data_sources_kind_check;
ALTER TABLE data_sources ADD CONSTRAINT data_sources_kind_check
  CHECK (kind IN ('rss','json-api','csv','url-quote','html-scrape','flight'));
