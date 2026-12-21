"use client";
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiClient, getAuthToken } from '@/lib/api-client';
import { useCopy } from '@/lib/use-copy';
import { useDiagnosisSessionScope } from '@/lib/use-session';
import type { CropProtectionListing, CropProtectionInquiryRecord } from '@gebere/shared';

function AccountRecords({version}:{version:number}){
  const copy=useCopy();
  const [listings,setListings]=useState<CropProtectionListing[]>([]);
  const [inquiries,setInquiries]=useState<CropProtectionInquiryRecord[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [owner,setOwner]=useState('');
  const load=useCallback(async()=>{
    setBusy(true);setError('');const token=getAuthToken();
    try{const [ls,is,profile]=await Promise.all([apiClient.getCropProtectionListings({myOnly:true}),apiClient.getCropProtectionInquiries(),apiClient.getProfile()]);
      if(token!==getAuthToken())return;
      setListings(ls);setInquiries(is);setOwner(profile?.id||'');
    }catch(e){if(token===getAuthToken())setError(e instanceof Error?e.message:'Could not load private records.');}finally{setBusy(false);}
  },[]);
  useEffect(()=>{void Promise.resolve().then(load)},[load,version]);
  const action=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');try{await fn();await load()}catch(e){setError(e instanceof Error?e.message:'Could not save change.');setBusy(false)}};
  return <section className="rounded-2xl bg-white p-5 border border-[#E5DFD3] space-y-4">
    <div className="flex justify-between items-center gap-3"><h2 className="font-bold">{copy('My crop protection records')}</h2><button type="button" disabled={busy} onClick={load} className="flex items-center gap-1 text-sm font-semibold text-[#2D6A4F]"><RefreshCw size={15}/>{copy('Refresh')}</button></div>
    {error&&<p role="alert" className="text-red-800 text-sm">{copy(error)}</p>}
    <details><summary className="cursor-pointer font-semibold text-sm">{copy('My supplier listings')} ({listings.length})</summary>
      {!listings.length&&<p className="text-sm text-gray-600 mt-2">{copy('No supplier listings yet.')}</p>}
      {listings.map(l=><article key={l.id} className="border-t mt-3 pt-3 space-y-2 text-sm">
        <p className="font-semibold">{l.supplierName} · {l.packageSize} · {l.priceAmount} ETB</p>
        <p>{copy(l.status==='inactive'?'Withdrawn':l.dealerReviewStatus==='approved'?'Approved':l.dealerReviewStatus==='rejected'?'Rejected':'Awaiting dealer review')}</p>
        {l.dealerReviewNote&&<p className="text-gray-600 break-words">{l.dealerReviewNote}</p>}
        {l.status!=='inactive'&&<><form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();const license=String(new FormData(e.currentTarget).get('license')).trim();void action(async()=>{const r=await apiClient.updateCropProtectionListing(l.id,{licenseNumber:license});if(!r.success)throw Error(r.error);});}}>
          <label className="text-xs font-semibold">{copy('License number')}<input className="block p-2 border rounded-lg" name="license" required minLength={2} maxLength={80} defaultValue={l.licenseNumber||''}/></label>
          <button disabled={busy} className="border rounded-lg px-3 py-2">{copy('Update license')}</button>
        </form><button disabled={busy} type="button" onClick={()=>{if(confirm(String(copy('Withdraw this listing? Existing inquiries will remain available.'))))void action(async()=>{const r=await apiClient.deleteCropProtectionListing(l.id);if(!r.success)throw Error(r.error);});}} className="text-red-800 underline">{copy('Withdraw listing')}</button></>}
      </article>)}
    </details>
    <details open={inquiries.length>0?true:undefined}><summary className="cursor-pointer font-semibold text-sm">{copy('Sent and received crop protection inquiries')} ({inquiries.length})</summary>
      {!inquiries.length&&<p className="text-sm text-gray-600 mt-2">{copy('No saved inquiries yet.')}</p>}
      {inquiries.map(i=><article key={i.id} className="border-t mt-3 pt-3 text-sm space-y-1">
        <strong>{i.listing?.supplierName||copy('Supplier')} · {copy(i.status)}</strong>
        <p>{copy(i.senderId===owner?'Sent inquiry':'Received inquiry')} · {i.senderName}</p><p>{i.senderPhone}{i.senderEmail?' · '+i.senderEmail:''}</p>
        <p className="whitespace-pre-wrap break-words">{i.message}</p>
        {i.listing?.supplierId===owner&&i.senderId!==owner&&<div className="flex gap-2"><button type="button" disabled={busy||i.status!=='pending'} onClick={()=>void action(()=>apiClient.updateCropProtectionInquiry(i.id,'read'))} className="rounded-lg border px-3 py-1.5">{copy('Mark read')}</button><button type="button" disabled={busy||i.status==='responded'} onClick={()=>void action(()=>apiClient.updateCropProtectionInquiry(i.id,'responded'))} className="rounded-lg border px-3 py-1.5">{copy('Mark responded')}</button></div>}
      </article>)}
    </details>
  </section>;
}
export default function CropProtectionAccount({version}:{version:number}){
  const scope=useDiagnosisSessionScope();
  return scope==='guest'?null:<AccountRecords key={scope} version={version}/>;
}
