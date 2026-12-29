import React, { useState } from 'react';
import { Check, Copy, Globe, History, Lock, Mail, RotateCcw, Wifi, WifiOff, X } from 'lucide-react';
import { CollaboratorPresence, DocCollaboratorAccess, DocumentVersion, FigmaDocument } from '../types/figma';
import { ModernSelect } from './ModernSelect';

const USER_COLORS = ['#0d99ff', '#a259ff', '#0acf83', '#f24e1e', '#f59e0b', '#ec4899'];

interface ShareModalProps {
  open: boolean;
  doc: FigmaDocument;
  isOnline: boolean;
  userName: string;
  userEmail: string;
  userColor: string;
  collaborators: CollaboratorPresence[];
  onChangeProfile: (name: string, color: string, email?: string) => void;
  onInviteEmail: (email: string, role: 'editor' | 'viewer') => void;
  onUpdateAccessRole: (id: string, role: 'editor' | 'viewer' | 'remove') => void;
  onChangeGeneralAccess: (access: 'restricted' | 'anyone-view' | 'anyone-edit') => void;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  doc,
  isOnline,
  userName,
  userEmail,
  userColor,
  collaborators,
  onChangeProfile,
  onInviteEmail,
  onUpdateAccessRole,
  onChangeGeneralAccess,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  if (!open) return null;

  const shareUrl = `${window.location.origin}/?file=${encodeURIComponent(doc.id)}`;
  const sharedList: DocCollaboratorAccess[] = doc.sharedWith || [];
  const generalAccess = doc.generalAccess || 'anyone-edit';

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteEmail.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setInviteError('Please enter a valid email address.');
      return;
    }
    setInviteError(null);
    onInviteEmail(cleaned, inviteRole);
    setInviteSuccess(`Invited ${cleaned} (${inviteRole === 'editor' ? 'Can edit' : 'Can view'})`);
    setInviteEmail('');
    setTimeout(() => setInviteSuccess(null), 2600);
  };

  return (
    <div className="fixed inset-0 z-[190] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="fig-pop-in fig-popover w-full max-w-[460px] overflow-hidden rounded-[13px] border border-white/[0.12] bg-[#2c2c2c] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="truncate text-[13.5px] font-semibold">Share “{doc.name}”</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-[28px] items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#383838] px-2.5 text-[11px] font-medium text-white hover:bg-[#444]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#0acf83]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Link copied' : 'Copy link'}
            </button>
            <button onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Invite by email form */}
          <form onSubmit={handleInviteSubmit} className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c8c8c]" />
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    if (inviteError) setInviteError(null);
                  }}
                  placeholder="Invite by email address…"
                  className="h-[34px] w-full rounded-[7px] border border-white/[0.1] bg-[#222222] pl-8 pr-2.5 text-[12px] text-white outline-none transition-colors focus:border-[#0d99ff]"
                />
              </div>
              <div className="w-[106px] shrink-0">
                <ModernSelect
                  value={inviteRole}
                  options={[
                    { value: 'editor', label: 'Can edit' },
                    { value: 'viewer', label: 'Can view' },
                  ]}
                  onChange={(v) => setInviteRole(v as 'editor' | 'viewer')}
                />
              </div>
              <button
                type="submit"
                className="flex h-[34px] shrink-0 items-center rounded-[7px] bg-[#0d99ff] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#007be5]"
              >
                Invite
              </button>
            </div>
            {inviteError && <p className="text-[11px] text-red-400">{inviteError}</p>}
            {inviteSuccess && <p className="text-[11px] text-[#0acf83]">{inviteSuccess}</p>}
          </form>

          {/* General access */}
          <div className="flex items-center justify-between gap-3 rounded-[9px] border border-white/[0.08] bg-[#242424] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#cfcfcf]">
                {generalAccess === 'restricted' ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5 text-[#0d99ff]" />}
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] font-semibold text-white">
                  {generalAccess === 'restricted' ? 'Only invited people' : 'Anyone with the link'}
                </div>
                <div className="truncate text-[10px] text-[#8c8c8c]">
                  {generalAccess === 'restricted'
                    ? 'Only emails listed below can open'
                    : generalAccess === 'anyone-edit'
                      ? 'Anyone can open and edit live'
                      : 'Anyone can open in view-only mode'}
                </div>
              </div>
            </div>
            <div className="w-[126px] shrink-0">
              <ModernSelect
                value={generalAccess}
                compact
                options={[
                  { value: 'anyone-edit', label: 'Can edit' },
                  { value: 'anyone-view', label: 'Can view' },
                  { value: 'restricted', label: 'Restricted' },
                ]}
                onChange={(v) => onChangeGeneralAccess(v as 'restricted' | 'anyone-view' | 'anyone-edit')}
              />
            </div>
          </div>

          {/* People with access */}
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#b3b3b3]">
              <span>People with access ({1 + sharedList.length + collaborators.length})</span>
              <span className="flex items-center gap-1 text-[10px] font-normal">
                {isOnline ? <Wifi className="h-3 w-3 text-[#0acf83]" /> : <WifiOff className="h-3 w-3 text-amber-400" />}
                {isOnline ? 'Live' : 'Offline'}
              </span>
            </div>
            <div className="max-h-[190px] space-y-2 overflow-y-auto fig-scroll pr-1">
              {/* Owner (You) */}
              <div className="flex items-center justify-between gap-2 rounded-[7px] px-1.5 py-1">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: userColor }}
                  >
                    {userName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium text-white">{userName} <span className="text-[#8c8c8c]">(You)</span></div>
                    <div className="truncate text-[10.5px] text-[#8c8c8c]">{userEmail || 'Add email below'}</div>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-[#8c8c8c]">Owner</span>
              </div>

              {/* Invited emails with editable roles */}
              {sharedList.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-2 rounded-[7px] px-1.5 py-1 hover:bg-white/[0.04]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: member.color }}
                    >
                      {member.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-white">{member.name}</div>
                      <div className="truncate text-[10.5px] text-[#8c8c8c]">{member.email}</div>
                    </div>
                  </div>
                  <div className="w-[104px] shrink-0">
                    <ModernSelect
                      value={member.role}
                      compact
                      options={[
                        { value: 'editor', label: 'Can edit' },
                        { value: 'viewer', label: 'Can view' },
                        { value: 'remove', label: 'Remove' },
                      ]}
                      onChange={(v) => onUpdateAccessRole(member.id, v as 'editor' | 'viewer' | 'remove')}
                    />
                  </div>
                </div>
              ))}

              {/* Active online collaborators */}
              {collaborators.map((c) => (
                <div key={c.clientId} className="flex items-center justify-between gap-2 rounded-[7px] px-1.5 py-1">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: c.color }}
                    >
                      {c.name.slice(0, 1).toUpperCase()}
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#2c2c2c] bg-[#0acf83]" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-white">{c.name}</div>
                      <div className="truncate text-[10.5px] text-[#8c8c8c]">{c.email || 'Active now'}</div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10.5px] text-[#0acf83]">Online</span>
                </div>
              ))}
            </div>
          </div>

          {/* Your profile quick settings */}
          <div className="border-t border-white/[0.08] pt-3.5 space-y-2">
            <div className="text-[10.5px] font-semibold text-[#9e9e9e]">Your profile</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={userName}
                onChange={(e) => onChangeProfile(e.target.value, userColor, userEmail)}
                placeholder="Display name"
                className="h-[30px] rounded-[6px] border border-white/[0.08] bg-[#222222] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0d99ff]"
              />
              <input
                value={userEmail}
                onChange={(e) => onChangeProfile(userName, userColor, e.target.value)}
                placeholder="Your email"
                className="h-[30px] rounded-[6px] border border-white/[0.08] bg-[#222222] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0d99ff]"
              />
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              {USER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeProfile(userName, c, userEmail)}
                  className={`h-5 w-5 rounded-full border-2 transition-transform ${userColor === c ? 'scale-110 border-white' : 'border-transparent opacity-80 hover:opacity-100'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface VersionHistoryModalProps {
  open: boolean;
  versions: DocumentVersion[];
  onSaveSnapshot: (label: string) => void;
  onRestore: (version: DocumentVersion) => void;
  onClose: () => void;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  open,
  versions,
  onSaveSnapshot,
  onRestore,
  onClose,
}) => {
  const [label, setLabel] = useState('');
  if (!open) return null;

  return (
    <div className="fig-popover fixed right-3 top-3 bottom-3 z-[180] flex w-[280px] flex-col overflow-hidden rounded-[12px]">
      <div className="flex items-center justify-between border-b border-[var(--fig-border)] px-3.5 py-3">
        <span className="flex items-center gap-2 text-[12px] font-semibold">
          <History className="h-4 w-4" />
          Version history
        </span>
        <button onClick={onClose} className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-[var(--fig-border)] p-3">
        <div className="flex gap-1.5">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snapshot name…"
            className="h-7 flex-1 rounded-[5px] bg-[var(--fig-input)] px-2 text-[11px] text-[var(--fig-text)] outline-none"
          />
          <button
            onClick={() => {
              onSaveSnapshot(label.trim() || `Version ${versions.length + 1}`);
              setLabel('');
            }}
            className="rounded-[5px] bg-[var(--fig-accent)] px-2.5 text-[11px] font-medium text-white hover:bg-[var(--fig-accent-hover)]"
          >
            Save
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto fig-scroll p-2 space-y-1">
        {versions.length === 0 ? (
          <p className="p-4 text-center text-[11px] text-[var(--fig-text-muted)]">
            No saved versions yet. Create a snapshot above anytime.
          </p>
        ) : (
          [...versions].reverse().map((v) => (
            <div
              key={v.id}
              className="group flex items-start justify-between gap-2 rounded-[7px] p-2.5 hover:bg-[var(--fig-hover)]"
            >
              <div className="min-w-0">
                <div className="truncate text-[12px] font-medium text-[var(--fig-text)]">{v.label}</div>
                <div className="mt-0.5 text-[10px] text-[var(--fig-text-muted)] tabular-nums">
                  {new Date(v.createdAt).toLocaleString()} · {v.authorName}
                </div>
              </div>
              <button
                onClick={() => onRestore(v)}
                title="Restore this version"
                className="flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10px] font-medium text-[var(--fig-accent)] hover:bg-[var(--fig-accent-soft)]"
              >
                <RotateCcw className="h-3 w-3" />
                Restore
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
