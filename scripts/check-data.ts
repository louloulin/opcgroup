import "./_env";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) { console.log('MISSING ENV'); process.exit(1); }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const r1 = await admin.from('review_queue').select('status');
  const groups: Record<string,number> = {};
  for (const r of r1.data || []) { const s = String(r.status); groups[s]=(groups[s]||0)+1; }
  console.log('review_queue:', JSON.stringify(groups));

  const r2 = await admin.from('extracted_items').select('target_type,status');
  const bt: Record<string,number> = {}, bs: Record<string,number> = {};
  for (const r of r2.data || []) { const t=String(r.target_type), s=String(r.status); bt[t]=(bt[t]||0)+1; bs[s]=(bs[s]||0)+1; }
  console.log('extracted_items by target:', JSON.stringify(bt));
  console.log('extracted_items by status:', JSON.stringify(bs));

  const r3 = await admin.from('data_sources').select('id,name,kind,target_type,enabled,last_run_at,last_run_status,last_error');
  const byKind: Record<string,number> = {}, byTarget: Record<string,number> = {}, byRun: Record<string,number> = {};
  for (const d of r3.data || []) {
    byKind[String(d.kind)]=(byKind[String(d.kind)]||0)+1;
    byTarget[String(d.target_type)]=(byTarget[String(d.target_type)]||0)+1;
    byRun[String(d.last_run_status||'none')]=(byRun[String(d.last_run_status||'none')]||0)+1;
  }
  console.log('data_sources:', r3.data?.length, 'byKind:', JSON.stringify(byKind), 'byTarget:', JSON.stringify(byTarget), 'byRun:', JSON.stringify(byRun));
  const dsErrors = (r3.data||[]).filter((d:any) => d.last_error).map((d:any) => ({name:d.name,kind:d.kind,target:d.target_type,enabled:d.enabled,error:(d.last_error||'').slice(0,100)}));
  console.log('ds with last_error:', dsErrors.length, JSON.stringify(dsErrors.slice(0,8)));

  const r4 = await admin.from('ai_models').select('id,label,provider,model_name,is_default,enabled');
  console.log('ai_models total:', r4.data?.length, 'defaults:', (r4.data||[]).filter((m:any)=>m.is_default).map((m:any)=>m.label));

  for (const t of ['products','news','communities','events','tools','venues','radar_issues']) {
    const { count } = await admin.from(t).select('*', { count: 'exact', head: true });
    console.log(t + ':', count);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
