import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "روش درخواست مجاز نیست." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authorization) return reply({ error: "تنظیمات امن سرویس کامل نیست." }, 500);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) return reply({ error: "نشست ورود معتبر نیست." }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply({ error: "درخواست نامعتبر است." }, 400); }
  const action = String(input.action || "");
  const sessionId = String(input.session_id || "");
  if (!/^[a-zA-Z0-9-]{24,80}$/.test(sessionId)) return reply({ error: "شناسه نشست معتبر نیست." }, 400);

  if (action === "claim") {
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("is_active,expires_at").eq("id", authData.user.id).maybeSingle();
    const expired = profile?.expires_at && new Date(profile.expires_at).getTime() <= Date.now();
    if (profileError || !profile || !profile.is_active || expired) return reply({ error: "حساب کاربری فعال نیست." }, 403);
    const { error } = await admin.from("active_device_sessions").upsert({
      user_id: authData.user.id, session_id: sessionId, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) return reply({ error: "ثبت نشست این موبایل انجام نشد." }, 500);
    return reply({ success: true, active: true });
  }

  if (action === "validate") {
    const { data, error } = await admin.from("active_device_sessions")
      .select("session_id").eq("user_id", authData.user.id).maybeSingle();
    if (error) return reply({ error: "بررسی نشست انجام نشد." }, 500);
    return reply({ success: true, active: !!data && data.session_id === sessionId });
  }

  return reply({ error: "عملیات ناشناخته است." }, 400);
});
