import { useEffect, useMemo, useState } from 'react';
import type {
  AdminDirectoryEntry,
  AdminRole,
  SuperadminAlertMode,
} from '../data/siteData';
import {
  linkAdminAuthUser,
  saveAdminDirectoryEntry,
  triggerDailySummaryEmail,
  unlinkAdminAuthUser,
  updateSuperadminAlertMode,
  type AdminAuthUser,
  type AdminRequestsBundle,
} from '../lib/supabase';

interface AdminTeamRoutingPanelProps {
  adminUser: AdminAuthUser;
  bundle: AdminRequestsBundle;
  onRefresh: () => Promise<void>;
  onStatusBanner: (status: { type: 'ok' | 'bad'; text: string } | null) => void;
}

const emptyAdminDraft = (): AdminDirectoryEntry => ({
  adminKey: '',
  name: '',
  roleTitle: '',
  adminRole: 'admin',
  email: '',
  telegram: '',
  specialties: [],
  superadminAlertMode: 'all',
  isActive: true,
});

export default function AdminTeamRoutingPanel({
  adminUser,
  bundle,
  onRefresh,
  onStatusBanner,
}: AdminTeamRoutingPanelProps) {
  const directory = bundle.directory;
  const superadminEntry = useMemo(
    () => directory.find((d) => d.adminRole === 'superadmin') || directory[0],
    [directory],
  );

  const [alertMode, setAlertMode] = useState<SuperadminAlertMode>(
    superadminEntry?.superadminAlertMode || 'all',
  );
  const [adminDraft, setAdminDraft] = useState<AdminDirectoryEntry>(emptyAdminDraft);
  const [specialtiesText, setSpecialtiesText] = useState('');
  const [editingAdminKey, setEditingAdminKey] = useState<string | null>(null);
  const [linkUidTargetKey, setLinkUidTargetKey] = useState<string | null>(null);
  const [linkUidValue, setLinkUidValue] = useState('');
  const [savingAdmins, setSavingAdmins] = useState(false);

  useEffect(() => {
    setAlertMode(superadminEntry?.superadminAlertMode || 'all');
  }, [superadminEntry?.superadminAlertMode]);

  if (!adminUser.isSuperadmin) return null;

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <div className="admin-grid">
        <div className="card">
          <h3>Superadmin Email Alert Preferences</h3>
          <p style={{ fontSize: '.9rem', marginBottom: 14 }}>
            Choose whether Ermias Gesgis (<code>ermiasgesgis@gmail.com</code>) receives an immediate email copy of
            every routed request or a daily summary digest.
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            <label className="privacy-check">
              <input
                type="radio"
                name="sa-alert-mode"
                checked={alertMode === 'all'}
                onChange={() => setAlertMode('all')}
              />
              <span>
                <strong>Immediate Alert on Every Request:</strong> Receive an instant CC copy whenever any client
                request is routed to an admin.
              </span>
            </label>
            <label className="privacy-check">
              <input
                type="radio"
                name="sa-alert-mode"
                checked={alertMode === 'daily'}
                onChange={() => setAlertMode('daily')}
              />
              <span>
                <strong>Daily Summary Digest:</strong> Only assigned admins get instant emails; Superadmin receives
                all requests in the Admin Portal + daily digest.
              </span>
            </label>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn sm"
              disabled={savingAdmins}
              onClick={() => {
                setSavingAdmins(true);
                onStatusBanner(null);
                void updateSuperadminAlertMode(alertMode)
                  .then(onRefresh)
                  .then(() =>
                    onStatusBanner({
                      type: 'ok',
                      text:
                        alertMode === 'all'
                          ? 'Superadmin alerts set to Immediate Copy for all incoming requests.'
                          : 'Superadmin alerts set to Daily Summary Digest.',
                    }),
                  )
                  .catch((err) =>
                    onStatusBanner({
                      type: 'bad',
                      text: err instanceof Error ? err.message : 'Unable to save preference.',
                    }),
                  )
                  .finally(() => setSavingAdmins(false));
              }}
            >
              Save Alert Preference
            </button>
            <button
              type="button"
              className="btn o sm"
              disabled={savingAdmins}
              onClick={() => {
                setSavingAdmins(true);
                onStatusBanner(null);
                void triggerDailySummaryEmail()
                  .then((res) => {
                    if (res.delivered) {
                      onStatusBanner({
                        type: 'ok',
                        text: `Daily summary email sent (${res.count ?? 0} request(s) from the past 24 hours).`,
                      });
                    } else {
                      onStatusBanner({
                        type: 'bad',
                        text: `Summary email skipped (${res.reason || 'Deploy Edge Function notify-request with RESEND_API_KEY'}).`,
                      });
                    }
                  })
                  .finally(() => setSavingAdmins(false));
              }}
            >
              Send Daily Summary Now
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Automatic Request Routing Rules</h3>
          <ul className="svc-list" style={{ marginTop: 10 }}>
            <li>
              <strong>1. Web / E-commerce / Software / Website Design:</strong> Routes to Ermias Gesgis
            </li>
            <li>
              <strong>2. Digital Marketing / Advertising / Client Relations / Marketing Strategy:</strong> Routes to Abdurahman
            </li>
            <li>
              <strong>3. Video Editing &amp; Production / Photography &amp; Videography / Promotional Video:</strong> Routes to Abel
            </li>
            <li>
              <strong>4. Social Media Management / Content Planning / Audience Engagement:</strong> Routes to Fikadu
            </li>
            <li>
              <strong>5. Multiple / Not Sure Yet:</strong> Routes to Ermias (Superadmin) &amp; auto-CCs admins matched by keywords
            </li>
          </ul>
        </div>
      </div>

      <div className="admin-grid">
        <div className="card">
          <h3>{editingAdminKey ? `Edit Admin (${editingAdminKey})` : 'Add Admin to Routing Directory'}</h3>
          <form
            style={{ marginTop: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!adminDraft.name.trim() || !adminDraft.email.trim() || !adminDraft.adminKey.trim()) {
                onStatusBanner({ type: 'bad', text: 'Enter admin key, name, and email.' });
                return;
              }
              setSavingAdmins(true);
              onStatusBanner(null);
              const cleanSpecs = specialtiesText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              void saveAdminDirectoryEntry({
                ...adminDraft,
                specialties: cleanSpecs,
              })
                .then(onRefresh)
                .then(() => {
                  setAdminDraft(emptyAdminDraft());
                  setSpecialtiesText('');
                  setEditingAdminKey(null);
                  onStatusBanner({ type: 'ok', text: 'Admin profile saved.' });
                })
                .catch((err) =>
                  onStatusBanner({
                    type: 'bad',
                    text: err instanceof Error ? err.message : 'Unable to save admin.',
                  }),
                )
                .finally(() => setSavingAdmins(false));
            }}
          >
            <div className="f2">
              <div>
                <label htmlFor="adm-key">Admin Key *</label>
                <input
                  id="adm-key"
                  value={adminDraft.adminKey}
                  disabled={Boolean(editingAdminKey)}
                  onChange={(e) =>
                    setAdminDraft({
                      ...adminDraft,
                      adminKey: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''),
                    })
                  }
                  placeholder="e.g. abdurahman"
                  required
                />
              </div>
              <div>
                <label htmlFor="adm-role">Permission Level *</label>
                <select
                  id="adm-role"
                  value={adminDraft.adminRole}
                  onChange={(e) => setAdminDraft({ ...adminDraft, adminRole: e.target.value as AdminRole })}
                >
                  <option value="admin">Admin (Assigned Requests Only)</option>
                  <option value="superadmin">Superadmin (Full Access &amp; Routing)</option>
                </select>
              </div>
            </div>
            <div className="f2">
              <div>
                <label htmlFor="adm-name">Full Name *</label>
                <input
                  id="adm-name"
                  value={adminDraft.name}
                  onChange={(e) => setAdminDraft({ ...adminDraft, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label htmlFor="adm-email">Notification &amp; Login Email *</label>
                <input
                  id="adm-email"
                  type="email"
                  value={adminDraft.email}
                  onChange={(e) => setAdminDraft({ ...adminDraft, email: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="f2">
              <div>
                <label htmlFor="adm-title">Role Title *</label>
                <input
                  id="adm-title"
                  value={adminDraft.roleTitle}
                  onChange={(e) => setAdminDraft({ ...adminDraft, roleTitle: e.target.value })}
                  required
                />
              </div>
              <div>
                <label htmlFor="adm-tg">Telegram Username</label>
                <input
                  id="adm-tg"
                  value={adminDraft.telegram || ''}
                  onChange={(e) => setAdminDraft({ ...adminDraft, telegram: e.target.value })}
                  placeholder="@username"
                />
              </div>
            </div>
            <div>
              <label htmlFor="adm-specs">Specialties (comma separated)</label>
              <input
                id="adm-specs"
                value={specialtiesText}
                onChange={(e) => setSpecialtiesText(e.target.value)}
                placeholder="Digital marketing, Advertising, Strategy"
              />
            </div>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={adminDraft.isActive}
                onChange={(e) => setAdminDraft({ ...adminDraft, isActive: e.target.checked })}
              />
              <span>Active (receives routing &amp; can sign into Admin Portal)</span>
            </label>
            <div className="row">
              <button className="btn sm" type="submit" disabled={savingAdmins}>
                {savingAdmins ? 'Saving...' : editingAdminKey ? 'Update Admin' : 'Add Admin'}
              </button>
              {editingAdminKey && (
                <button
                  type="button"
                  className="btn o sm"
                  onClick={() => {
                    setEditingAdminKey(null);
                    setAdminDraft(emptyAdminDraft());
                    setSpecialtiesText('');
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="g">
          {directory.map((a) => (
            <div key={a.adminKey} className="card admin-item">
              <div className="admin-item-head">
                <div>
                  <div className="pills" style={{ marginBottom: 6 }}>
                    <span className="pill">{a.adminRole === 'superadmin' ? 'Superadmin' : 'Admin'}</span>
                    {a.linkedUserId ? (
                      <span className="pill req-linked-pill">Auth Linked</span>
                    ) : (
                      <span className="pill w">Pending Auth UUID</span>
                    )}
                    {!a.isActive && <span className="pill w">Inactive</span>}
                  </div>
                  <h3>{a.name}</h3>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn o sm"
                    onClick={() => {
                      setEditingAdminKey(a.adminKey);
                      setAdminDraft(a);
                      setSpecialtiesText(a.specialties.join(', '));
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn o sm"
                    onClick={() => {
                      setLinkUidTargetKey(linkUidTargetKey === a.adminKey ? null : a.adminKey);
                      setLinkUidValue(a.linkedUserId || '');
                    }}
                  >
                    {a.linkedUserId ? 'Update UUID' : 'Link Auth UUID'}
                  </button>
                </div>
              </div>
              <p style={{ fontSize: '.88rem', marginBottom: 4 }}>
                <strong>{a.roleTitle}</strong> &middot; {a.email}
                {a.telegram ? ` · ${a.telegram}` : ''}
              </p>
              {a.specialties.length > 0 && (
                <p style={{ fontSize: '.84rem' }}>{a.specialties.join(' • ')}</p>
              )}
              {linkUidTargetKey === a.adminKey && (
                <div className="req-uid-box">
                  <label htmlFor={`uid-${a.adminKey}`}>Supabase Auth User UUID for {a.name}</label>
                  <div className="row" style={{ marginTop: 6 }}>
                    <input
                      id={`uid-${a.adminKey}`}
                      value={linkUidValue}
                      onChange={(e) => setLinkUidValue(e.target.value)}
                      placeholder="Paste Auth -> Users UUID here"
                    />
                    <button
                      type="button"
                      className="btn sm"
                      disabled={savingAdmins}
                      onClick={() => {
                        setSavingAdmins(true);
                        onStatusBanner(null);
                        void linkAdminAuthUser(linkUidValue, a)
                          .then(onRefresh)
                          .then(() => {
                            setLinkUidTargetKey(null);
                            onStatusBanner({
                              type: 'ok',
                              text: `${a.name} can now sign into #/admin with their email and password.`,
                            });
                          })
                          .catch((err) =>
                            onStatusBanner({
                              type: 'bad',
                              text: err instanceof Error ? err.message : 'Unable to link UUID.',
                            }),
                          )
                          .finally(() => setSavingAdmins(false));
                      }}
                    >
                      Save Link
                    </button>
                    {a.linkedUserId && a.linkedUserId !== adminUser.userId && (
                      <button
                        type="button"
                        className="btn sm admin-danger"
                        disabled={savingAdmins}
                        onClick={() => {
                          setSavingAdmins(true);
                          void unlinkAdminAuthUser(a.linkedUserId!)
                            .then(onRefresh)
                            .then(() => {
                              setLinkUidTargetKey(null);
                              onStatusBanner({ type: 'ok', text: `Auth access revoked for ${a.name}.` });
                            })
                            .catch((err) =>
                              onStatusBanner({
                                type: 'bad',
                                text: err instanceof Error ? err.message : 'Unable to unlink account.',
                              }),
                            )
                            .finally(() => setSavingAdmins(false));
                        }}
                      >
                        Revoke Access
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
