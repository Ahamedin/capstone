'use client';

import React, { useState } from 'react';
import { ArrowLeft, ExternalLink, Plus } from 'lucide-react';
import { EventItem, WorkspaceItem, WorkspaceItemType } from '@/types';

interface EventWorkspaceProps {
  event: EventItem;
  managementFeedback?: string;
  items: WorkspaceItem[];
  memberCount: number;
  attendance: { present: number; total: number };
  canManage: boolean;
  onAdd: (type: WorkspaceItemType, title: string, content: string, url?: string) => void;
  onBack: () => void;
}

const ITEM_LABELS: Record<WorkspaceItemType, string> = {
  ANNOUNCEMENT: 'Announcement',
  PROBLEM_STATEMENT: 'Problem statement',
  RESOURCE: 'Resource',
  RESULT: 'Result / prize distribution',
};

export default function EventWorkspace({
  event,
  managementFeedback,
  items,
  memberCount,
  attendance,
  canManage,
  onAdd,
  onBack,
}: EventWorkspaceProps) {
  const [type, setType] = useState<WorkspaceItemType>('ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAdd(type, title, content, url);
    setTitle('');
    setContent('');
    setUrl('');
  };

  return (
    <section className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold text-sky-800 hover:text-sky-950">
        <ArrowLeft className="h-4 w-4" /> Back to events
      </button>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#17a2b8] px-5 py-4 text-white">
          <div className="text-xs font-bold uppercase tracking-wide">{event.club} workspace</div>
          <h2 className="mt-1 text-lg font-bold">{event.title}</h2>
          <p className="mt-1 text-sm text-sky-50">
            {event.date} · {event.time} · {event.venue} · {memberCount} registered · {attendance.present}/{attendance.total} present
          </p>
        </div>

        {managementFeedback && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
            <span className="font-bold">Management requested these changes:</span>{' '}
            <span className="whitespace-pre-wrap">{managementFeedback}</span>
          </div>
        )}

        {canManage && (
          <form onSubmit={handleSubmit} className="grid gap-3 border-b border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Add to workspace
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WorkspaceItemType)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm"
              >
                {Object.entries(ITEM_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Title
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm"
                placeholder="Title"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 md:col-span-2">
              Details
              <textarea
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm"
                placeholder="Share event updates, instructions, or results"
              />
            </label>
            {type === 'RESOURCE' && (
              <label className="text-xs font-semibold text-slate-700 md:col-span-2">
                Resource link (optional)
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm"
                  placeholder="https://"
                />
              </label>
            )}
            <div className="md:col-span-2">
              <button type="submit" className="inline-flex items-center gap-2 rounded bg-[#17a2b8] px-4 py-2 text-sm font-bold text-white hover:bg-[#138496]">
                <Plus className="h-4 w-4" /> Add item
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No updates have been posted yet.</p>
          ) : items.map((item) => (
            <article key={item.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900">{item.title}</h3>
                <span className="rounded bg-sky-50 px-2 py-1 text-[10px] font-bold uppercase text-sky-800">
                  {ITEM_LABELS[item.type]}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.content}</p>
              {item.url && (
                <a href={item.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-sky-700 hover:underline">
                  Open resource <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <p className="mt-2 text-xs text-slate-400">Posted by {item.author} · {new Date(item.createdAt).toLocaleString()}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
