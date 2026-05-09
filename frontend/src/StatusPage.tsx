import { useState, useEffect } from 'react';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { checkStatus, StatusResponse } from './api';

export function StatusPage({ token }: { token: string }) {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await checkStatus(token);
        setStatus(data);
      } catch (err: any) {
        setError(err.message || 'Failed to check status');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-primary flex items-center justify-center px-8">
        <div className="text-center">
          <Loader className="w-12 h-12 text-[var(--color-accent)] mx-auto animate-spin mb-4" />
          <p className="text-secondary">Checking your status...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background text-primary flex items-center justify-center px-8">
        <div className="max-w-md text-center">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Invalid Token</h2>
          <p className="text-secondary mb-6">{error}</p>
          <p className="text-sm text-secondary">
            If you believe this is an error, please check the link in your email and try again.
          </p>
        </div>
      </div>
    );
  }

  const statusColor = {
    pending: 'text-yellow-400',
    matched: 'text-green-400',
    waitlisted: 'text-blue-400',
    rejected: 'text-red-400',
  }[status?.status || 'pending'] || 'text-secondary';

  return (
    <div className="min-h-screen bg-background text-primary flex items-center justify-center px-8 py-16">
      <div className="max-w-md w-full text-center">
        <CheckCircle className="w-16 h-16 text-[var(--color-accent)] mx-auto mb-6 stroke-[1]" />
        <h2 className="text-3xl font-bold mb-2">Application Status</h2>
        <p className="text-secondary mb-8">Hello, {status?.fullName}</p>

        <div className={`text-2xl font-bold mb-6 ${statusColor}`}>{status?.statusLabel}</div>

        <div className="bg-[#0a0a0a] rounded-lg p-6 border border-[#222] text-left space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-secondary mb-1">Full Name</p>
            <p className="text-primary">{status?.fullName}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-secondary mb-1">Status</p>
            <p className={`font-semibold ${statusColor}`}>{status?.statusLabel}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-secondary mb-1">Applied</p>
            <p className="text-primary">{new Date(status?.appliedAt || '').toLocaleDateString()}</p>
          </div>
        </div>

        <div className="mt-8 text-sm text-secondary">
          {status?.status === 'pending' && (
            <p>We're reviewing your application. You'll hear from us soon via email or WhatsApp.</p>
          )}
          {status?.status === 'matched' && (
            <p>🎉 You've been selected! Check your email for event details.</p>
          )}
          {status?.status === 'waitlisted' && (
            <p>You're on the waitlist. We may have a spot for you in an upcoming event.</p>
          )}
          {status?.status === 'rejected' && (
            <p>Thanks for applying. We'll keep you in mind for future events.</p>
          )}
        </div>
      </div>
    </div>
  );
}
