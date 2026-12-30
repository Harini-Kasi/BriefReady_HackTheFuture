import React, { useState } from 'react';
import { Edit2, Check, X, RotateCcw, Copy } from 'lucide-react';
import { copyTextToClipboard } from '../utils/exporters.js';

export function ProjectBriefTab({
  projectTitle,
  briefSections,
  onUpdateSection,
  onResetSection,
  onUpdateTitle,
  onCopyBrief,
  onNotify,
}) {
  const [editingKey, setEditingKey] = useState(null);
  const [draftValue, setDraftValue] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(projectTitle);

  const startEdit = (section) => {
    setEditingKey(section.key);
    setDraftValue(section.content);
  };

  const saveEdit = (key) => {
    onUpdateSection(key, draftValue.trim() || 'To be confirmed');
    setEditingKey(null);
    onNotify('Brief section saved.');
  };

  const saveTitle = () => {
    if (titleDraft.trim()) {
      onUpdateTitle(titleDraft.trim());
      onNotify('Project title updated.');
    }
    setEditingTitle(false);
  };

  const copySection = async (s) => {
    const res = await copyTextToClipboard(`${s.title}\n${s.content}`);
    onNotify(res.ok ? `${s.title} copied.` : 'Could not copy section.', res.ok ? 'success' : 'error');
  };

  return (
    <div className="bg-white border border-[#E5E7E4] rounded-[14px] shadow-subtle overflow-hidden">
      {/* Document Header */}
      <div className="px-6 py-5 border-b border-[#E5E7E4] bg-[#FAFAF8] flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[200px]">
          <div className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#147D64] mb-1">
            Project Brief Document
          </div>
          {editingTitle ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTitle();
                  if (e.key === 'Escape') setEditingTitle(false);
                }}
                autoFocus
                className="flex-1 px-2.5 py-1 rounded-[8px] border border-[#147D64] bg-white text-[18px] font-semibold text-[#202124]"
              />
              <button
                type="button"
                onClick={saveTitle}
                className="p-1.5 rounded-[8px] bg-[#147D64] text-white"
                aria-label="Save title"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingTitle(false)}
                className="p-1.5 rounded-[8px] border border-[#E5E7E4] bg-white text-[#69716D]"
                aria-label="Cancel title edit"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#202124]">
                {projectTitle || 'Untitled Project Brief'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(projectTitle);
                  setEditingTitle(true);
                }}
                aria-label="Edit project title"
                className="p-1 rounded text-[#8C938F] hover:text-[#202124] opacity-70 group-hover:opacity-100 transition-opacity"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <p className="text-[12.5px] text-[#69716D] mt-1">
            Only confirmed facts populate scope sections. Unresolved items stay marked “To be confirmed”.
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] text-[13px] font-medium text-[#202124] transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy complete brief
        </button>
      </div>

      {/* 12 Editable Sections */}
      <div className="divide-y divide-[#E5E7E4]">
        {briefSections.map((s) => {
          const isEditing = editingKey === s.key;
          return (
            <section key={s.key} className="px-6 py-4 group">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-[13.5px] font-semibold text-[#202124]">{s.title}</h3>
                  {s.isManualEdit && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[#EAF7F1] text-[#147D64] border border-[#B8E0CE]">
                      Manual edit
                    </span>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    {s.isManualEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetSection(s.key);
                          onNotify(`${s.title} synced back to findings.`);
                        }}
                        title="Reset to auto-generated text from findings"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => copySection(s)}
                      aria-label={`Copy ${s.title}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      aria-label={`Edit ${s.title}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-2 mt-2">
                  <textarea
                    rows={Math.max(3, s.content.split('\n').length + 1)}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    aria-label={`Edit ${s.title} content`}
                    autoFocus
                    className="w-full px-3 py-2 rounded-[8px] border border-[#147D64] bg-[#FAFAF8] text-[13.5px] leading-relaxed text-[#202124]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="px-3 py-1 rounded-[8px] text-[12.5px] text-[#69716D] bg-white border border-[#E5E7E4]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(s.key)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-[8px] text-[12.5px] font-medium text-white bg-[#147D64] hover:bg-[#10654F]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save section
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  onClick={() => startEdit(s)}
                  className={`text-[13.5px] leading-[1.65] whitespace-pre-wrap cursor-text rounded-[6px] ${
                    s.isTbc ? 'italic text-[#83529B]' : 'text-[#323634]'
                  }`}
                >
                  {s.content}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
