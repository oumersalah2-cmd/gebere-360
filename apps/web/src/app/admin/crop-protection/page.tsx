"use client";
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api-client';
import { useCopy } from '@/lib/use-copy';
import { useDiagnosisSessionScope } from '@/lib/use-session';
import type { CropProtectionListing, CropProtectionProduct } from '@gebere/shared';
const fieldClass='block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm mt-1';
const primary='rounded-xl bg-[#2D6A4F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary='rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold disabled:opacity-50';
type Dealer=CropProtectionListing & {product?:{tradeName:string;registrationNumber:string;isVerified:boolean}};
type FieldProps={name:string;title:string;optional?:boolean;long?:boolean;type?:string;min?:number;max?:number};
function Field({name,title,optional,long,type,min,max}:FieldProps){
  const copy=useCopy();
  return <label className="text-sm font-medium">{copy(title)}{long?<textarea name={name} required={!optional} rows={3} maxLength={1000} className={fieldClass}/>:<input name={name} type={type||'text'} min={min} max={max} required={!optional} maxLength={500} className={fieldClass}/>}</label>;
}
function RegistryForm({busy,submit}:{busy:boolean;submit:(body:unknown)=>Promise<boolean>}){
  const copy=useCopy();
  const [uses,setUses]=useState(1);
  return <form className="space-y-4" onSubmit={async e=>{
    e.preventDefault();
    const form=e.currentTarget,f=new FormData(form),v=(k:string)=>String(f.get(k)||'').trim(),arr=(k:string)=>v(k).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const approvedUses=Array.from({length:uses},(_,i)=>({crop:v('crop'+i),targetProblem:v('problem'+i),applicationMethod:v('method'+i),applicationTiming:v('timing'+i),safetyNotes:v('safety'+i),phiDays:Number(v('phi'+i))}));
    const saved=await submit({confirmed:f.has('confirmed'),tradeName:v('tradeName'),brandName:v('brandName')||undefined,activeIngredient:v('activeIngredient'),category:v('category'),formulation:v('formulation'),registrationNumber:v('registrationNumber'),registrationAuthority:v('registrationAuthority'),sourceOrganization:v('sourceOrganization'),registrySourceRef:v('registrySourceRef'),whoToxicityClass:v('whoToxicityClass'),supportedCrops:arr('supportedCrops'),targetPests:arr('targetPests'),safetyPrecautions:arr('safetyPrecautions'),ppeRequirements:arr('ppeRequirements'),packagingSizes:arr('packagingSizes'),withholdingPeriodDays:Math.max(...approvedUses.map(u=>u.phiDays)),storageInstructions:v('storageInstructions'),disposalInstructions:v('disposalInstructions'),approvedUses});
    if(saved){form.reset();setUses(1);}
  }}>
    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{copy('Enter only information independently checked against the current Ethiopian registration and approved product label. Re-entering an existing registration number replaces its reviewed record and requires supplier listings to be reviewed again.')}</p>
    <div className="grid sm:grid-cols-2 gap-3">
      <Field name="tradeName" title="Trade name"/><Field name="brandName" title="Brand (optional)" optional/>
      <Field name="activeIngredient" title="Active ingredient"/><Field name="formulation" title="Formulation"/>
      <label className="text-sm font-medium">{copy('Product category')}<select name="category" className={fieldClass} required><option value="">{copy('Select category')}</option>{['fungicide','insecticide','herbicide','seed_treatment','biological_control','other'].map(c=><option key={c} value={c}>{copy(c.replaceAll('_',' '))}</option>)}</select></label>
      <label className="text-sm font-medium">{copy('Label toxicity classification')}<select name="whoToxicityClass" className={fieldClass} required><option value="">{copy('Select classification')}</option>{['Class Ia (Extremely Hazardous)','Class Ib (Highly Hazardous)','Class II (Moderately Hazardous)','Class III (Slightly Hazardous)','Class U (Unlikely Acute Hazard)'].map(c=><option key={c}>{c}</option>)}</select></label>
      <Field name="registrationNumber" title="Official registration number"/><Field name="registrationAuthority" title="Registration authority"/>
      <Field name="sourceOrganization" title="Source organization"/><Field name="registrySourceRef" title="Official registry and label reference (document / URL / page)"/>
      <Field name="supportedCrops" title="Approved crops (one per line)" long/><Field name="targetPests" title="Approved target problems (one per line)" long/>
      <Field name="safetyPrecautions" title="Label safety precautions (one per line)" long/><Field name="ppeRequirements" title="Label protective equipment (one per line)" long/>
      <Field name="packagingSizes" title="Packaging sizes (optional, one per line)" long optional/><Field name="storageInstructions" title="Label storage instructions" long/>
      <Field name="disposalInstructions" title="Label disposal instructions" long/>
    </div>
    {Array.from({length:uses},(_,i)=><fieldset key={i} className="border rounded-xl p-4 space-y-3"><legend className="font-semibold px-2">{copy('Documented crop use')} {i+1}</legend><div className="grid sm:grid-cols-2 gap-3">
      <Field name={'crop'+i} title="Crop"/><Field name={'problem'+i} title="Target problem"/><Field name={'method'+i} title="Approved application method" long/><Field name={'timing'+i} title="Approved application timing" long/><Field name={'safety'+i} title="Crop-specific safety notes" long/><Field name={'phi'+i} title="Label pre-harvest interval (days)" type="number" min={0} max={365}/>
    </div></fieldset>)}
    <div className="flex gap-2"><button type="button" disabled={busy||uses>=30} className={secondary} onClick={()=>setUses(n=>n+1)}>{copy('Add documented crop use')}</button>{uses>1&&<button type="button" className={secondary} onClick={()=>setUses(n=>n-1)}>{copy('Remove last use')}</button>}</div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirmed" required className="mt-1"/>{copy('I independently verified the current registration and every entered label detail. I understand the record becomes public and may inform crop protection guidance.')}</label>
    <button disabled={busy} className={primary} type="submit">{copy('Publish reviewed product')}</button>
  </form>;
}
function AdminRecords(){
  const copy=useCopy();
  const [catalog,setCatalog]=useState<CropProtectionProduct[]|null>(null),[dealers,setDealers]=useState<Dealer[]>([]);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const refresh=useCallback(async()=>{setBusy(true);setError('');try{
    const [p,d]=await Promise.all([apiRequest<CropProtectionProduct[]>('/crop-protection/admin/products'),apiRequest<Dealer[]>('/crop-protection/admin/listings')]);
    if(!p.success||!p.data||!d.success||!d.data)throw Error(p.error?.message||d.error?.message||'Admin access required.');setCatalog(p.data);setDealers(d.data);
  }catch(e){setCatalog(null);setDealers([]);setError(e instanceof Error?e.message:'Unable to load review queue.')}finally{setBusy(false)}},[]);
  useEffect(()=>{void Promise.resolve().then(refresh)},[refresh]);
  const submit=async(route:string,method:string,body?:unknown)=>{
    setBusy(true);setError('');setMessage('');
    try{const r=await apiRequest(route,{method,...(body?{body:JSON.stringify(body)}:{})});if(!r.success)throw Error(r.error?.message||'Unable to save.');setMessage('Review saved.');await refresh();return true;}catch(e){setError(e instanceof Error?e.message:'Unable to save.');return false;}finally{setBusy(false)}
  };
  return <main className="max-w-6xl mx-auto pb-10 space-y-5">
    <div className="flex justify-between flex-wrap items-center gap-3"><div><Link href="/crop-protection" className="text-sm text-[#2D6A4F] font-medium">{copy('Crop protection')}</Link><h1 className="text-2xl font-bold text-[#1B4332]">{copy('Crop protection registry and dealer review')}</h1></div><button type="button" className={secondary} disabled={busy} onClick={refresh}>{copy('Refresh reviews')}</button></div>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{copy(error)}</p>}{message&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-green-900">{copy(message)}</p>}
    {catalog&&<>
      <section className="rounded-2xl border bg-white p-5 space-y-3"><h2 className="font-bold text-lg">{copy('Product registry')} ({catalog.filter(p=>p.isVerified&&p.registryReviewedAt).length})</h2>
        <details><summary className="cursor-pointer font-semibold text-[#2D6A4F]">{copy('Add or re-review a registered product')}</summary><div className="mt-4"><RegistryForm busy={busy} submit={body=>submit('/crop-protection/admin/products','POST',body)}/></div></details>
        <div className="divide-y">{catalog.map(p=><article key={p.id} className="py-3 flex flex-wrap justify-between gap-3 items-start"><div className="min-w-0"><strong>{p.tradeName}</strong><p className="text-xs text-gray-600 break-words">{p.registrationNumber} · {copy(p.isVerified&&p.registryReviewedAt?'Reviewed':'Not published')}</p>{p.registrySourceRef&&<p className="text-xs break-words">{p.registrySourceRef}</p>}</div>
          {p.isVerified&&p.registryReviewedAt&&<button disabled={busy} className={secondary} type="button" onClick={()=>{if(confirm(String(copy('Withdraw this product and hide its supplier listings?'))))void submit('/crop-protection/admin/products/'+encodeURIComponent(p.id),'DELETE');}}>{copy('Withdraw product')}</button>}</article>)}</div>
      </section>
      <section className="rounded-2xl border bg-white p-5 space-y-4"><h2 className="font-bold text-lg">{copy('Dealer listing reviews')}</h2>
        {!dealers.length&&<p className="text-sm text-gray-600">{copy('No supplier listings to review.')}</p>}
        {dealers.map(l=><article key={l.id+':'+l.updatedAt} className="border rounded-xl p-4 space-y-2"><strong>{l.supplierName} · {l.product?.tradeName||l.productId}</strong><p className="text-sm">{l.storeName} · {l.region}, {l.zone}, {l.woreda} · {l.contactPhone}</p><p className="text-sm">{copy('License number')}: {l.licenseNumber||copy('Missing')} · {copy(l.dealerReviewStatus||'pending')} · {copy(l.status)}</p>
          {l.dealerReviewNote&&<p className="text-sm">{l.dealerReviewNote}</p>}
          <form className="space-y-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void submit('/crop-protection/admin/listings/'+encodeURIComponent(l.id),'PATCH',{approved:f.get('decision')==='approve',confirmed:f.has('confirmed'),evidenceRef:f.get('evidence'),note:f.get('note'),expectedUpdatedAt:l.updatedAt});}}>
            <label className="block text-sm">{copy('Decision')}<select name="decision" className={fieldClass} defaultValue="reject"><option value="reject">{copy('Reject or withdraw approval')}</option><option value="approve" disabled={!l.licenseNumber||l.status==='inactive'||!l.product?.isVerified}>{copy('Approve independently verified dealer')}</option></select></label>
            <Field name="evidence" title="Authority verification reference"/><Field name="note" title="Decision notes for supplier" long/>
            <label className="flex gap-2 items-start text-sm"><input type="checkbox" name="confirmed"/>{copy('I independently checked the dealer credentials and current license with the issuing authority. Approval is not based only on a submitted license number.')}</label>
            <button disabled={busy} className={primary}>{copy('Save dealer decision')}</button>
          </form></article>)}
      </section>
    </>}
  </main>;
}
export default function CropProtectionAdmin(){const scope=useDiagnosisSessionScope();return <AdminRecords key={scope}/>;}
