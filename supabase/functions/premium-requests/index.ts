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
  if (authError || !authData.user) return reply({ error: "ابتدا وارد حساب کاربری شوید." }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role,is_active,expires_at").eq("id", authData.user.id).maybeSingle();
  const expired = profile?.expires_at && new Date(profile.expires_at).getTime() <= Date.now();
  if (profileError || !profile || !profile.is_active || expired) return reply({ error: "حساب کاربری فعال نیست." }, 403);

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply({ error: "درخواست نامعتبر است." }, 400); }
  const action = String(input.action || "");

  if (action === "submit") {
    const months = Number(input.requested_months);
    const amount = Number(input.amount);
    const currency = String(input.currency || "AFN").trim().toUpperCase().slice(0, 8);
    const reference = String(input.payment_reference || "").trim().slice(0, 100);
    const note = String(input.payment_note || "").trim().slice(0, 500);
    if (![1, 6, 12, 9999].includes(months)) return reply({ error: "مدت اشتراک معتبر نیست." }, 400);
    const expectedAmount = ({ 1: 50, 6: 250, 12: 450, 9999: 1500 } as Record<number, number>)[months];
    if (currency !== 'AFN' || amount !== expectedAmount) return reply({ error: "مبلغ با تعرفه رسمی این طرح مطابقت ندارد." }, 400);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) return reply({ error: "مبلغ پرداخت معتبر نیست." }, 400);
    if (!reference) return reply({ error: "شماره پیگیری یا شناسه پرداخت را وارد کنید." }, 400);
    const { data: pending } = await admin.from("premium_requests").select("id")
      .eq("user_id", authData.user.id).eq("status", "pending").limit(1);
    if (pending?.length) return reply({ error: "یک درخواست شما هنوز در انتظار بررسی است." }, 409);
    const { data, error } = await admin.from("premium_requests").insert({
      user_id: authData.user.id, requested_months: months, amount, currency,
      payment_reference: reference, payment_note: note,
    }).select("id,status,requested_months,amount,currency,payment_reference,payment_note,created_at").single();
    if (error) return reply({ error: "ثبت درخواست انجام نشد. دستور SQL مربوط به اشتراک را در Supabase اجرا کنید." }, 500);
    return reply({ success: true, request: data });
  }

  if (action === "list") {
    const isAdmin = profile.role === "admin";
    let query = admin.from("premium_requests")
      .select("id,user_id,requested_months,amount,currency,payment_reference,payment_note,status,admin_note,approved_at,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (!isAdmin) query = query.eq("user_id", authData.user.id);
    const { data, error } = await query;
    if (error) return reply({ error: "خواندن درخواست‌ها انجام نشد." }, 500);
    const userIds = [...new Set((data || []).map((item) => item.user_id))];
    const { data: profiles } = userIds.length
      ? await admin.from("profiles").select("id,email,full_name").in("id", userIds)
      : { data: [] };
    const profileById = new Map((profiles || []).map((item) => [item.id, item]));
    const requests = (data || []).map((item) => ({ ...item, profiles: profileById.get(item.user_id) || null }));
    return reply({ success: true, requests });
  }

  if (action === "approve" || action === "reject") {
    if (profile.role !== "admin") return reply({ error: "فقط مدیر اصلی می‌تواند درخواست را بررسی کند." }, 403);
    const requestId = String(input.request_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestId)) return reply({ error: "شناسه درخواست معتبر نیست." }, 400);
    const adminNote = String(input.admin_note || "").trim().slice(0, 500);
    const { data: request, error: requestError } = await admin.from("premium_requests")
      .select("id,user_id,status,requested_months").eq("id", requestId).maybeSingle();
    if (requestError || !request) return reply({ error: "درخواست پیدا نشد." }, 404);
    if (request.status !== "pending") return reply({ error: "این درخواست قبلاً بررسی شده است." }, 409);

    if (action === "approve") {
      const months = Number(input.approved_months || request.requested_months);
      if (![1, 6, 12, 9999].includes(months)) return reply({ error: "مدت اشتراک معتبر نیست." }, 400);
      const { data: target, error: targetError } = await admin.from("profiles")
        .select("subscription_plan,subscription_expires_at").eq("id", request.user_id).maybeSingle();
      if (targetError || !target) return reply({ error: "پروفایل کاربر پیدا نشد." }, 404);
      let expiresAt: string | null = null;
      if (months !== 9999) {
        const now = new Date();
        const currentExpiry = target.subscription_plan === "premium" && target.subscription_expires_at
          ? new Date(target.subscription_expires_at) : now;
        const start = currentExpiry > now ? currentExpiry : now;
        start.setUTCMonth(start.getUTCMonth() + months);
        expiresAt = start.toISOString();
      }
      const { error: planError } = await admin.from("profiles").update({
        subscription_plan: "premium",
        subscription_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      }).eq("id", request.user_id);
      if (planError) return reply({ error: "فعال‌سازی طرح ویژه انجام نشد." }, 500);
      const { error: updateError } = await admin.from("premium_requests").update({
        status: "approved", approved_by: authData.user.id, approved_at: new Date().toISOString(),
        admin_note: adminNote, updated_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "pending");
      if (updateError) return reply({ error: "طرح فعال شد اما ثبت نهایی درخواست انجام نشد؛ سوابق را بررسی کنید." }, 500);
      return reply({ success: true, status: "approved", subscription_plan: "premium", subscription_expires_at: expiresAt });
    }

    const { error: rejectError } = await admin.from("premium_requests").update({
      status: "rejected", approved_by: authData.user.id, approved_at: new Date().toISOString(),
      admin_note: adminNote, updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "pending");
    if (rejectError) return reply({ error: "رد درخواست ثبت نشد." }, 500);
    return reply({ success: true, status: "rejected" });
  }

  return reply({ error: "عملیات ناشناخته است." }, 400);
});
