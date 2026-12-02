'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  Users,
  UserPlus,
  Search,
  ArrowLeft,
  Loader2,
  Phone,
  MapPin,
  Calendar,
  FileText,
  Pill,
  Plus,
  Trash2,
  Printer,
  Edit3,
  X,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  Clock,
  SlidersHorizontal,
  Hash,
} from 'lucide-react';

interface Patient {
  id: string;
  tenant_id: string;
  patient_code: string | null;
  name: string;
  age: string | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
}

interface PrescribedRemedy {
  medicine_name: string;
  potency: string;
  dosage: string;
  duration: string;
}

interface Visit {
  id: string;
  tenant_id: string;
  patient_id: string;
  chief_complaints: string | null;
  case_notes: string | null;
  prescribed_remedies: PrescribedRemedy[] | null;
  follow_up_date: string | null;
  created_at: string;
}

interface StockMedicine {
  id: string;
  medicine_name: string;
  potency: string | null;
  stock_qty: number;
  rack_no: string | null;
}

interface RxHeaderConfig {
  showLeft: boolean;
  showRight: boolean;
  chamberName: string;
  chamberSubtitle: string;
  chamberAddress: string;
  chamberPhone: string;
  doctorName: string;
  doctorDegree: string;
  doctorRegNo: string;
}

const INITIAL_PATIENT_FORM = {
  name: '',
  age: '',
 gender: '',
  phone: '',
  address: '',
  notes: '',
};

const EMPTY_REMEDY: PrescribedRemedy = {
  medicine_name: '',
  potency: '30C',
  dosage: '5 drops × 3 times daily (before meal)',
  duration: '7 days',
};

const DOSAGE_SUGGESTIONS = [
  '5 drops × 3 times daily (before meal)',
  '5 drops × 2 times daily (morning & night)',
  '10 drops in half cup water × 3 times daily',
  '4 globules × 3 times daily',
  '1 dose morning (empty stomach)',
  '4 tablets × 3 times daily (warm water)',
];

export default function PatientsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [emrEnabled, setEmrEnabled] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);

  const [rxHeader, setRxHeader] = useState<RxHeaderConfig>({
    showLeft: true,
    showRight: true,
    chamberName: 'HomeoRack Pro',
    chamberSubtitle: 'Homeopathic Consultation & Pharmacy Chamber',
    chamberAddress: '',
    chamberPhone: '',
    doctorName: 'Doctor',
    doctorDegree: '',
    doctorRegNo: '',
  });

  const [headerModalOpen, setHeaderModalOpen] = useState(false);
  const [headerDraft, setHeaderDraft] = useState<RxHeaderConfig>(rxHeader);
  const [savingHeader, setSavingHeader] = useState(false);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [stockMedicines, setStockMedicines] = useState<StockMedicine[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Patient Modal
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [patientForm, setPatientForm] = useState(INITIAL_PATIENT_FORM);
  const [savingPatient, setSavingPatient] = useState(false);

  // Visit / Prescription Modal
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [chiefComplaints, setChiefComplaints] = useState('');
  const [caseNotes, setCaseNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [remedies, setRemedies] = useState<PrescribedRemedy[]>([{ ...EMPTY_REMEDY }]);
  const [savingVisit, setSavingVisit] = useState(false);

  // Print Prescription Modal
  const [printData, setPrintData] = useState<{ patient: Patient; visit: Visit } | null>(null);

  // Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }

  const fetchPatients = useCallback(
    async (tId: string) => {
      const { data, error } = await supabase
        .from('patients')
        .select('*')
        .eq('tenant_id', tId)
        .order('created_at', { ascending: false });

      if (error) {
        showToast('error', error.message);
        return [];
      }
      const list = (data as Patient[]) || [];
      setPatients(list);
      return list;
    },
    [supabase]
  );

  const fetchVisits = useCallback(
    async (patientId: string) => {
      setLoadingVisits(true);
      const { data, error } = await supabase
        .from('visits')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (error) {
        showToast('error', error.message);
      } else {
        setVisits((data as Visit[]) || []);
      }
      setLoadingVisits(false);
    },
    [supabase]
  );

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select(
          'full_name, tenant_id, tenants(name, phone, enable_emr, chamber_subtitle, chamber_address, doctor_name, doctor_degree, doctor_reg_no, show_left_header, show_right_header)'
        )
        .eq('id', user.id)
        .single();

      if (!prof?.tenant_id) {
        router.replace('/dashboard');
        return;
      }

      const tenant = Array.isArray(prof.tenants) ? prof.tenants[0] : prof.tenants;
      setTenantId(prof.tenant_id);

      const loadedHeader: RxHeaderConfig = {
        showLeft: tenant?.show_left_header ?? true,
        showRight: tenant?.show_right_header ?? true,
        chamberName: tenant?.name || 'HomeoRack Pro',
        chamberSubtitle:
          tenant?.chamber_subtitle || 'Homeopathic Consultation & Pharmacy Chamber',
        chamberAddress: tenant?.chamber_address || '',
        chamberPhone: tenant?.phone || '',
        doctorName: tenant?.doctor_name || prof.full_name || 'Doctor',
        doctorDegree: tenant?.doctor_degree || '',
        doctorRegNo: tenant?.doctor_reg_no || '',
      };
      setRxHeader(loadedHeader);
      setHeaderDraft(loadedHeader);

      if (tenant?.enable_emr === false) {
        setEmrEnabled(false);
        setLoading(false);
        return;
      }

      const [patientList, medsRes] = await Promise.all([
        fetchPatients(prof.tenant_id),
        supabase
          .from('medicines')
          .select('id, medicine_name, potency, stock_qty, rack_no')
          .eq('tenant_id', prof.tenant_id)
          .order('medicine_name', { ascending: true }),
      ]);

      if (medsRes.data) setStockMedicines(medsRes.data as StockMedicine[]);

      if (patientList.length > 0) {
        setSelectedPatient(patientList[0]);
        await fetchVisits(patientList[0].id);
      }

      setLoading(false);
    }

    init();
  }, [router, supabase, fetchPatients, fetchVisits]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) =>
      [p.patient_code, p.name, p.phone, p.address, p.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [patients, searchQuery]);

  async function handleSelectPatient(patient: Patient) {
    setSelectedPatient(patient);
    await fetchVisits(patient.id);
  }

  function openHeaderSettings() {
    setHeaderDraft(rxHeader);
    setHeaderModalOpen(true);
  }

  async function handleSaveHeaderSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    setSavingHeader(true);

    const { error } = await supabase
      .from('tenants')
      .update({
        name: headerDraft.chamberName.trim() || rxHeader.chamberName,
        phone: headerDraft.chamberPhone.trim() || null,
        chamber_subtitle: headerDraft.chamberSubtitle.trim() || null,
        chamber_address: headerDraft.chamberAddress.trim() || null,
        doctor_name: headerDraft.doctorName.trim() || null,
        doctor_degree: headerDraft.doctorDegree.trim() || null,
        doctor_reg_no: headerDraft.doctorRegNo.trim() || null,
        show_left_header: headerDraft.showLeft,
        show_right_header: headerDraft.showRight,
      })
      .eq('id', tenantId);

    setSavingHeader(false);

    if (error) {
      showToast('error', error.message);
      return;
    }

    setRxHeader(headerDraft);
    setHeaderModalOpen(false);
    showToast('success', 'Prescription header settings saved!');
  }

  function openNewPatientModal() {
    setEditingPatient(null);
    setPatientForm(INITIAL_PATIENT_FORM);
    setPatientModalOpen(true);
  }

  function openEditPatientModal(p: Patient) {
    setEditingPatient(p);
    setPatientForm({
      name: p.name || '',
      age: p.age || '',
      gender: p.gender || 'Male',
      phone: p.phone || '',
      address: p.address || '',
      notes: p.notes || '',
    });
    setPatientModalOpen(true);
  }

  async function handleSavePatient(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId || !patientForm.name.trim()) return;

    setSavingPatient(true);

    const payload = {
      tenant_id: tenantId,
      name: patientForm.name.trim(),
      age: patientForm.age.trim() || null,
      gender: patientForm.gender || null,
      phone: patientForm.phone.trim() || null,
      address: patientForm.address.trim() || null,
      notes: patientForm.notes.trim() || null,
    };

    if (editingPatient) {
      const { data, error } = await supabase
        .from('patients')
        .update(payload)
        .eq('id', editingPatient.id)
        .select()
        .single();

      if (error) {
        showToast('error', error.message);
        setSavingPatient(false);
        return;
      }

      await fetchPatients(tenantId);
      if (data) setSelectedPatient(data as Patient);
      showToast('success', 'Patient profile updated!');
    } else {
      const { data, error } = await supabase
        .from('patients')
        .insert(payload)
        .select()
        .single();

      if (error) {
        showToast('error', error.message);
        setSavingPatient(false);
        return;
      }

      await fetchPatients(tenantId);
      if (data) {
        const created = data as Patient;
        setSelectedPatient(created);
        setVisits([]);
        showToast(
          'success',
          `${created.name} added! ID: ${created.patient_code || 'Assigned'}`
        );
      }
    }

    setSavingPatient(false);
    setPatientModalOpen(false);
  }

  async function handleDeletePatient(p: Patient) {
    if (!tenantId) return;
    const ok = window.confirm(
      `Delete patient "${p.name}" and all their visit history?`
    );
    if (!ok) return;

    const { error } = await supabase.from('patients').delete().eq('id', p.id);
    if (error) {
      showToast('error', error.message);
      return;
    }

    const updated = await fetchPatients(tenantId);
    if (updated.length > 0) {
      setSelectedPatient(updated[0]);
      await fetchVisits(updated[0].id);
    } else {
      setSelectedPatient(null);
      setVisits([]);
    }
    showToast('success', 'Patient record deleted.');
  }

  function openNewVisitModal() {
    setChiefComplaints('');
    setCaseNotes('');
    setFollowUpDate('');
    setRemedies([{ ...EMPTY_REMEDY }]);
    setVisitModalOpen(true);
  }

  function updateRemedyRow(
    index: number,
    field: keyof PrescribedRemedy,
    value: string
  ) {
    setRemedies((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const updated = { ...row, [field]: value };

        if (field === 'medicine_name') {
          const match = stockMedicines.find(
            (m) => m.medicine_name.toLowerCase() === value.trim().toLowerCase()
          );
          if (match?.potency) {
            updated.potency = match.potency;
          }
        }
        return updated;
      })
    );
  }

  function addRemedyRow() {
    setRemedies((prev) => [...prev, { ...EMPTY_REMEDY }]);
  }

  function removeRemedyRow(index: number) {
    setRemedies((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId || !selectedPatient) return;

    const cleanedRemedies = remedies
      .map((r) => ({
        medicine_name: r.medicine_name.trim(),
        potency: r.potency.trim(),
        dosage: r.dosage.trim(),
        duration: r.duration.trim(),
      }))
      .filter((r) => r.medicine_name.length > 0);

    if (!chiefComplaints.trim() && cleanedRemedies.length === 0) {
      showToast('error', 'Enter chief complaints or at least one remedy.');
      return;
    }

    setSavingVisit(true);

    const { data, error } = await supabase
      .from('visits')
      .insert({
        tenant_id: tenantId,
        patient_id: selectedPatient.id,
        chief_complaints: chiefComplaints.trim() || null,
        case_notes: caseNotes.trim() || null,
        prescribed_remedies: cleanedRemedies,
        follow_up_date: followUpDate.trim() ? followUpDate : null,
      })
      .select()
      .single();

    if (error) {
      showToast('error', error.message);
      setSavingVisit(false);
      return;
    }

    await fetchVisits(selectedPatient.id);
    setSavingVisit(false);
    setVisitModalOpen(false);
    showToast('success', 'Visit & prescription saved!');

    if (data) {
      setPrintData({ patient: selectedPatient, visit: data as Visit });
    }
  }

  async function handleDeleteVisit(visitId: string) {
    if (!selectedPatient) return;
    const ok = window.confirm('Delete this visit record?');
    if (!ok) return;

    const { error } = await supabase.from('visits').delete().eq('id', visitId);
    if (error) {
      showToast('error', error.message);
      return;
    }
    await fetchVisits(selectedPatient.id);
    showToast('success', 'Visit deleted.');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
          Loading Chamber EMR...
        </div>
      </div>
    );
  }

  if (!emrEnabled) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md text-center shadow-sm">
          <Stethoscope className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Doctor EMR is Disabled</h2>
          <p className="text-sm text-slate-500 mt-1">
            Contact Super Admin to enable Patient EMR & Prescriptions for this pharmacy.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Main Screen UI (hidden when printing Rx) */}
      <div className="print:hidden">
        {/* Toast */}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold border ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-red-600 text-white border-red-500'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {toast.text}
          </div>
        )}

        {/* Top Navbar */}
        <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/dashboard"
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition shrink-0"
                title="Back to Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5 text-purple-400" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-base leading-tight truncate">
                  Patient EMR & Prescriptions
                </h1>
                <p className="text-xs text-slate-400 truncate">
                  {rxHeader.chamberName} • {rxHeader.doctorName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={openHeaderSettings}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                title="Customize Prescription Header (Chamber & Doctor Info)"
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Rx Header</span>
              </button>
              <button
                onClick={openNewPatientModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                New Patient
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT SIDEBAR: Patient List (4 cols) */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-600" />
                    Patients ({patients.length})
                  </h2>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Patient ID, name, or mobile..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[68vh] overflow-y-auto">
                {filteredPatients.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      {patients.length === 0
                        ? 'No patients added yet'
                        : 'No matching patient'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Search by Patient ID (e.g. HR-2026-1001), name, or phone.
                    </p>
                  </div>
                ) : (
                  filteredPatients.map((p) => {
                    const active = selectedPatient?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelectPatient(p)}
                        className={`w-full text-left px-4 py-3.5 transition cursor-pointer ${
                          active
                            ? 'bg-purple-50 border-l-4 border-purple-600'
                            : 'hover:bg-slate-50 border-l-4 border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {p.name}
                          </p>
                          {(p.age || p.gender) && (
                            <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                              {[p.age ? `${p.age}y` : null, p.gender]
                                .filter(Boolean)
                                .join(' • ')}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {p.phone || 'No phone'}
                          </span>
                          {p.patient_code && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-900 text-amber-300">
                              {p.patient_code}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT AREA: Selected Patient Details & Visit History (8 cols) */}
            <div className="lg:col-span-8 space-y-5">
              {!selectedPatient ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-3">
                    <Stethoscope className="w-7 h-7" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Start Your Digital Chamber EMR
                  </h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    Add a patient to auto-generate a Patient ID, record case notes, prescribe remedies from your rack, and print clean prescriptions.
                  </p>
                  <button
                    onClick={openNewPatientModal}
                    className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add First Patient
                  </button>
                </div>
              ) : (
                <>
                  {/* Selected Patient Header Card */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-bold text-slate-900">
                            {selectedPatient.name}
                          </h2>
                          {selectedPatient.patient_code && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 font-mono text-xs font-bold">
                              <Hash className="w-3 h-3" />
                              {selectedPatient.patient_code}
                            </span>
                          )}
                          {selectedPatient.age && (
                            <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold">
                              Age: {selectedPatient.age}
                            </span>
                          )}
                          {selectedPatient.gender && (
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                              {selectedPatient.gender}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          {selectedPatient.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              {selectedPatient.phone}
                            </span>
                          )}
                          {selectedPatient.address && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {selectedPatient.address}
                            </span>
                          )}
                        </div>

                        {selectedPatient.notes && (
                          <div className="mt-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 break-words">
                            <span className="font-bold">Constitutional / Allergy Notes: </span>
                            {selectedPatient.notes}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={openNewVisitModal}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          New Visit / Rx
                        </button>
                        <button
                          onClick={() => openEditPatientModal(selectedPatient)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 transition cursor-pointer"
                          title="Edit patient"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeletePatient(selectedPatient)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 transition cursor-pointer"
                          title="Delete patient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Visit Timeline */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-purple-600" />
                      Visit History & Prescriptions ({visits.length})
                    </h3>

                    {loadingVisits ? (
                      <div className="bg-white rounded-2xl p-8 border border-slate-200 flex items-center justify-center text-sm text-slate-500 gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                        Loading visits...
                      </div>
                    ) : visits.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                        <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-slate-700">
                          No visits recorded for {selectedPatient.name} yet
                        </p>
                        <button
                          onClick={openNewVisitModal}
                          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Write First Prescription
                        </button>
                      </div>
                    ) : (
                      visits.map((v) => {
                        const list = Array.isArray(v.prescribed_remedies)
                          ? v.prescribed_remedies
                          : [];

                        return (
                          <div
                            key={v.id}
                            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {new Date(v.created_at).toLocaleDateString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </span>
                                <span className="text-xs text-slate-400">
                                  {new Date(v.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                {v.follow_up_date && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                                    <Calendar className="w-3 h-3" />
                                    Follow-up: {v.follow_up_date}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() =>
                                    setPrintData({ patient: selectedPatient, visit: v })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  Print Rx
                                </button>
                                <button
                                  onClick={() => handleDeleteVisit(v.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                  title="Delete visit"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              {v.chief_complaints && (
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                                    Chief Complaints
                                  </p>
                                  <p className="text-slate-800 whitespace-pre-line break-words [overflow-wrap:anywhere]">
                                    {v.chief_complaints}
                                  </p>
                                </div>
                              )}

                              {v.case_notes && (
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                                    Case Notes / Advice
                                  </p>
                                  <p className="text-slate-700 whitespace-pre-line break-words [overflow-wrap:anywhere]">
                                    {v.case_notes}
                                  </p>
                                </div>
                              )}
                            </div>

                            {list.length > 0 && (
                              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                                <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                  <Pill className="w-3.5 h-3.5 text-emerald-600" />
                                  Rx — Prescribed Remedies
                                </p>
                                <div className="divide-y divide-emerald-100">
                                  {list.map((rem, idx) => (
                                    <div
                                      key={idx}
                                      className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                                    >
                                      <div className="font-bold text-slate-900">
                                        {idx + 1}. {rem.medicine_name}{' '}
                                        {rem.potency && (
                                          <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-900 text-emerald-400 text-[11px]">
                                            {rem.potency}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-slate-600">
                                        {rem.dosage}
                                        {rem.duration ? ` • ${rem.duration}` : ''}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* RX HEADER SETTINGS MODAL */}
      {headerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
              <div>
                <h2 className="font-bold text-base flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-amber-400" />
                  Prescription Header Setup
                </h2>
                <p className="text-xs text-slate-400">
                  Toggle Left (Chamber) & Right (Doctor) header details for printed Rx
                </p>
              </div>
              <button
                onClick={() => setHeaderModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveHeaderSettings}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Side: Chamber */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Left Side: Chamber Info
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={headerDraft.showLeft}
                        onChange={(e) =>
                          setHeaderDraft({ ...headerDraft, showLeft: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      Show
                    </label>
                  </div>

                  <div className={headerDraft.showLeft ? 'space-y-2.5' : 'space-y-2.5 opacity-45 pointer-events-none'}>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Chamber / Pharmacy Name
                      </label>
                      <input
                        type="text"
                        value={headerDraft.chamberName}
                        onChange={(e) =>
                          setHeaderDraft({ ...headerDraft, chamberName: e.target.value })
                        }
                        placeholder="e.g., Homeoghor Pharmacy"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Subtitle / Tagline
                      </label>
                      <input
                        type="text"
                        value={headerDraft.chamberSubtitle}
                        onChange={(e) =>
                          setHeaderDraft({
                            ...headerDraft,
                            chamberSubtitle: e.target.value,
                          })
                        }
                        placeholder="Homeopathic Consultation & Pharmacy Chamber"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Chamber Address
                      </label>
                      <input
                        type="text"
                        value={headerDraft.chamberAddress}
                        onChange={(e) =>
                          setHeaderDraft({
                            ...headerDraft,
                            chamberAddress: e.target.value,
                          })
                        }
                        placeholder="e.g., Mirpur-10, Dhaka"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Helpline / Phone
                      </label>
                      <input
                        type="text"
                        value={headerDraft.chamberPhone}
                        onChange={(e) =>
                          setHeaderDraft({
                            ...headerDraft,
                            chamberPhone: e.target.value,
                          })
                        }
                        placeholder="018XXXXXXXX"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Side: Doctor */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Right Side: Doctor Info
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={headerDraft.showRight}
                        onChange={(e) =>
                          setHeaderDraft({ ...headerDraft, showRight: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      Show
                    </label>
                  </div>

                  <div className={headerDraft.showRight ? 'space-y-2.5' : 'space-y-2.5 opacity-45 pointer-events-none'}>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Doctor Name
                      </label>
                      <input
                        type="text"
                        value={headerDraft.doctorName}
                        onChange={(e) =>
                          setHeaderDraft({ ...headerDraft, doctorName: e.target.value })
                        }
                        placeholder="e.g., Dr. Kazi Nayeem Hossain"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Degree / Qualifications
                      </label>
                      <textarea
                        rows={3}
                        value={headerDraft.doctorDegree}
                        onChange={(e) =>
                          setHeaderDraft({
                            ...headerDraft,
                            doctorDegree: e.target.value,
                          })
                        }
                        placeholder="e.g., DHMS (BHMC), Classical Homeopathic Physician"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Reg. No. (Optional)
                      </label>
                      <input
                        type="text"
                        value={headerDraft.doctorRegNo}
                        onChange={(e) =>
                          setHeaderDraft({
                            ...headerDraft,
                            doctorRegNo: e.target.value,
                          })
                        }
                        placeholder="e.g., Reg. No: H-12345"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setHeaderModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingHeader}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  {savingHeader && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Header Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT PATIENT MODAL */}
      {patientModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
              <h2 className="font-bold text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-purple-400" />
                {editingPatient ? 'Edit Patient Profile' : 'Register New Patient'}
              </h2>
              <button
                onClick={() => setPatientModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePatient} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={patientForm.name}
                  onChange={(e) =>
                    setPatientForm({ ...patientForm, name: e.target.value })
                  }
                  placeholder="e.g., Md. Hasanur Rahman"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Age
                  </label>
                  <input
                    type="text"
                    value={patientForm.age}
                    onChange={(e) =>
                      setPatientForm({ ...patientForm, age: e.target.value })
                    }
                    placeholder="e.g., 32"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={patientForm.gender}
                    onChange={(e) =>
                      setPatientForm({ ...patientForm, gender: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                   <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    {patientForm.gender === 'Child' && (
                      <option value="Child">Child</option>
                    )}
                    </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    value={patientForm.phone}
                    onChange={(e) =>
                      setPatientForm({ ...patientForm, phone: e.target.value })
                    }
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Address (Optional)
                </label>
                <input
                  type="text"
                  value={patientForm.address}
                  onChange={(e) =>
                    setPatientForm({ ...patientForm, address: e.target.value })
                  }
                  placeholder="e.g., Mirpur-10, Dhaka"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  General / Constitutional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={patientForm.notes}
                  onChange={(e) =>
                    setPatientForm({ ...patientForm, notes: e.target.value })
                  }
                  placeholder="e.g., Chilly patient, craving sweets, history of migraine..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPatientModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPatient}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  {savingPatient && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingPatient ? 'Update Patient' : 'Save Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW VISIT / PRESCRIPTION MODAL */}
      {visitModalOpen && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
              <div>
                <h2 className="font-bold text-base flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-400" />
                  New Visit & Prescription
                </h2>
                <p className="text-xs text-slate-400">
                  Patient: {selectedPatient.name}
                  {selectedPatient.patient_code ? ` (${selectedPatient.patient_code})` : ''}
                </p>
              </div>
              <button
                onClick={() => setVisitModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveVisit}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chief Complaints / Symptoms
                  </label>
                  <textarea
                    rows={3}
                    value={chiefComplaints}
                    onChange={(e) => setChiefComplaints(e.target.value)}
                    placeholder="e.g., Right-sided headache worse by motion, dry cough at night..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Case Notes / Diet & Advice
                  </label>
                  <textarea
                    rows={3}
                    value={caseNotes}
                    onChange={(e) => setCaseNotes(e.target.value)}
                    placeholder="e.g., Avoid coffee & raw onion 30 mins before/after medicine..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Prescribed Remedies Builder */}
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-emerald-900 uppercase flex items-center gap-1.5">
                    <Pill className="w-4 h-4 text-emerald-600" />
                    Rx — Prescribed Remedies
                  </p>
                  <button
                    type="button"
                    onClick={addRemedyRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Remedy
                  </button>
                </div>

                <datalist id="inventory-remedies">
                  {stockMedicines.map((m) => (
                    <option
                      key={m.id}
                      value={m.medicine_name}
                      label={`${m.potency || ''} (Stock: ${m.stock_qty}${m.rack_no ? `, Rack ${m.rack_no}` : ''})`}
                    />
                  ))}
                </datalist>

                <datalist id="dosage-options">
                  {DOSAGE_SUGGESTIONS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>

                <div className="space-y-3">
                  {remedies.map((rem, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-xl p-3 border border-emerald-200 space-y-2.5"
                    >
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-7">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Remedy Name
                          </label>
                          <input
                            list="inventory-remedies"
                            value={rem.medicine_name}
                            onChange={(e) =>
                              updateRemedyRow(idx, 'medicine_name', e.target.value)
                            }
                            placeholder="e.g., Bryonia Alba"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Potency
                          </label>
                          <input
                            type="text"
                            value={rem.potency}
                            onChange={(e) =>
                              updateRemedyRow(idx, 'potency', e.target.value)
                            }
                            placeholder="30C / 200C / Q"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="col-span-1 flex items-end justify-end">
                          {remedies.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeRemedyRow(idx)}
                              className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Remove row"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-8">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Dosage & Direction
                          </label>
                          <input
                            list="dosage-options"
                            value={rem.dosage}
                            onChange={(e) =>
                              updateRemedyRow(idx, 'dosage', e.target.value)
                            }
                            placeholder="5 drops × 3 times daily"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Duration
                          </label>
                          <input
                            type="text"
                            value={rem.duration}
                            onChange={(e) =>
                              updateRemedyRow(idx, 'duration', e.target.value)
                            }
                            placeholder="7 days"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Next Follow-up Date (Optional)
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setVisitModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVisit}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  {savingVisit && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save & Preview Rx
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE PRESCRIPTION MODAL */}
      {printData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 overflow-hidden print:shadow-none print:border-0 print:max-w-full print:rounded-none">
            <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <span className="font-bold text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-emerald-400" />
                Homeopathic Prescription Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={openHeaderSettings}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Edit Header
                </button>
                <button
                  onClick={() => setPrintData(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              {/* Customizable Letterhead */}
              {(rxHeader.showLeft || rxHeader.showRight) && (
                <div className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
                  <div className="min-w-0 flex-1">
                    {rxHeader.showLeft && (
                      <>
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                          {rxHeader.chamberName}
                        </h2>
                        {rxHeader.chamberSubtitle && (
                          <p className="text-xs font-medium text-amber-700 mt-0.5">
                            {rxHeader.chamberSubtitle}
                          </p>
                        )}
                        {rxHeader.chamberAddress && (
                          <p className="text-xs text-slate-600 mt-1">
                            {rxHeader.chamberAddress}
                          </p>
                        )}
                        {rxHeader.chamberPhone && (
                          <p className="text-xs font-semibold text-slate-700 mt-0.5">
                            Helpline: {rxHeader.chamberPhone}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 text-right">
                    {rxHeader.showRight && (
                      <>
                        <p className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                          {rxHeader.doctorName}
                        </p>
                        {rxHeader.doctorDegree && (
                          <p className="text-xs text-slate-600 whitespace-pre-line mt-0.5">
                            {rxHeader.doctorDegree}
                          </p>
                        )}
                        {rxHeader.doctorRegNo && (
                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            {rxHeader.doctorRegNo}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Patient Bar with Patient ID */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Patient ID
                  </span>
                  <strong className="font-mono text-slate-900">
                    {printData.patient.patient_code || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Patient Name
                  </span>
                  <strong className="text-slate-900">{printData.patient.name}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Age / Gender
                  </span>
                  <strong className="text-slate-900">
                    {[
                      printData.patient.age ? `${printData.patient.age}y` : '—',
                      printData.patient.gender || '',
                    ]
                      .filter(Boolean)
                      .join(' / ')}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Date
                  </span>
                  <strong className="text-slate-900">
                    {new Date(printData.visit.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Follow-up
                  </span>
                  <strong className="text-emerald-700">
                    {printData.visit.follow_up_date || 'As needed'}
                  </strong>
                </div>
              </div>

              {/* Complaints + Rx Split (fixed overflow & print grid) */}
              <div className="grid grid-cols-12 gap-5 min-h-[280px]">
                <div className="col-span-4 border-r border-slate-200 pr-4 space-y-4 text-xs min-w-0">
                  {printData.visit.chief_complaints && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                        Chief Complaints (C/C)
                      </p>
                      <p className="text-slate-800 whitespace-pre-line leading-relaxed break-words [overflow-wrap:anywhere]">
                        {printData.visit.chief_complaints}
                      </p>
                    </div>
                  )}
                  {printData.visit.case_notes && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                        Advice / Notes
                      </p>
                      <p className="text-slate-700 whitespace-pre-line leading-relaxed break-words [overflow-wrap:anywhere]">
                        {printData.visit.case_notes}
                      </p>
                    </div>
                  )}
                </div>

                <div className="col-span-8 space-y-3 min-w-0">
                  <p className="text-2xl font-serif font-bold text-slate-900">Rx</p>
                  {Array.isArray(printData.visit.prescribed_remedies) &&
                  printData.visit.prescribed_remedies.length > 0 ? (
                    <div className="space-y-3">
                      {printData.visit.prescribed_remedies.map((rem, idx) => (
                        <div
                          key={idx}
                          className="pb-2.5 border-b border-dashed border-slate-200 last:border-0"
                        >
                          <p className="font-bold text-sm text-slate-900 break-words">
                            {idx + 1}. {rem.medicine_name}{' '}
                            {rem.potency && (
                              <span className="text-emerald-700">({rem.potency})</span>
                            )}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5 pl-4 break-words">
                            {rem.dosage}
                            {rem.duration ? ` — for ${rem.duration}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No remedies listed.</p>
                  )}
                </div>
              </div>

              {/* Signature & Corner App Branding Footer */}
              <div className="pt-8 flex items-end justify-between border-t border-slate-200 text-xs">
                <div>
                  <p className="text-[10px] font-semibold text-slate-400">
                    Powered by <span className="text-slate-600 font-bold">HomeoRack Pro</span>
                  </p>
                </div>
                <div className="text-center">
                  <div className="w-44 border-b border-slate-400 mb-1" />
                  <p className="font-bold text-slate-800">{rxHeader.doctorName}</p>
                  {rxHeader.doctorDegree && (
                    <p className="text-[10px] text-slate-500 max-w-[200px] truncate">
                      {rxHeader.doctorDegree}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-2 print:hidden">
                <button
                  onClick={() => setPrintData(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}