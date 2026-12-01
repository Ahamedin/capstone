'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  AlertCircle,
  FileText,
  Users,
  Award,
  Send,
  Edit,
  RotateCcw,
  CheckSquare,
  Square,
  Download,
  Plus,
} from 'lucide-react';
import { CreditCategory, EventItem, EventType } from '@/types';
import { CLUBS, WorkspaceItemType } from '@/types';
import EventWorkspace from '@/components/shared/EventWorkspace';
import { isVenueTimeAvailable, parseTimeRange } from '@/lib/venue-availability';

interface StaffPortalViewProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
}

export default function StaffPortalView({ activeTab, onNavigate }: StaffPortalViewProps) {
  const {
    currentUser,
    currentRole,
    activeClub,
    events,
    registrations,
    raiseEvent,
    updateEvent,
    completeEvent,
    toggleAttendance,
    generateCertificates,
    workspaceEventIds,
    workspaceItems,
    addWorkspaceItem,
  } = useApp();

  // Form State for "Raise Approval"
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventType>('Workshop');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('2026-12-10');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [club, setClub] = useState<(typeof CLUBS)[number]>(CLUBS[0]);
  const [coordinator, setCoordinator] = useState(currentUser.name);
  const [venue, setVenue] = useState('Computing Lab 2');
  const [deadline, setDeadline] = useState('2026-12-05');
  const [capacity, setCapacity] = useState(60);
  const [fee, setFee] = useState(0);
  const [creditsAwarded, setCreditsAwarded] = useState(1);
  const [creditCategory, setCreditCategory] = useState<CreditCategory>('EE');
  const [supportingDocsUrl, setSupportingDocsUrl] = useState('');
  const [formSuccessMessage, setFormSuccessMessage] = useState('');
  const [formErrorMessage, setFormErrorMessage] = useState('');
  const [workspaceEventId, setWorkspaceEventId] = useState<string | null>(null);

  // Editing state for "Changes Requested"
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  // Selected event for completion / attendance
  const [selectedCompletionEventId, setSelectedCompletionEventId] = useState<string>('evt_2');
  const [completionNotice, setCompletionNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // Selected event for certificate generation
  const [selectedCertEventId, setSelectedCertEventId] = useState<string>('demo_cert_evt_1');
  const [certGenResult, setCertGenResult] = useState<string | null>(null);

  // Staff's own events
  const staffEvents = events.filter((e) => e.staffId === currentUser.id);

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    const time = `${startTime} - ${endTime}`;
    const eventClub = currentRole === 'CLUB' ? activeClub : club;
    if (startTime >= endTime) {
      setFormErrorMessage('End time must be after start time.');
      return;
    }

    if (editingEventId) {
      if (!isVenueTimeAvailable({ date, time, venue, status: 'Pending' }, events, editingEventId)) {
        setFormErrorMessage('That venue is already requested for an overlapping event. Choose another venue or time.');
        return;
      }
      const result = await updateEvent(editingEventId, {
        title,
        type,
        description,
        date,
        time,
        venue,
        club: eventClub,
        coordinator,
        deadline,
        capacity,
        fee,
        creditRequirement: 0,
        creditsAwarded,
        creditCategory,
        requiresStudentApproval: false,
        supportingDocsUrl,
        status: 'Pending',
        managementComments: 'Revised and resubmitted by faculty.',
      });
      if (!result.success) {
        setFormErrorMessage(result.message);
        return;
      }
      setFormSuccessMessage(`Proposal "${title}" revised and resubmitted to Management!`);
      setEditingEventId(null);
    } else {
      const result = raiseEvent({
        title,
        type,
        description,
        date,
        time,
        venue,
        club: eventClub,
        coordinator,
        deadline,
        capacity,
        fee,
        creditRequirement: 0,
        creditsAwarded,
        creditCategory,
        requiresStudentApproval: false,
        supportingDocsUrl,
        status: 'Pending',
        staffId: currentUser.id,
        staffName: currentUser.name,
        department: currentUser.department,
      });
      if (!result.success) {
        setFormErrorMessage(result.message);
        return;
      }
      setFormSuccessMessage(`Event proposal "${title}" successfully submitted for Dean/Admin approval!`);
    }

    // Reset Form
    setTitle('');
    setDescription('');
    setFormErrorMessage('');
    setTimeout(() => setFormSuccessMessage(''), 4000);
  };

  const handleEditProposal = (evt: EventItem) => {
    setEditingEventId(evt.id);
    setTitle(evt.title);
    setType(evt.type);
    setDescription(evt.description);
    setDate(evt.date);
    const timeRange = parseTimeRange(evt.time);
    setStartTime(timeRange ? `${String(Math.floor(timeRange.start / 60)).padStart(2, '0')}:${String(timeRange.start % 60).padStart(2, '0')}` : '10:00');
    setEndTime(timeRange ? `${String(Math.floor(timeRange.end / 60)).padStart(2, '0')}:${String(timeRange.end % 60).padStart(2, '0')}` : '13:00');
    setVenue(evt.venue);
    setClub(evt.club);
    setCoordinator(evt.coordinator);
    setDeadline(evt.deadline);
    setCapacity(evt.capacity);
    setFee(evt.fee);
    setCreditsAwarded(evt.creditsAwarded);
    setCreditCategory(evt.creditCategory);
    setSupportingDocsUrl(evt.supportingDocsUrl || '');
    onNavigate('raise_approval');
  };

  const handleMarkCompleted = (eventId: string) => {
    const res = completeEvent(eventId);
    setCompletionNotice({ text: res.message, isError: !res.success });
    setTimeout(() => setCompletionNotice(null), 4000);
  };

  const handleGenerateCertificates = (eventId: string) => {
    const count = generateCertificates(eventId);
    if (count > 0) {
      setCertGenResult(`Successfully generated and dispatched ${count} digital certificates!`);
    } else {
      const hasAttendees = registrations.some((registration) => (
        registration.eventId === eventId && registration.attended
      ));
      setCertGenResult(hasAttendees
        ? 'All verified attendees already have certificates.'
        : 'No attendees are marked present for this event.');
    }
    setTimeout(() => setCertGenResult(null), 4000);
  };

  /* -------------------------------------------------------------
     1. STAFF DASHBOARD
  -------------------------------------------------------------- */
  if (activeTab === 'dashboard') {
    const pendingReview = staffEvents.filter((e) => e.status === 'Pending').length;
    const approved = staffEvents.filter((e) => e.status === 'Approved').length;
    const changesNeeded = staffEvents.filter((e) => e.status === 'Changes Requested').length;
    const completed = staffEvents.filter((e) => e.isCompleted).length;

    return (
      <div className="space-y-6">
        {/* Top Banner */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-slate-200">
          <div className="bg-[#17a2b8] text-white px-6 py-3.5 font-bold text-base md:text-lg flex items-center justify-between">
            <span>Faculty Event Management Dashboard</span>
            <span className="text-sm font-medium text-sky-100">{currentUser.department}</span>
          </div>
          <div className="p-5 md:p-6 bg-sky-50/70 border-b border-sky-100 flex items-center justify-between">
            <div>
              <h3 className="text-base md:text-lg font-bold text-slate-800">Welcome, {currentUser.name}</h3>
              <p className="text-sm text-slate-500 mt-0.5">Staff ID: {currentUser.identifier} • Academic Year 2026</p>
            </div>
            <div className="text-sm text-slate-700 bg-white px-4 py-2 rounded-lg border border-slate-200 font-semibold shadow-sm">
              3 Pending Action Items
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <div className="bg-white p-5 md:p-6 rounded-lg border-l-4 border-amber-500 shadow-sm">
            <div className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-wider">Under Review</div>
            <div className="text-3xl md:text-4xl font-black text-amber-700 mt-2">{pendingReview}</div>
            <div className="text-xs text-slate-400 mt-1">Submitted to Management</div>
          </div>
          <div className="bg-white p-5 md:p-6 rounded-lg border-l-4 border-emerald-500 shadow-sm">
            <div className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-wider">Approved Events</div>
            <div className="text-3xl md:text-4xl font-black text-emerald-700 mt-2">{approved}</div>
            <div className="text-xs text-slate-400 mt-1">Published & Active</div>
          </div>
          <div className="bg-white p-5 md:p-6 rounded-lg border-l-4 border-rose-500 shadow-sm">
            <div className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-wider">Revision Requests</div>
            <div className="text-3xl md:text-4xl font-black text-rose-700 mt-2">{changesNeeded}</div>
            <div className="text-xs text-slate-400 mt-1">Requires Faculty Edit</div>
          </div>
          <div className="bg-white p-5 md:p-6 rounded-lg border-l-4 border-purple-500 shadow-sm">
            <div className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-wider">Completed Events</div>
            <div className="text-3xl md:text-4xl font-black text-purple-700 mt-2">{completed}</div>
            <div className="text-xs text-slate-400 mt-1">Ready for Certificates</div>
          </div>
        </div>

        {/* Actionable Notice for Changes Requested */}
        {changesNeeded > 0 && (
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-5 flex items-start space-x-3.5">
            <AlertCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <h4 className="font-bold text-rose-900 text-base">
                Action Required: Management requested changes on {changesNeeded} proposal(s)
              </h4>
              <p className="text-rose-700 mt-1">
                Check the Workspace tab to view Dean remarks, update the event proposal, and resubmit for approval.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------
     2. WORKSPACE & MY EVENTS
  -------------------------------------------------------------- */
  if (activeTab === 'workspace' || activeTab === 'my_events') {
    const selectedWorkspaceEvent = staffEvents.find((event) => event.id === workspaceEventId);
    if (activeTab === 'workspace' && selectedWorkspaceEvent && workspaceEventIds.includes(selectedWorkspaceEvent.id)) {
      return (
        <EventWorkspace
          event={selectedWorkspaceEvent}
          managementFeedback={selectedWorkspaceEvent.managementComments}
          items={workspaceItems.filter((item) => item.eventId === selectedWorkspaceEvent.id)}
          memberCount={registrations.filter((registration) => registration.eventId === selectedWorkspaceEvent.id && registration.bookingStatus === 'Confirmed').length}
          attendance={{
            total: registrations.filter((registration) => registration.eventId === selectedWorkspaceEvent.id && registration.bookingStatus === 'Confirmed').length,
            present: registrations.filter((registration) => registration.eventId === selectedWorkspaceEvent.id && registration.bookingStatus === 'Confirmed' && registration.attended).length,
          }}
          canManage
          onAdd={(itemType: WorkspaceItemType, itemTitle: string, content: string, url?: string) =>
            addWorkspaceItem(selectedWorkspaceEvent.id, itemType, itemTitle, content, url)
          }
          onBack={() => setWorkspaceEventId(null)}
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-[#17a2b8] text-white px-4 py-2 font-bold text-sm flex items-center justify-between">
            <span>Faculty Event Proposals & Workspace</span>
            <span className="text-xs text-sky-100">{staffEvents.length} Total Submissions</span>
          </div>

          <div className="divide-y divide-slate-100">
            {staffEvents.map((evt) => (
              <div key={evt.id} className="p-4 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {evt.type}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          evt.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : evt.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800'
                            : evt.status === 'Changes Requested'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        Status: {evt.status}
                      </span>
                      {evt.isCompleted && (
                        <span className="text-[10px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded">
                          ✓ Completed
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{evt.title}</h4>
                    <p className="text-xs text-slate-600 mt-1">{evt.description}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-2">
                      <span>📅 Date: {evt.date}</span>
                      <span>⏰ Slot: {evt.time}</span>
                      <span>📍 Venue: {evt.venue}</span>
                      <span>🏷 Club: {evt.club}</span>
                      <span>👥 Bookings: {evt.registeredCount} / {evt.capacity}</span>
                    </div>
                  </div>

                  <div className="flex md:flex-col items-end justify-between gap-2 shrink-0">
                    {activeTab === 'workspace' && workspaceEventIds.includes(evt.id) && (
                      <button
                        onClick={() => setWorkspaceEventId(evt.id)}
                        className="rounded bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-800"
                      >
                        Open workspace
                      </button>
                    )}
                    {evt.status === 'Changes Requested' && (
                      <button
                        onClick={() => handleEditProposal(evt)}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded shadow-sm flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> Revise & Resubmit
                      </button>
                    )}
                  </div>
                </div>

                {/* Show Management Feedback Box */}
                {evt.managementComments && (
                  <div className="mt-3 p-2.5 bg-amber-50 border border-amber-200 rounded text-xs">
                    <span className="font-bold text-amber-900">Dean / Management Remarks:</span>{' '}
                    <span className="text-amber-800">{evt.managementComments}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------
     3. RAISE APPROVAL VIEW
  -------------------------------------------------------------- */
  if (activeTab === 'raise_approval') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-[#17a2b8] text-white px-4 py-2 font-bold text-sm flex items-center justify-between">
            <span>
              {editingEventId ? 'Revise Event Proposal' : 'Raise Event Approval Request to Management'}
            </span>
            <span className="text-xs text-sky-100">Official Faculty Form</span>
          </div>

          {formSuccessMessage && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border-b border-emerald-200 text-xs font-bold">
              ✓ {formSuccessMessage}
            </div>
          )}
          {formErrorMessage && (
            <div className="border-b border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
              {formErrorMessage}
            </div>
          )}

          <form onSubmit={handleSubmitProposal} className="p-6 md:p-8 space-y-6 text-sm text-black">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Club <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={currentRole === 'CLUB' ? activeClub : club}
                  disabled={currentRole === 'CLUB'}
                  onChange={(e) => setClub(e.target.value as (typeof CLUBS)[number])}
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm shadow-sm focus:border-sky-500 focus:outline-none"
                >
                  {CLUBS.map((clubName) => <option key={clubName} value={clubName}>{clubName}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Event Coordinator <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  value={coordinator}
                  onChange={(e) => setCoordinator(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm shadow-sm focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Event Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. National Hackathon on Generative AI"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Event Type <span className="text-rose-500">*</span>
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as EventType)}
                  aria-label="Event Type"
                  className="w-full bg-white p-3 text-sm md:text-base text-black border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                >
                  <option value="Hackathon">Hackathon</option>
                  <option value="Workshop">Workshop</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Credit Category <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={creditCategory}
                  onChange={(e) => setCreditCategory(e.target.value as CreditCategory)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-black shadow-sm focus:border-sky-500 focus:outline-none"
                >
                  <option value="EE">EE</option>
                  <option value="UE">UE</option>
                  <option value="PE">PE</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Venue / Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Computing Lab 4, IT Block"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Event Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Start time <span className="text-rose-500">*</span>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm shadow-sm focus:border-sky-500 focus:outline-none"
                  />
                </label>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  End time <span className="text-rose-500">*</span>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm shadow-sm focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Registration Deadline <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Capacity (Max Seats) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="5"
                  max="1000"
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 text-sm md:text-base mb-1.5">
                  Registration Fee (₹) (0 for Free)
                </label>
                <input
                  type="number"
                  min="0"
                  value={fee}
                  onChange={(e) => setFee(Number(e.target.value))}
                  className="w-full p-3 text-sm md:text-base border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none shadow-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Academic Credits Awarded on Completion
                </label>
                <input
                  type="number"
                  min="1"
                  max="2"
                  step="1"
                  value={creditsAwarded}
                  onChange={(e) => setCreditsAwarded(Number(e.target.value))}
                  className="w-full bg-white p-2 text-black border border-slate-300 rounded focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  Detailed Description & Problem Statement <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Outline program schedule, objectives, deliverables, and student evaluation criteria..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded focus:border-sky-500 focus:outline-none"
                />
              </div>

            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
              {editingEventId && (
                <button
                  type="button"
                  onClick={() => setEditingEventId(null)}
                  className="px-4 py-2 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 font-semibold"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                className="px-5 py-2 bg-[#17a2b8] hover:bg-[#138496] text-white rounded font-bold shadow-sm flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                {editingEventId ? 'Submit Revisions' : 'Submit for Management Approval'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------
     4. EVENT COMPLETION & ATTENDANCE
  -------------------------------------------------------------- */
  if (activeTab === 'event_completion') {
    const selectedEvent = events.find((e) => e.id === selectedCompletionEventId);
    const eventRegistrations = registrations.filter((r) => r.eventId === selectedCompletionEventId);

    return (
      <div className="space-y-4 text-black">
        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-[#17a2b8] text-white px-4 py-2 font-bold text-sm flex items-center justify-between">
            <span>Event Completion & Attendance Record</span>
            <span className="text-xs text-sky-100">Step 1: Attendance • Step 2: Lock & Complete</span>
          </div>

          <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="w-full md:w-auto flex items-center space-x-2">
              <span className="text-xs font-bold text-black">Select Event:</span>
              <select
                value={selectedCompletionEventId}
                onChange={(e) => setSelectedCompletionEventId(e.target.value)}
                aria-label="Select Event for Completion"
                className="p-1.5 border border-slate-300 rounded text-xs font-medium text-black focus:outline-none"
              >
                {staffEvents.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} ({e.date}) - {e.status}
                  </option>
                ))}
              </select>
            </div>

            {selectedEvent && (
              <div className="w-full md:w-auto flex items-center space-x-2">
                {selectedEvent.isCompleted ? (
                  <span className="text-xs font-bold bg-purple-100 text-black px-3 py-1.5 rounded flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" /> Marked Completed
                  </span>
                ) : (
                  <button
                    onClick={() => handleMarkCompleted(selectedEvent.id)}
                    className="w-full md:w-auto text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded shadow-sm flex items-center gap-1"
                  >
                    <CheckCircle className="w-4 h-4" /> Finalize Event & Lock Attendance
                  </button>
                )}
              </div>
            )}
          </div>

          {completionNotice && (
            <div
              className={`p-3 text-xs font-bold ${
                completionNotice.isError
                  ? 'bg-rose-50 text-black border-b border-rose-200'
                  : 'bg-emerald-50 text-black border-b border-emerald-200'
              }`}
            >
              {completionNotice.text}
            </div>
          )}

          {/* Attendance Checklist */}
          <div className="p-4">
            <h4 className="text-xs font-bold text-black mb-2 uppercase">
              Registered Attendee Roster ({eventRegistrations.length} Students)
            </h4>

            {eventRegistrations.length === 0 ? (
              <div className="p-6 text-center text-black text-xs">
                No students registered for this event yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-black uppercase font-semibold">
                    <tr>
                      <th className="px-3 py-2">Attendee Name</th>
                      <th className="px-3 py-2">Register Number</th>
                      <th className="px-3 py-2">Department</th>
                      <th className="px-3 py-2 text-center">Attendance Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {eventRegistrations.map((reg) => (
                      <tr key={reg.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-bold text-black">{reg.studentName}</td>
                        <td className="px-3 py-2.5 font-mono text-black">{reg.registerNumber}</td>
                        <td className="px-3 py-2.5 text-black">{reg.department}</td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            disabled={selectedEvent?.isCompleted}
                            onClick={() => toggleAttendance(reg.id)}
                            className={`px-3 py-1 rounded text-[11px] font-bold transition-colors ${
                              reg.attended
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-black hover:bg-slate-300'
                            }`}
                          >
                            {reg.attended ? '✓ Present' : 'Mark Absent'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------
     5. E-CERTIFICATE MANAGEMENT
  -------------------------------------------------------------- */
  if (activeTab === 'certificate_mgmt') {
    const completedEvents = staffEvents.filter((event) => event.isCompleted);
    const eligibleEvent = completedEvents.find((event) => event.id === selectedCertEventId) ?? completedEvents[0];
    const attendedCount = registrations.filter(
      (registration) => registration.eventId === eligibleEvent?.id && registration.attended
    ).length;

    return (
      <div className="space-y-4 text-black">
        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-[#17a2b8] text-white px-4 py-2 font-bold text-sm flex items-center justify-between">
            <span>E-Certificate Issuance & Verification Center</span>
            <span className="text-xs text-sky-100">Official Certificate Engine</span>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-slate-50 p-3 rounded border border-slate-200">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-black">Select Completed Event:</span>
                <select
                  value={eligibleEvent?.id ?? ''}
                  onChange={(e) => setSelectedCertEventId(e.target.value)}
                  disabled={completedEvents.length === 0}
                  aria-label="Select Completed Event for Certificates"
                  className="p-1.5 border border-slate-300 rounded text-xs font-medium text-black focus:outline-none"
                >
                  {completedEvents.map((e) => (
                      <option key={e.id} value={e.id} className="text-black">
                        {e.title} (Completed on {e.completionDate})
                      </option>
                    ))}
                </select>
              </div>

              {completedEvents.length === 0 && (
                <p className="text-xs text-black">Complete an event before issuing certificates.</p>
              )}

              {eligibleEvent?.isCompleted && (
                <button
                  onClick={() => handleGenerateCertificates(eligibleEvent.id)}
                  disabled={attendedCount === 0}
                  className="text-xs font-bold bg-[#17a2b8] hover:bg-[#138496] text-white px-4 py-2 rounded shadow-sm flex items-center gap-1.5"
                >
                  <Award className="w-4 h-4" /> Issue Certificate
                </button>
              )}
            </div>

            {certGenResult && (
              <div className="p-3 bg-emerald-50 text-black rounded border border-emerald-200 text-xs font-bold">
                ✓ {certGenResult}
              </div>
            )}

            <div className="p-4 border border-dashed border-slate-300 rounded text-center text-xs space-y-2">
              <Award className="w-10 h-10 mx-auto text-amber-500" />
              <h4 className="font-bold text-black">Automated University Security Standard</h4>
              <p className="text-black max-w-md mx-auto">
                Certificates are issued with a cryptographically signed verification identifier (e.g., CERT-KLU-2026-XXXXX) and QR code matching the Kalasalingam University credential registry.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
