import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safePortalUrl(rawBase: unknown, tab = 'requests', itemParam?: { key: string; value: string }): string {
  const fallback = 'https://ezondigitalsolutions.com';
  let origin = fallback;
  if (typeof rawBase === 'string') {
    try {
      const parsed = new URL(rawBase);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origin = parsed.origin;
      }
    } catch {
      origin = fallback;
    }
  }
  const suffix = itemParam?.value
    ? `?tab=${encodeURIComponent(tab)}&${encodeURIComponent(itemParam.key)}=${encodeURIComponent(itemParam.value)}`
    : `?tab=${encodeURIComponent(tab)}`;
  return `${origin}/#/admin${suffix}`;
}

async function isSuperadminCaller(
  req: Request,
  adminClient: ReturnType<typeof createClient>,
  allowCron = false,
): Promise<boolean> {
  if (allowCron) {
    const cronSecret = Deno.env.get('CRON_SECRET') || '';
    const headerSecret = req.headers.get('x-cron-secret') || '';
    if (cronSecret && headerSecret && headerSecret === cronSecret) return true;
  }
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const { data: userData } = await adminClient.auth.getUser(token);
  if (!userData?.user) return false;
  const { data: adminRow } = await adminClient
    .from('admin_users')
    .select('admin_role, email, is_active')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  return Boolean(
    adminRow &&
      adminRow.is_active &&
      (adminRow.admin_role === 'superadmin' || String(adminRow.email).toLowerCase() === 'ermiasgesgis@gmail.com'),
  );
}

async function sendResendEmail(
  apiKey: string,
  fromEmail: string,
  to: string[],
  cc: string[],
  replyTo: string | undefined,
  subject: string,
  html: string,
  text: string,
): Promise<{ ok: boolean; error?: string }> {
  const payload: Record<string, unknown> = {
    from: fromEmail,
    to,
    subject,
    html,
    text,
  };
  if (cc.length > 0) payload.cc = cc;
  if (replyTo) payload.reply_to = replyTo;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      return { ok: false, error: errText.slice(0, 200) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'fetch_failed' };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim();
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  const resendApiKey = (Deno.env.get('RESEND_API_KEY') || '').trim();
  const fromEmail = (Deno.env.get('EZON_FROM_EMAIL') || 'EZON Notifications <onboarding@resend.dev>').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false, delivered: false, reason: 'missing_supabase_env' }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const action = typeof body.action === 'string' ? body.action : 'new_request';

  if (action === 'health') {
    const { error: pingErr } = await adminClient.from('service_requests').select('id').limit(1);
    return new Response(
      JSON.stringify({
        ok: true,
        hasSupabaseEnv: Boolean(supabaseUrl && serviceRoleKey),
        hasResendKey: Boolean(resendApiKey),
        dbReadable: !pingErr,
        dbError: pingErr ? pingErr.message : undefined,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  if (action === 'daily_summary') {
    const authorized = await isSuperadminCaller(req, adminClient, true);
    if (!authorized) {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!resendApiKey) {
      return new Response(JSON.stringify({ ok: false, delivered: false, reason: 'email_provider_not_configured' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [{ data: recent }, { data: supers }] = await Promise.all([
      adminClient
        .from('service_requests')
        .select('id, name, email, service, assigned_admin, status, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false }),
      adminClient
        .from('admin_directory')
        .select('admin_key, name, email')
        .eq('admin_role', 'superadmin')
        .eq('is_active', true),
    ]);

    const superEmails = (supers || []).map((s) => String(s.email)).filter(Boolean);
    if (superEmails.length === 0) superEmails.push('ermiasgesgis@gmail.com');

    const rows = recent || [];
    const portalHome = safePortalUrl(body.portalBaseUrl);
    const itemsHtml =
      rows.length === 0
        ? '<p>No new service requests arrived in the past 24 hours.</p>'
        : `<ul>${rows
            .map(
              (r) =>
                `<li><strong>${escapeHtml(String(r.name))}</strong> — ${escapeHtml(String(r.service))} (Routed to: ${escapeHtml(
                  String(r.assigned_admin),
                )}, Status: ${escapeHtml(String(r.status))})</li>`,
            )
            .join('')}</ul>`;

    const html = `
      <div style="font-family:Montserrat,Arial,sans-serif;color:#0B1630;max-width:640px;margin:0 auto;padding:24px;border:1px solid #d8eaf9;border-radius:12px;">
        <h2 style="color:#095B9F;margin-top:0;">EZON Daily Request Summary</h2>
        <p style="color:#686969;">${rows.length} request(s) received in the last 24 hours.</p>
        ${itemsHtml}
        <p style="margin-top:20px;">
          <a href="${portalHome}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#095B9F;color:#fff;text-decoration:none;font-weight:700;">Open EZON Admin Portal</a>
        </p>
      </div>
    `;
    const text = `EZON Daily Summary (${rows.length} requests in the past 24h)\nOpen Admin Portal: ${portalHome}\n\n${rows
      .map((r) => `- ${r.name} | ${r.service} | Routed to: ${r.assigned_admin} | Status: ${r.status}`)
      .join('\n')}`;

    const sent = await sendResendEmail(
      resendApiKey,
      fromEmail,
      superEmails,
      [],
      undefined,
      `EZON Daily Requests Summary (${rows.length})`,
      html,
      text,
    );

    return new Response(JSON.stringify({ ok: sent.ok, delivered: sent.ok, count: rows.length, error: sent.error }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (action === 'request_assigned') {
    if (!(await isSuperadminCaller(req, adminClient))) {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
    const recipientKeys = Array.isArray(body.recipientKeys) ? body.recipientKeys.map(String).filter(Boolean) : [];
    if (!/^[0-9a-f-]{36}$/i.test(requestId) || recipientKeys.length === 0) {
      return new Response(JSON.stringify({ ok: true, delivered: false, reason: 'missing_target' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!resendApiKey) {
      return new Response(JSON.stringify({ ok: true, delivered: false, reason: 'email_provider_not_configured' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const [{ data: reqRow }, { data: admins }] = await Promise.all([
      adminClient.from('service_requests').select('*').eq('id', requestId).maybeSingle(),
      adminClient.from('admin_directory').select('*').eq('is_active', true),
    ]);
    if (!reqRow || !admins) {
      return new Response(JSON.stringify({ ok: false, delivered: false, reason: 'request_not_found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const emails = (admins as Array<Record<string, unknown>>)
      .filter((a) => recipientKeys.includes(String(a.admin_key)) && a.email)
      .map((a) => String(a.email));
    if (emails.length === 0) {
      return new Response(JSON.stringify({ ok: true, delivered: false, reason: 'no_recipient_email' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const link = safePortalUrl(body.portalBaseUrl, 'requests', { key: 'request', value: requestId });
    const html = `
      <div style="font-family:Montserrat,Arial,sans-serif;color:#0B1630;max-width:640px;margin:0 auto;padding:24px;border:1px solid #d8eaf9;border-top:4px solid #095B9F;border-radius:14px;">
        <h2 style="color:#095B9F;margin-top:0;">Service Request Assigned to You</h2>
        <p><strong>${escapeHtml(String(reqRow.service || ''))}</strong> from <strong>${escapeHtml(String(reqRow.name || ''))}</strong> (${escapeHtml(String(reqRow.email || ''))})</p>
        <p style="background:#F5F7FA;padding:12px 14px;border-left:3px solid #22D1EF;border-radius:8px;">${escapeHtml(String(reqRow.message || '')).replaceAll('\n', '<br/>')}</p>
        <p style="margin-top:18px;"><a href="${link}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#095B9F;color:#fff;text-decoration:none;font-weight:700;">Open Request in Admin Portal</a></p>
      </div>
    `;
    const sent = await sendResendEmail(
      resendApiKey,
      fromEmail,
      emails,
      [],
      reqRow.email ? String(reqRow.email) : undefined,
      `Assigned EZON Service Request: ${reqRow.service} — ${reqRow.name}`,
      html,
      `Service request assigned to you: ${reqRow.service} from ${reqRow.name}\n\nOpen: ${link}`,
    );
    return new Response(JSON.stringify({ ok: sent.ok, delivered: sent.ok, reason: sent.error }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (action === 'task_assigned' || action === 'task_reassigned') {
    if (!(await isSuperadminCaller(req, adminClient))) {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const isReassigned = action === 'task_reassigned';
    const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(taskId)) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid taskId' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!resendApiKey) {
      return new Response(JSON.stringify({ ok: true, delivered: false, reason: 'email_provider_not_configured' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const [{ data: taskRow }, { data: admins }] = await Promise.all([
      adminClient.from('admin_tasks').select('*').eq('id', taskId).maybeSingle(),
      adminClient.from('admin_directory').select('*').eq('is_active', true),
    ]);
    if (!taskRow || !admins) {
      return new Response(JSON.stringify({ ok: false, delivered: false, reason: 'task_not_found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const assignee = (admins as Array<Record<string, unknown>>).find((a) => a.admin_key === taskRow.assigned_to);
    if (!assignee?.email) {
      return new Response(JSON.stringify({ ok: true, delivered: false, reason: 'no_assignee_email' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const link = safePortalUrl(body.portalBaseUrl, 'tasks', { key: 'task', value: taskId });
    const badgeLabel = isReassigned ? 'Task Reassigned' : 'Task Assigned';
    const html = `
      <div style="font-family:Montserrat,Arial,sans-serif;color:#0B1630;max-width:640px;margin:0 auto;padding:24px;border:1px solid #d8eaf9;border-top:4px solid #1786E5;border-radius:14px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;color:#1786E5;text-transform:uppercase;">${badgeLabel}</p>
        <h2 style="color:#095B9F;margin:0 0 12px;">${escapeHtml(String(taskRow.title || ''))}</h2>
        <p><strong>Priority:</strong> ${escapeHtml(String(taskRow.priority || 'Medium'))} &middot; <strong>Status:</strong> ${escapeHtml(String(taskRow.status || 'Pending'))} &middot; <strong>Due:</strong> ${escapeHtml(String(taskRow.due_date || 'No due date'))}</p>
        <p style="background:#F5F7FA;padding:12px 14px;border-left:3px solid #22D1EF;border-radius:8px;">${escapeHtml(String(taskRow.description || '')).replaceAll('\n', '<br/>')}</p>
        <p style="margin-top:18px;"><a href="${link}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#095B9F;color:#fff;text-decoration:none;font-weight:700;">View Task in Admin Portal</a></p>
      </div>
    `;
    const sent = await sendResendEmail(
      resendApiKey,
      fromEmail,
      [String(assignee.email)],
      [],
      undefined,
      `${badgeLabel} (${taskRow.priority}): ${taskRow.title}`,
      html,
      `${badgeLabel} to You: ${taskRow.title}\nPriority: ${taskRow.priority}\nStatus: ${taskRow.status}\nDue: ${taskRow.due_date || '-'}\n\n${taskRow.description || ''}\n\nOpen: ${link}`,
    );
    return new Response(JSON.stringify({ ok: sent.ok, delivered: sent.ok, reason: sent.error }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Default action: notify_new_request (reads verified request record directly from Postgres)
  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid requestId' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const [{ data: reqRow, error: reqErr }, { data: admins }] = await Promise.all([
    adminClient.from('service_requests').select('*').eq('id', requestId).maybeSingle(),
    adminClient.from('admin_directory').select('*').eq('is_active', true),
  ]);

  if (reqErr) {
    return new Response(
      JSON.stringify({ ok: false, delivered: false, reason: `db_error:${reqErr.message}` }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  if (!reqRow) {
    return new Response(JSON.stringify({ ok: false, delivered: false, reason: 'request_not_found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (reqRow.email_status === 'sent') {
    return new Response(JSON.stringify({ ok: true, delivered: true, alreadySent: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (!resendApiKey) {
    await adminClient
      .from('service_requests')
      .update({ email_status: 'fallback_mailto' })
      .eq('id', requestId);
    return new Response(
      JSON.stringify({ ok: true, delivered: false, reason: 'email_provider_not_configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const directory = (admins || []) as Array<Record<string, unknown>>;
  const assignedAdmin = directory.find((a) => a.admin_key === reqRow.assigned_admin);
  const superadmins = directory.filter((a) => a.admin_role === 'superadmin');
  const superadminFallbackEmail = 'ermiasgesgis@gmail.com';

  const toEmail = assignedAdmin?.email ? String(assignedAdmin.email) : superadminFallbackEmail;
  const assignedName = assignedAdmin?.name ? String(assignedAdmin.name) : String(reqRow.assigned_admin);

  const ccSet = new Set<string>();
  const ccKeys = Array.isArray(reqRow.cc_admins) ? (reqRow.cc_admins as string[]) : [];
  for (const ccKey of ccKeys) {
    const match = directory.find((a) => a.admin_key === ccKey);
    if (match?.email && String(match.email).toLowerCase() !== toEmail.toLowerCase()) {
      ccSet.add(String(match.email));
    }
  }
  for (const sa of superadmins) {
    const saEmail = sa.email ? String(sa.email) : '';
    const alertMode = String(sa.superadmin_alert_mode || 'all');
    if (alertMode === 'all' && saEmail && saEmail.toLowerCase() !== toEmail.toLowerCase()) {
      ccSet.add(saEmail);
    }
  }
  if (
    superadmins.length === 0 &&
    toEmail.toLowerCase() !== superadminFallbackEmail.toLowerCase()
  ) {
    ccSet.add(superadminFallbackEmail);
  }

  const portalLink = safePortalUrl(body.portalBaseUrl, 'requests', { key: 'request', value: requestId });
  const safeName = escapeHtml(String(reqRow.name || ''));
  const safeEmail = escapeHtml(String(reqRow.email || ''));
  const safePhone = escapeHtml(String(reqRow.phone || '-'));
  const safeOrg = escapeHtml(String(reqRow.organization || '-'));
  const safeSvc = escapeHtml(String(reqRow.service || ''));
  const safeBudget = escapeHtml(String(reqRow.budget || '-'));
  const safeMsg = escapeHtml(String(reqRow.message || '')).replaceAll('\n', '<br/>');

  const html = `
    <div style="font-family:Montserrat,Arial,sans-serif;color:#0B1630;max-width:640px;margin:0 auto;padding:24px;background:#F5F7FA;">
      <div style="background:#ffffff;border:1px solid #d8eaf9;border-top:4px solid #095B9F;border-radius:14px;padding:24px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;color:#1786E5;text-transform:uppercase;">EZON Request Routing</p>
        <h2 style="margin:0 0 14px;color:#095B9F;">New ${safeSvc} Inquiry</h2>
        <p style="margin:0 0 16px;color:#686969;">Routed to <strong>${escapeHtml(assignedName)}</strong></p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:6px 0;color:#686969;width:130px;"><strong>Client Name:</strong></td><td style="padding:6px 0;">${safeName}</td></tr>
          <tr><td style="padding:6px 0;color:#686969;"><strong>Email:</strong></td><td style="padding:6px 0;">${safeEmail}</td></tr>
          <tr><td style="padding:6px 0;color:#686969;"><strong>Phone:</strong></td><td style="padding:6px 0;">${safePhone}</td></tr>
          <tr><td style="padding:6px 0;color:#686969;"><strong>Organization:</strong></td><td style="padding:6px 0;">${safeOrg}</td></tr>
          <tr><td style="padding:6px 0;color:#686969;"><strong>Service:</strong></td><td style="padding:6px 0;">${safeSvc}</td></tr>
          <tr><td style="padding:6px 0;color:#686969;"><strong>Budget:</strong></td><td style="padding:6px 0;">${safeBudget}</td></tr>
        </table>
        <div style="margin-top:16px;padding:14px;background:#F5F7FA;border-left:3px solid #22D1EF;border-radius:8px;font-size:14px;line-height:1.6;">
          ${safeMsg}
        </div>
        <p style="margin:20px 0 0;">
          <a href="${portalLink}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#095B9F;color:#ffffff;text-decoration:none;font-weight:700;">View Notification in Admin Portal</a>
        </p>
      </div>
    </div>
  `;

  const text = [
    `New EZON Service Request (Routed to ${assignedName})`,
    `Name: ${reqRow.name}`,
    `Email: ${reqRow.email}`,
    `Phone: ${reqRow.phone || '-'}`,
    `Organization: ${reqRow.organization || '-'}`,
    `Service: ${reqRow.service}`,
    `Budget: ${reqRow.budget || '-'}`,
    '',
    'Message:',
    String(reqRow.message || ''),
    '',
    `Open in Admin Portal: ${portalLink}`,
  ].join('\n');

  let emailRes = await sendResendEmail(
    resendApiKey,
    fromEmail,
    [toEmail],
    Array.from(ccSet),
    reqRow.email ? String(reqRow.email) : undefined,
    `New EZON Service Request: ${reqRow.service} — ${reqRow.name}`,
    html,
    text,
  );

  // If multi-recipient delivery fails (e.g. Resend sandbox before domain verification), retry directly to Superadmin.
  if (!emailRes.ok && (toEmail.toLowerCase() !== superadminFallbackEmail.toLowerCase() || ccSet.size > 0)) {
    const superRecipients = superadmins
      .filter((sa) => String(sa.superadmin_alert_mode || 'all') !== 'daily' && sa.email)
      .map((sa) => String(sa.email));
    const fallbackTo = superRecipients.length > 0 ? superRecipients : [superadminFallbackEmail];
    const fallbackRes = await sendResendEmail(
      resendApiKey,
      fromEmail,
      fallbackTo,
      [],
      reqRow.email ? String(reqRow.email) : undefined,
      `New EZON Service Request (Routed to ${assignedName}): ${reqRow.service} — ${reqRow.name}`,
      html,
      text,
    );
    if (fallbackRes.ok) {
      emailRes = fallbackRes;
    }
  }

  await adminClient
    .from('service_requests')
    .update({ email_status: emailRes.ok ? 'sent' : `failed:${emailRes.error || 'send_error'}` })
    .eq('id', requestId);

  return new Response(
    JSON.stringify({ ok: true, delivered: emailRes.ok, reason: emailRes.error }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
});
