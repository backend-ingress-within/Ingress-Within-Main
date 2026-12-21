import React, { useState, useEffect } from 'react';
import {
  Shield,
  LayoutDashboard,
  Users,
  UserCheck,
  FileText,
  HeartHandshake,
  Calendar,
  CreditCard,
  Banknote,
  Activity,
  HeartPulse,
  Webhook,
  FileSpreadsheet,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  Eye,
  Menu,
  X,
  Clock,
  Check,
  GraduationCap,
  Award,
  FileCheck,
  Download,
  AlertCircle,
  KeyRound,
  MapPin,
  Mail,
  Phone,
  ShieldCheck,
  CheckCircle2,
  User,
  Image as ImageIcon,
  Copy,
  Maximize2,
  FileBadge,
  CheckSquare,
  Sparkles,
  TrendingUp,
  MessageSquare,
  Trash2,
  Pencil,
  Link2,
  Send,
  Stethoscope,
  ClipboardList,
  Tag,
  MessageCircle,
  Globe,
} from 'lucide-react';
import ApiTrafficCenterView from './ApiTrafficCenterView';
import AnalyticsDashboardView from './AnalyticsDashboardView';
import TherapyRelationshipsView from './TherapyRelationshipsView';
import TherapistOverviewView from './TherapistOverviewView';
import ManualMatchingReviewsView from './ManualMatchingReviewsView';
import LeadPipelineView from './LeadPipelineView';
import DiscountCodesView from './DiscountCodesView';
import WhatsappRemindersTab from '../../components/admin/WhatsappRemindersTab';
import WebsiteManagementView from '../../components/admin/WebsiteManagementView';

export default function AdminDashboardShell({ admin, onLogout, initialTab = 'overview' }) {
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\/admin\/?/, '').replace(/\/$/, '');
      if (path && path !== 'login') {
        return path === 'manual-matching-reviews' ? 'matching-reviews' : path;
      }
    }
    return initialTab || 'overview';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [overviewMetrics, setOverviewMetrics] = useState(null);
  const [overviewRange, setOverviewRange] = useState('all');
  const [usersData, setUsersData] = useState({ users: [], pagination: {} });
  const [therapistsData, setTherapistsData] = useState({ therapists: [], pagination: {} });
  const [applications, setApplications] = useState([]);
  const [clientsData, setClientsData] = useState({ clients: [], pagination: {} });
  const [sessionsData, setSessionsData] = useState({ sessions: [], pagination: {} });
  const [paymentsData, setPaymentsData] = useState({ payments: [], pagination: {} });
  const [payoutsData, setPayoutsData] = useState({ payouts: [], batches: [], pagination: {} });
  const [apiUsageData, setApiUsageData] = useState({ summaries: [], recentEvents: [] });
  const [apiUsageRange, setApiUsageRange] = useState('24h');
  const [systemHealth, setSystemHealth] = useState(null);
  const [webhooksData, setWebhooksData] = useState({ webhooks: [], pagination: {} });
  const [auditLogsData, setAuditLogsData] = useState({ logs: [], pagination: {} });
  const [securityData, setSecurityData] = useState({ admins: [], currentSessions: [] });

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Modals & Application Review States
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [selectedApplicationDetail, setSelectedApplicationDetail] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [signedUrlLoading, setSignedUrlLoading] = useState(null);
  const [previewImageModal, setPreviewImageModal] = useState(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [applicationsData, setApplicationsData] = useState({ applications: [], pagination: {} });
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('all');
  const [emailsData, setEmailsData] = useState({ deliveries: [], pagination: {}, health: {} });
  const [emailStatusFilter, setEmailStatusFilter] = useState('all');
  const [showSmokeTestModal, setShowSmokeTestModal] = useState(false);
  const [smokeTestEmail, setSmokeTestEmail] = useState('');
  const [smokeTestLoading, setSmokeTestLoading] = useState(false);
  const [smokeTestResult, setSmokeTestResult] = useState(null);

  // Bulk Therapist Email Broadcast States
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState(null);
  const [broadcastSummary, setBroadcastSummary] = useState(null);
  const [loadingBroadcastSummary, setLoadingBroadcastSummary] = useState(false);
  const [broadcastActiveTab, setBroadcastActiveTab] = useState('compose'); // 'compose' | 'preview'

  // Feedback & Bug Reports States
  const [feedbackData, setFeedbackData] = useState({ feedback: [], pagination: {}, counts: {} });
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('all');
  const [feedbackTypeFilter, setFeedbackTypeFilter] = useState('all');
  const [feedbackPriorityFilter, setFeedbackPriorityFilter] = useState('all');
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState('all');
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [feedbackEditStatus, setFeedbackEditStatus] = useState('');
  const [feedbackEditPriority, setFeedbackEditPriority] = useState('');
  const [feedbackEditNotes, setFeedbackEditNotes] = useState('');
  const [isUpdatingFeedback, setIsUpdatingFeedback] = useState(false);

  // Therapist Deletion States
  const [therapistToDelete, setTherapistToDelete] = useState(null);
  const [isDeletingTherapist, setIsDeletingTherapist] = useState(false);

  // Therapist Fee Editing States
  const [editingFeeTherapist, setEditingFeeTherapist] = useState(null);
  const [editingFeeValue, setEditingFeeValue] = useState('');
  const [isUpdatingFee, setIsUpdatingFee] = useState(false);

  // Payout Disburse Modal States
  const [selectedPayoutToDisburse, setSelectedPayoutToDisburse] = useState(null);
  const [disburseUtrInput, setDisburseUtrInput] = useState('');
  const [isDisbursingPayout, setIsDisbursingPayout] = useState(false);

  const handleDisbursePayout = async (e) => {
    if (e) e.preventDefault();
    if (!selectedPayoutToDisburse) return;
    if (!disburseUtrInput || disburseUtrInput.trim().length < 6) {
      showToast('Please enter an authentic Bank/UPI UTR transaction reference (min 6 characters).', true);
      return;
    }
    setIsDisbursingPayout(true);
    try {
      const res = await fetch('/api/admin/payouts/settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          withdrawalId: selectedPayoutToDisburse.id,
          utrNumber: disburseUtrInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Failed to settle payout.');
      }
      showToast(data.message || 'Withdrawal successfully disbursed!');
      setSelectedPayoutToDisburse(null);
      setDisburseUtrInput('');
      // Refresh payouts list
      const pRes = await fetch(`/api/admin/payouts?page=${currentPage}&limit=20`);
      const pData = await pRes.json();
      if (pData.success) setPayoutsData(pData);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setIsDisbursingPayout(false);
    }
  };

  const handleUpdateTherapistFee = async () => {
    if (!editingFeeTherapist) return;
    const feeNum = Number(editingFeeValue);
    if (isNaN(feeNum) || feeNum < 0) {
      showToast('Please enter a valid positive fee.', true);
      return;
    }
    setIsUpdatingFee(true);
    try {
      const res = await fetch(`/api/admin/therapists/${editingFeeTherapist.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ per_session_fee: feeNum }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Updated session fee to ₹${feeNum} for ${editingFeeTherapist.full_name}.`);
        setEditingFeeTherapist(null);
        fetchTabData();
      } else {
        showToast(data.error?.message || 'Failed to update fee.', true);
      }
    } catch (err) {
      showToast(err.message || 'Network error updating fee.', true);
    } finally {
      setIsUpdatingFee(false);
    }
  };

  const showToast = (msg, isError = false) => {
    setToastMessage({ text: msg, isError });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleDeleteTherapist = async (therapistId) => {
    if (!therapistId) return;
    setIsDeletingTherapist(true);
    try {
      const res = await fetch(`/api/admin/therapists/${therapistId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Therapist removed successfully.');
        setTherapistToDelete(null);
        fetchTabData();
      } else {
        showToast(data.error?.message || 'Failed to delete therapist.', true);
      }
    } catch (err) {
      showToast(err.message || 'Network error deleting therapist.', true);
    } finally {
      setIsDeletingTherapist(false);
    }
  };

  const handleRunSmokeTest = async () => {
    if (!smokeTestEmail || !smokeTestEmail.includes('@')) {
      showToast('Please provide a valid recipient email address', true);
      return;
    }
    setSmokeTestLoading(true);
    setSmokeTestResult(null);
    try {
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail: smokeTestEmail }),
      });
      const data = await res.json();
      setSmokeTestResult(data.smokeTest || data);
      if (data.success) {
        showToast('Smoke test email sent and accepted by provider!');
        fetchTabData();
      } else {
        showToast(`Smoke test failed: ${data.smokeTest?.error || data.error?.message || 'Error'}`, true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setSmokeTestLoading(false);
    }
  };

  const handleOpenBroadcastModal = async () => {
    setShowBroadcastModal(true);
    setBroadcastResult(null);
    setLoadingBroadcastSummary(true);
    try {
      const res = await fetch('/api/admin/therapists/broadcast');
      const data = await res.json();
      if (data.success) {
        setBroadcastSummary(data);
      }
    } catch (e) {
      console.error('Failed to load broadcast recipients summary:', e);
    } finally {
      setLoadingBroadcastSummary(false);
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastSubject.trim()) {
      showToast('Please provide an email subject', true);
      return;
    }
    if (!broadcastMessage.trim()) {
      showToast('Please provide a message body', true);
      return;
    }

    setBroadcastSending(true);
    setBroadcastResult(null);
    try {
      const res = await fetch('/api/admin/therapists/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: broadcastSubject.trim(),
          message: broadcastMessage.trim(),
        }),
      });
      const data = await res.json();
      setBroadcastResult(data);
      if (data.success) {
        showToast(`Broadcast delivered to ${data.dispatchedCount || 0} active therapist(s)!`);
        if (activeTab === 'emails') {
          fetchTabData();
        }
      } else {
        showToast(`Broadcast error: ${data.error?.message || 'Failed to send broadcast'}`, true);
      }
    } catch (err) {
      showToast(err.message || 'Network error sending broadcast', true);
    } finally {
      setBroadcastSending(false);
    }
  };

  const handleOpenFeedbackModal = (item) => {
    setSelectedFeedback(item);
    setFeedbackEditStatus(item.status || 'new');
    setFeedbackEditPriority(item.priority || 'normal');
    setFeedbackEditNotes(item.admin_notes || '');
  };

  const handleUpdateFeedback = async () => {
    if (!selectedFeedback) return;
    setIsUpdatingFeedback(true);
    try {
      const res = await fetch(`/api/admin/feedback/${selectedFeedback.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: feedbackEditStatus,
          priority: feedbackEditPriority,
          adminNotes: feedbackEditNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Feedback record updated successfully');
        setSelectedFeedback(data.feedback);
        fetchTabData();
      } else {
        showToast(data.error?.message || 'Failed to update feedback', true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setIsUpdatingFeedback(false);
    }
  };


  // Helper to format paise to INR
  const formatInr = (paise) => {
    const rupees = (Number(paise || 0) / 100).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    });
    return `₹${rupees}`;
  };

  // Navigation tabs definition
  const navigationItems = [
    { id: 'overview', label: 'Command Center', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics', icon: TrendingUp },
    { id: 'users', label: 'User Directory', icon: Users },
    { id: 'therapists', label: 'Therapist Roster', icon: UserCheck },
    { id: 'therapist-overview', label: 'Therapist Overview', icon: Stethoscope },
    { id: 'applications', label: 'Application Queue', icon: FileText, badge: overviewMetrics?.pendingApplications },
    { id: 'therapy-relationships', label: 'Therapy Relationships', icon: HeartHandshake },
    { id: 'matching-reviews', label: 'Matching & Intro Calls', icon: ClipboardList },
    { id: 'leads', label: 'Lead Pipeline & Drop-offs', icon: TrendingUp },
    { id: 'clients', label: 'Client Directory', icon: User },
    { id: 'sessions', label: 'Clinical Sessions', icon: Calendar },
    { id: 'payments', label: 'Revenue & Orders', icon: CreditCard },
    { id: 'discounts', label: 'Discount Codes', icon: Tag },
    { id: 'payouts', label: 'Therapist Payouts', icon: Banknote },
    { id: 'api-usage', label: 'API Usage & Traffic', icon: Activity },
    { id: 'health', label: 'System Health', icon: HeartPulse },
    { id: 'webhooks', label: 'Webhook Monitor', icon: Webhook },
    { id: 'emails', label: 'Email Deliveries', icon: Mail },
    { id: 'whatsapp', label: 'WhatsApp Reminders', icon: MessageCircle },
    { id: 'website-management', label: 'Website Management', icon: Globe },
    { id: 'feedback', label: 'Feedback & Bug Reports', icon: MessageSquare, badge: feedbackData?.counts?.new || undefined },
    { id: 'audit-logs', label: 'Audit Trail', icon: FileSpreadsheet },
    { id: 'security', label: 'Admin Security', icon: Lock },
  ];

  // Fetch data on tab or filter change
  const fetchTabData = async () => {
    setIsLoading(true);
    try {
      if (activeTab === 'overview') {
        const res = await fetch(`/api/admin/overview?range=${overviewRange}`);
        const data = await res.json();
        if (data.success) setOverviewMetrics(data.metrics);
      } else if (activeTab === 'users') {
        const res = await fetch(
          `/api/admin/users?page=${currentPage}&limit=20&search=${encodeURIComponent(
            searchQuery
          )}&status=${statusFilter}`
        );
        const data = await res.json();
        if (data.success) setUsersData(data);
      } else if (activeTab === 'therapists') {
        const res = await fetch(
          `/api/admin/therapists?page=${currentPage}&limit=20&search=${encodeURIComponent(
            searchQuery
          )}&status=${statusFilter}`
        );
        const data = await res.json();
        if (data.success) setTherapistsData(data);
      } else if (activeTab === 'applications') {
        const queryParams = new URLSearchParams({
          page: String(currentPage),
          limit: '20',
        });
        if (applicationStatusFilter && applicationStatusFilter !== 'all') {
          queryParams.set('status', applicationStatusFilter);
        }
        if (searchQuery) {
          queryParams.set('search', searchQuery);
        }
        const res = await fetch(`/api/admin/applications?${queryParams.toString()}`);
        const data = await res.json();
        if (data.success) {
          setApplications(data.applications || []);
          setApplicationsData({
            applications: data.applications || [],
            pagination: data.pagination || {},
          });
        }
      } else if (activeTab === 'clients') {
        const res = await fetch(
          `/api/admin/clients?page=${currentPage}&limit=20&search=${encodeURIComponent(searchQuery)}`
        );
        const data = await res.json();
        if (data.success) setClientsData(data);
      } else if (activeTab === 'sessions') {
        const res = await fetch(`/api/admin/sessions?page=${currentPage}&limit=20`);
        const data = await res.json();
        if (data.success) setSessionsData(data);
      } else if (activeTab === 'payments') {
        const res = await fetch(`/api/admin/payments?page=${currentPage}&limit=20`);
        const data = await res.json();
        if (data.success) setPaymentsData(data);
      } else if (activeTab === 'payouts') {
        const res = await fetch(`/api/admin/payouts?page=${currentPage}&limit=20`);
        const data = await res.json();
        if (data.success) setPayoutsData(data);
      } else if (activeTab === 'api-usage') {
        const res = await fetch(`/api/admin/api-usage?range=${apiUsageRange || '24h'}`);
        const data = await res.json();
        if (data.success) setApiUsageData(data);
      } else if (activeTab === 'health') {
        const res = await fetch('/api/admin/health');
        const data = await res.json();
        if (data.status) setSystemHealth(data);
      } else if (activeTab === 'webhooks') {
        const res = await fetch(`/api/admin/webhooks?page=${currentPage}&limit=20`);
        const data = await res.json();
        if (data.success) setWebhooksData(data);
      } else if (activeTab === 'emails') {
        const queryParams = new URLSearchParams({
          page: String(currentPage),
          limit: '20',
        });
        if (emailStatusFilter && emailStatusFilter !== 'all') {
          queryParams.set('status', emailStatusFilter);
        }
        if (searchQuery) {
          queryParams.set('search', searchQuery);
        }
        const res = await fetch(`/api/admin/emails?${queryParams.toString()}`);
        const data = await res.json();
        if (data.success) setEmailsData(data);
      } else if (activeTab === 'feedback') {
        const queryParams = new URLSearchParams({
          page: String(currentPage),
          limit: '20',
        });
        if (feedbackStatusFilter && feedbackStatusFilter !== 'all') {
          queryParams.set('status', feedbackStatusFilter);
        }
        if (feedbackTypeFilter && feedbackTypeFilter !== 'all') {
          queryParams.set('type', feedbackTypeFilter);
        }
        if (feedbackPriorityFilter && feedbackPriorityFilter !== 'all') {
          queryParams.set('priority', feedbackPriorityFilter);
        }
        if (feedbackCategoryFilter && feedbackCategoryFilter !== 'all') {
          queryParams.set('category', feedbackCategoryFilter);
        }
        if (searchQuery) {
          queryParams.set('search', searchQuery);
        }
        const res = await fetch(`/api/admin/feedback?${queryParams.toString()}`);
        const data = await res.json();
        if (data.success) setFeedbackData(data);
      } else if (activeTab === 'audit-logs') {
        const res = await fetch(`/api/admin/audit-logs?page=${currentPage}&limit=30`);
        const data = await res.json();
        if (data.success) setAuditLogsData(data);
      } else if (activeTab === 'security') {
        const res = await fetch('/api/admin/security');
        const data = await res.json();
        if (data.success) setSecurityData(data);
      }
    } catch {
      showToast('Error loading admin operational data', true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTabData();
  }, [
    activeTab,
    overviewRange,
    currentPage,
    applicationStatusFilter,
    emailStatusFilter,
    feedbackStatusFilter,
    feedbackTypeFilter,
    feedbackPriorityFilter,
    feedbackCategoryFilter,
  ]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        const path = window.location.pathname.replace(/^\/admin\/?/, '').replace(/\/$/, '');
        if (path) {
          const normalized = path === 'manual-matching-reviews' ? 'matching-reviews' : path;
          setActiveTab(normalized);
        } else {
          setActiveTab('overview');
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setCurrentPage(1);
    setIsSidebarOpen(false);
    if (typeof window !== 'undefined') {
      const newPath = tabId === 'overview' ? '/admin' : `/admin/${tabId}`;
      window.history.pushState(null, '', newPath);
    }
  };

  // Open full clinical verification dossier
  const handleOpenApplicationDetail = async (therapistAccountId) => {
    setIsLoadingDetail(true);
    setSelectedApplicationDetail(null);
    setReviewerNotes('');
    setRejectionReasonInput('');
    try {
      const res = await fetch(`/api/admin/applications/${therapistAccountId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to fetch application details');
      if (data.success && data.application) {
        setSelectedApplicationDetail(data.application);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const [generatingLinkId, setGeneratingLinkId] = useState(null);
  const [copiedLinkId, setCopiedLinkId] = useState(null);

  const copyToClipboard = (text, label = 'Text') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard!`);
  };

  const handleGenerateBookingLink = async (relationshipId) => {
    if (!relationshipId || generatingLinkId) return;
    setGeneratingLinkId(relationshipId);
    try {
      const res = await fetch(`/api/therapy/relationships/${relationshipId}/booking-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Failed to issue booking link');
      }
      if (data.bookingLink) {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(data.bookingLink);
        }
        setCopiedLinkId(relationshipId);
        showToast(
          data.isNew
            ? 'New persistent booking link generated and copied to clipboard!'
            : 'Active persistent booking link copied to clipboard!'
        );
        setTimeout(() => setCopiedLinkId(null), 3000);
      }
    } catch (err) {
      showToast(err.message || 'Failed to generate booking link', true);
    } finally {
      setGeneratingLinkId(null);
    }
  };

  const [generatingMagicUserId, setGeneratingMagicUserId] = useState(null);
  const [copiedMagicUserId, setCopiedMagicUserId] = useState(null);

  const handleGenerateMagicLink = async (userId) => {
    if (!userId || generatingMagicUserId) return;
    setGeneratingMagicUserId(userId);
    try {
      const res = await fetch(`/api/admin/clients/${userId}/magic-link`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Failed to generate magic setup link');
      }
      if (data.claimUrl) {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(data.claimUrl);
        }
        setCopiedMagicUserId(userId);
        showToast('Magic setup link copied to clipboard!');
        setTimeout(() => setCopiedMagicUserId(null), 3000);
      }
    } catch (err) {
      showToast(err.message || 'Failed to generate setup link', true);
    } finally {
      setGeneratingMagicUserId(null);
    }
  };

  // Generate secure 1-hour signed URL to view uploaded document or open preview lightbox
  const handleViewDocument = async (docPath, existingSignedUrl = null, isImage = false, title = 'Document') => {
    if (isImage && existingSignedUrl) {
      setPreviewImageModal({ url: existingSignedUrl, title });
      return;
    }
    if (existingSignedUrl) {
      window.open(existingSignedUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!selectedApplicationDetail) return;
    setSignedUrlLoading(docPath);
    try {
      const res = await fetch(`/api/admin/applications/${selectedApplicationDetail.therapistAccountId}/documents/signed-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentPath: docPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to generate signed document URL');
      if (data.signedUrl) {
        if (isImage) {
          setPreviewImageModal({ url: data.signedUrl, title });
        } else {
          window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
        }
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setSignedUrlLoading(null);
    }
  };

  // Approve Clinician Action
  const handleConfirmApprove = async () => {
    if (!selectedApplicationDetail) return;
    setIsSubmittingReview(true);
    try {
      const res = await fetch(`/api/admin/applications/${selectedApplicationDetail.therapistAccountId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: reviewerNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Approval failed');

      showToast('Therapist application approved successfully.');
      setShowApproveModal(false);
      setSelectedApplicationDetail(null);
      setSelectedApplication(null);
      setReviewerNotes('');
      fetchTabData();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Reject Application Action with mandatory operational reason
  const handleConfirmReject = async () => {
    if (!selectedApplicationDetail) return;
    if (!rejectionReasonInput || rejectionReasonInput.trim().length < 5) {
      showToast('Operational rejection reason must be at least 5 characters.', true);
      return;
    }
    setIsSubmittingReview(true);
    try {
      const res = await fetch(`/api/admin/applications/${selectedApplicationDetail.therapistAccountId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectionReasonInput.trim(), notes: reviewerNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Rejection failed');

      showToast('Therapist application rejected.');
      setShowRejectModal(false);
      setSelectedApplicationDetail(null);
      setSelectedApplication(null);
      setRejectionReasonInput('');
      setReviewerNotes('');
      fetchTabData();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // User Status Toggle (Suspend / Activate)
  const handleToggleUserStatus = async (userId, currentStatus) => {
    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    const confirmMsg = `Are you sure you want to mark this user as ${newStatus}?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, reason: 'Manual admin action' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to update user status');

      showToast(`User status updated to ${newStatus}.`);
      fetchTabData();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#132A24] flex font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-medium flex items-center gap-2.5 border transition-all ${
            toastMessage.isError
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-[#2D5A46]'
          }`}
        >
          {toastMessage.isError ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-[#4E7A66] shrink-0" />
          )}
          {toastMessage.text}
        </div>
      )}

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-40 md:hidden backdrop-blur-xs"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen w-64 bg-white border-r border-[#132A24]/10 flex flex-col justify-between z-50 transition-transform duration-200 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="p-6 border-b border-[#132A24]/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-mark-transparent.png"
                alt="Ingress Within"
                className="w-8 h-8 object-contain"
              />
              <div>
                <div className="font-serif text-base font-semibold leading-tight tracking-tight text-[#132A24]">
                  ingress <span className="font-normal text-[#4E7A66]">within</span>
                </div>
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#4E7A66]">
                  Administrative Command
                </span>
              </div>
            </div>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="md:hidden text-[#132A24]/60 hover:text-[#132A24]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation List */}
          <div className="overflow-y-auto max-h-[calc(100vh-170px)] p-3 space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#132A24] text-white shadow-xs font-semibold'
                      : 'text-[#132A24]/70 hover:bg-[#132A24]/5 hover:text-[#132A24]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#132A24]/50'}`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge ? (
                    <span
                      className={`font-bold text-[10px] px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#4E7A66]/15 text-[#2D5A46]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Operator Profile Footer */}
        <div className="p-4 border-t border-[#132A24]/10 bg-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#132A24]/5 border border-[#132A24]/10 flex items-center justify-center font-serif font-bold text-xs text-[#132A24] shrink-0">
              {admin?.full_name?.charAt(0) || 'A'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#132A24] truncate">
                {admin?.full_name || 'Founder'}
              </div>
              <div className="text-[10px] text-[#4E7A66] font-medium flex items-center gap-1.5 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4E7A66]" />
                {admin?.role?.replace('_', ' ') || 'super admin'}
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Sign Out"
            className="p-2 rounded-xl text-[#132A24]/50 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/95 border-b border-[#132A24]/10 px-6 md:px-8 py-4 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden text-[#132A24]/70 hover:text-[#132A24] p-1 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-serif text-xl font-semibold text-[#132A24]">
                {navigationItems.find((n) => n.id === activeTab)?.label || 'Overview'}
              </h1>
              <p className="text-[11px] text-[#132A24]/50">Ingress Within Live Healthcare Operations</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchTabData}
              disabled={isLoading}
              title="Refresh Data"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#132A24]/15 text-xs text-[#132A24] hover:bg-[#132A24]/5 transition-all cursor-pointer shadow-xs font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#4E7A66]' : 'text-[#132A24]/60'}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] px-3 py-1 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#2D5A46] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4E7A66] animate-pulse" />
              Platform Active
            </div>
          </div>
        </header>

        {/* Tab Content Body */}
        <div className="p-6 md:p-8 flex-1 space-y-6 max-w-7xl w-full mx-auto">
          {/* ========================================================================= */}
          {/* TAB 1: COMMAND CENTER OVERVIEW */}
          {/* ========================================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Range Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#132A24]">
                    Platform Health & Key Performance Metrics
                  </h2>
                  <p className="text-xs text-[#132A24]/60">
                    Authoritative aggregation across platform ledger, clinical sessions, and payouts.
                  </p>
                </div>
                <div className="flex bg-white border border-[#132A24]/15 rounded-xl p-1 text-xs shadow-xs self-start sm:self-auto">
                  {['today', 'week', 'month', 'all'].map((r) => (
                    <button
                      key={r}
                      onClick={() => setOverviewRange(r)}
                      className={`px-3 py-1.5 rounded-lg capitalize transition-all cursor-pointer ${
                        overviewRange === r
                          ? 'bg-[#132A24] text-white font-medium shadow-xs'
                          : 'text-[#132A24]/60 hover:text-[#132A24]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* 12 Metric Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Gross Platform Revenue
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#132A24] mt-1.5">
                    {formatInr(overviewMetrics?.grossRevenuePaise)}
                  </div>
                  <div className="text-[11px] text-[#4E7A66] mt-2 flex items-center gap-1 font-medium">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Ledger Captured
                  </div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Platform Retained Fees
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#2D5A46] mt-1.5">
                    {formatInr(overviewMetrics?.platformFeesPaise)}
                  </div>
                  <div className="text-[11px] text-[#132A24]/50 mt-2">Platform service commission</div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Therapist Net Earnings
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#132A24] mt-1.5">
                    {formatInr(overviewMetrics?.therapistEarningsPaise)}
                  </div>
                  <div className="text-[11px] text-[#132A24]/50 mt-2">Earned clinician funds</div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Pending Payouts In-Flight
                  </div>
                  <div className="text-2xl font-serif font-bold text-amber-700 mt-1.5">
                    {formatInr(overviewMetrics?.pendingPayoutsPaise)}
                  </div>
                  <div className="text-[11px] text-amber-700/80 mt-2 font-medium">
                    Requested / RazorpayX clearing
                  </div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Total Registered Users
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#132A24] mt-1.5">
                    {overviewMetrics?.totalUsers ?? 0}
                  </div>
                  <div className="text-[11px] text-[#132A24]/50 mt-2">All authenticated accounts</div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Active Therapists
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#2D5A46] mt-1.5">
                    {overviewMetrics?.activeTherapists ?? 0}
                    <span className="text-xs text-[#132A24]/40 font-normal">
                      {' '}
                      / {overviewMetrics?.totalTherapists ?? 0} total
                    </span>
                  </div>
                  <div className="text-[11px] text-[#4E7A66] mt-2 font-medium">
                    Approved & authorized
                  </div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Pending Applications
                  </div>
                  <div className="text-2xl font-serif font-bold text-amber-800 mt-1.5">
                    {overviewMetrics?.pendingApplications ?? 0}
                  </div>
                  <div className="text-[11px] text-[#132A24]/50 mt-2">Awaiting clinical review</div>
                </div>

                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
                  <div className="text-[11px] text-[#132A24]/50 font-semibold uppercase tracking-wider">
                    Completed Sessions
                  </div>
                  <div className="text-2xl font-serif font-bold text-[#132A24] mt-1.5">
                    {overviewMetrics?.completedSessions ?? 0}
                  </div>
                  <div className="text-[11px] text-[#132A24]/50 mt-2">
                    {overviewMetrics?.upcomingSessions ?? 0} upcoming scheduled
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: ANALYTICS & OBSERVABILITY */}
          {/* ========================================================================= */}
          {activeTab === 'analytics' && (
            <AnalyticsDashboardView />
          )}

          {activeTab === 'discounts' && (
            <DiscountCodesView showToast={showToast} />
          )}

          {/* ========================================================================= */}
          {/* TAB 2: USER DIRECTORY */}
          {/* ========================================================================= */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              {/* Search & Filters */}
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-[#132A24]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by name or phone..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchTabData()}
                    className="w-full bg-white border border-[#132A24]/15 rounded-xl pl-10 pr-4 py-2 text-xs text-[#132A24] placeholder-[#132A24]/40 focus:outline-none focus:border-[#132A24] focus:ring-1 focus:ring-[#132A24]/20 transition-all shadow-xs"
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-white border border-[#132A24]/15 rounded-xl px-3.5 py-2 text-xs text-[#132A24] focus:outline-none focus:border-[#132A24] shadow-xs cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">User</th>
                        <th className="py-3.5 px-4">Phone</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Created Date</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                      {usersData.users.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-12 text-center text-[#132A24]/40 italic">
                            No users found matching query.
                          </td>
                        </tr>
                      ) : (
                        usersData.users.map((u) => (
                          <tr key={u.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-[#132A24]">
                                {u.name || 'Unnamed User'}
                              </div>
                              <div className="text-[10px] text-[#132A24]/40 font-mono">{u.id}</div>
                            </td>
                            <td className="py-3.5 px-4 font-mono">{u.phone_number}</td>
                            <td className="py-3.5 px-4">
                              <span className="capitalize px-2.5 py-0.5 rounded-full bg-[#132A24]/5 text-[#132A24]/80 text-[10px] font-medium border border-[#132A24]/10">
                                {u.role || 'client'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                                  u.account_status === 'active'
                                    ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                                    : 'bg-rose-50 border-rose-200 text-rose-700'
                                }`}
                              >
                                {u.account_status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-[#132A24]/60">
                              {new Date(u.created_at).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => handleToggleUserStatus(u.id, u.account_status)}
                                className="text-[11px] text-[#4E7A66] hover:text-[#132A24] font-semibold cursor-pointer transition-colors"
                              >
                                {u.account_status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: THERAPIST ROSTER */}
          {/* ========================================================================= */}
          {activeTab === 'therapists' && (
            <div className="space-y-4">
              {/* Header & Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                    Therapist Roster & Directory
                  </h3>
                  <p className="text-xs text-[#132A24]/60">
                    Directory of registered clinicians, practice authorizations, and roster status.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleOpenBroadcastModal}
                    className="px-3.5 py-1.5 bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 shadow-xs"
                    title="Send bulk email announcement to all active therapists from contactus@ingresswithin.com"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Broadcast to Active</span>
                  </button>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#132A24]/40" />
                    <input
                      type="text"
                      placeholder="Search clinicians..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-white border border-[#132A24]/15 rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66] w-48 sm:w-64"
                    />
                  </div>
                  <button
                    onClick={() => fetchTabData()}
                    className="p-2 bg-white border border-[#132A24]/15 rounded-xl text-[#132A24]/70 hover:text-[#132A24] cursor-pointer shadow-xs"
                    title="Refresh Roster"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-2 border-b border-[#132A24]/10 pb-2 overflow-x-auto text-xs font-medium">
                {[
                  { id: 'all', label: 'All Clinicians' },
                  { id: 'active', label: 'Active' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'suspended', label: 'Suspended' },
                  { id: 'rejected', label: 'Rejected' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      setStatusFilter(st.id);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      statusFilter === st.id
                        ? 'bg-[#132A24] text-white'
                        : 'text-[#132A24]/60 hover:text-[#132A24] hover:bg-[#132A24]/5'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Clinician</th>
                        <th className="py-3.5 px-4">Credentials & RCI</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Verification</th>
                        <th className="py-3.5 px-4">Can Practice</th>
                        <th className="py-3.5 px-4">Session Fee</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                      {therapistsData.therapists.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-12 text-center text-[#132A24]/40 italic">
                            No therapists found.
                          </td>
                        </tr>
                      ) : (
                        therapistsData.therapists.map((t) => {
                          const isRejected =
                            t.status === 'rejected' ||
                            t.application_status === 'rejected' ||
                            t.verification_status === 'rejected';

                          return (
                            <tr key={t.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-[#132A24]">{t.full_name}</span>
                                  {t.is_developer_account && (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wide bg-amber-50 border border-amber-200 text-amber-800"
                                      title="Developer / Test account - Hidden from client matching engine, manual match only"
                                    >
                                      Dev / Manual Match Only
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#132A24]/50">
                                  {t.email ? `${t.email} • ` : ''}
                                  {t.phone_number}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div>{t.qualification || 'Clinical Psychologist'}</div>
                                <div className="text-[10px] text-[#132A24]/50">
                                  {t.rci_registered
                                    ? `RCI: ${t.rci_number || 'Verified'}`
                                    : 'Not RCI Registered'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`capitalize px-2.5 py-0.5 rounded-full border text-[10px] font-medium ${
                                    isRejected
                                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                                      : 'bg-[#132A24]/5 border-[#132A24]/10 text-[#132A24]/80'
                                  }`}
                                >
                                  {t.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                                    t.verification_status === 'verified'
                                      ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                                      : isRejected
                                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-800'
                                  }`}
                                >
                                  {t.verification_status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {t.can_practice ? (
                                  <span className="text-[#2D5A46] flex items-center gap-1 font-semibold">
                                    <Check className="w-3.5 h-3.5" /> Authorized
                                  </span>
                                ) : (
                                  <span className="text-rose-600 font-medium">Restricted</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono font-medium">
                                <div className="flex items-center gap-1.5">
                                  <span>₹{t.per_session_fee}</span>
                                  <button
                                    onClick={() => {
                                      setEditingFeeTherapist(t);
                                      setEditingFeeValue(String(t.per_session_fee || 1500));
                                    }}
                                    className="p-1 rounded-md text-[#132A24]/30 hover:text-[#132A24] hover:bg-[#132A24]/5 transition-colors cursor-pointer"
                                    title={`Edit session fee (Current: ₹${t.per_session_fee})`}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {isRejected ? (
                                  <button
                                    onClick={() => setTherapistToDelete(t)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 hover:border-rose-300 transition-colors cursor-pointer"
                                    title="Delete rejected therapist record"
                                  >
                                    <Trash2 className="w-3 h-3 text-rose-600" />
                                    Delete
                                  </button>
                                ) : (
                                  <span className="text-[#132A24]/20 font-mono text-xs select-none">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Permanent Deletion Confirmation Modal for Rejected Therapist */}
              {therapistToDelete && (
                <div className="fixed inset-0 z-50 bg-[#132A24]/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-md w-full border border-rose-200 shadow-2xl p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                        <Trash2 className="w-5 h-5 text-rose-600" />
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-bold text-[#132A24]">
                          Delete Rejected Therapist?
                        </h3>
                        <p className="text-xs text-[#132A24]/60">
                          This action is permanent and cannot be undone.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100 text-xs space-y-2 text-[#132A24]">
                      <div>
                        <span className="font-semibold text-rose-900">Clinician: </span>
                        <span className="font-medium">{therapistToDelete.full_name}</span>
                      </div>
                      {therapistToDelete.email && (
                        <div>
                          <span className="font-semibold text-rose-900">Email: </span>
                          <span className="font-mono">{therapistToDelete.email}</span>
                        </div>
                      )}
                      {therapistToDelete.phone_number && (
                        <div>
                          <span className="font-semibold text-rose-900">Phone: </span>
                          <span className="font-mono">{therapistToDelete.phone_number}</span>
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-rose-900">Status: </span>
                        <span className="capitalize font-mono px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                          {therapistToDelete.status || therapistToDelete.application_status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#132A24]/70 pt-1 border-t border-rose-200/60 leading-relaxed">
                        All associated records (applications, reviews, profile, and auth account) will be permanently purged from the system.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setTherapistToDelete(null)}
                        disabled={isDeletingTherapist}
                        className="px-4 py-2 rounded-xl border border-[#132A24]/15 hover:bg-[#132A24]/5 text-xs text-[#132A24] font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTherapist(therapistToDelete.id)}
                        disabled={isDeletingTherapist}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isDeletingTherapist ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Deleting...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" />
                            Confirm Permanent Delete
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Session Fee Adjustment Modal */}
              {editingFeeTherapist && (
                <div className="fixed inset-0 z-50 bg-[#132A24]/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-sm w-full border border-[#132A24]/10 shadow-2xl p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 flex items-center justify-center shrink-0">
                        <Banknote className="w-5 h-5 text-[#4E7A66]" />
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-bold text-[#132A24]">
                          Update Session Fee
                        </h3>
                        <p className="text-xs text-[#132A24]/60">
                          {editingFeeTherapist.full_name}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#132A24] mb-1">
                          Per-Session Fee (₹)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-2.5 text-[#132A24]/50 font-mono">₹</span>
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={editingFeeValue}
                            onChange={(e) => setEditingFeeValue(e.target.value)}
                            className="w-full border border-[#132A24]/15 rounded-xl pl-8 pr-3.5 py-2.5 outline-hidden focus:border-[#4E7A66] bg-white font-mono text-sm"
                            placeholder="1500"
                            autoFocus
                          />
                        </div>
                        <p className="text-[11px] text-[#132A24]/50 mt-1">
                          This fee applies to all new client bookings and matching engine estimates.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingFeeTherapist(null)}
                        disabled={isUpdatingFee}
                        className="px-4 py-2 rounded-xl border border-[#132A24]/15 hover:bg-[#132A24]/5 text-xs text-[#132A24] font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleUpdateTherapistFee}
                        disabled={isUpdatingFee}
                        className="px-4 py-2 rounded-xl bg-[#132A24] hover:bg-[#132A24]/90 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isUpdatingFee ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Save Fee
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: APPLICATION QUEUE & CLINICAL VERIFICATION DOSSIER */}
          {/* ========================================================================= */}
          {activeTab === 'applications' && (
            <div className="space-y-5">
              {/* Header & Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                    Therapist Application & Credentialing Queue
                  </h3>
                  <p className="text-xs text-[#132A24]/60">
                    Review submitted clinical qualifications, verify documents, and issue practice authorizations.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#132A24]/40" />
                    <input
                      type="text"
                      placeholder="Search name, phone, title..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-white border border-[#132A24]/15 rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66] w-48 sm:w-64"
                    />
                  </div>
                  <button
                    onClick={() => fetchTabData()}
                    className="p-2 bg-white border border-[#132A24]/15 rounded-xl text-[#132A24]/70 hover:text-[#132A24] cursor-pointer shadow-xs"
                    title="Refresh Applications"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Status Tabs Filter */}
              <div className="flex items-center gap-2 border-b border-[#132A24]/10 pb-2 overflow-x-auto text-xs font-medium">
                {[
                  { id: 'all', label: 'All Applications' },
                  { id: 'pending', label: 'Pending Review' },
                  { id: 'under_review', label: 'Under Review' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'rejected', label: 'Rejected' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      setApplicationStatusFilter(st.id);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                      applicationStatusFilter === st.id
                        ? 'bg-[#132A24] text-white font-semibold'
                        : 'text-[#132A24]/60 hover:text-[#132A24] hover:bg-[#132A24]/5'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Applications Table / Cards */}
              {applications.length === 0 ? (
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-12 text-center text-[#132A24]/50 text-xs shadow-xs space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#4E7A66] mx-auto mb-1" />
                  <div className="font-semibold text-sm text-[#132A24]">No Applications Found</div>
                  <div>No therapist applications match the current filter or search criteria.</div>
                </div>
              ) : (
                <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Applicant</th>
                        <th className="py-3.5 px-4">Credentials & RCI</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Verification</th>
                        <th className="py-3.5 px-4">Documents</th>
                        <th className="py-3.5 px-4">Submitted</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5">
                      {applications.map((app) => (
                        <tr key={app.therapistAccountId} className="hover:bg-[#132A24]/[0.01] transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#132A24] text-sm">
                              {app.full_name || 'Clinician'}
                            </div>
                            <div className="text-[#132A24]/50 text-[11px]">
                              {app.title || 'Applicant'} &bull; {app.experience_years || 0} yrs exp
                            </div>
                            <div className="text-[#132A24]/40 text-[10px] mt-0.5 font-mono">
                              {app.phone_number} {app.email ? `• ${app.email}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[#132A24]/80 font-medium">
                              {app.qualification || 'Not specified'}
                            </div>
                            <div className="text-[11px] text-[#132A24]/50 mt-0.5">
                              {app.rci_registered ? (
                                <span className="inline-flex items-center gap-1 text-[#2D5A46] font-medium">
                                  <ShieldCheck className="w-3 h-3" /> RCI Registered ({app.rci_number || 'Yes'})
                                </span>
                              ) : (
                                <span className="text-[#132A24]/40">Non-RCI Registered</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                              app.application_status === 'approved'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                : app.application_status === 'rejected'
                                ? 'bg-rose-50 border border-rose-200 text-rose-800'
                                : 'bg-amber-50 border border-amber-200 text-amber-800'
                            }`}>
                              {app.application_status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              app.verification_status === 'verified'
                                ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                                : app.verification_status === 'rejected'
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}>
                              {app.verification_status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="text-[#132A24]/70 font-mono text-[11px]">
                              {app.documents_count || 0} attached
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#132A24]/60 text-[11px]">
                            {app.submitted_at
                              ? new Date(app.submitted_at).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Pending'}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleOpenApplicationDetail(app.therapistAccountId)}
                              className="bg-[#132A24] hover:bg-[#132A24]/90 text-white text-xs font-semibold py-1.5 px-3.5 rounded-xl transition-all cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" /> Review Dossier
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {applicationsData?.pagination && applicationsData.pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-[#132A24]/10 flex items-center justify-between text-xs text-[#132A24]/60">
                      <div>
                        Page {applicationsData.pagination.page} of {applicationsData.pagination.totalPages} ({applicationsData.pagination.totalCount} total)
                      </div>
                      <div className="flex gap-2">
                        <button
                          disabled={applicationsData.pagination.page <= 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1 bg-white border border-[#132A24]/15 rounded-lg disabled:opacity-30 cursor-pointer"
                        >
                          Previous
                        </button>
                        <button
                          disabled={applicationsData.pagination.page >= applicationsData.pagination.totalPages}
                          onClick={() => setCurrentPage((p) => p + 1)}
                          className="px-3 py-1 bg-white border border-[#132A24]/15 rounded-lg disabled:opacity-30 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================================= */}
              {/* SLIDE-OVER / FULL CLINICAL VERIFICATION DOSSIER DRAWER */}
              {/* ========================================================================= */}
              {(selectedApplicationDetail || isLoadingDetail) && (
                <div className="fixed inset-0 z-50 bg-black/40 flex justify-end backdrop-blur-xs">
                  <div className="bg-[#FAFAF8] w-full max-w-4xl h-full shadow-2xl flex flex-col border-l border-[#132A24]/10 overflow-hidden">
                    {/* Drawer Header */}
                    <div className="p-6 bg-white border-b border-[#132A24]/10 flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-14 h-14 rounded-full bg-[#132A24]/5 border-2 border-[#4E7A66]/30 flex items-center justify-center text-[#132A24] font-serif font-bold text-xl overflow-hidden shrink-0 shadow-xs relative group cursor-pointer"
                          onClick={() => {
                            const img = selectedApplicationDetail?.basicInfo?.profileImageUrl || selectedApplicationDetail?.basicInfo?.photoUrl;
                            if (img) setPreviewImageModal({ url: img, title: `${selectedApplicationDetail?.basicInfo?.fullName || 'Therapist'} — Profile Photo` });
                          }}
                          title="Click to view full photo"
                        >
                          {selectedApplicationDetail?.basicInfo?.profileImageUrl || selectedApplicationDetail?.basicInfo?.photoUrl ? (
                            <>
                              <img
                                src={selectedApplicationDetail.basicInfo.profileImageUrl || selectedApplicationDetail.basicInfo.photoUrl}
                                alt="Profile Portrait"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Maximize2 className="w-4 h-4 text-white drop-shadow" />
                              </div>
                            </>
                          ) : (
                            <span>{selectedApplicationDetail?.basicInfo?.fullName?.charAt(0) || 'C'}</span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-serif font-bold text-xl text-[#132A24]">
                              {selectedApplicationDetail?.basicInfo?.fullName || 'Clinician Application'}
                            </h2>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                              selectedApplicationDetail?.applicationMeta?.applicationStatus === 'approved'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : selectedApplicationDetail?.applicationMeta?.applicationStatus === 'rejected'
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                              {selectedApplicationDetail?.applicationMeta?.applicationStatus || 'Pending Review'}
                            </span>
                            {selectedApplicationDetail?.credentials?.rciRegistered && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                                <Award className="w-3 h-3" /> RCI Registered
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#132A24]/60 mt-0.5">
                            {selectedApplicationDetail?.professionalInfo?.title || 'Psychologist'} &bull; {selectedApplicationDetail?.basicInfo?.phone} &bull; {selectedApplicationDetail?.basicInfo?.email}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedApplicationDetail(null)}
                        className="p-2 text-[#132A24]/50 hover:text-[#132A24] rounded-xl hover:bg-[#132A24]/5 transition-colors cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Drawer Content */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                      {isLoadingDetail ? (
                        <div className="py-24 text-center space-y-3">
                          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#4E7A66]" />
                          <div className="text-xs font-semibold uppercase tracking-widest text-[#132A24]/60">
                            Loading Full Clinical Dossier...
                          </div>
                        </div>
                      ) : selectedApplicationDetail ? (
                        <>
                          {/* Readiness & Safety Clearance Banner */}
                          <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
                            selectedApplicationDetail.readinessChecklist?.readyForApproval
                              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                              : 'bg-amber-50/80 border-amber-200 text-amber-950'
                          }`}>
                            <div className="flex items-center gap-3">
                              {selectedApplicationDetail.readinessChecklist?.readyForApproval ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
                              )}
                              <div>
                                <span className="font-semibold block">
                                  {selectedApplicationDetail.readinessChecklist?.readyForApproval
                                    ? 'Platform Readiness: Complete & Eligible for Authorization'
                                    : 'Platform Readiness: Pending Credentials or Verification'}
                                </span>
                                <span className="text-[11px] opacity-80">
                                  {selectedApplicationDetail.readinessChecklist?.readyForApproval
                                    ? 'All mandatory identity documents, qualifications, vignettes, and ethical declarations are in order.'
                                    : 'Carefully verify uploaded certificates, vignettes, and declarations below before deciding.'}
                                </span>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/70 border border-current">
                              Can Practice: {selectedApplicationDetail.applicationMeta?.canPractice ? 'YES' : 'NO'}
                            </span>
                          </div>

                          {/* Rejection notice if previously rejected */}
                          {selectedApplicationDetail.applicationMeta?.rejectionReason && (
                            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950 space-y-1">
                              <div className="flex items-center gap-2 font-semibold text-rose-900">
                                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                                <span>Recorded Rejection Reason</span>
                              </div>
                              <p className="text-rose-900/90 text-xs font-sans whitespace-pre-wrap pl-6">
                                {selectedApplicationDetail.applicationMeta.rejectionReason}
                              </p>
                            </div>
                          )}

                          {/* ================================================================= */}
                          {/* SECTION 1: PERSONAL IDENTITY, CONTACT & PORTRAIT (STEPS 1 & 2) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-4">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <UserCheck className="w-4 h-4 text-[#4E7A66]" /> 1. Personal Identity & Contact Information
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Steps 1 & 2 of Onboarding
                              </span>
                            </h4>

                            <div className="flex flex-col sm:flex-row gap-5">
                              {/* Portrait Card */}
                              <div className="sm:w-44 shrink-0 flex flex-col items-center p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10 text-center">
                                <div className="w-28 h-28 rounded-xl bg-white border border-[#132A24]/10 overflow-hidden shadow-xs relative group flex items-center justify-center">
                                  {selectedApplicationDetail.basicInfo?.profileImageUrl || selectedApplicationDetail.basicInfo?.photoUrl ? (
                                    <>
                                      <img
                                        src={selectedApplicationDetail.basicInfo.profileImageUrl || selectedApplicationDetail.basicInfo.photoUrl}
                                        alt="Profile Photo"
                                        className="w-full h-full object-cover"
                                      />
                                      <button
                                        onClick={() => setPreviewImageModal({
                                          url: selectedApplicationDetail.basicInfo.profileImageUrl || selectedApplicationDetail.basicInfo.photoUrl,
                                          title: `${selectedApplicationDetail.basicInfo.fullName} — Profile Portrait`,
                                        })}
                                        className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[11px] font-medium gap-1"
                                      >
                                        <Maximize2 className="w-3.5 h-3.5" /> Enlarge
                                      </button>
                                    </>
                                  ) : (
                                    <div className="text-center p-2 text-[#132A24]/40">
                                      <ImageIcon className="w-8 h-8 mx-auto mb-1 opacity-50" />
                                      <span className="text-[10px]">No Photo Uploaded</span>
                                    </div>
                                  )}
                                </div>
                                <span className="text-[11px] font-medium text-[#132A24] mt-2 block">
                                  Profile Portrait
                                </span>
                                {(selectedApplicationDetail.basicInfo?.profileImageUrl || selectedApplicationDetail.basicInfo?.photoUrl) && (
                                  <button
                                    onClick={() => setPreviewImageModal({
                                      url: selectedApplicationDetail.basicInfo.profileImageUrl || selectedApplicationDetail.basicInfo.photoUrl,
                                      title: `${selectedApplicationDetail.basicInfo.fullName} — Profile Portrait`,
                                    })}
                                    className="mt-1 text-[10px] text-[#4E7A66] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                                  >
                                    <Eye className="w-3 h-3" /> View Full Size
                                  </button>
                                )}
                              </div>

                              {/* Details Grid */}
                              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Full Legal Name</span>
                                  <span className="font-semibold text-[#132A24] text-sm">
                                    {selectedApplicationDetail.basicInfo?.fullName || 'N/A'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Gender Identity</span>
                                  <span className="font-medium text-[#132A24] capitalize">
                                    {selectedApplicationDetail.basicInfo?.gender || 'Not specified'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Authoritative Contact Email</span>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono text-[#132A24]">
                                      {selectedApplicationDetail.basicInfo?.email || 'N/A'}
                                    </span>
                                    {selectedApplicationDetail.basicInfo?.email && (
                                      <button
                                        onClick={() => copyToClipboard(selectedApplicationDetail.basicInfo.email, 'Email')}
                                        className="p-1 hover:bg-[#132A24]/5 rounded text-[#132A24]/40 hover:text-[#132A24]"
                                        title="Copy Email"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Phone Number</span>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono text-[#132A24]">
                                      {selectedApplicationDetail.basicInfo?.phone || 'N/A'}
                                    </span>
                                    {selectedApplicationDetail.basicInfo?.phone && (
                                      <button
                                        onClick={() => copyToClipboard(selectedApplicationDetail.basicInfo.phone, 'Phone number')}
                                        className="p-1 hover:bg-[#132A24]/5 rounded text-[#132A24]/40 hover:text-[#132A24]"
                                        title="Copy Phone"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Location</span>
                                  <span className="text-[#132A24] flex items-center gap-1 mt-0.5">
                                    <MapPin className="w-3.5 h-3.5 text-[#4E7A66]" />
                                    {selectedApplicationDetail.basicInfo?.city || ''}
                                    {selectedApplicationDetail.basicInfo?.state ? `, ${selectedApplicationDetail.basicInfo.state}` : 'India'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Timezone</span>
                                  <span className="text-[#132A24] mt-0.5 block">
                                    {selectedApplicationDetail.basicInfo?.timezone || 'Asia/Kolkata (IST)'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Account Created / Applied</span>
                                  <span className="text-[#132A24] mt-0.5 block">
                                    {selectedApplicationDetail.basicInfo?.createdAt
                                      ? new Date(selectedApplicationDetail.basicInfo.createdAt).toLocaleString('en-IN')
                                      : 'N/A'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Verification Status</span>
                                  <span className="font-semibold uppercase tracking-wider text-[11px] text-[#4E7A66] mt-0.5 block">
                                    {selectedApplicationDetail.basicInfo?.verificationStatus || 'Unverified'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 2: PROFESSIONAL PROFILE, BIO & MODALITIES (STEPS 3 & 4) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-4">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <HeartHandshake className="w-4 h-4 text-[#4E7A66]" /> 2. Professional Profile, Bio & Therapeutic Modalities
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Steps 3 & 4 of Onboarding
                              </span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Professional Title</span>
                                <span className="font-semibold text-[#132A24]">
                                  {selectedApplicationDetail.professionalInfo?.title || 'N/A'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Years of Experience</span>
                                <span className="font-semibold text-[#132A24]">
                                  {selectedApplicationDetail.professionalInfo?.yearsOfExperience || 0} years
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Session Languages</span>
                                <span className="text-[#132A24]">
                                  {selectedApplicationDetail.professionalInfo?.languages?.join(', ') || 'English, Hindi'}
                                </span>
                              </div>
                            </div>

                            {selectedApplicationDetail.professionalInfo?.bio && (
                              <div className="text-xs space-y-1">
                                <span className="text-[#132A24]/40 font-medium block">Professional Bio & Philosophy</span>
                                <p className="text-[#132A24]/85 leading-relaxed bg-[#FAFAF8] p-3.5 rounded-xl border border-[#132A24]/10 italic">
                                  "{selectedApplicationDetail.professionalInfo.bio}"
                                </p>
                              </div>
                            )}

                            {/* Modalities with Primary Indicator */}
                            <div className="space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-[#132A24]/40 font-medium block">
                                  Therapeutic Modalities & Core Frameworks
                                </span>
                                <span className="text-[10px] text-[#4E7A66] font-medium">
                                  ★ Primary modalities require verified certification
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {selectedApplicationDetail.professionalInfo?.modalities?.map((m) => {
                                  const isPrimary = selectedApplicationDetail.professionalInfo?.primaryModalities?.includes(m);
                                  return (
                                    <span
                                      key={m}
                                      className={`px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-1.5 ${
                                        isPrimary
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold shadow-2xs'
                                          : 'bg-white border-[#132A24]/15 text-[#132A24]/80'
                                      }`}
                                    >
                                      {isPrimary && <Sparkles className="w-3.5 h-3.5 text-emerald-600" />}
                                      {m}
                                      {isPrimary && (
                                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider ml-1">
                                          Primary
                                        </span>
                                      )}
                                    </span>
                                  );
                                }) || <span className="text-[#132A24]/40 italic">None selected</span>}

                                {selectedApplicationDetail.professionalInfo?.customModalities?.map((cm) => (
                                  <span
                                    key={cm}
                                    className="px-3 py-1 rounded-full text-xs bg-indigo-50 border border-indigo-200 text-indigo-900 font-medium"
                                  >
                                    + {cm} (Custom)
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Specialties & Tags */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                              <div className="space-y-1.5">
                                <span className="text-[#132A24]/40 font-medium block">Clinical Specialties</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedApplicationDetail.professionalInfo?.specializations?.map((s) => (
                                    <span key={s} className="px-2.5 py-0.5 rounded-full bg-[#132A24]/5 border border-[#132A24]/10 text-[#132A24] text-[11px]">
                                      {s}
                                    </span>
                                  )) || <span className="text-[#132A24]/40 italic">None specified</span>}
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <span className="text-[#132A24]/40 font-medium block">Broad Clinical Focus Tags</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedApplicationDetail.professionalInfo?.broadSpecialtyTags?.map((tag) => (
                                    <span key={tag} className="px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#132A24] text-[11px] font-medium">
                                      {tag}
                                    </span>
                                  )) || <span className="text-[#132A24]/40 italic">None specified</span>}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 3: CLINICAL SCENARIOS & CONSISTENCY CHECK (STEP 5) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-4">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <Activity className="w-4 h-4 text-[#4E7A66]" /> 3. Clinical Vignettes & Consistency Calibration
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Step 5 of Onboarding
                              </span>
                            </h4>

                            <p className="text-xs text-[#132A24]/60">
                              These real-world clinical vignettes assess how the therapist reacts instinctively to common therapy moments and whether their response aligns with their declared primary modalities.
                            </p>

                            <div className="space-y-3">
                              {selectedApplicationDetail.clinicalVignettes?.map((vig, idx) => (
                                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10 text-xs space-y-2">
                                  <div className="flex items-center justify-between font-semibold text-[#132A24]">
                                    <span className="text-[#4E7A66]">Scenario {vig.scenarioNumber}: {vig.title}</span>
                                  </div>
                                  <div className="text-[#132A24]/80 italic">
                                    "{vig.prompt}"
                                  </div>
                                  <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-emerald-950 font-medium flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    <div>
                                      <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block">
                                        Clinician's Selected Response
                                      </span>
                                      <span>{vig.selectedAnswer}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 4 & 5: EDUCATION & CREDENTIALS / RCI (STEPS 6 & 8) */}
                          {/* ================================================================= */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* SECTION 4: Education & Degrees */}
                            <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                              <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                  <GraduationCap className="w-4 h-4 text-[#4E7A66]" /> 4. Education & Degrees
                                </span>
                                <span className="text-[10px] text-[#132A24]/40 font-sans">Step 6</span>
                              </h4>
                              {selectedApplicationDetail.education?.length > 0 ? (
                                <div className="space-y-2 text-xs">
                                  {selectedApplicationDetail.education.map((deg, idx) => (
                                    <div key={idx} className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                                      <div className="font-semibold text-[#132A24]">{deg.degree || deg.qualification}</div>
                                      <div className="text-[11px] text-[#132A24]/70 mt-0.5">
                                        {deg.institution || 'University / Board'} {deg.endYear ? `(${deg.endYear})` : ''}
                                      </div>
                                      {deg.field && (
                                        <div className="text-[10px] text-[#132A24]/50 mt-0.5">Field: {deg.field}</div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-xs text-[#132A24]/50 italic p-3">
                                  {selectedApplicationDetail.professionalInfo?.qualification || 'No explicit degrees recorded.'}
                                </div>
                              )}
                            </div>

                            {/* SECTION 5: Professional Licensure & RCI Registry */}
                            <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                              <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                  <Award className="w-4 h-4 text-[#4E7A66]" /> 5. Licensure & RCI Registry
                                </span>
                                <span className="text-[10px] text-[#132A24]/40 font-sans">Step 8</span>
                              </h4>
                              <div className="space-y-3 text-xs">
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">Issuing Authority / Board</span>
                                  <span className="font-semibold text-[#132A24]">
                                    {selectedApplicationDetail.credentials?.issuingBody || 'Not specified'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#132A24]/40 font-medium block">License / Registration Number</span>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="font-mono font-semibold text-[#132A24] bg-[#FAFAF8] px-2 py-0.5 rounded border border-[#132A24]/10">
                                      {selectedApplicationDetail.credentials?.licenseNumberFull || 'None provided'}
                                    </span>
                                    {selectedApplicationDetail.credentials?.licenseNumberFull && selectedApplicationDetail.credentials?.licenseNumberFull !== 'None provided' && (
                                      <button
                                        onClick={() => copyToClipboard(selectedApplicationDetail.credentials.licenseNumberFull, 'License Number')}
                                        className="p-1 hover:bg-[#132A24]/5 rounded text-[#132A24]/40 hover:text-[#132A24]"
                                        title="Copy License Number"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                                  <div>
                                    <span className="text-[#132A24]/40 font-medium block">RCI Registration</span>
                                    <span className="font-semibold text-[#132A24]">
                                      {selectedApplicationDetail.credentials?.rciRegistered
                                        ? `Registered (${selectedApplicationDetail.credentials?.rciNumber || 'Verified'})`
                                        : 'Not RCI registered'}
                                    </span>
                                  </div>
                                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    selectedApplicationDetail.credentials?.rciRegistered
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}>
                                    {selectedApplicationDetail.credentials?.rciRegistered ? 'RCI ACTIVE' : 'NON-RCI'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 6: CASELOAD, CAPACITY & DEMOGRAPHICS (STEP 7) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-4">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-[#4E7A66]" /> 6. Caseload Logistics & Practice Capacity
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Step 7 of Onboarding
                              </span>
                            </h4>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Per-Session Fee</span>
                                <span className="font-semibold font-mono text-[#132A24] text-sm">
                                  ₹{selectedApplicationDetail.practiceInfo?.feePerSession || 1500}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Caseload Capacity</span>
                                <span className="font-semibold text-[#132A24]">
                                  {selectedApplicationDetail.practiceInfo?.currentCapacity || 0} / {selectedApplicationDetail.practiceInfo?.maxCapacity || 0} clients
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Soonest Opening</span>
                                <span className="text-[#132A24]">
                                  {selectedApplicationDetail.practiceInfo?.soonestOpeningDays ?? 'N/A'} days
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Severity Ceiling</span>
                                <span className="text-[#132A24] font-medium">
                                  Level {selectedApplicationDetail.practiceInfo?.severityCeiling || 3} of 5
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                              <div>
                                <span className="text-[#132A24]/40 font-medium block mb-1.5">Target Age Groups</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedApplicationDetail.practiceInfo?.ageGroups?.map((ag) => (
                                    <span key={ag} className="px-2.5 py-0.5 rounded-full bg-[#132A24]/5 border border-[#132A24]/10 text-[#132A24] text-[11px]">
                                      {ag}
                                    </span>
                                  )) || <span className="text-[#132A24]/40 italic">Adults (18-64)</span>}
                                </div>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block mb-1.5">Session Delivery Formats</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedApplicationDetail.practiceInfo?.sessionFormats?.map((fmt) => (
                                    <span key={fmt} className="px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#132A24] text-[11px] font-medium">
                                      {fmt}
                                    </span>
                                  )) || <span className="text-[#132A24]/40 italic">Telehealth (Video)</span>}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 7: CLINICAL SUPERVISION PATH (STEP 8) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-[#4E7A66]" /> 7. Clinical Supervision Governance
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Step 8 of Onboarding
                              </span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Supervision Requirement</span>
                                <span className="font-semibold text-[#132A24] capitalize">
                                  {selectedApplicationDetail.supervision?.status === 'not_required'
                                    ? 'Exempt (≥3 years clinical experience)'
                                    : selectedApplicationDetail.supervision?.status === 'own' || selectedApplicationDetail.supervision?.status === 'arranged'
                                    ? 'Arranged with existing supervisor'
                                    : selectedApplicationDetail.supervision?.status === 'opted_in'
                                    ? 'Opted into Ingress Within supervision'
                                    : selectedApplicationDetail.supervision?.status || 'Pending'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Supervisor Details</span>
                                <span className="text-[#132A24] font-medium">
                                  {selectedApplicationDetail.supervision?.supervisorName
                                    ? selectedApplicationDetail.supervision.supervisorName
                                    : (selectedApplicationDetail.supervision?.format || 'Exempt / Not required')}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Supervisor Contact</span>
                                <span className="text-[#132A24]">
                                  {[selectedApplicationDetail.supervision?.supervisorPhone, selectedApplicationDetail.supervision?.supervisorEmail].filter(Boolean).join(' • ') || selectedApplicationDetail.supervision?.supervisorContact || 'On file'}
                                </span>
                              </div>
                            </div>

                            {selectedApplicationDetail.supervision?.confirmationLetter && (
                              <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10 flex items-center justify-between text-xs mt-2">
                                <div className="flex items-center gap-2">
                                  <FileCheck className="w-4 h-4 text-[#4E7A66]" />
                                  <span className="font-medium text-[#132A24]">Supervision Confirmation Letter Attached</span>
                                </div>
                                <button
                                  disabled={signedUrlLoading === selectedApplicationDetail.supervision.confirmationLetter?.path}
                                  onClick={() => handleViewDocument(
                                    selectedApplicationDetail.supervision.confirmationLetter?.path,
                                    selectedApplicationDetail.supervision.confirmationLetterSignedUrl,
                                    false,
                                    'Supervision Confirmation Letter'
                                  )}
                                  className="text-xs text-[#4E7A66] hover:underline font-medium cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Download className="w-3.5 h-3.5" /> View Letter
                                </button>
                              </div>
                            )}
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 8: HIGHER-ACUITY REFERRALS & CRISIS EXP (STEP 9) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-[#4E7A66]" /> 8. Higher-Acuity Referral Consideration
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Step 9 of Onboarding
                              </span>
                            </h4>

                            <div className="flex items-center gap-4 text-xs">
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Interested in Higher Acuity</span>
                                <span className={`font-semibold inline-block px-2.5 py-0.5 rounded-full mt-1 ${
                                  selectedApplicationDetail.higherAcuity?.interested === 'Yes'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-gray-100 text-gray-700'
                                }`}>
                                  {selectedApplicationDetail.higherAcuity?.interested || 'No'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#132A24]/40 font-medium block">Acuity Clearance Level</span>
                                <span className="font-mono text-[#132A24] uppercase mt-1 block">
                                  {selectedApplicationDetail.higherAcuity?.clearanceLevel || 'None'}
                                </span>
                              </div>
                            </div>

                            {selectedApplicationDetail.higherAcuity?.experience ? (
                              <div className="text-xs space-y-1 pt-1">
                                <span className="text-[#132A24]/40 font-medium block">
                                  Clinical Experience with Crisis, Trauma & High Acuity
                                </span>
                                <p className="text-[#132A24]/85 leading-relaxed bg-[#FAFAF8] p-3.5 rounded-xl border border-[#132A24]/10 whitespace-pre-wrap">
                                  {selectedApplicationDetail.higherAcuity.experience}
                                </p>
                              </div>
                            ) : (
                              <div className="text-xs text-[#132A24]/40 italic">
                                No crisis / higher-acuity clinical experience narrative was submitted.
                              </div>
                            )}
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 9: COMPLETE UPLOADED VERIFICATION DOCUMENTS (STEP 8) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-4">
                            <div className="flex items-center justify-between border-b border-[#132A24]/10 pb-2">
                              <h4 className="font-serif font-bold text-sm text-[#132A24] flex items-center gap-2">
                                <FileCheck className="w-4 h-4 text-[#4E7A66]" /> 9. Uploaded Verification Documents & Visual Previews
                              </h4>
                              <span className="text-[11px] text-[#132A24]/50">
                                Protected Storage &bull; 1-Hour Ephemeral Signed URLs
                              </span>
                            </div>

                            {(!selectedApplicationDetail.documents || selectedApplicationDetail.documents.length === 0) ? (
                              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs text-amber-900">
                                No verification documents have been attached to this application yet.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {selectedApplicationDetail.documents.map((doc, idx) => (
                                  <div
                                    key={idx}
                                    className="p-3.5 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10 hover:border-[#4E7A66]/30 transition-colors flex flex-col justify-between text-xs space-y-3"
                                  >
                                    <div className="space-y-2">
                                      {/* Visual thumbnail if image */}
                                      {doc.isImage && doc.signedUrl ? (
                                        <div
                                          onClick={() => setPreviewImageModal({
                                            url: doc.signedUrl,
                                            title: doc.title || doc.name || doc.category || 'Uploaded Document',
                                          })}
                                          className="w-full h-32 rounded-lg bg-white border border-[#132A24]/10 overflow-hidden relative group cursor-pointer flex items-center justify-center shadow-2xs"
                                        >
                                          <img
                                            src={doc.signedUrl}
                                            alt={doc.title || doc.name}
                                            className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
                                          />
                                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium gap-1.5">
                                            <Maximize2 className="w-4 h-4" /> Click to Zoom
                                          </div>
                                        </div>
                                      ) : null}

                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                          <div className="w-7 h-7 rounded-lg bg-[#4E7A66]/10 flex items-center justify-center text-[#4E7A66] shrink-0">
                                            {doc.isImage ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                                          </div>
                                          <div>
                                            <div className="font-semibold text-[#132A24] leading-snug line-clamp-1">
                                              {doc.title || doc.name || doc.category}
                                            </div>
                                            <span className="text-[10px] text-[#132A24]/50 capitalize">
                                              {doc.category || doc.type?.replace(/_/g, ' ')}
                                            </span>
                                          </div>
                                        </div>

                                        {doc.isPrimary && (
                                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase tracking-wider shrink-0">
                                            Primary
                                          </span>
                                        )}
                                      </div>

                                      {doc.filename && (
                                        <div className="text-[10px] text-[#132A24]/40 font-mono truncate" title={doc.filename}>
                                          {doc.filename} {doc.sizeFormatted ? `(${doc.sizeFormatted})` : ''}
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 pt-1 border-t border-[#132A24]/5">
                                      <button
                                        disabled={signedUrlLoading === doc.path}
                                        onClick={() => handleViewDocument(
                                          doc.path,
                                          doc.signedUrl,
                                          doc.isImage,
                                          doc.title || doc.name || 'Document'
                                        )}
                                        className="flex-1 bg-white hover:bg-[#132A24]/5 border border-[#132A24]/20 text-[#132A24] font-medium py-1.5 px-2.5 rounded-lg text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                                      >
                                        {signedUrlLoading === doc.path ? (
                                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                        ) : doc.isImage ? (
                                          <Eye className="w-3.5 h-3.5 text-[#4E7A66]" />
                                        ) : (
                                          <ExternalLink className="w-3.5 h-3.5 text-[#4E7A66]" />
                                        )}
                                        {doc.isImage ? 'Preview Image' : 'Open Document'}
                                      </button>

                                      {doc.signedUrl && (
                                        <a
                                          href={doc.signedUrl}
                                          download={doc.filename || 'document'}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="p-1.5 bg-white hover:bg-[#132A24]/5 border border-[#132A24]/20 text-[#132A24]/70 hover:text-[#132A24] rounded-lg transition-colors"
                                          title="Direct Download"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 10: ETHICAL DECLARATIONS & PLATFORM READINESS (STEP 10) */}
                          {/* ================================================================= */}
                          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                            <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-[#4E7A66]" /> 10. Platform Readiness & Ethics Audit
                              </span>
                              <span className="text-[11px] text-[#132A24]/50 font-normal font-sans">
                                Step 10 of Onboarding
                              </span>
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {[
                                { label: 'Basic Profile & Bio Completed', value: selectedApplicationDetail.readinessChecklist?.profileCompleted },
                                { label: 'Credentials & Licensure Declared', value: selectedApplicationDetail.readinessChecklist?.credentialsProvided },
                                { label: 'Verification Documents Uploaded', value: selectedApplicationDetail.readinessChecklist?.documentsUploaded },
                                { label: 'Ethics & Privacy Code Accepted', value: selectedApplicationDetail.declarations?.ethicsDeclaration ?? selectedApplicationDetail.readinessChecklist?.ethicsAccepted },
                                { label: 'Truthfulness Declaration Confirmed', value: selectedApplicationDetail.declarations?.truthfulnessConfirmed ?? selectedApplicationDetail.readinessChecklist?.truthfulnessConfirmed },
                                { label: 'Background Check Consent Given', value: selectedApplicationDetail.declarations?.backgroundCheckConsent ?? selectedApplicationDetail.readinessChecklist?.backgroundCheckConsent },
                                { label: 'Supervision Path Compliant', value: selectedApplicationDetail.readinessChecklist?.supervisionCompliant },
                                { label: 'Payout Account Configured', value: selectedApplicationDetail.readinessChecklist?.payoutAccountReady },
                              ].map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                                  <span className="text-[#132A24]/80">{item.label}</span>
                                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    item.value ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                  }`}>
                                    {item.value ? 'COMPLIANT' : 'PENDING'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* ================================================================= */}
                          {/* SECTION 11: REVIEW HISTORY & AUDIT TRAIL */}
                          {/* ================================================================= */}
                          {selectedApplicationDetail.reviewHistory?.length > 0 && (
                            <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs space-y-3">
                              <h4 className="font-serif font-bold text-sm text-[#132A24] border-b border-[#132A24]/10 pb-2 flex items-center gap-2">
                                <Clock className="w-4 h-4 text-[#4E7A66]" /> 11. Historical Review Audit Trail
                              </h4>
                              <div className="space-y-2 text-xs">
                                {selectedApplicationDetail.reviewHistory.map((rev, idx) => (
                                  <div key={idx} className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10 space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="font-semibold uppercase text-[10px] tracking-wider text-[#132A24]">
                                        Action: {rev.action} ({rev.previousStatus || 'none'} → {rev.newStatus})
                                      </span>
                                      <span className="text-[10px] text-[#132A24]/40 font-mono">
                                        {new Date(rev.createdAt).toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    {rev.notes && (
                                      <div className="text-[#132A24]/70 text-[11px]">Notes: {rev.notes}</div>
                                    )}
                                    {rev.rejectionReason && (
                                      <div className="text-rose-700 font-medium text-[11px]">Reason: {rev.rejectionReason}</div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      ) : null}
                    </div>

                    {/* Sticky Action Footer */}
                    {selectedApplicationDetail && (
                      <div className="p-4 bg-white border-t border-[#132A24]/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                        <div className="w-full sm:w-1/2">
                          <input
                            type="text"
                            placeholder="Operational reviewer notes (audit logged)..."
                            value={reviewerNotes}
                            onChange={(e) => setReviewerNotes(e.target.value)}
                            className="w-full bg-[#FAFAF8] border border-[#132A24]/15 rounded-xl px-3 py-2 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66]"
                          />
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          <button
                            onClick={() => setShowRejectModal(true)}
                            className="bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-semibold py-2 px-4 rounded-xl cursor-pointer transition-colors"
                          >
                            Reject Application
                          </button>
                          <button
                            onClick={() => setShowApproveModal(true)}
                            className="bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold py-2 px-5 rounded-xl cursor-pointer shadow-xs transition-colors inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Approve & Authorize
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}


              {/* ========================================================================= */}
              {/* APPROVE CONFIRMATION MODAL */}
              {/* ========================================================================= */}
              {showApproveModal && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-xs">
                  <div className="bg-white border border-[#132A24]/10 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-serif font-bold text-base text-[#132A24]">
                          Approve Practice Authorization
                        </h4>
                        <p className="text-xs text-[#132A24]/60">
                          {selectedApplicationDetail?.basicInfo?.fullName}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#132A24]/70 leading-relaxed bg-[#FAFAF8] p-3 rounded-xl border border-[#132A24]/10">
                      Authorizing practice will activate this therapist's account, enable client discovery, allow session booking, and provision their clinical caseload workspace.
                    </p>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        onClick={() => setShowApproveModal(false)}
                        className="px-4 py-2 rounded-xl border border-[#132A24]/15 text-xs text-[#132A24]/70 hover:text-[#132A24] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        disabled={isSubmittingReview}
                        onClick={handleConfirmApprove}
                        className="bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold px-5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSubmittingReview ? 'Authorizing...' : 'Confirm Approval'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================================= */}
              {/* REJECT MODAL WITH MANDATORY OPERATIONAL REASON */}
              {/* ========================================================================= */}
              {showRejectModal && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-xs">
                  <div className="bg-white border border-[#132A24]/10 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-serif font-bold text-base text-[#132A24]">
                          Reject Therapist Application
                        </h4>
                        <p className="text-xs text-[#132A24]/60">
                          {selectedApplicationDetail?.basicInfo?.fullName}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <label className="font-semibold text-[#132A24] block">
                        Operational Rejection Reason <span className="text-rose-600">*</span>
                      </label>
                      <p className="text-[11px] text-[#132A24]/50 leading-relaxed">
                        This feedback will be presented to the applicant so they understand required document changes before resubmitting.
                      </p>
                      <textarea
                        rows="3"
                        value={rejectionReasonInput}
                        onChange={(e) => setRejectionReasonInput(e.target.value)}
                        placeholder="e.g. Uploaded degree certificate is illegible. Please re-upload a clear copy of your Master's degree."
                        className="w-full bg-[#FAFAF8] border border-[#132A24]/15 rounded-xl p-3 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        onClick={() => setShowRejectModal(false)}
                        className="px-4 py-2 rounded-xl border border-[#132A24]/15 text-xs text-[#132A24]/70 hover:text-[#132A24] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        disabled={isSubmittingReview || !rejectionReasonInput || rejectionReasonInput.trim().length < 5}
                        onClick={handleConfirmReject}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSubmittingReview ? 'Declining...' : 'Confirm Rejection'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================================= */}
              {/* IMAGE PREVIEW LIGHTBOX DIALOG */}
              {/* ========================================================================= */}
              {previewImageModal && (
                <div
                  className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                  onClick={() => setPreviewImageModal(null)}
                >
                  <div
                    className="relative max-w-4xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col w-full"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="p-4 bg-white border-b border-[#132A24]/10 flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-[#4E7A66]" />
                        <h4 className="font-serif font-bold text-sm text-[#132A24] truncate">
                          {previewImageModal.title || 'Document Image Preview'}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={previewImageModal.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 text-xs text-[#132A24]/70 hover:text-[#132A24] rounded-lg hover:bg-[#132A24]/5 inline-flex items-center gap-1 font-medium border border-[#132A24]/10 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Full Size
                        </a>
                        <button
                          onClick={() => setPreviewImageModal(null)}
                          className="p-1.5 text-[#132A24]/60 hover:text-[#132A24] rounded-lg hover:bg-[#132A24]/5 cursor-pointer transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="p-4 overflow-auto flex items-center justify-center bg-[#FAFAF8] max-h-[calc(90vh-65px)]">
                      <img
                        src={previewImageModal.url}
                        alt={previewImageModal.title || 'Preview'}
                        className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-sm border border-[#132A24]/10"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: THERAPIST OVERVIEW & CLIENT/SESSION INTELLIGENCE */}
          {/* ========================================================================= */}
          {activeTab === 'therapist-overview' && (
            <TherapistOverviewView showToast={showToast} />
          )}

          {/* ========================================================================= */}
          {/* TAB: THERAPY RELATIONSHIPS & LIFECYCLE TRACKING */}
          {/* ========================================================================= */}
          {activeTab === 'therapy-relationships' && (
            <TherapyRelationshipsView showToast={showToast} />
          )}

          {/* ========================================================================= */}
          {/* TAB: MATCHING REVIEWS & UNMATCHED INTAKE COORDINATION */}
          {/* ========================================================================= */}
          {activeTab === 'matching-reviews' && (
            <ManualMatchingReviewsView showToast={showToast} />
          )}

          {/* ========================================================================= */}
          {/* TAB: LEAD PIPELINE & INTAKE DROP-OFFS */}
          {/* ========================================================================= */}
          {activeTab === 'leads' && (
            <LeadPipelineView showToast={showToast} />
          )}

          {/* ========================================================================= */}
          {/* TAB 5: CLIENT MANAGEMENT */}
          {/* ========================================================================= */}
          {activeTab === 'clients' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 text-xs text-[#132A24]/80 flex items-center gap-3 shadow-xs">
                <Shield className="w-5 h-5 text-[#4E7A66] shrink-0" />
                <span>
                  <strong className="text-[#132A24]">Clinical Privacy Shield:</strong> Client records are presented with strict least privilege. Patient SOAP notes, journal entries, and homework reflections remain strictly confidential between client and clinician.
                </span>
              </div>

              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Client ID</th>
                      <th className="py-3.5 px-4">Name</th>
                      <th className="py-3.5 px-4">Phone Number</th>
                      <th className="py-3.5 px-4">Account Status</th>
                      <th className="py-3.5 px-4">Active Relationship</th>
                      <th className="py-3.5 px-4 text-right">Booking Link Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {clientsData.clients.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-[#132A24]/40 italic">
                          No client records found.
                        </td>
                      </tr>
                    ) : (
                      clientsData.clients.map((c) => (
                        <tr key={c.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#132A24]/50">{c.id}</td>
                          <td className="py-3.5 px-4 font-semibold text-[#132A24]">
                            {c.name || 'Client User'}
                          </td>
                          <td className="py-3.5 px-4 font-mono">{c.phone_number}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#2D5A46] text-[10px] font-medium">
                              {c.account_status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {c.relationship?.id ? (
                              <div>
                                <span className="font-medium text-[#132A24] block">
                                  {c.relationship.therapist_name}
                                </span>
                                <span className="text-[10px] text-[#4E7A66] capitalize">
                                  Stage: {c.relationship.care_stage || 'active'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#132A24]/40 italic text-[11px]">
                                No active relationship
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-2 flex-wrap">
                              {/* Magic Setup Link */}
                              <button
                                type="button"
                                onClick={() => handleGenerateMagicLink(c.id)}
                                disabled={generatingMagicUserId === c.id}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                                  copiedMagicUserId === c.id
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-[#132A24]/20 text-[#132A24] hover:bg-[#132A24]/5'
                                }`}
                                title="Generate and copy client magic setup link for creating password"
                              >
                                {copiedMagicUserId === c.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-white" />
                                    <span>Copied Setup!</span>
                                  </>
                                ) : generatingMagicUserId === c.id ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#132A24]/60" />
                                    <span>Setup...</span>
                                  </>
                                ) : (
                                  <>
                                    <KeyRound className="w-3.5 h-3.5 text-[#4E7A66]" />
                                    <span>Setup Link</span>
                                  </>
                                )}
                              </button>

                              {/* Booking Link */}
                              {c.relationship?.id ? (
                                <button
                                  type="button"
                                  onClick={() => handleGenerateBookingLink(c.relationship.id)}
                                  disabled={generatingLinkId === c.relationship.id}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                                    copiedLinkId === c.relationship.id
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-blue-200 text-blue-900 hover:bg-blue-50'
                                  }`}
                                  title="Generate or copy persistent booking link for this care relationship"
                                >
                                  {copiedLinkId === c.relationship.id ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-white" />
                                      <span>Copied Link!</span>
                                    </>
                                  ) : generatingLinkId === c.relationship.id ? (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                                      <span>Booking...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Link2 className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Booking Link</span>
                                    </>
                                  )}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#132A24]/30 uppercase tracking-wider font-semibold">
                                  No Match
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: CLINICAL SESSIONS */}
          {/* ========================================================================= */}
          {activeTab === 'sessions' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Session Time</th>
                      <th className="py-3.5 px-4">Therapist ID</th>
                      <th className="py-3.5 px-4">Client ID</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Payment</th>
                      <th className="py-3.5 px-4">Google Meet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {sessionsData.sessions.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-[#132A24]/40 italic">
                          No sessions found.
                        </td>
                      </tr>
                    ) : (
                      sessionsData.sessions.map((s) => (
                        <tr key={s.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-medium text-[#132A24]">
                            {new Date(s.session_time).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#132A24]/50">
                            {s.therapist_account_id?.substring(0, 12)}...
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#132A24]/50">
                            {s.client_id?.substring(0, 12)}...
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="capitalize px-2.5 py-0.5 rounded-full bg-[#132A24]/5 border border-[#132A24]/10 text-[#132A24]/80 text-[10px] font-medium">
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="capitalize px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#2D5A46] text-[10px] font-medium">
                              {s.payment_status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {s.meet_link ? (
                              <a
                                href={s.meet_link}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#4E7A66] hover:text-[#132A24] font-medium flex items-center gap-1 transition-colors"
                              >
                                Join <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-[#132A24]/30">Pending sync</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 7: REVENUE & ORDERS */}
          {/* ========================================================================= */}
          {activeTab === 'payments' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Order ID</th>
                      <th className="py-3.5 px-4">User ID</th>
                      <th className="py-3.5 px-4">Amount</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Provider Reference</th>
                      <th className="py-3.5 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {paymentsData.payments.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-[#132A24]/40 italic">
                          No payment orders found.
                        </td>
                      </tr>
                    ) : (
                      paymentsData.payments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-mono font-medium text-[#132A24]">{p.id}</td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#132A24]/50">
                            {p.user_id?.substring(0, 12)}...
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#2D5A46]">
                            {formatInr(p.amount_total_paise)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="capitalize px-2.5 py-0.5 rounded-full bg-[#132A24]/5 border border-[#132A24]/10 text-[#132A24]/80 text-[10px] font-medium">
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#132A24]/60">
                            {p.provider_payment_id || 'N/A'}
                          </td>
                          <td className="py-3.5 px-4 text-[#132A24]/60">
                            {new Date(p.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 8: THERAPIST PAYOUTS */}
          {/* ========================================================================= */}
          {activeTab === 'payouts' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <div className="p-4 border-b border-[#132A24]/10 bg-[#FAF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#132A24]">
                      Therapist Withdrawals & Disbursements
                    </h3>
                    <p className="text-xs text-[#132A24]/50">
                      Disburse verified earnings and record authentic bank/UPI UTR numbers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsLoading(true);
                      try {
                        const res = await fetch(`/api/admin/payouts?page=${currentPage}&limit=20`);
                        const data = await res.json();
                        if (data.success) setPayoutsData(data);
                      } finally {
                        setIsLoading(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#132A24]/20 bg-white text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5 cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
                    Refresh
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Therapist</th>
                        <th className="py-3.5 px-4">Payout Destination</th>
                        <th className="py-3.5 px-4">Amount</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Bank UTR / Ref</th>
                        <th className="py-3.5 px-4">Requested Date</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                      {payoutsData.payouts.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-12 text-center text-[#132A24]/40 italic">
                            No therapist withdrawal requests recorded.
                          </td>
                        </tr>
                      ) : (
                        payoutsData.payouts.map((w) => {
                          const isPending = w.status === 'processing' || w.status === 'requested';
                          const isCompleted = w.status === 'completed';

                          return (
                            <tr key={w.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-[#132A24]">{w.therapist_name || 'Therapist'}</div>
                                {w.therapist_phone && (
                                  <div className="font-mono text-[10px] text-[#132A24]/50">{w.therapist_phone}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-mono font-medium text-[#132A24]">
                                  {w.resolved_destination || w.masked_identifier || 'UPI Destination'}
                                </div>
                                <div className="text-[10px] text-[#132A24]/50">
                                  {w.beneficiary_name} • <span className="uppercase">{w.account_type || 'UPI'}</span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-serif font-bold text-[#132A24]">
                                ₹{w.amount_inr?.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium capitalize border ${
                                    isCompleted
                                      ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                                      : w.status === 'failed'
                                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-800'
                                  }`}
                                >
                                  {isCompleted ? '✓ Disbursed' : isPending ? 'Pending Transfer' : w.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[#132A24]/70">
                                {w.utr_number ? (
                                  <span className="bg-[#FAF9F5] px-2 py-0.5 rounded border border-[#132A24]/10 text-[11px]">
                                    {w.utr_number}
                                  </span>
                                ) : (
                                  <span className="text-[#132A24]/40 italic">Awaiting Transfer</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-[#132A24]/60">
                                {new Date(w.created_at).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {isPending ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedPayoutToDisburse(w);
                                      setDisburseUtrInput('');
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#4E7A66] hover:bg-[#3D6352] text-white text-[11px] font-semibold cursor-pointer shadow-2xs"
                                  >
                                    Disburse (Enter UTR)
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#4E7A66] font-medium">✓ Settled</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MODAL: MANUAL PAYOUT DISBURSEMENT */}
          {selectedPayoutToDisburse && (
            <div className="fixed inset-0 z-50 bg-[#132A24]/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-[#132A24]/10">
                <div className="flex items-center justify-between pb-3 border-b border-[#132A24]/10">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-5 h-5 text-[#4E7A66]" />
                    <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                      Disburse Therapist Withdrawal
                    </h3>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedPayoutToDisburse(null);
                      setDisburseUtrInput('');
                    }}
                    className="p-1 text-[#132A24]/40 hover:text-[#132A24] rounded-lg cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="bg-[#FAF9F5] border border-[#132A24]/10 rounded-xl p-4 space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[#132A24]/5">
                    <span className="text-[#132A24]/60">Therapist:</span>
                    <span className="font-semibold text-[#132A24]">{selectedPayoutToDisburse.therapist_name}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#132A24]/5">
                    <span className="text-[#132A24]/60">Amount to Send:</span>
                    <span className="font-serif text-base font-bold text-[#4E7A66]">₹{selectedPayoutToDisburse.amount_inr?.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-start py-1 border-b border-[#132A24]/5">
                    <span className="text-[#132A24]/60">Destination ({selectedPayoutToDisburse.account_type?.toUpperCase()}):</span>
                    <div className="text-right">
                      <div className="font-mono font-bold text-[#132A24] flex items-center gap-1.5 justify-end">
                        <span>{selectedPayoutToDisburse.resolved_destination}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(selectedPayoutToDisburse.resolved_destination);
                            showToast('Payout address copied to clipboard!');
                          }}
                          className="p-1 hover:bg-[#132A24]/10 rounded text-[#132A24]/50 hover:text-[#132A24] cursor-pointer"
                          title="Copy destination"
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                      <div className="text-[10px] text-[#132A24]/50">
                        Beneficiary: {selectedPayoutToDisburse.beneficiary_name}
                      </div>
                    </div>
                  </div>
                  {selectedPayoutToDisburse.therapist_phone && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-[#132A24]/60">Phone:</span>
                      <span className="font-mono text-[#132A24]">{selectedPayoutToDisburse.therapist_phone}</span>
                    </div>
                  )}
                </div>

                <form onSubmit={handleDisbursePayout} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#132A24] mb-1.5">
                      Bank Transaction UTR / UPI Reference ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 529817293810 or UTR..."
                      value={disburseUtrInput}
                      onChange={(e) => setDisburseUtrInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#132A24]/20 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#4E7A66]/30 focus:border-[#4E7A66]"
                    />
                    <p className="text-[11px] text-[#132A24]/50 mt-1">
                      Transfer ₹{selectedPayoutToDisburse.amount_inr?.toFixed(2)} via your UPI app (GPay / PhonePe / Paytm / NetBanking) to the destination above, then paste the authentic bank UTR here.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPayoutToDisburse(null);
                        setDisburseUtrInput('');
                      }}
                      className="px-4 py-2 rounded-xl border border-[#132A24]/20 text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isDisbursingPayout || !disburseUtrInput.trim()}
                      className="px-5 py-2 rounded-xl bg-[#4E7A66] hover:bg-[#3D6352] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      {isDisbursingPayout ? 'Recording Settlement...' : 'Confirm Disbursement'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 9: API USAGE & TRAFFIC */}
          {/* ========================================================================= */}
          {activeTab === 'api-usage' && (
            <ApiTrafficCenterView
              data={apiUsageData}
              isLoading={isLoading}
              onRefresh={async (range) => {
                setApiUsageRange(range);
                setIsLoading(true);
                try {
                  const res = await fetch(`/api/admin/api-usage?range=${range}`);
                  const data = await res.json();
                  if (data.success) setApiUsageData(data);
                } finally {
                  setIsLoading(false);
                }
              }}
            />
          )}

          {/* ========================================================================= */}
          {/* TAB 10: SYSTEM HEALTH */}
          {/* ========================================================================= */}
          {activeTab === 'health' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-6 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                    Live Infrastructure Diagnostics
                  </h3>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border ${
                      systemHealth?.systemHealth?.status === 'healthy'
                        ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    Status: {systemHealth?.systemHealth?.status || 'Active'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {systemHealth?.systemHealth?.checks &&
                    Object.entries(systemHealth.systemHealth.checks).map(([key, check]) => (
                      <div
                        key={key}
                        className="bg-[#FAFAF8] border border-[#132A24]/10 rounded-xl p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-serif font-semibold text-xs text-[#132A24] capitalize">
                            {key.replace('_', ' ')}
                          </div>
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full font-medium border ${
                              check.status === 'healthy'
                                ? 'bg-[#4E7A66]/10 border-[#4E7A66]/20 text-[#2D5A46]'
                                : check.status === 'degraded'
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-[#132A24]/5 border-[#132A24]/10 text-[#132A24]/50'
                            }`}
                          >
                            {check.status}
                          </span>
                        </div>
                        <div className="text-xs text-[#132A24]/60">{check.message}</div>
                        {check.latencyMs && (
                          <div className="text-[10px] font-mono text-[#4E7A66] font-semibold">
                            Latency: {check.latencyMs}ms
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 11: WEBHOOK MONITOR */}
          {/* ========================================================================= */}
          {activeTab === 'webhooks' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Event ID</th>
                      <th className="py-3.5 px-4">Provider</th>
                      <th className="py-3.5 px-4">Event Type</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Received Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {webhooksData.webhooks.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-12 text-center text-[#132A24]/40 italic">
                          No webhook events recorded.
                        </td>
                      </tr>
                    ) : (
                      webhooksData.webhooks.map((w) => (
                        <tr key={w.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-mono font-medium text-[#132A24]">
                            {w.event_id}
                          </td>
                          <td className="py-3.5 px-4 uppercase text-[10px] font-bold text-[#4E7A66]">
                            {w.provider}
                          </td>
                          <td className="py-3.5 px-4 font-mono">{w.event_type}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#2D5A46] text-[10px] font-medium">
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#132A24]/60">
                            {new Date(w.created_at).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 12B: WHATSAPP REMINDERS & MSG91 DELIVERY LOGS */}
          {/* ========================================================================= */}
          {activeTab === 'whatsapp' && <WhatsappRemindersTab />}

          {activeTab === 'website-management' && <WebsiteManagementView />}

          {/* ========================================================================= */}
          {/* TAB 12: EMAIL DELIVERIES & TRANSACTIONAL AUDIT */}
          {/* ========================================================================= */}
          {activeTab === 'emails' && (
            <div className="space-y-6">
              {/* Health & Volume Metric Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Total Dispatches</span>
                  <div className="text-2xl font-serif font-bold text-[#132A24] mt-1">
                    {emailsData.health?.total ?? emailsData.deliveries?.length ?? 0}
                  </div>
                  <span className="text-[10px] text-[#4E7A66] font-medium">Last 7 Days</span>
                </div>
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Delivered & Sent</span>
                  <div className="text-2xl font-serif font-bold text-[#166534] mt-1">
                    {(emailsData.health?.sent || 0) + (emailsData.health?.delivered || 0)}
                  </div>
                  <span className="text-[10px] text-[#166534]">Successful dispatches</span>
                </div>
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Queued</span>
                  <div className="text-2xl font-serif font-bold text-[#2563eb] mt-1">
                    {emailsData.health?.queued || 0}
                  </div>
                  <span className="text-[10px] text-[#2563eb]">In BullMQ queue</span>
                </div>
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Retrying</span>
                  <div className="text-2xl font-serif font-bold text-[#d97706] mt-1">
                    {emailsData.health?.retrying || 0}
                  </div>
                  <span className="text-[10px] text-[#d97706]">Exponential backoff</span>
                </div>
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#132A24]/50">Failed / Bounces</span>
                  <div className="text-2xl font-serif font-bold text-[#991b1b] mt-1">
                    {emailsData.health?.failed || 0}
                  </div>
                  <span className="text-[10px] text-[#991b1b]">{emailsData.health?.bounceRatePercent || 0}% bounce rate</span>
                </div>
              </div>

              {/* Observability Info Banner & Live Smoke Test Action */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 text-xs text-[#132A24]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#4E7A66] shrink-0" />
                  <div>
                    <span className="font-semibold text-[#132A24]">Transactional Email Observability:</span> Status <strong className="text-emerald-700">SENT</strong> confirms the message was verified and accepted by MSG91's API. Status <strong className="text-green-800">DELIVERED</strong> confirms recipient mailbox arrival via MSG91 webhook callback.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleOpenBroadcastModal}
                    className="px-3.5 py-2 bg-[#132A24] hover:bg-[#1E3E35] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5 shadow-xs"
                    title="Send bulk email announcement to all active therapists from contactus@ingresswithin.com"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Broadcast to Therapists
                  </button>
                  <button
                    onClick={() => {
                      setShowSmokeTestModal(true);
                      setSmokeTestResult(null);
                    }}
                    className="px-3.5 py-2 bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Run Live Smoke Test
                  </button>
                </div>
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#132A24]/10 rounded-2xl p-3 shadow-xs">
                <div className="flex items-center gap-2 overflow-x-auto text-xs">
                  {['all', 'sent', 'delivered', 'queued', 'retrying', 'failed'].map((st) => (
                    <button
                      key={st}
                      onClick={() => {
                        setEmailStatusFilter(st);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                        emailStatusFilter === st
                          ? 'bg-[#132A24] text-white font-medium'
                          : 'bg-[#132A24]/5 text-[#132A24]/70 hover:bg-[#132A24]/10'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => fetchTabData()}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#132A24]/15 bg-white text-xs text-[#132A24] hover:bg-[#132A24]/5 disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>

              {/* Delivery Log Table */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Event Type</th>
                      <th className="py-3.5 px-4">Recipient</th>
                      <th className="py-3.5 px-4">Subject</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Provider / ID</th>
                      <th className="py-3.5 px-4 text-center">Attempts</th>
                      <th className="py-3.5 px-4">Error / Category</th>
                      <th className="py-3.5 px-4">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {!emailsData.deliveries || emailsData.deliveries.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#132A24]/50">
                          No transactional email deliveries found for this filter.
                        </td>
                      </tr>
                    ) : (
                      emailsData.deliveries.map((d) => (
                        <tr key={d.id} className="hover:bg-[#132A24]/[0.01]">
                          <td className="py-3.5 px-4 font-mono font-medium text-[#132A24]">
                            {d.event_type}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#0f172a]">{d.recipient_email}</div>
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider bg-[#132A24]/5 text-[#4E7A66]">
                              {d.recipient_type}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 max-w-[180px] truncate text-[#334155]" title={d.subject}>
                            {d.subject}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-col items-start gap-0.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                                  d.status === 'delivered'
                                    ? 'bg-green-100 text-green-900 border border-green-300'
                                    : d.status === 'sent'
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : d.status === 'queued'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : d.status === 'sending'
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                    : d.status === 'retrying'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-red-50 text-red-700 border border-red-200'
                                }`}
                              >
                                {d.status}
                              </span>
                              <span className="text-[9px] text-[#132A24]/40">
                                {d.status === 'sent' ? 'Accepted by MSG91' : d.status === 'delivered' ? 'Inbox Confirmed' : ''}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                d.provider === 'msg91'
                                  ? 'bg-[#132A24]/5 text-[#132A24] border border-[#132A24]/10'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}>
                                {d.provider || 'msg91'}
                              </span>
                              {d.provider_message_id && (
                                <div className="flex items-center gap-1 font-mono text-[10px] text-[#132A24]/70 max-w-[120px] truncate" title={d.provider_message_id}>
                                  <span>{d.provider_message_id}</span>
                                  <button
                                    onClick={() => copyToClipboard(d.provider_message_id, 'Message ID')}
                                    className="p-0.5 hover:bg-[#132A24]/5 rounded text-[#132A24]/40 hover:text-[#132A24]"
                                    title="Copy Provider Message ID"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-center">
                            {d.attempt_count ?? 1}
                          </td>
                          <td className="py-3.5 px-4 text-[#991b1b] text-[11px] max-w-[180px] truncate" title={d.last_error || ''}>
                            {d.last_error_category || d.last_error || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-[#132A24]/60 whitespace-nowrap">
                            <div>{new Date(d.sent_at || d.created_at).toLocaleDateString()}</div>
                            <div className="text-[10px] text-[#132A24]/40">{new Date(d.sent_at || d.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Pagination */}
                {emailsData.pagination?.pages > 1 && (
                  <div className="flex items-center justify-between p-3 border-t border-[#132A24]/10 bg-[#FAFAF8] text-xs">
                    <span>
                      Page {emailsData.pagination.page} of {emailsData.pagination.pages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={emailsData.pagination.page <= 1}
                        className="px-3 py-1 rounded border bg-white disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setCurrentPage((p) => p + 1)}
                        disabled={emailsData.pagination.page >= emailsData.pagination.pages}
                        className="px-3 py-1 rounded border bg-white disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Controlled Smoke Test Modal */}
              {showSmokeTestModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white border border-[#132A24]/10 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between pb-2 border-b border-[#132A24]/10">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#4E7A66]/10 flex items-center justify-center text-[#4E7A66]">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-serif font-bold text-base text-[#132A24]">
                            Live Email Provider Smoke Test
                          </h4>
                          <span className="text-[11px] text-[#132A24]/60">
                            Tests end-to-end dispatch through the real MSG91 provider pipeline
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowSmokeTestModal(false)}
                        className="p-1.5 text-[#132A24]/40 hover:text-[#132A24] rounded-lg hover:bg-[#132A24]/5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="font-semibold text-[#132A24] block mb-1">
                          Test Recipient Email Address
                        </label>
                        <input
                          type="email"
                          placeholder="e.g. yourname@ingresswithin.com"
                          value={smokeTestEmail}
                          onChange={(e) => setSmokeTestEmail(e.target.value)}
                          className="w-full bg-[#FAFAF8] border border-[#132A24]/15 rounded-xl px-3 py-2 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66]"
                        />
                        <span className="text-[10px] text-[#132A24]/50 mt-1 block">
                          Note: Transactional emails are dispatched via MSG91 using the verified domain (ingresswithin.com).
                        </span>
                      </div>

                      {smokeTestResult && (
                        <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                          smokeTestResult.success
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                            : 'bg-rose-50/80 border-rose-200 text-rose-950'
                        }`}>
                          <div className="flex items-center gap-2 font-semibold">
                            {smokeTestResult.success ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-rose-700" />
                            )}
                            <span>{smokeTestResult.success ? 'Provider Accepted Dispatch' : 'Provider Dispatch Failed'}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div>
                              <span className="opacity-60 block">Provider:</span>
                              <span className="font-semibold uppercase">{smokeTestResult.provider || 'msg91'}</span>
                            </div>
                            <div>
                              <span className="opacity-60 block">Status:</span>
                              <span className="font-semibold uppercase">{smokeTestResult.status}</span>
                            </div>
                            {smokeTestResult.messageId && (
                              <div className="col-span-2">
                                <span className="opacity-60 block">Provider Message ID:</span>
                                <span className="font-mono bg-white/70 px-1.5 py-0.5 rounded border border-current">{smokeTestResult.messageId}</span>
                              </div>
                            )}
                            {smokeTestResult.errorCategory && (
                              <div className="col-span-2">
                                <span className="opacity-60 block">Error Category:</span>
                                <span className="font-semibold text-rose-700">{smokeTestResult.errorCategory}</span>
                              </div>
                            )}
                            {smokeTestResult.error && (
                              <div className="col-span-2 text-rose-800 break-words">
                                {smokeTestResult.error}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#132A24]/10">
                      <button
                        onClick={() => setShowSmokeTestModal(false)}
                        className="px-4 py-2 rounded-xl border border-[#132A24]/15 text-xs text-[#132A24]/70 hover:text-[#132A24] cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        disabled={smokeTestLoading || !smokeTestEmail}
                        onClick={handleRunSmokeTest}
                        className="bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        {smokeTestLoading ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Dispatched via Provider...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            Dispatch Smoke Test
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: FEEDBACK & BUG REPORTS */}
          {/* ========================================================================= */}
          {activeTab === 'feedback' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#132A24]">
                    Feedback &amp; Bug Reports
                  </h2>
                  <p className="text-xs text-[#132A24]/60 mt-1">
                    User-submitted feedback, defect telemetry, and issue tracking triage center.
                  </p>
                </div>
                <button
                  onClick={fetchTabData}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#132A24]/15 hover:bg-[#132A24]/5 text-xs text-[#132A24] font-medium transition-colors cursor-pointer self-start sm:self-auto shadow-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {/* Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs">
                  <div className="text-[11px] font-semibold text-[#132A24]/60 uppercase tracking-wider">
                    Total
                  </div>
                  <div className="text-2xl font-bold text-[#132A24] mt-1">
                    {feedbackData.counts?.total ?? feedbackData.feedback?.length ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-blue-200/60 rounded-2xl p-4 shadow-xs bg-blue-50/20">
                  <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                    New Unread
                  </div>
                  <div className="text-2xl font-bold text-blue-700 mt-1">
                    {feedbackData.counts?.new ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-purple-200/60 rounded-2xl p-4 shadow-xs bg-purple-50/20">
                  <div className="text-[11px] font-semibold text-purple-700 uppercase tracking-wider">
                    In Review
                  </div>
                  <div className="text-2xl font-bold text-purple-700 mt-1">
                    {feedbackData.counts?.in_review ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-amber-200/60 rounded-2xl p-4 shadow-xs bg-amber-50/20">
                  <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">
                    In Progress
                  </div>
                  <div className="text-2xl font-bold text-amber-700 mt-1">
                    {feedbackData.counts?.in_progress ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-emerald-200/60 rounded-2xl p-4 shadow-xs bg-emerald-50/20 col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                    Resolved / Closed
                  </div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {(feedbackData.counts?.resolved ?? 0) + (feedbackData.counts?.closed ?? 0)}
                  </div>
                </div>
              </div>

              {/* Filters & Search Bar */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#132A24]/40" />
                  <input
                    type="text"
                    placeholder="Search by reference code, subject, description, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchTabData()}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#132A24]/15 focus:outline-none focus:ring-1 focus:ring-[#4E7A66] bg-transparent text-[#132A24]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={feedbackStatusFilter}
                    onChange={(e) => {
                      setFeedbackStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-xs rounded-xl border border-[#132A24]/15 px-3 py-2 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="new">New</option>
                    <option value="in_review">In Review</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>

                  <select
                    value={feedbackTypeFilter}
                    onChange={(e) => {
                      setFeedbackTypeFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-xs rounded-xl border border-[#132A24]/15 px-3 py-2 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                  >
                    <option value="all">All Types</option>
                    <option value="feedback">Feedback</option>
                    <option value="bug_report">Bug Report</option>
                    <option value="issue">Issue</option>
                  </select>

                  <select
                    value={feedbackPriorityFilter}
                    onChange={(e) => {
                      setFeedbackPriorityFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-xs rounded-xl border border-[#132A24]/15 px-3 py-2 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                  >
                    <option value="all">All Priorities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>

                  <select
                    value={feedbackCategoryFilter}
                    onChange={(e) => {
                      setFeedbackCategoryFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-xs rounded-xl border border-[#132A24]/15 px-3 py-2 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                  >
                    <option value="all">All Categories</option>
                    <option value="Technical Issue">Technical Issue</option>
                    <option value="UI/UX">UI/UX</option>
                    <option value="General Feedback">General Feedback</option>
                    <option value="Feature Request">Feature Request</option>
                    <option value="Performance">Performance</option>
                    <option value="Accessibility">Accessibility</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Submissions Table */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Ref Code</th>
                        <th className="py-3.5 px-4">Type</th>
                        <th className="py-3.5 px-4">Subject &amp; Details</th>
                        <th className="py-3.5 px-4">Reporter</th>
                        <th className="py-3.5 px-4">Priority</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Submitted</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                      {isLoading && (!feedbackData.feedback || feedbackData.feedback.length === 0) ? (
                        <tr>
                          <td colSpan="8" className="py-12 text-center text-[#132A24]/50">
                            <div className="inline-flex items-center gap-2">
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              Loading feedback submissions...
                            </div>
                          </td>
                        </tr>
                      ) : !feedbackData.feedback || feedbackData.feedback.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="py-12 text-center text-[#132A24]/40 italic">
                            No feedback or bug reports match the selected criteria.
                          </td>
                        </tr>
                      ) : (
                        feedbackData.feedback.map((item) => {
                          const typeBadgeClass =
                            item.submission_type === 'bug_report'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : item.submission_type === 'issue'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                          const priorityBadgeClass =
                            item.priority === 'critical'
                              ? 'bg-rose-100 text-rose-800 font-bold border-rose-300'
                              : item.priority === 'high'
                              ? 'bg-orange-100 text-orange-800 font-semibold border-orange-300'
                              : item.priority === 'normal'
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : 'bg-slate-50 text-slate-500 border-slate-200';

                          const statusBadgeClass =
                            item.status === 'new'
                              ? 'bg-blue-50 text-blue-700 font-bold border-blue-200'
                              : item.status === 'in_review'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : item.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : item.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700 font-semibold border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200';

                          return (
                            <tr key={item.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                              <td className="py-3.5 px-4 font-mono font-semibold text-[#132A24]">
                                {item.reference_code}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] uppercase font-bold border ${typeBadgeClass}`}>
                                  {item.submission_type.replace('_', ' ')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 max-w-xs">
                                <div className="font-semibold text-[#132A24] truncate" title={item.subject}>
                                  {item.subject}
                                </div>
                                <div className="text-[11px] text-[#132A24]/60 truncate" title={item.description}>
                                  {item.category && (
                                    <span className="font-medium text-[#4E7A66] mr-1.5">
                                      [{item.category}]
                                    </span>
                                  )}
                                  {item.description}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {item.contact_email ? (
                                  <div className="font-mono text-[11px] text-[#132A24]/80">
                                    {item.contact_email}
                                  </div>
                                ) : (
                                  <span className="text-[#132A24]/40 italic text-[11px]">Anonymous</span>
                                )}
                                {item.user_id && (
                                  <div className="text-[10px] text-[#4E7A66] font-medium">
                                    ✓ Registered User
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] uppercase border ${priorityBadgeClass}`}>
                                  {item.priority}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] uppercase border ${statusBadgeClass}`}>
                                  {item.status.replace('_', ' ')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap text-[#132A24]/60 font-mono text-[11px]">
                                {new Date(item.created_at).toLocaleDateString()}{' '}
                                <span className="text-[10px] text-[#132A24]/40">
                                  {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <button
                                  onClick={() => handleOpenFeedbackModal(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4E7A66]/10 hover:bg-[#4E7A66]/20 text-[#4E7A66] font-semibold text-xs transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Triage
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {feedbackData.pagination?.totalPages > 1 && (
                  <div className="p-4 border-t border-[#132A24]/10 flex items-center justify-between text-xs text-[#132A24]/60">
                    <div>
                      Page {feedbackData.pagination.page} of {feedbackData.pagination.totalPages} ({feedbackData.pagination.total} records)
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={feedbackData.pagination.page <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-[#132A24]/15 hover:bg-[#132A24]/5 disabled:opacity-40 cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        disabled={feedbackData.pagination.page >= feedbackData.pagination.totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                        className="px-3 py-1.5 rounded-lg border border-[#132A24]/15 hover:bg-[#132A24]/5 disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Triage & Detail Modal */}
              {selectedFeedback && (
                <div className="fixed inset-0 z-50 bg-[#132A24]/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-[#132A24]/10 shadow-2xl p-6 space-y-6">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#132A24]/10">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-lg font-bold text-[#132A24]">
                            {selectedFeedback.reference_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-[#4E7A66]/10 text-[#4E7A66] border border-[#4E7A66]/20">
                            {selectedFeedback.submission_type}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl font-bold text-[#132A24] mt-1">
                          {selectedFeedback.subject}
                        </h3>
                      </div>
                      <button
                        onClick={() => setSelectedFeedback(null)}
                        className="p-1.5 rounded-lg hover:bg-[#132A24]/5 text-[#132A24]/60 hover:text-[#132A24] transition-colors cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Metadata Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#132A24]/[0.02] p-3.5 rounded-xl text-xs">
                      <div>
                        <div className="text-[10px] text-[#132A24]/50 uppercase font-semibold">Category</div>
                        <div className="font-medium text-[#132A24]">{selectedFeedback.category || 'None'}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#132A24]/50 uppercase font-semibold">Contact Email</div>
                        <div className="font-mono text-[11px] text-[#132A24]">
                          {selectedFeedback.contact_email || 'Not provided'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#132A24]/50 uppercase font-semibold">Occurred On</div>
                        <div className="font-mono text-[11px] text-[#132A24] truncate" title={selectedFeedback.page_url}>
                          {selectedFeedback.page_url || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#132A24]/50 uppercase font-semibold">User Link</div>
                        <div className="text-[11px] text-[#132A24]">
                          {selectedFeedback.user_id ? (
                            <span className="text-[#4E7A66] font-medium">✓ Verified User</span>
                          ) : (
                            <span className="text-[#132A24]/40">Anonymous</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#132A24]/70 uppercase tracking-wider">
                        Description / Feedback
                      </div>
                      <div className="p-4 rounded-xl bg-[#132A24]/[0.02] border border-[#132A24]/10 text-xs text-[#132A24] leading-relaxed whitespace-pre-wrap font-sans">
                        {selectedFeedback.description}
                      </div>
                    </div>

                    {/* Conditional Bug Diagnostics */}
                    {(selectedFeedback.submission_type === 'bug_report' || selectedFeedback.submission_type === 'issue') && (
                      <div className="space-y-3 pt-2 border-t border-[#132A24]/10">
                        <div className="text-xs font-semibold text-[#132A24]/70 uppercase tracking-wider">
                          Bug Diagnostics
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {selectedFeedback.expected_behavior && (
                            <div className="p-3 rounded-xl bg-blue-50/30 border border-blue-200/50 space-y-1">
                              <div className="text-[10px] font-semibold text-blue-700 uppercase">What was expected</div>
                              <div className="text-[#132A24]">{selectedFeedback.expected_behavior}</div>
                            </div>
                          )}
                          {selectedFeedback.actual_behavior && (
                            <div className="p-3 rounded-xl bg-rose-50/30 border border-rose-200/50 space-y-1">
                              <div className="text-[10px] font-semibold text-rose-700 uppercase">What happened</div>
                              <div className="text-[#132A24]">{selectedFeedback.actual_behavior}</div>
                            </div>
                          )}
                        </div>

                        {selectedFeedback.steps_to_reproduce && (
                          <div className="space-y-1">
                            <div className="text-[10px] font-semibold text-[#132A24]/50 uppercase">Reproduction Steps</div>
                            <div className="p-3 rounded-xl bg-[#132A24]/[0.02] border border-[#132A24]/10 text-xs font-mono text-[#132A24] whitespace-pre-wrap">
                              {selectedFeedback.steps_to_reproduce}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Administrative Triage Controls */}
                    <div className="space-y-4 pt-4 border-t border-[#132A24]/10 bg-amber-50/30 -mx-6 -mb-6 p-6 rounded-b-2xl">
                      <div className="text-xs font-bold text-[#132A24] uppercase tracking-wider flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-[#4E7A66]" />
                        Admin Triage &amp; Management
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#132A24]/70 mb-1">
                            Status
                          </label>
                          <select
                            value={feedbackEditStatus}
                            onChange={(e) => setFeedbackEditStatus(e.target.value)}
                            className="w-full text-xs rounded-xl border border-[#132A24]/20 p-2.5 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                          >
                            <option value="new">New (Unreviewed)</option>
                            <option value="in_review">In Review</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#132A24]/70 mb-1">
                            Priority
                          </label>
                          <select
                            value={feedbackEditPriority}
                            onChange={(e) => setFeedbackEditPriority(e.target.value)}
                            className="w-full text-xs rounded-xl border border-[#132A24]/20 p-2.5 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                          >
                            <option value="low">Low</option>
                            <option value="normal">Normal</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#132A24]/70 mb-1">
                          Internal Admin Notes
                        </label>
                        <textarea
                          rows={3}
                          value={feedbackEditNotes}
                          onChange={(e) => setFeedbackEditNotes(e.target.value)}
                          placeholder="Add internal notes on resolution, diagnosis, Jira/issue tickets, or team actions..."
                          className="w-full text-xs rounded-xl border border-[#132A24]/20 p-3 bg-white text-[#132A24] focus:outline-none focus:ring-1 focus:ring-[#4E7A66]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setSelectedFeedback(null)}
                          className="px-4 py-2 rounded-xl border border-[#132A24]/15 hover:bg-[#132A24]/5 text-xs text-[#132A24] font-medium transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isUpdatingFeedback}
                          onClick={handleUpdateFeedback}
                          className="px-5 py-2 rounded-xl bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          {isUpdatingFeedback ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Saving Changes...
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Save Triage Updates
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 13: AUDIT TRAIL */}
          {/* ========================================================================= */}
          {activeTab === 'audit-logs' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Timestamp</th>
                      <th className="py-3.5 px-4">Actor</th>
                      <th className="py-3.5 px-4">Action</th>
                      <th className="py-3.5 px-4">Entity</th>
                      <th className="py-3.5 px-4">Metadata</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                    {auditLogsData.logs.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-12 text-center text-[#132A24]/40 italic">
                          No audit log entries recorded.
                        </td>
                      </tr>
                    ) : (
                      auditLogsData.logs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#132A24]/60">
                            {new Date(log.created_at).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#132A24]">{log.actor_type}</div>
                            <div className="text-[10px] font-mono text-[#132A24]/40">{log.actor_id}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-mono text-[#4E7A66] font-semibold">
                              {log.action}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#132A24]/70">
                            {log.entity_type}{' '}
                            {log.entity_id ? `(${log.entity_id.substring(0, 8)}...)` : ''}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[10px] text-[#132A24]/50 max-w-xs truncate">
                            {JSON.stringify(log.metadata)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 13: ADMIN SECURITY */}
          {/* ========================================================================= */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 flex items-start gap-3 text-xs text-[#132A24]/80 shadow-xs">
                <Shield className="w-5 h-5 text-[#4E7A66] shrink-0 mt-0.5" />
                <div>
                  <div className="font-serif font-bold text-[#132A24] text-sm mb-1">
                    Administrative Account Governance
                  </div>
                  <p className="leading-relaxed">
                    Administrators are provisioned exclusively through secure backend database operations. There is no public registration or self-service admin promotion interface.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-6 space-y-4 shadow-xs">
                <h3 className="font-serif text-base font-semibold text-[#132A24]">
                  Active Administrator Accounts
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#132A24]/[0.02] border-b border-[#132A24]/10 text-[#132A24]/60 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-3">Full Name</th>
                        <th className="py-3 px-3">Email</th>
                        <th className="py-3 px-3">Role</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Last Login</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#132A24]/5 text-[#132A24]">
                      {securityData.admins.map((adm) => (
                        <tr key={adm.id} className="hover:bg-[#132A24]/[0.02] transition-colors">
                          <td className="py-3 px-3 font-semibold text-[#132A24]">{adm.full_name}</td>
                          <td className="py-3 px-3 font-mono text-[#132A24]/70">{adm.email}</td>
                          <td className="py-3 px-3 font-mono text-[#4E7A66] font-semibold">{adm.role}</td>
                          <td className="py-3 px-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#4E7A66]/10 border border-[#4E7A66]/20 text-[#2D5A46] text-[10px] font-medium">
                              {adm.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#132A24]/60">
                            {adm.last_login_at
                              ? new Date(adm.last_login_at).toLocaleString()
                              : 'Never'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* GLOBAL MODAL: BULK EMAIL BROADCAST TO ACTIVE THERAPISTS */}
          {/* ========================================================================= */}
          {showBroadcastModal && (
            <div className="fixed inset-0 z-50 bg-[#132A24]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8 flex flex-col max-h-[90vh]">
                {/* Modal Header */}
                <div className="flex items-center justify-between p-5 border-b border-[#132A24]/10 bg-[#FAF8F5]/80 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#132A24] flex items-center justify-center text-white shadow-xs">
                      <Mail className="w-5 h-5 text-[#88B09A]" />
                    </div>
                    <div>
                      <h4 className="font-serif font-bold text-base text-[#132A24]">
                        Broadcast Email to Active Therapists
                      </h4>
                      <p className="text-[11px] text-[#132A24]/60">
                        Dispatches official communications directly to all authorized practitioners.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowBroadcastModal(false);
                      setBroadcastResult(null);
                    }}
                    className="p-1.5 text-[#132A24]/40 hover:text-[#132A24] rounded-lg hover:bg-[#132A24]/5 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Sender & Recipient Badges Banner */}
                <div className="bg-[#132A24]/[0.02] border-b border-[#132A24]/5 px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#132A24]/50 uppercase tracking-wider">From:</span>
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-[#4E7A66]/10 text-[#2D5A46] font-semibold border border-[#4E7A66]/20">
                      contactus@ingresswithin.com
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#132A24]/50 uppercase tracking-wider">To:</span>
                    {loadingBroadcastSummary ? (
                      <span className="text-[11px] text-[#132A24]/50 flex items-center gap-1">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Counting recipients...
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                        {broadcastSummary ? `${broadcastSummary.totalEligibleTherapists} Active Clinicians` : 'Active Clinicians'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Sub-Tabs: Compose vs Preview */}
                <div className="flex items-center gap-4 px-5 pt-3 border-b border-[#132A24]/10 bg-white text-xs font-semibold shrink-0">
                  <button
                    onClick={() => setBroadcastActiveTab('compose')}
                    className={`pb-2.5 transition-colors cursor-pointer relative ${
                      broadcastActiveTab === 'compose'
                        ? 'text-[#132A24] border-b-2 border-[#4E7A66]'
                        : 'text-[#132A24]/40 hover:text-[#132A24]'
                    }`}
                  >
                    Compose Message
                  </button>
                  <button
                    onClick={() => setBroadcastActiveTab('preview')}
                    className={`pb-2.5 transition-colors cursor-pointer relative ${
                      broadcastActiveTab === 'preview'
                        ? 'text-[#132A24] border-b-2 border-[#4E7A66]'
                        : 'text-[#132A24]/40 hover:text-[#132A24]'
                    }`}
                  >
                    Branded Preview
                  </button>
                </div>

                {/* Modal Body / Scrollable Content */}
                <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
                  {broadcastResult && (
                    <div
                      className={`p-4 rounded-xl border ${
                        broadcastResult.success
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {broadcastResult.success ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-600" />
                        )}
                        <span>
                          {broadcastResult.success
                            ? `Broadcast Successfully Dispatched!`
                            : `Broadcast Failed`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] opacity-90">
                        {broadcastResult.success
                          ? `Delivered to ${broadcastResult.dispatchedCount} active clinicians from contactus@ingresswithin.com.${
                              broadcastResult.failedCount > 0
                                ? ` (${broadcastResult.failedCount} failed)`
                                : ''
                            }`
                          : broadcastResult.error?.message || 'An error occurred during dispatch.'}
                      </p>
                    </div>
                  )}

                  {broadcastActiveTab === 'compose' ? (
                    <div className="space-y-4">
                      {/* Subject Input */}
                      <div>
                        <label className="font-semibold text-[#132A24] block mb-1">
                          Subject Line <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Platform Notice: Standard Clinical Notes & Documentation Guidelines"
                          value={broadcastSubject}
                          onChange={(e) => setBroadcastSubject(e.target.value)}
                          disabled={broadcastSending}
                          className="w-full bg-[#132A24]/[0.02] border border-[#132A24]/15 rounded-xl px-3.5 py-2 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66] focus:bg-white transition-all disabled:opacity-50"
                        />
                      </div>

                      {/* Message Content Area */}
                      <div>
                        <label className="font-semibold text-[#132A24] block mb-1">
                          Message Body <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          rows={8}
                          placeholder="Enter your message here...&#10;&#10;Double line breaks will be rendered as separate paragraphs in the formatted email. All active therapists will receive this communication."
                          value={broadcastMessage}
                          onChange={(e) => setBroadcastMessage(e.target.value)}
                          disabled={broadcastSending}
                          className="w-full bg-[#132A24]/[0.02] border border-[#132A24]/15 rounded-xl p-3.5 text-xs text-[#132A24] placeholder-[#132A24]/30 focus:outline-none focus:border-[#4E7A66] focus:bg-white transition-all resize-y disabled:opacity-50 font-sans leading-relaxed"
                        />
                      </div>

                      <div className="bg-[#FAF8F5] border border-[#132A24]/10 rounded-xl p-3 text-[11px] text-[#132A24]/70 space-y-1">
                        <div className="font-semibold text-[#132A24] flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#4E7A66]" />
                          Delivery Guarantees &amp; Observability
                        </div>
                        <ul className="list-disc list-inside text-[#132A24]/60 space-y-0.5">
                          <li>Sender verified as: <strong className="text-[#132A24]">contactus@ingresswithin.com</strong></li>
                          <li>Dispatches via MSG91 transactional email engine with automated bounce tracking</li>
                          <li>Every recipient delivery is logged with status in the <strong className="text-[#132A24]">Email Deliveries</strong> audit tab</li>
                        </ul>
                      </div>
                    </div>
                  ) : (
                    /* Layout Preview Tab */
                    <div className="border border-[#132A24]/15 rounded-xl overflow-hidden bg-[#f8fafc] p-4 space-y-3">
                      <div className="bg-white border border-[#e2e8f0] rounded-xl p-5 shadow-xs space-y-4">
                        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                          <div className="font-serif font-bold text-base text-[#132A24]">
                            INGRESS WITHIN
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe]">
                            Therapist Notice
                          </span>
                        </div>

                        <div>
                          <h3 className="font-serif font-bold text-lg text-[#132A24]">
                            {broadcastSubject || 'Platform Notice for Clinicians'}
                          </h3>
                        </div>

                        <div className="text-slate-700 text-xs leading-relaxed space-y-2 border-t border-slate-100 pt-3">
                          <p className="font-medium text-[#132A24]">Dear Clinician,</p>
                          {broadcastMessage ? (
                            broadcastMessage.split(/\n\n+/).map((para, idx) => (
                              <p key={idx} className="whitespace-pre-line text-slate-600">
                                {para}
                              </p>
                            ))
                          ) : (
                            <p className="italic text-slate-400">
                              (Compose your message body to preview the email text here)
                            </p>
                          )}
                        </div>

                        <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                          <p className="font-semibold text-slate-700">Ingress Within Operations</p>
                          <p>contactus@ingresswithin.com | +91 89556 05569</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer Controls */}
                <div className="flex items-center justify-between p-4 border-t border-[#132A24]/10 bg-[#FAF8F5]/80 shrink-0">
                  <span className="text-[11px] text-[#132A24]/50">
                    {broadcastSubject.trim() && broadcastMessage.trim()
                      ? 'Ready to dispatch'
                      : 'Subject & message required'}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setShowBroadcastModal(false);
                        setBroadcastResult(null);
                      }}
                      disabled={broadcastSending}
                      className="px-4 py-2 rounded-xl border border-[#132A24]/15 text-xs text-[#132A24]/70 hover:text-[#132A24] cursor-pointer disabled:opacity-50"
                    >
                      {broadcastResult?.success ? 'Close' : 'Cancel'}
                    </button>
                    <button
                      onClick={handleSendBroadcast}
                      disabled={broadcastSending || !broadcastSubject.trim() || !broadcastMessage.trim()}
                      className="bg-[#4E7A66] hover:bg-[#3D6353] text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      {broadcastSending ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Dispatching Broadcast...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Broadcast Now</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
