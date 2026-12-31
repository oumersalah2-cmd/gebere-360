"use client";
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck, RefreshCw, AlertTriangle, Clock } from 'lucide-react';
import type { AdminDiagnosisReview, DiagnosisReview, DiagnosisReviewDecision } from '@gebere/shared';
import { apiClient } from '@/lib/api-client';
import { useCopy } from '@/lib/use-copy';
import { useDiagnosisSessionScope } from '@/lib/use-session';
import { createDiagnosisRequestTracker, reviewNumber } from '@/lib/diagnosis-flow';

export default function DiagnosisReviewAdminPage() {
  const scope = useDiagnosisSessionScope();
  return <AdminReviewQueue key={scope}/>;
}

function AdminReviewQueue() {
  const copy = useCopy();
  const [queue,setQueue] = useState<DiagnosisReview[]>([]);
  const [selected,setSelected] = useState<AdminDiagnosisReview|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [disease,setDisease] = useState('');
  const [note,setNote] = useState('');
  const [assessment,setAssessment] = useState<'healthy'|'disease_detected'>('disease_detected');
  const [confirmed,setConfirmed] = useState(false);
  const requests = useRef(createDiagnosisRequestTracker());
  useEffect(()=>{
    let active=true;
    const tracker=requests.current;
    apiClient.getPendingDiagnosisReviews().then(rows=>{if(active)setQueue(rows);}).catch(err=>{if(active)setError(err.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;tracker.invalidate();};
  },[]);
  const refresh = async () => {
    requests.current.invalidate();setLoading(true);setSelected(null);setError('');
    try {setQueue(await apiClient.getPendingDiagnosisReviews());}
    catch(err){setQueue([]);setError(err instanceof Error?err.message:'Could not load reviews.');}
    finally{setLoading(false);}
  };
  const open = async (id:string) => {
    const request=requests.current.start();
    setSelected(null);setError('');setMessage('');setDisease('');setNote('');setAssessment('disease_detected');setConfirmed(false);setLoading(true);
    try {const row=await apiClient.getAdminDiagnosisReview(id);if(requests.current.isCurrent(request))setSelected(row);}
    catch(err){if(requests.current.isCurrent(request))setError(err instanceof Error?err.message:'Could not load review.');}
    finally{if(requests.current.isCurrent(request))setLoading(false);}
  };
  const decide = async (action: 'approve'|'request_new_photo') => {
    if (!selected || !note.trim() || saving || (action==='approve'&&(!confirmed||!disease.trim()))) return;
    setSaving(true);setError('');setMessage('');
    const decision:DiagnosisReviewDecision = action==='approve'?{action,confirmed:true,assessmentStatus:assessment,diseaseName:disease.trim(),note:note.trim()}:{action,note:note.trim()};
    try {
      await apiClient.decideDiagnosisReview(selected.id,decision);
      setSelected(null);setQueue(prev=>prev.filter(row=>row.id!==selected.id));setMessage('Review decision saved.');
    } catch(err){setError(err instanceof Error?err.message:'Could not save the decision.');}
    finally{setSaving(false);}
  };
  return <main className="max-w-6xl mx-auto space-y-5 pb-10">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><Link href="/gebere-vision-ai" className="text-sm font-medium text-[#2D6A4F]">Gebere Vision AI</Link><h1 className="text-2xl font-bold text-[#1B4332] mt-1">{copy('Crop diagnosis review queue')}</h1><p className="text-sm text-gray-600">{copy('Review uncertain photo checks before farmers receive an assessment.')}</p></div><button onClick={refresh} disabled={loading||saving} className="rounded-xl bg-[#1B4332] text-white px-4 py-2 text-sm font-semibold flex gap-2 items-center disabled:opacity-50"><RefreshCw size={16}/>{copy('Refresh reviews')}</button></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 text-red-900 p-3 flex gap-2"><AlertTriangle size={18}/>{copy(error)}</p>}
    {message && <p role="status" className="rounded-xl bg-emerald-50 text-emerald-900 p-3">{copy(message)}</p>}
    <div className="grid lg:grid-cols-[1fr_1.6fr] gap-5 items-start">
      <section className="rounded-2xl bg-white border border-[#dbe4da] p-4 space-y-3"><h2 className="font-bold flex items-center gap-2"><Clock size={18}/>{copy('Awaiting human review')} ({queue.length})</h2>
        {!queue.length&&!loading&&!error&&<p className="text-sm text-gray-600">{copy('No pending reviews.')}</p>}
        {queue.map(row=><button type="button" onClick={()=>open(row.id)} key={row.id} disabled={saving} aria-pressed={selected?.id===row.id} className="w-full rounded-xl border border-[#dbe4da] p-3 text-left hover:bg-[#f1f7ef] aria-pressed:bg-[#e7f0df]"><strong className="block">{copy(row.crop)}{row.region?` · ${copy(row.region)}`:''}</strong>
          <span className="block text-sm">{copy('Case number')} <bdi className="font-mono">{reviewNumber(row.id)}</bdi></span>
          <span className="text-xs text-gray-600">{copy(row.reason==='model_uncertain'?'Local model uncertain':row.reason==='inconclusive'?'Photo inconclusive':'Automated analysis unavailable')} · {new Date(row.createdAt).toLocaleDateString()}</span></button>)}
      </section>
      <section className="rounded-2xl bg-white border border-[#dbe4da] p-4 sm:p-6 space-y-4">
        {loading && <p role="status">{copy('Loading review…')}</p>}
        {!selected&&!loading && <p className="text-sm text-gray-600">{copy('Select a pending case to inspect its private photo and notes.')}</p>}
        {selected && <>
          <h2 className="text-lg font-bold text-[#1B4332]">{copy(selected.crop)} · {copy(selected.region||'Ethiopia')}{selected.zone?` · ${copy(selected.zone)}`:''}</h2>
          <p className="text-sm">{copy('Case number')} <bdi className="font-mono">{reviewNumber(selected.id)}</bdi></p>
          {selected.photoUrl ? <Image src={selected.photoUrl} unoptimized width={1280} height={960} alt={String(copy('Crop photo submitted for review'))} className="rounded-2xl w-full max-h-96 object-contain bg-stone-50"/> : <p>{copy('Photo no longer available.')}</p>}
          {selected.observedSymptoms && <div className="rounded-xl bg-stone-50 p-3"><h3 className="font-semibold text-sm">{copy('Farmer notes')}</h3><p className="text-sm whitespace-pre-wrap">{selected.observedSymptoms}</p></div>}
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 flex gap-2"><ShieldCheck className="shrink-0" size={19}/>{copy('Approve only an assessment verified by a qualified agricultural advisor. Request a new photo when the evidence is insufficient.')}</div>
          <form onSubmit={e=>{e.preventDefault();void decide('approve');}} className="space-y-3">
            <label className="block text-sm font-semibold">{copy('Assessment')}<select value={assessment} onChange={e=>{setConfirmed(false);setDisease("");setAssessment(e.target.value as typeof assessment);}} className="block w-full rounded-xl border p-2 mt-1"><option value="disease_detected">{copy('Disease detected')}</option><option value="healthy">{copy('No visible disease signs')}</option></select></label>
            <label className="block text-sm font-semibold">{copy('Confirmed condition')}<input value={disease} onChange={e=>{setConfirmed(false);setDisease(e.target.value);}} maxLength={120} required className="block w-full rounded-xl border p-2 mt-1"/></label>
            <label className="block text-sm font-semibold">{copy('Reviewer notes for the farmer')}<textarea value={note} onChange={e=>{setConfirmed(false);setNote(e.target.value);}} maxLength={1000} required rows={4} className="block w-full rounded-xl border p-2 mt-1"/></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 accent-[#2D6A4F]"/>{copy('I verified this assessment with a qualified agricultural advisor.')}</label>
            <div className="flex flex-wrap gap-2"><button type="submit" disabled={saving||selected.status!=='pending_review'||!selected.photoUrl||!confirmed||!disease.trim()||!note.trim()} className="rounded-xl bg-[#2D6A4F] text-white px-4 py-2 font-semibold disabled:opacity-50">{copy('Approve assessment')}</button><button type="button" disabled={saving||selected.status!=='pending_review'||!note.trim()} onClick={()=>void decide('request_new_photo')} className="rounded-xl border border-[#bfcdbd] px-4 py-2 font-semibold disabled:opacity-50">{copy('Request new photo')}</button></div>
          </form>
        </>}
      </section>
    </div>
  </main>;
}
