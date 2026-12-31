"use client";
import { useEffect, useState } from 'react';
import { Clock, ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react';
import type { DiagnosisReview, PendingDiagnosisReview } from '@gebere/shared';
import { apiClient } from '@/lib/api-client';
import { useCopy } from '@/lib/use-copy';
import { useSession } from '@/lib/use-session';
import { mergeRecentChecks, reviewNumber } from '@/lib/diagnosis-flow';

export function ReviewSummary({review}: {review: DiagnosisReview}) {
  const copy = useCopy();
  const label = review.status === 'pending_review' ? 'Awaiting human review' : review.status === 'approved' ? 'Human-reviewed assessment' : review.status === 'needs_new_photo' ? 'New photo requested' : 'Review expired';
  const tone = review.status === 'approved' ? 'text-emerald-800 bg-emerald-50' : 'text-amber-900 bg-amber-50';
  return <article className="rounded-2xl border border-[#dbe4da] p-4 space-y-2 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2"><strong>{copy(review.crop)}{review.region ? ` · ${copy(review.region)}` : ''}</strong><span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{copy(label)}</span></div>
    <p className="text-sm">{copy("Case number")} <bdi className="font-mono">{reviewNumber(review.id)}</bdi></p>
    {review.status==='pending_review' && <p className="text-sm text-gray-600">{copy('No reliable automated result. An administrator will review the photo. Check back using your review status.')}</p>}
    {review.status==='approved' && <><p className="text-xs font-medium text-gray-600">{copy(review.assessmentStatus==='healthy'?'No visible disease signs':'Possible cause')}</p><p className="text-lg font-bold text-[#1B4332]">{copy(review.diseaseName || 'Human-reviewed assessment')}</p><p className="text-sm text-gray-600">{copy('Reviewed by an authorized administrator. Confirm field conditions with an agricultural agent before treatment.')}</p></>}
    {review.status==='expired' && <p className="text-sm text-gray-600">{copy('This review expired before a decision. Submit a new photo if you still need help.')}</p>}
    {review.reviewerNote && <p className="whitespace-pre-wrap text-sm text-gray-700">{review.reviewerNote}</p>}
    <p className="text-xs text-gray-500">{new Date(review.createdAt).toLocaleDateString()}</p>
  </article>;
}

export function ReviewSubmitted({review}: {review: PendingDiagnosisReview}) {
  const copy = useCopy();
  const [visible,setVisible] = useState(false);
  const [copied,setCopied] = useState(false);
  const [failed,setFailed] = useState(false);
  return <section role="status" className="rounded-3xl border border-[#e9d29c] bg-[#fff9ea] p-5 space-y-3">
    <div className="flex items-center gap-2 text-[#83570c]"><Clock size={20}/><h2 className="text-lg font-bold">{copy('Sent for human review')} · {copy(review.crop)}</h2></div>
    <p className="text-sm">{copy('The AI could not confidently assess this photo. Your case has been saved for an authorized administrator, not returned as a diagnosis.')}</p>
    <p className="text-sm">{copy("Case number")} <bdi className="font-mono">{reviewNumber(review.id)}</bdi></p>
    {review.receipt && <div className="space-y-2">
      <label htmlFor="new-review-receipt" className="text-xs font-semibold">{copy('Private review receipt')}</label>
      <input type={visible ? "text" : "password"} autoComplete="off" id="new-review-receipt" readOnly value={review.receipt} className="w-full rounded-lg border bg-white p-2 text-xs font-mono" onFocus={e=>e.currentTarget.select()}/>
      <button type="button" aria-pressed={visible} className="mr-3 text-sm font-semibold" onClick={() => setVisible(!visible)}>{copy(visible ? "Hide code" : "Show code")}</button>
      <button type="button" className="rounded-xl bg-[#1b4332] px-3 py-2 text-xs font-semibold text-white" onClick={async()=>{try { await navigator.clipboard.writeText(review.receipt!); setCopied(true); setFailed(false); } catch { setCopied(false); setFailed(true); }}}>{copy(copied?'Receipt copied':'Copy receipt')}</button>
      {failed && <p role="alert">{copy("Could not copy. Show the code, then press and hold it to copy.")}</p>}
      <p className="text-xs text-gray-700">{copy('Save this private receipt to check the result after leaving the page. Anyone with the receipt can see the review decision.')}</p>
    </div>}
  </section>;
}

export default function DiagnosisReviews({latest}: {latest: PendingDiagnosisReview | null}) {
  const copy = useCopy();
  const signedIn = useSession();
  const [loaded,setLoaded] = useState(false);
  const [saved,setSaved] = useState<DiagnosisReview[]>([]);
  const [lookup,setLookup] = useState<DiagnosisReview|null>(null);
  const [receipt,setReceipt] = useState<string|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    if(!signedIn) return;
    let active=true;
    apiClient.getMyDiagnosisReviews().then(rows=>{if(active){setSaved(rows);setLoaded(true);}}).catch(err=>{if(active)setError(err.message);});
    return()=>{active=false;};
  },[signedIn]);
  const refresh = async () => {
    setBusy(true);setError('');
    try { setSaved(await apiClient.getMyDiagnosisReviews()); setLoaded(true); }
    catch(err){setError(err instanceof Error ? err.message : 'Could not load reviews.');}
    finally{setBusy(false);}
  };
  const checkReceipt = async (event: React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setLookup(null);
    const code = (receipt ?? latest?.receipt ?? '').trim();
    if (!/^[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/.test(code)) {
      setError('Paste the complete private code.'); setBusy(false); return;
    }
    try {setLookup(await apiClient.getDiagnosisReviewByReceipt(code));}
    catch(err){setError(err instanceof Error ? err.message : 'Review receipt not found.');}
    finally{setBusy(false);}
  };
  const list = latest && signedIn ? mergeRecentChecks(saved.some(row=>row.id===latest.id) ? saved : [latest],saved,50) : saved;
  return <section className="rounded-3xl border border-[#dbe4da] bg-white p-5 sm:p-6 space-y-4" aria-label={String(copy('Review status'))}>
    <div className="flex justify-between items-center gap-3"><h2 className="font-bold flex items-center gap-2"><ShieldCheck size={20} className="text-[#2D6A4F]"/>{copy('Review status')}</h2>{signedIn && <button type="button" disabled={busy} onClick={refresh} className="flex items-center gap-2 text-sm font-semibold text-[#1b4332]"><RefreshCw size={16}/>{copy('Refresh reviews')}</button>}</div>
    {error && <p role="alert" className="flex items-center gap-2 text-red-800 text-sm"><AlertTriangle size={16}/>{copy(error)}</p>}
    {signedIn && (list.length ? <div className="grid gap-3 md:grid-cols-2">{list.map(row=><ReviewSummary key={row.id} review={row}/>)}</div> : loaded && !error && <p className="text-sm text-gray-600">{copy('No review cases yet.')}</p>)}
    <form onSubmit={checkReceipt} className="space-y-2">
      <label htmlFor="review-receipt" className="block text-sm font-medium">{copy('Check a guest review with your private receipt')}</label>
      <div className="flex flex-col sm:flex-row gap-2"><input type="password" id="review-receipt" value={receipt ?? latest?.receipt ?? ''} disabled={busy} onChange={e=>{setReceipt(e.target.value);setLookup(null);setError("");}} required maxLength={100} autoComplete="off" className="min-w-0 flex-1 rounded-xl border border-[#dbe4da] p-2 text-sm" placeholder={String(copy('Paste review receipt'))}/><button type="submit" disabled={busy} className="rounded-xl bg-[#2D6A4F] px-4 py-2 font-semibold text-white text-sm disabled:opacity-50">{copy('Check status')}</button></div>
    </form>
    {lookup && <ReviewSummary review={lookup}/>}
  </section>;
}
