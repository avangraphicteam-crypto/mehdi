import React, { useState } from 'react';
import { Download, Folder, GitBranch, X } from 'lucide-react';
import { FigmaDocument } from '../types/figma';
import { ModernSelect } from './ModernSelect';

interface BranchModalProps {
  open: boolean;
  docName: string;
  onConfirm: (branchName: string) => void;
  onClose: () => void;
}

export const CreateBranchModal: React.FC<BranchModalProps> = ({ open, docName, onConfirm, onClose }) => {
  const [name, setName] = useState(`${docName} — Branch`);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    onConfirm(cleaned);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[290] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="fig-pop-in w-full max-w-[380px] overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#2c2c2c] text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <GitBranch className="h-4 w-4 text-[#0d99ff]" />
            Create branch
          </span>
          <button type="button" onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-4">
          <p className="text-[11.5px] leading-relaxed text-[#b3b3b3]">
            Create an independent branch from <strong className="text-white">{docName}</strong> to explore changes safely.
          </p>
          <div className="space-y-1.5">
            <label className="text-[10.5px] font-medium text-[#a3a3a3]">Branch name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-[34px] w-full rounded-[7px] border border-white/[0.12] bg-[#222222] px-3 text-[12px] text-white outline-none focus:border-[#0d99ff]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[32px] rounded-[7px] border border-white/[0.12] px-3 text-[12px] text-[#d4d4d4] hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[32px] rounded-[7px] bg-[#0d99ff] px-3.5 text-[12px] font-semibold text-white hover:bg-[#007be5]"
            >
              Create branch
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface MoveFileModalProps {
  open: boolean;
  docName: string;
  currentFolder: FigmaDocument['folder'];
  onConfirm: (folder: FigmaDocument['folder']) => void;
  onClose: () => void;
}

export const MoveFileModal: React.FC<MoveFileModalProps> = ({ open, docName, currentFolder, onConfirm, onClose }) => {
  const [folder, setFolder] = useState<FigmaDocument['folder']>(currentFolder);

  if (!open) return null;

  const folders: { id: FigmaDocument['folder']; label: string; desc: string }[] = [
    { id: 'drafts', label: 'Drafts', desc: 'Private workspace drafts' },
    { id: 'projects', label: 'Projects', desc: 'Shared team project files' },
    { id: 'templates', label: 'Templates', desc: 'Reusable starting files' },
  ];

  return (
    <div className="fixed inset-0 z-[290] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="fig-pop-in w-full max-w-[360px] overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#2c2c2c] text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <Folder className="h-4 w-4 text-[#0d99ff]" />
            Move “{docName}”
          </span>
          <button type="button" onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2 p-4">
          {folders.map((f) => {
            const active = folder === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolder(f.id)}
                className={`flex w-full items-center gap-3 rounded-[8px] border px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#0d99ff] bg-[#0d99ff]/15 text-white'
                    : 'border-white/[0.08] bg-[#242424] text-[#d4d4d4] hover:border-white/[0.2]'
                }`}
              >
                <Folder className={`h-4 w-4 shrink-0 ${active ? 'text-[#0d99ff]' : 'text-[#8c8c8c]'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold">{f.label}</div>
                  <div className="text-[10.5px] text-[#9e9e9e]">{f.desc}</div>
                </div>
              </button>
            );
          })}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[32px] rounded-[7px] border border-white/[0.12] px-3 text-[12px] text-[#d4d4d4] hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(folder);
                onClose();
              }}
              className="h-[32px] rounded-[7px] bg-[#0d99ff] px-3.5 text-[12px] font-semibold text-white hover:bg-[#007be5]"
            >
              Move
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  targetName: string;
  onExportImage: (format: 'png' | 'jpg' | 'svg' | 'webp', scale: 1 | 2 | 3) => void;
  onExportJson: () => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, targetName, onExportImage, onExportJson, onClose }) => {
  const [format, setFormat] = useState<'png' | 'jpg' | 'svg' | 'webp'>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[290] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="fig-pop-in w-full max-w-[360px] overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#2c2c2c] text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <Download className="h-4 w-4 text-[#0d99ff]" />
            Export {targetName}
          </span>
          <button type="button" onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3.5 p-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10.5px] font-medium text-[#a3a3a3]">Scale</label>
              <ModernSelect
                value={String(scale)}
                options={[
                  { value: '1', label: '1x' },
                  { value: '2', label: '2x' },
                  { value: '3', label: '3x' },
                ]}
                onChange={(v) => setScale(Number(v) as 1 | 2 | 3)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10.5px] font-medium text-[#a3a3a3]">Format</label>
              <ModernSelect
                value={format}
                options={[
                  { value: 'png', label: 'PNG' },
                  { value: 'jpg', label: 'JPG' },
                  { value: 'svg', label: 'SVG' },
                  { value: 'webp', label: 'WebP' },
                ]}
                onChange={(v) => setFormat(v as 'png' | 'jpg' | 'svg' | 'webp')}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onExportImage(format, scale);
              onClose();
            }}
            className="flex h-[34px] w-full items-center justify-center gap-2 rounded-[7px] bg-[#0d99ff] text-[12px] font-semibold text-white hover:bg-[#007be5]"
          >
            <Download className="h-3.5 w-3.5" />
            Export {format.toUpperCase()} ({scale}x)
          </button>

          <button
            type="button"
            onClick={() => {
              onExportJson();
              onClose();
            }}
            className="flex h-[32px] w-full items-center justify-center rounded-[7px] border border-white/[0.12] text-[11.5px] font-medium text-[#d4d4d4] hover:bg-white/[0.06]"
          >
            Save local project (.fig.json)
          </button>
        </div>
      </div>
    </div>
  );
};
