import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function main() {
  // 1. Fix opcquan plaza product source: change kind from url-quote to flight
  //    (flight uses agent to navigate, more resilient than raw fetchUrl)
  const { data: plaza } = await supabase
    .from('data_sources')
    .select('id,name,kind,url')
    .ilike('name', '%广场%')
    .single();
  if (plaza) {
    console.log('Fixing opcquan plaza:', plaza.name, 'kind=', plaza.kind, 'url=', plaza.url);
    await supabase.from('data_sources')
      .update({ kind: 'flight', last_error: null, enabled: true })
      .eq('id', plaza.id);
    console.log('  -> kind=flight, error cleared, enabled');
  }

  // 2. Enable per-city venue sources (opcquan 同城 · 北京/深圳)
  const { data: venues } = await supabase
    .from('data_sources')
    .select('id,name,kind,enabled')
    .ilike('name', '%同城%');
  for (const v of venues || []) {
    if (!v.enabled) {
      console.log('Enabling venue source:', v.name);
      await supabase.from('data_sources')
        .update({ enabled: true, last_error: null })
        .eq('id', v.id);
    }
  }

  // 3. Replace RSSHub sources with direct RSS feeds
  const replacements: Record<string, { url: string; kind: string; note: string }> = {
    'SegmentFault 活动 (RSSHub)': {
      url: 'https://segmentfault.com/events/feed',
      kind: 'rss',
      note: 'Direct RSS, no RSSHub needed'
    },
    '36氪 创投事件 (RSSHub)': {
      url: 'https://36kr.com/feed',
      kind: 'rss',
      note: 'Direct RSS, no RSSHub needed'
    },
    'GitHub Trending (RSSHub)': {
      url: 'https://github.com/trending',
      kind: 'flight',
      note: 'Flight scrape, no RSSHub needed'
    },
    'GitHub Topics: ai-agent': {
      url: 'https://github.com/topics/ai-agent',
      kind: 'flight',
      note: 'Flight scrape, no RSSHub needed'
    },
    'Gitee 推荐 (RSSHub)': {
      url: 'https://gitee.com/explore',
      kind: 'flight',
      note: 'Flight scrape, no RSSHub needed'
    },
    'GitHub OPC releases (atom)': {
      url: 'https://github.com/opc-group/opc-group/releases.atom',
      kind: 'rss',
      note: 'Direct Atom feed'
    },
  };

  for (const [namePat, repl] of Object.entries(replacements)) {
    const { data: srcs } = await supabase
      .from('data_sources')
      .select('id,name,kind,url')
      .ilike('name', `%${namePat.split(' ')[0]}%`);
    for (const s of srcs || []) {
      if (s.name.includes(namePat.split(' (')[0]) || s.name === namePat) {
        console.log(`Replacing ${s.name}: ${s.url} -> ${repl.url} (${repl.note})`);
        await supabase.from('data_sources')
          .update({ url: repl.url, kind: repl.kind, last_error: null, enabled: true })
          .eq('id', s.id);
      }
    }
  }

  console.log('\nDone. Running check-data to verify...');
}
main();
