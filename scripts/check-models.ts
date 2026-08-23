import "./_env";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: models } = await admin.from('ai_models').select('id,label,provider,model_name,is_default,enabled,api_key,base_url');
  console.log('=== ai_models ===');
  for (const m of models || []) {
    console.log(`  ${m.label} | ${m.provider}/${m.model_name} | default=${m.is_default} | enabled=${m.enabled} | has_key=${!!m.api_key}`);
  }
  console.log('');

  // Check if any model has is_default=true
  const defaults = (models || []).filter((m:any) => m.is_default);
  console.log('default models:', defaults.length);
  if (defaults.length === 0) {
    console.log('WARNING: No default model set! Mastra agents will fall back to env vars only.');
  }

  // Check review_queue + extracted_items for a sample pending item
  const { data: pending } = await admin.from('review_queue').select('id,target_type,extracted_item_id').eq('status','pending').limit(3);
  console.log('\n=== Sample pending review items ===');
  for (const p of pending || []) {
    const { data: ei } = await admin.from('extracted_items').select('id,title,url,target_type').eq('id', p.extracted_item_id).maybeSingle();
    console.log(`  queue_id=${p.id} type=${p.target_type} title=${ei?.title?.slice(0,50)}`);
  }

  // Check audit_log
  const { count: auditCount } = await admin.from('audit_log').select('*', { count: 'exact', head: true });
  console.log('\naudit_log count:', auditCount);
}

main().catch(e => { console.error(e); process.exit(1); });
