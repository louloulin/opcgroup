import "./_env";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Enable the "DeepSeek · deepseek-chat" model (first one) as default
  const { data: models } = await admin.from('ai_models').select('id,label,provider,model_name').limit(1);
  if (!models?.length) { console.log('no models'); return; }
  const target = models[0];
  console.log('Enabling:', target.label, target.id);

  // Set as default + enabled
  const { error } = await admin.from('ai_models').update({ is_default: true, enabled: true }).eq('id', target.id);
  if (error) { console.error('update failed:', error.message); return; }
  console.log('OK: model', target.id, 'is now default + enabled');

  // Verify
  const { data: verify } = await admin.from('ai_models').select('id,label,is_default,enabled').eq('is_default', true);
  console.log('Default models after:', verify?.length, verify?.map((m:any)=>m.label));
}

main().catch(e => { console.error(e); process.exit(1); });
