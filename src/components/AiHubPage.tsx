import React, { useState } from 'react';
import { BookOpen, Bot, Check, Copy, ExternalLink, FileCode2, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { buildAllTextFiles } from '../lib/aiExport';
import type { DesignDatabase, GuidelineEntry } from '../types/schema';
import { ConfirmDialog, Field, inputClass, Modal } from './ui';

export function AiHubPage({
  db,
  isEditorMode,
  onUpdatePolicy,
  onUpdateGuidelines,
}: {
  db: DesignDatabase;
  isEditorMode: boolean;
  onUpdatePolicy: (policy: string) => void;
  onUpdateGuidelines: (guidelines: GuidelineEntry[]) => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [policyModal, setPolicyModal] = useState(false);
  const [policyDraft, setPolicyDraft] = useState(db.meta.aiReadingPolicy);

  const [guideModal, setGuideModal] = useState<{ index: number | null; draft: GuidelineEntry } | null>(null);
  const [confirmGuideIdx, setConfirmGuideIdx] = useState<number | null>(null);

  const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}`.replace(
    /\/?$/,
    '/'
  );

  const endpoints = [
    {
      key: 'llms',
      title: 'llms.txt（AI 標準入口索引）',
      desc: '貼給 ChatGPT / Gemini / Claude 時首推此網址，列出所有角色索引與 AI 閱讀守則。',
      rel: 'llms.txt',
      icon: <Bot className="size-4 text-sky-400" />,
    },
    {
      key: 'llms-full',
      title: 'llms-full.txt（全手冊一頁 Markdown）',
      desc: '整本手冊（勢力＋全角色＋武器＋技能＋天賦＋修改紀錄）的乾淨單檔 Markdown。',
      rel: 'llms-full.txt',
      icon: <FileText className="size-4 text-sky-400" />,
    },
    {
      key: 'json',
      title: 'data/database.json（完整結構化 JSON）',
      desc: '適合寫程式的 AI、自動化腳本與未來 Unity ScriptableObject 匯入工具直接解析。',
      rel: 'data/database.json',
      icon: <FileCode2 className="size-4 text-sky-400" />,
    },
  ];

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleCopyFullMarkdown = () => {
    const files = buildAllTextFiles(db);
    const full = files.find((f) => f.path === 'llms-full.txt')?.content || '';
    copyText('full-md', full);
  };

  const handleCopyAiPrompt = () => {
    const prompt = [
      `請閱讀我們的遊戲《${db.meta.projectName}》設計手冊資料：`,
      `- AI 索引：${baseUrl}llms.txt`,
      `- 完整設計手冊 Markdown：${baseUrl}llms-full.txt`,
      `- 結構化 JSON：${baseUrl}data/database.json`,
      '',
      `閱讀守則：${db.meta.aiReadingPolicy}`,
    ].join('\n');
    copyText('ai-prompt', prompt);
  };

  return (
    <div className="space-y-8">
      {/* AI Reading Center */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-balance text-2xl font-bold text-zinc-100">AI 讀取中心與設計規範</h1>
            <p className="mt-1 text-pretty text-sm text-zinc-400">
              每次按下「儲存並發布」時，系統會自動同步更新所有純文字 Markdown 與 JSON 端點，讓網頁版與本機 AI 隨時讀到最新設定。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAiPrompt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              {copiedKey === 'ai-prompt' ? (
                <Check className="size-3.5 text-emerald-400" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copiedKey === 'ai-prompt' ? '已複製 AI 開場白' : '複製給 AI 的網址提示詞'}
            </button>
            <button
              type="button"
              onClick={handleCopyFullMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              {copiedKey === 'full-md' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedKey === 'full-md' ? '已複製整本手冊' : '一鍵複製全手冊 Markdown'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {endpoints.map((ep) => {
            const fullUrl = `${baseUrl}${ep.rel}`;
            return (
              <div
                key={ep.key}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/65 p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {ep.icon}
                    <h2 className="text-sm font-bold text-zinc-100">{ep.title}</h2>
                  </div>
                  <p className="text-pretty text-xs leading-relaxed text-zinc-400">{ep.desc}</p>
                </div>

                <div className="space-y-2">
                  <div className="truncate rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] text-zinc-400">
                    {fullUrl}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(ep.key, fullUrl)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                    >
                      {copiedKey === ep.key ? (
                        <Check className="size-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      {copiedKey === ep.key ? '已複製網址' : '複製網址'}
                    </button>
                    <a
                      href={`./${ep.rel}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700"
                    >
                      開啟
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* AI Reading Policy */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase text-sky-400">AI 閱讀守則（自動寫入 llms.txt）</h3>
            {isEditorMode && (
              <button
                type="button"
                onClick={() => {
                  setPolicyDraft(db.meta.aiReadingPolicy);
                  setPolicyModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/60"
              >
                <Pencil className="size-3" />
                編輯守則
              </button>
            )}
          </div>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-zinc-200">
            {db.meta.aiReadingPolicy}
          </p>
        </div>
      </section>

      {/* Guidelines / 填寫說明 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-sky-400" />
            <h2 className="text-lg font-bold text-zinc-100">設計規範與填寫說明</h2>
          </div>
          {isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setGuideModal({
                  index: null,
                  draft: {
                    id: `guide-${Date.now().toString(36)}`,
                    operation: '',
                    location: '',
                    instruction: '',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Plus className="size-3.5" />
              新增規範
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {db.guidelines.map((g, idx) => (
            <div
              key={g.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-100">{g.operation}</h3>
                  {g.location && (
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">
                      {g.location}
                    </span>
                  )}
                </div>
                {isEditorMode && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="編輯規範"
                      onClick={() => setGuideModal({ index: idx, draft: { ...g } })}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="刪除規範"
                      onClick={() => setConfirmGuideIdx(idx)}
                      className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-1.5 text-pretty text-xs leading-relaxed text-zinc-300">
                {g.instruction}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Policy Modal */}
      <Modal
        open={policyModal}
        onClose={() => setPolicyModal(false)}
        title="編輯 AI 閱讀守則"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPolicyModal(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdatePolicy(policyDraft);
                setPolicyModal(false);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              套用修改
            </button>
          </>
        }
      >
        <Field label="AI 閱讀守則內容">
          <textarea
            rows={5}
            className={inputClass}
            value={policyDraft}
            onChange={(e) => setPolicyDraft(e.target.value)}
          />
        </Field>
      </Modal>

      {/* Edit Guideline Modal */}
      <Modal
        open={Boolean(guideModal)}
        onClose={() => setGuideModal(null)}
        title={guideModal?.index === null ? '新增規範' : '編輯規範'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setGuideModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!guideModal) return;
                const copy = [...db.guidelines];
                if (guideModal.index === null) copy.push(guideModal.draft);
                else copy[guideModal.index] = guideModal.draft;
                onUpdateGuidelines(copy);
                setGuideModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存規範
            </button>
          </>
        }
      >
        {guideModal && (
          <div className="space-y-3">
            <Field label="標題／操作">
              <input
                className={inputClass}
                value={guideModal.draft.operation}
                onChange={(e) =>
                  setGuideModal({
                    ...guideModal,
                    draft: { ...guideModal.draft, operation: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="適用範圍／位置">
              <input
                className={inputClass}
                value={guideModal.draft.location}
                onChange={(e) =>
                  setGuideModal({
                    ...guideModal,
                    draft: { ...guideModal.draft, location: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="說明內容">
              <textarea
                rows={3}
                className={inputClass}
                value={guideModal.draft.instruction}
                onChange={(e) =>
                  setGuideModal({
                    ...guideModal,
                    draft: { ...guideModal.draft, instruction: e.target.value },
                  })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmGuideIdx !== null}
        title="刪除此條規範？"
        description="將從設計規範與填寫說明列表中移除。"
        onCancel={() => setConfirmGuideIdx(null)}
        onConfirm={() => {
          if (confirmGuideIdx !== null) {
            onUpdateGuidelines(db.guidelines.filter((_, i) => i !== confirmGuideIdx));
          }
          setConfirmGuideIdx(null);
        }}
      />
    </div>
  );
}
