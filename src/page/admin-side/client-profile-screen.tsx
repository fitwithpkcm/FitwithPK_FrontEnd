import "../routine.css";
import "./client-profile.css";
import { clientMeasurements } from "../../lib/clientMeasurements";
import { ACCESS_STATUS } from "../../common/Constant";
import {ArrowLeft} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, FileText, Eye, Plus, Save, X, CheckCircle, AlertTriangle, Upload, Trash2, Bell, BellOff } from "lucide-react";
import { getLoggedUserDetails } from "../../services/ProfileService";
import { setCoachingPlan, setClientNotificationPreference, uploadMedicalDocument, getMedicalDocuments, deleteMedicalDocument } from "../../services/AdminServices";
import toast from "react-hot-toast";
import { IUser } from "../../interface/models/User";
import { IMedicalDocument, MedicalDocumentType } from "../../interface/IMedicalDocument";
import { setBaseUrl } from "../../services/HttpService";
import { BASE_URL } from "../../common/Constant";
import { parseDob, ageFromDob } from "../../lib/utils";
import moment from "moment";
import { RENDER_URL } from "@/common/Urls";
import { useNavigate, useLocation } from "react-router-dom";

import { Switch } from "../../components/ui/switch";

export default function ClientProfileScreen() {

  const navigate = useNavigate();
  const location = useLocation();
  const selectedUserID = location.state?.selectedUserID;

  const [showPlanForm, setShowPlanForm] = useState(Boolean(location.state?.managePlan));
  const [planForm, setPlanForm] = useState({ PlanName: '', Price: '', StartDate: '', EndDate: '' });
  const queryClient = useQueryClient();

  // Medical documents / blood reports
  const [showMedicalUpload, setShowMedicalUpload] = useState(false);
  const [medicalFiles, setMedicalFiles] = useState<File[]>([]);
  const [medicalDocType, setMedicalDocType] = useState<MedicalDocumentType>('Blood Report');
  const [medicalNotes, setMedicalNotes] = useState('');
  const medicalFileInputRef = useRef<HTMLInputElement>(null);


  /**
  * author : basil1112
  * set up base url
   */
  useEffect(() => {
    setBaseUrl(BASE_URL);
  }, []);


  const { data: profileData,isLoading:loadingProfile,refetch:retryProfile } = useQuery<Partial<IUser> | undefined>({
    enabled:!!selectedUserID,
    queryKey: [`subscription_date_${selectedUserID}`],
    queryFn: async () => {
      const res = await getLoggedUserDetails({ IdUser: selectedUserID });
      return res.data.data[0]; // assuming this is an array
    },
  });


  const { mutate: savePlan, isPending: savingPlan } = useMutation({
    mutationFn: (data: Parameters<typeof setCoachingPlan>[0]) => setCoachingPlan(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`subscription_date_${selectedUserID}`] });
      queryClient.invalidateQueries({ queryKey: ["coach-userlist"] });
      queryClient.invalidateQueries({queryKey:["coach-actions"]});
      queryClient.invalidateQueries({queryKey:["coach-userlist-dashboard"]});
      setShowPlanForm(false);
      setPlanForm({ PlanName: '', Price: '', StartDate: '', EndDate: '' });
      toast.success('Coaching plan saved!');
    },
    onError: () => toast.error('Failed to save plan'),
  });

  const notificationsEnabled = profileData?.PushNotificationsEnabled !== 'N';

  const { mutate: saveNotificationPreference, isPending: savingNotificationPreference } = useMutation({
    mutationFn: (Enabled: boolean) => setClientNotificationPreference({ IdUser: selectedUserID, Enabled }),
    onSuccess: (_res, Enabled) => {
      queryClient.setQueryData<Partial<IUser> | undefined>([`subscription_date_${selectedUserID}`], (old) =>
        old ? { ...old, PushNotificationsEnabled: Enabled ? 'Y' : 'N' } : old
      );
      toast.success(Enabled ? 'Notifications enabled for this client' : 'Notifications disabled for this client');
    },
    onError: () => toast.error('Failed to update notification preference'),
  });

  const { data: medicalDocuments = [], isLoading: medicalDocsLoading,isError:docsError,refetch:retryDocs } = useQuery<IMedicalDocument[]>({
    queryKey: [`medical_documents_${selectedUserID}`],
    enabled: !!selectedUserID,
    queryFn: async () => {
      const res = await getMedicalDocuments({ IdUser: selectedUserID });
      return res.data?.data ?? [];
    },
  });

  const resetMedicalForm = () => {
    setMedicalFiles([]);
    setMedicalDocType('Blood Report');
    setMedicalNotes('');
    setShowMedicalUpload(false);
  };

  const { mutate: uploadMedical, isPending: uploadingMedical } = useMutation({
    mutationFn: (formData: FormData) => uploadMedicalDocument(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`medical_documents_${selectedUserID}`] });
      resetMedicalForm();
      toast.success('Document(s) uploaded successfully!');
    },
    onError: () => toast.error('Failed to upload document'),
  });

  const { mutate: deleteMedical } = useMutation({
    mutationFn: (params: { IdDocument: number }) => deleteMedicalDocument(params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`medical_documents_${selectedUserID}`] });
      toast.success('Document deleted');
    },
    onError: () => toast.error('Failed to delete document'),
  });

  const handleMedicalFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setMedicalFiles(Array.from(files));
  };

  const handleUploadMedical = () => {
    if (medicalFiles.length === 0) {
      toast.error('Please choose at least one file');
      return;
    }
    const formData = new FormData();
    formData.append('IdUser', String(selectedUserID));
    formData.append('DocumentType', medicalDocType);
    if (medicalNotes.trim()) formData.append('Notes', medicalNotes.trim());
    medicalFiles.forEach(file => formData.append('MedicalDoc', file));
    uploadMedical(formData);
  };

  const handleDeleteMedical = (doc: IMedicalDocument) => {
    if (!doc.IdDocument) return;
    if (!window.confirm(`Delete "${doc.OriginalName || doc.FileName}"? This cannot be undone.`)) return;
    deleteMedical({ IdDocument: doc.IdDocument });
  };


  const showHistoryPage = () => {

    navigate(RENDER_URL.ADMIN_PAYMENT_HISTORY, {
      state: {
        selectedUserID: selectedUserID
      }
    });

  }


  const renderPaymentDetail = () => {
    const endDate = profileData?.EndDate ? moment(profileData.EndDate) : null;
    const daysLeft = endDate ? endDate.diff(moment().startOf('day'), 'days') : null;
    const isActive = daysLeft !== null && daysLeft >= 0;
    const isExpiringSoon = daysLeft !== null && daysLeft <= 10 && daysLeft >= 0;

    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-800">Coaching Plan</h3>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setPlanForm({
                  PlanName: profileData?.PlanName || '',
                  Price: profileData?.Price ? String(profileData.Price) : '',
                  StartDate: profileData?.StartDate ? moment(profileData.StartDate).format('YYYY-MM-DD') : '',
                  EndDate: profileData?.EndDate ? moment(profileData.EndDate).format('YYYY-MM-DD') : '',
                });
                setShowPlanForm(true);
              }}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus size={13} />
              {profileData?.PlanName ? 'New Period' : 'Add Plan'}
            </button>
            <button
              onClick={showHistoryPage}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              <Eye size={13} />
              History
            </button>
          </div>
        </div>

        {/* Add / Edit form */}
        {showPlanForm && (
          <div className="px-4 py-4 bg-blue-50 border-b border-blue-100">
            <p className="text-sm font-medium text-blue-800 mb-3">New Coaching Period</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-600 mb-1">Plan Name</label>
                <input
                  type="text"
                  placeholder="e.g. 3-Month Transformation"
                  value={planForm.PlanName}
                  onChange={e => setPlanForm(f => ({ ...f, PlanName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Amount (€)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={planForm.Price}
                  onChange={e => setPlanForm(f => ({ ...f, Price: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={planForm.StartDate}
                    onChange={e => setPlanForm(f => ({ ...f, StartDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">End Date</label>
                  <input
                    type="date"
                    value={planForm.EndDate}
                    onChange={e => setPlanForm(f => ({ ...f, EndDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => {
                    if (!planForm.PlanName || !planForm.StartDate || !planForm.EndDate) {
                      toast.error('Fill in all fields');
                      return;
                    }
                    savePlan({
                      IdUser: selectedUserID,
                      PlanName: planForm.PlanName,
                      Price: parseFloat(planForm.Price) || 0,
                      StartDate: planForm.StartDate,
                      EndDate: planForm.EndDate,
                      PaidAmount: parseFloat(planForm.Price) || 0,
                    });
                  }}
                  disabled={savingPlan}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save size={14} />
                  {savingPlan ? 'Saving…' : 'Save Plan'}
                </button>
                <button
                  onClick={() => setShowPlanForm(false)}
                  className="px-3 py-2 bg-white border border-gray-300 text-gray-600 text-sm rounded-lg hover:bg-gray-50"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Current plan display */}
        <div className="px-4 py-4">
          {profileData?.PlanName ? (
            <div className="space-y-3">
              {/* Status banner */}
              {isExpiringSoon ? (
                <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                  <AlertTriangle size={15} />
                  Expires in {daysLeft} day{daysLeft === 1 ? '' : 's'} — renew soon
                </div>
              ) : !isActive ? (
                <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <X size={15} />
                  Plan expired — add a new period
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 p-3 rounded-lg col-span-2">
                  <div className="text-xs text-gray-500 mb-0.5">Plan</div>
                  <div className="font-semibold text-gray-900">{profileData.PlanName}</div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-xs text-gray-500 mb-0.5">Amount</div>
                  <div className="font-semibold text-gray-900">€{profileData.Price ?? 0}</div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-xs text-gray-500 mb-0.5">Status</div>
                  <div className={`flex items-center gap-1 text-sm font-medium ${isActive ? 'text-green-600' : 'text-red-500'}`}>
                    {isActive ? <CheckCircle size={13} /> : <X size={13} />}
                    {isActive ? 'Active' : 'Expired'}
                  </div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-xs text-gray-500 mb-0.5">Start</div>
                  <div className="font-medium text-sm">{profileData.StartDate ? moment(profileData.StartDate).format('DD MMM YYYY') : '—'}</div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-xs text-gray-500 mb-0.5">End</div>
                  <div className={`font-medium text-sm ${isExpiringSoon ? 'text-amber-600' : ''}`}>
                    {endDate ? endDate.format('DD MMM YYYY') : '—'}
                  </div>
                </div>
                {isActive && daysLeft !== null && (
                  <div className="bg-blue-50 p-3 rounded-lg col-span-2">
                    <div className="text-xs text-blue-600 mb-0.5">Days Remaining</div>
                    <div className="font-bold text-blue-700 text-lg">{daysLeft} days</div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-gray-400">
              <Calendar size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No coaching plan set</p>
              <p className="text-xs mt-1">Click "Add Plan" to set up a coaching period</p>
            </div>
          )}
        </div>
      </div>
    );
  };



  const renderMedical = () => (<div>
      {/* Medical Documents & Blood Reports */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Medical Documents & Blood Reports</h3>
          <div className="flex items-center gap-2">
            <div className={`px-3 py-1 rounded-full text-xs font-medium ${profileData?.OnBoardUserAttributes?.recentBloodTest
              ? 'bg-green-100 text-green-700'
              : 'bg-orange-100 text-orange-700'
              }`}>
              {profileData?.OnBoardUserAttributes?.recentBloodTest ? 'Recent Test Available' : 'No Recent Test'}
            </div>
            <button
              onClick={() => (showMedicalUpload ? resetMedicalForm() : setShowMedicalUpload(true))}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              {showMedicalUpload ? <X size={13} /> : <Plus size={13} />}
              {showMedicalUpload ? 'Cancel' : 'Upload'}
            </button>
          </div>
        </div>

        {/* Upload form */}
        {showMedicalUpload && (
          <div className="bg-white rounded-lg p-4 mb-4 border border-blue-200 space-y-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Document Type</label>
              <select
                value={medicalDocType}
                onChange={e => setMedicalDocType(e.target.value as MedicalDocumentType)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Blood Report">Blood Report</option>
                <option value="Medical Document">Medical Document</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-gray-600 mb-1">Files</label>
              <input
                type="file"
                ref={medicalFileInputRef}
                className="hidden"
                accept="image/*,.pdf"
                multiple
                onChange={handleMedicalFileSelect}
              />
              <button
                type="button"
                onClick={() => medicalFileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-blue-400 hover:text-blue-600"
              >
                <Upload size={14} />
                {medicalFiles.length > 0 ? `${medicalFiles.length} file(s) selected` : 'Choose files (image or PDF)'}
              </button>
              {medicalFiles.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {medicalFiles.map((file, i) => (
                    <li key={i} className="text-xs text-gray-500 truncate">{file.name}</li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs text-gray-600 mb-1">Notes (optional)</label>
              <textarea
                value={medicalNotes}
                onChange={e => setMedicalNotes(e.target.value)}
                rows={2}
                placeholder="e.g. Vitamin D deficiency flagged, follow up in 3 months"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <button
              onClick={handleUploadMedical}
              disabled={uploadingMedical || medicalFiles.length === 0}
              className="w-full flex items-center justify-center gap-1.5 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              <Save size={14} />
              {uploadingMedical ? 'Uploading…' : 'Save Document(s)'}
            </button>
          </div>
        )}

        {docsError&&<button onClick={()=>retryDocs()}>Documents unavailable. Retry</button>}
        {medicalDocsLoading ? (
          <div className="text-center py-6 text-gray-400 text-sm">Loading…</div>
        ) : medicalDocuments.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <div>No medical documents uploaded yet</div>
          </div>
        ) : (
          <div className="space-y-2">
            {medicalDocuments.map(doc => (
              <div key={doc.IdDocument} className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-100">
                <a
                  href={`${BASE_URL}/uploads/medical/${doc.FileName}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <FileText className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{doc.OriginalName || doc.FileName}</p>
                    <p className="text-xs text-gray-400">
                      {doc.DocumentType} · {doc.UploadedAt ? moment(doc.UploadedAt).format('DD MMM YYYY') : ''}
                    </p>
                    {doc.Notes && <p className="text-xs text-gray-500 mt-0.5">{doc.Notes}</p>}
                  </div>
                </a>
                <button
                  onClick={() => handleDeleteMedical(doc)}
                  className="p-1.5 text-gray-400 hover:text-red-600 transition-colors flex-shrink-0"
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );


  const scroll = useRef<HTMLElement>(null);
  const restored = useRef(false);
  const jump = (id:string) => document.getElementById(id)?.scrollIntoView({block:"start"});
  useEffect(()=>{
    if (!profileData || !scroll.current || restored.current) return;
    restored.current = true;
    const top = window.history.state?.profileTop;
    if (top != null) scroll.current.scrollTop = top;
    else if (location.state?.managePlan) jump("plan");
  },[profileData,location.state]);

  const go = (url:string) => {
    window.history.replaceState({...window.history.state,profileTop:scroll.current?.scrollTop},"");
    navigate(url,{state:{selectedUserID,clientOrigin:"client profile"}});
  };
  const p = clientMeasurements(profileData ?? {});
  const birth = p.dob || profileData?.DateOfBirth;
  const dob = parseDob(birth);
  const name = [profileData?.FirstName,profileData?.LastName].filter(Boolean).join(" ");
  const status = profileData?.ActiveStatus ?? location.state?.clientStatus;
  const active = status == null || status === ACCESS_STATUS.ACTIVE.NUMBER;
  const unit = (value?:number, suffix="cm") => value && value>0 ? value+" "+suffix : undefined;

  return <div className="rt-page rt-client">
    <header className="rt-head"><div className="rt-wrap">
      <div className="rt-row">
        <button aria-label="Back" onClick={()=>selectedUserID?navigate(-1):navigate(RENDER_URL.ADMIN_CLIENT_MANAGEMENT)}><ArrowLeft size={20}/></button>
        <h1>{name||"Client profile"}</h1>
      </div>
      {profileData && <nav aria-label="Jump to profile section" className="rt-switch">
        {["Overview","Intake","Medical","Plan"].map(label=>
          <button key={label} onClick={()=>jump(label.toLowerCase())}>{label}</button>)}
      </nav>}
    </div></header>
    <main ref={scroll}><div className="rt-wrap rt-stack">
      {!selectedUserID?<button className="rt-card" onClick={()=>navigate(RENDER_URL.ADMIN_CLIENT_MANAGEMENT)}>Choose a client</button>:
        loadingProfile?<p>Loading profile…</p>:!profileData?<button onClick={()=>retryProfile()}>Unable to load profile. Retry</button>:<>

      <section id="overview" className="rt-banner">
        <small>{profileData.PlanName || "No plan assigned"}{profileData.EndDate && " · Ends "+moment(profileData.EndDate).format("D MMM YYYY")}</small>
        <h2>{p.fitnessGoals || "Goal not recorded"}</h2>
        <p>{[profileData.EmailID,profileData.Mobile].filter(Boolean).join(" · ")}</p>
        {active ? <div className="rt-shortcuts">
          <button onClick={()=>go(RENDER_URL.ADMIN_UPDATES)}>Check-ins</button>
          <button onClick={()=>go(RENDER_URL.ADMIN_MEAL_PLAN)}>Meals</button>
          <button onClick={()=>go(RENDER_URL.ADMIN_WORKOUT_PLAN)}>Workouts</button>
          <button onClick={()=>go(RENDER_URL.ADMIN_SUPPLEMENTS)}>Supplements</button>
        </div> : <p>Coaching tools are available when the account is active.</p>}
      </section>
      <section className="coach-facts">
        <Facts title="Client details" items={[
          ["Age",ageFromDob(birth) ?? p.age],["Gender",p.gender],
          ["Date of birth",dob && moment(dob).format("D MMM YYYY")],["Profession",p.profession || profileData.Profession],
          ["Location",p.location],["Address",profileData.Address]
        ]}/>
        <Facts title="Measurements" action={<button onClick={()=>go(RENDER_URL.ADMIN_CLIENT_HEALTH)}>Health overview →</button>} items={[
          ["Profile weight",unit(p.weight,"kg")],["Target",unit(profileData.MainBodyAttributes?.target_weight,"kg")],
          ["Height",unit(p.height)],["Waist",unit(p.waist)],["Hip",unit(p.hip)],["Chest",unit(p.chest)],
          ["Neck",unit(p.neck)],["Biceps",unit(p.biceps)],["Quadriceps",unit(p.quadriceps)]
        ]}/>
      </section>
      <section id="intake" className="coach-facts">
        <Facts title="Goals & motivation" items={[
          ["Motivation",p.motivation],["Biggest challenge",p.biggestChallenge],["Challenging habits",p.challengingHabits],
          ["Past coaching",p.pastCoachExperience],["Past diets",p.pastDietExperience]
        ]}/>
        <Facts title="Training & lifestyle" items={[
          ["Activity",p.activityLevel],["Current exercise",p.currentExercise],["Preference",p.workoutPreference],
          ["Availability",p.workoutAvailability],["Sleep (hours)",p.sleepHours],["Stress",p.stressLevel],["Smoking / drinking",p.smokingDrinking]
        ]}/>
        <Facts title="Nutrition preferences" items={[
          ["Diet",p.dietType],["Restrictions",p.dietaryRestrictions],["Dislikes",p.dislikedFoods],
          ["Skipped meals",p.skipMeals],["Open to supplements",p.supplementWillingness]
        ]}/>
        <Facts title="Typical meals" items={[
          ["Early morning",p.morningMeal],["Breakfast",p.breakfast],["Lunch",p.lunch],["Evening snack",p.eveningSnack],["Dinner",p.dinner]
        ]}/>
      </section>
      <section id="medical" className="coach-facts">
        <Facts title="Medical history" items={[["Conditions",p.medicalConditions],["Medications",p.medications]]}/>
      </section>
      {renderMedical()}
      <h2 id="plan">Coaching plan</h2>
      {renderPaymentDetail()}
      {/* Notification Preference */}
      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
              notificationsEnabled ? "bg-blue-50" : "bg-gray-100"
            }`}>
              {notificationsEnabled
                ? <Bell className="w-4 h-4 text-blue-600" />
                : <BellOff className="w-4 h-4 text-gray-400" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Notifications</h3>
              <p className="text-xs text-gray-500">
                {notificationsEnabled ? "This client can receive push notifications" : "This client won't receive any notifications"}
              </p>
            </div>
          </div>
          <Switch aria-label="Push notifications"
            checked={notificationsEnabled}
            disabled={savingNotificationPreference}
            onCheckedChange={(checked) => saveNotificationPreference(checked)}
          />
        </div>
      </div>


      </>}
    </div></main>
  </div>;
}

function Facts({title,items,action}:{title:string;items:[string,React.ReactNode][];action?:React.ReactNode}) {
  return <article className="rt-card">
    <header><h2>{title}</h2>{action}</header>
    <dl>{items.map(([label,value])=><div key={label}>
      <dt>{label}</dt><dd>{value == null || value === "" ? "—" : value}</dd>
    </div>)}</dl>
  </article>;
}
