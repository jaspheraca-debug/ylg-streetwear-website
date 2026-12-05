// YLG Supabase public connection settings. Never put a service_role/secret key here.
const YLG_SUPABASE_URL = "https://ejdseewhatlsmtvtcbqa.supabase.co";
const YLG_SUPABASE_ANON_KEY = "sb_publishable_cPVTKUh_nju3kHMOH_gMgg_NWsNYKL8";
const ylgSupabase = window.supabase.createClient(YLG_SUPABASE_URL, YLG_SUPABASE_ANON_KEY);
