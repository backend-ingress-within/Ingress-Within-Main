'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  RefreshCw,
  Send,
  Play,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  X,
} from 'lucide-react';

export default function WhatsappRemindersTab() {
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [config, setConfig] = useState(null);
  const [stats, setStats] = useState({ total: 0, sent: 0, delivered: 0, read: 0, skipped: 0, failed: 0 });
  const [deliveries, setDeliveries] = useState([]);
  const [error, setError] = useState(null);

  const [sweeping, setSweeping] = useState(false);
  const [sweepResult, setSweepResult] = useState(null);

  const [showTestModal, setShowTestModal] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testName, setTestName] = useState('Siddhesh');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/whatsapp/reminders?status=${encodeURIComponent(statusFilter)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Unable to load WhatsApp reminder logs.');
      }
      setConfig(data.config || null);
      setStats(data.stats || { total: 0, sent: 0, delivered: 0, read: 0, skipped: 0, failed: 0 });
      setDeliveries(Array.isArray(data.recentDeliveries) ? data.recentDeliveries : []);
    } catch (e) {
      setError(e?.message || 'Failed to load WhatsApp reminders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunSweep = async () => {
    setSweeping(true);
    setSweepResult(null);
    try {
      const res = await fetch('/api/admin/whatsapp/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sweep' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Sweep failed');
      setSweepResult(data);
      await loadData();
    } catch (e) {
      setSweepResult({ error: e?.message || 'Unable to run reminder sweep.' });
    } finally {
      setSweeping(false);
    }
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (!testPhone.trim()) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/whatsapp/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          phone: testPhone.trim(),
          clientName: testName.trim() || 'Test',
        }),
      });
      const data = await res.json();
      setTestResult(data);
      await loadData();
    } catch (err) {
      setTestResult({ success: false, error: { message: err?.message || 'Test dispatch failed.' } });
    } finally {
      setSendingTest(false);
    }
  };

  const statusBadge = (status) => {
    switch (status) {
      case 'read':
        return 'bg-emerald-100 text-emerald-900 border-emerald-200';
      case 'delivered':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'sent':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'skipped':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'failed':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-stone-100 text-stone-700 border-stone-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Total Dispatches</span>
          <div className="text-2xl font-serif font-bold text-[#132A24] mt-1">{stats.total}</div>
          <span className="text-[10px] text-[#4E7A66] font-medium">Latest 100 logs</span>
        </div>
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Sent &amp; Delivered</span>
          <div className="text-2xl font-serif font-bold text-[#166534] mt-1">
            {(stats.sent || 0) + (stats.delivered || 0)}
          </div>
          <span className="text-[10px] text-[#166534]">Accepted by MSG91 / Meta</span>
        </div>
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Read by Client</span>
          <div className="text-2xl font-serif font-bold text-[#0369A1] mt-1">{stats.read || 0}</div>
          <span className="text-[10px] text-[#0369A1]">Webhook read receipts</span>
        </div>
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Skipped</span>
          <div className="text-2xl font-serif font-bold text-[#d97706] mt-1">{stats.skipped || 0}</div>
          <span className="text-[10px] text-[#d97706]">Opt-outs / missing phone</span>
        </div>
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Failed</span>
          <div className="text-2xl font-serif font-bold text-[#991b1b] mt-1">{stats.failed || 0}</div>
          <span className="text-[10px] text-[#991b1b]">Check error column below</span>
        </div>
      </div>

      {/* Config & Action Banner */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 text-xs text-[#132A24]/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3">
          <MessageCircle className="w-5 h-5 text-[#4E7A66] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#132A24]">MSG91 WhatsApp Reminders</span>
              {config?.enabled ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> Live ({config.integratedNumberMasked || 'Configured'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                  <AlertTriangle className="w-3 h-3" /> Mock / Disabled
                </span>
              )}
            </div>
            {config?.templates && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#132A24]/65">
                <span>Templates:</span>
                <code className="px-1.5 py-0.5 rounded bg-stone-100 text-[#132A24]">{config.templates.booking_confirmed}</code>
                <code className="px-1.5 py-0.5 rounded bg-stone-100 text-[#132A24]">{config.templates.session_reminder_36h}</code>
                <code className="px-1.5 py-0.5 rounded bg-stone-100 text-[#132A24]">{config.templates.session_reminder_1h}</code>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunSweep}
            disabled={sweeping}
            className="px-3.5 py-2 bg-[#132A24] hover:bg-[#1E3E35] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {sweeping ? 'Running Sweep...' : 'Run 36h / 1h Sweep'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowTestModal(true);
              setTestResult(null);
            }}
            className="px-3.5 py-2 bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Send Test WhatsApp
          </button>
        </div>
      </div>

      {sweepResult && (
        <div
          className={`rounded-2xl p-3.5 border text-xs flex items-center justify-between ${
            sweepResult.error
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span>
            {sweepResult.error
              ? sweepResult.error
              : `Sweep complete: scanned ${sweepResult.scanned ?? 0} bookings • 36h sent: ${sweepResult.sent36h ?? 0} • 1h sent: ${sweepResult.sent1h ?? 0} • skipped: ${sweepResult.skipped ?? 0} • failed: ${sweepResult.failed ?? 0}`}
          </span>
          <button type="button" onClick={() => setSweepResult(null)} className="underline text-[11px] cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#132A24]/10 rounded-2xl p-3 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto text-xs">
          {['all', 'sent', 'delivered', 'read', 'skipped', 'failed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-[#132A24] text-white font-medium'
                  : 'bg-[#132A24]/5 text-[#132A24]/70 hover:bg-[#132A24]/10'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#132A24]/15 bg-white text-xs text-[#132A24] hover:bg-[#132A24]/5 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Delivery Logs Table */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-x-auto shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
            <tr>
              <th className="py-3.5 px-4">Event Type</th>
              <th className="py-3.5 px-4">Recipient Phone</th>
              <th className="py-3.5 px-4">Template</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Provider / Request ID</th>
              <th className="py-3.5 px-4 text-center">Attempts</th>
              <th className="py-3.5 px-4">Error / Notes</th>
              <th className="py-3.5 px-4">Time (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
            {deliveries.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#132A24]/50">
                  {loading ? 'Loading WhatsApp delivery logs...' : 'No WhatsApp reminder deliveries found for this filter.'}
                </td>
              </tr>
            ) : (
              deliveries.map((d) => (
                <tr key={d.id} className="hover:bg-[#132A24]/[0.01]">
                  <td className="py-3.5 px-4 font-mono font-medium text-[#132A24]">{d.event_type}</td>
                  <td className="py-3.5 px-4 font-mono text-[#0f172a]">+{d.recipient_phone}</td>
                  <td className="py-3.5 px-4 font-mono text-[#334155]">{d.template_name}</td>
                  <td className="py-3.5 px-4">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${statusBadge(d.status)}`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#475569]">
                    <div>{d.provider}</div>
                    {d.msg91_request_id && <div className="text-[10px] text-stone-400 truncate max-w-[160px]">{d.msg91_request_id}</div>}
                  </td>
                  <td className="py-3.5 px-4 text-center">{d.attempt_count ?? 1}</td>
                  <td className="py-3.5 px-4 max-w-[220px] truncate text-rose-700" title={d.last_error || ''}>
                    {d.last_error || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-[#64748b] whitespace-nowrap">
                    {new Date(d.sent_at || d.created_at).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Send Test Modal */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl border border-[#132A24]/10">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-semibold text-[#132A24]">Send Test WhatsApp Reminder</h3>
              <button type="button" onClick={() => setShowTestModal(false)} className="text-stone-400 hover:text-stone-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSendTest} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#132A24] mb-1">Recipient Phone Number *</label>
                <input
                  type="text"
                  required
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="e.g. 918805046256 or 8805046256"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:border-[#132A24]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#132A24] mb-1">Client First Name</label>
                <input
                  type="text"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  placeholder="Siddhesh"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:border-[#132A24]"
                />
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-[11px] ${
                    testResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {testResult.success
                    ? `Dispatched (${testResult.result?.provider})! Request ID: ${testResult.result?.msg91RequestId || 'mock'}`
                    : testResult.result?.reason || testResult.error?.message || 'Failed to send test message.'}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={sendingTest}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#132A24] text-white font-semibold hover:bg-[#1E3E35] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingTest ? 'Sending...' : 'Send Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
