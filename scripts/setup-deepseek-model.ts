import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(process.cwd(), '.env.local') });

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, serviceKey);

async function main() {
  // 1. Find the enabled model
  const { data: enabled } = await supabase
    .from('ai_models')
    .select('id,label,provider,model_name,is_default,enabled,base_url,api_key')
    .eq('enabled', true)
    .single();

  console.log('=== Current enabled model ===');
  console.log(JSON.stringify(enabled, null, 2));

  if (!enabled) {
    console.log('No enabled model found, creating one...');
    const { data: created, error } = await supabase
      .from('ai_models')
      .insert({
        label: 'DeepSeek · deepseek-v4-flash',
        provider: 'deepseek',
        model_name: 'deepseek-v4-flash',
        base_url: 'https://api.deepseek.com/v1',
        api_key: 'sk-fabe74453fb743d58f15cc385ba69c6c',
        enabled: true,
        is_default: true,
      })
      .select()
      .single();
    if (error) { console.error('Insert error:', error); return; }
    console.log('Created:', JSON.stringify(created, null, 2));
    return;
  }

  // 2. Update it with real key + new model
  const { data: updated, error } = await supabase
    .from('ai_models')
    .update({
      label: 'DeepSeek · deepseek-v4-flash',
      provider: 'deepseek',
      model_name: 'deepseek-v4-flash',
      base_url: 'https://api.deepseek.com/v1',
      api_key: 'sk-fabe74453fb743d58f15cc385ba69c6c',
      enabled: true,
      is_default: true,
    })
    .eq('id', enabled.id)
    .select()
    .single();

  if (error) { console.error('Update error:', error); return; }
  console.log('=== Updated model ===');
  console.log(JSON.stringify(updated, null, 2));

  // 3. Disable all other models
  const { error: disableErr, count } = await supabase
    .from('ai_models')
    .update({ enabled: false, is_default: false })
    .neq('id', updated.id)
    .select('id', { count: 'exact' });
  if (disableErr) { console.error('Disable error:', disableErr); }
  else { console.log('Disabled', count, 'other model(s).'); }
}

main();
