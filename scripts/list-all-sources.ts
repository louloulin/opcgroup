import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(process.cwd(), '.env.local') });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function main() {
  const { data } = await supabase.from('data_sources').select('id,name,kind,target,url,enabled,last_error').order('name');
  for (const s of (data || [])) {
    console.log(`[${s.enabled ? 'ON ' : 'OFF'}] ${s.kind.padEnd(10)} ${s.target.padEnd(10)} ${s.name}`);
    console.log(`       url: ${s.url || '(none)'}`);
    if (s.last_error) console.log(`       err: ${s.last_error.slice(0, 100)}`);
    console.log();
  }
}
main();
