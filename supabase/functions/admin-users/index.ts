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

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authorization = req.headers.get("Authorization");
  if (!authorization || !serviceKey || !url || !anonKey) return reply({ error: "تنظیمات امن سرویس کامل نیست." }, 500);

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return reply({ error: "برای این عملیات ابتدا وارد حساب مدیر شوید." }, 401);

  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: profileError } = await adminClient
    .from("profiles")
    .select("role,is_active,expires_at")
    .eq("id", callerData.user.id)
    .maybeSingle();

  const callerExpired = callerProfile?.expires_at && new Date(callerProfile.expires_at).getTime() <= Date.now();
  if (profileError || !callerProfile || callerProfile.role !== "admin" || !callerProfile.is_active || callerExpired) {
    return reply({ error: "فقط مدیر اصلی اجازه مدیریت کاربران را دارد." }, 403);
  }

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply({ error: "درخواست نامعتبر است." }, 400); }
  const action = String(input.action || "");

  if (action === "create_user") {
    const email = String(input.email || "").trim().toLowerCase();
    const password = String(input.password || "");
    const fullName = String(input.full_name || "").trim().slice(0, 100);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "ایمیل معتبر وارد کنید." }, 400);
    if (password.length < 8) return reply({ error: "رمز عبور باید حداقل ۸ نویسه داشته باشد." }, 400);
    const { data, error } = await adminClient.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: fullName },
    });
    if (error) return reply({ error: error.message }, 400);
    if (input.expires_at) {
      const { error: updateError } = await adminClient.from("profiles")
        .update({ full_name: fullName, expires_at: String(input.expires_at) })
        .eq("id", data.user.id);
      if (updateError) return reply({ error: "حساب ساخته شد اما تاریخ انقضا ثبت نشد؛ فهرست را تازه کنید." }, 500);
    } else if (fullName) {
      await adminClient.from("profiles").update({ full_name: fullName }).eq("id", data.user.id);
    }
    return reply({ success: true, user_id: data.user.id });
  }

  const targetId = String(input.user_id || "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(targetId)) return reply({ error: "شناسه کاربر نامعتبر است." }, 400);
  const { data: target, error: targetError } = await adminClient
    .from("profiles").select("id,role").eq("id", targetId).maybeSingle();
  if (targetError || !target || target.role === "admin") return reply({ error: "کاربر موردنظر پیدا نشد یا قابل ویرایش نیست." }, 404);

  if (action === "update_user") {
    const fullName = String(input.full_name || "").trim().slice(0, 100);
    const active = input.is_active === true;
    const expiresAt = input.expires_at ? String(input.expires_at) : null;
    if (expiresAt && Number.isNaN(Date.parse(expiresAt))) return reply({ error: "تاریخ انقضا معتبر نیست." }, 400);
    const { error } = await adminClient.from("profiles")
      .update({ full_name: fullName, is_active: active, expires_at: expiresAt, updated_at: new Date().toISOString() })
      .eq("id", targetId);
    if (error) return reply({ error: "ذخیره تغییرات کاربر انجام نشد." }, 500);
    await adminClient.auth.admin.updateUserById(targetId, { user_metadata: { full_name: fullName } });
    return reply({ success: true });
  }

  if (action === "update_password") {
    const password = String(input.password || "");
    if (password.length < 8) return reply({ error: "رمز عبور باید حداقل ۸ نویسه داشته باشد." }, 400);
    const { error } = await adminClient.auth.admin.updateUserById(targetId, { password });
    if (error) return reply({ error: "تغییر رمز عبور انجام نشد." }, 400);
    return reply({ success: true });
  }

  return reply({ error: "عملیات ناشناخته است." }, 400);
});
