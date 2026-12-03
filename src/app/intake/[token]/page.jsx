'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import CallIntakeSharedForm from '../../../components/admin/intake/CallIntakeSharedForm';

export default function ClientIntakePage() {
  const params = useParams();
  const token = typeof params?.token === 'string' ? params.token : '';
  const [loading, setLoading] = useState(true);
  const [caseRecord, setCaseRecord] = useState(null);
  const [error, setError] = useState(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/intake/${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || 'Unable to open intake form.');
        }
        if (data.caseRecord?.status === 'form_done') {
          setCompleted(true);
        }
        setCaseRecord(data.caseRecord);
      } catch (err) {
        setError(err?.message || 'This intake link is invalid or expired.');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6 text-sm text-[#132A24]/70">
        Loading your intake form...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="bg-white border border-[#132A24]/15 rounded-2xl p-6 max-w-md text-center space-y-2">
          <h1 className="font-serif text-xl font-semibold text-[#132A24]">Link Unavailable</h1>
          <p className="text-xs text-[#132A24]/70">{error}</p>
        </div>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="bg-white border border-[#132A24]/15 rounded-2xl p-6 max-w-md text-center space-y-2">
          <h1 className="font-serif text-xl font-semibold text-[#132A24]">Thank you — Intake Submitted</h1>
          <p className="text-xs text-[#132A24]/70">
            Our care team has received your preferences and will follow up with your therapist match shortly.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-6 px-4">
      <div className="max-w-3xl mx-auto">
        <CallIntakeSharedForm
          initialCase={caseRecord}
          saveEndpoint={`/api/intake/${encodeURIComponent(token)}`}
          isClientSelfFill
          onFinished={() => setCompleted(true)}
        />
      </div>
    </div>
  );
}
