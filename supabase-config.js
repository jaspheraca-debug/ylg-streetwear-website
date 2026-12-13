
// YLG Supabase public connection settings
const YLG_SUPABASE_URL = "https://ejdseewhatlsmtvtcbqa.supabase.co";
const YLG_SUPABASE_ANON_KEY = "sb_publishable_cPVTKUh_nju3kHMOH_gMgg_NWsNYKL8";

// Create and expose the Supabase connection
window.ylgSupabase = window.supabase.createClient(
  YLG_SUPABASE_URL,
  YLG_SUPABASE_ANON_KEY
);

// Keep the existing variable name available to other scripts
const ylgSupabase = window.ylgSupabase;

console.log("YLG Supabase connected successfully!");
