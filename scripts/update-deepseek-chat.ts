import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(process.cwd(), '.env.local') });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function main() {
  const { data: current } = await supabase
    .from('ai_models')
    .select('id,label,model_name')
    .eq('is_default', true)
    .single();

  if (!current) { console.error('No default model'); return; }

  const { data: updated, error } = await supabase
    .from('ai_models')
    .update({
      label: 'DeepSeek · deepseek-chat (V4)',
      model_name: 'deepseek-chat',
    })
    .eq('id', current.id)
    .select()
    .single();

  if (error) { console.error('Update error:', error); return; }
  console.log('Updated:', updated.label, '|', updated.provider, '/', updated.model_name);
}
main();
