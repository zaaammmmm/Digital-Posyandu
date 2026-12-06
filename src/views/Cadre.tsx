'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TLink } from '../context/Transition.tsx'
import { useAuth } from '../context/Auth.tsx'
import { useToast } from '../components/Toast.tsx'
import GrowthChart from '../components/GrowthChart.tsx'
import GuardianLink from './GuardianLink.tsx'
import { apiFetch } from '../lib/api.ts'
import { Avatar, Badge, Counter, Icon, type IconName } from '../components/ui.tsx'
import { useApiData, useApiMutation } from '../lib/data/use-api-data.ts'
import { ageMonths, childName, dateLabel, fmt, registration, sexLabel } from '../lib/data/format.ts'
import { saveOfflineDraft, getOfflineDraft, removeOfflineDraft } from '../lib/offline/draft-storage.ts'

const spring = { type: 'spring' as const, stiffness: 260, damping: 20 }
const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const toneOf = (id: unknown) => String(id || '1').split('').reduce((n,c)=>n+c.charCodeAt(0),0)%3
const dateNow = () => new Date().toISOString().slice(0,10)
const visitDate = (v: Record<string, any> | undefined): string => v?.visitDate || v?.createdAt?.slice?.(0,10) || ''
const statusKey = (s: unknown) => s==='verified'?'verified':s==='pending_verification'?'pending':s==='needs_correction'?'fix':s==='draft'?'draft':s==='cancelled'?'unrecorded':'none'
const measurement = (v: Record<string, any> | undefined): Record<string, any> => v?.measurement || {}

function LoadState({loading = false, error = '', empty='Belum ada data.'}: { loading?: boolean; error?: string; empty?: string }) {
  if(loading)return <p className="muted" role="status">Memuat data dari Posyandu…</p>
  if(error)return <div className="notice notice-fix"><Icon n="info" size={18}/><p>{error}</p></div>
  return <div className="empty-state"><Icon n="info" size={18}/><span>{empty}</span></div>
}

function useCadreData() {
  const children = useApiData('/children')
  const visits = useApiData('/visits')

  const notifications = useApiData('/notifications', {
    transform: d => {
      if (Array.isArray(d)) return d
      if (Array.isArray(d?.notifications)) return d.notifications
      if (Array.isArray(d?.items)) return d.items
      if (Array.isArray(d?.data)) return d.data
      return []
    }
  })

  return { children, visits, notifications }
}

export function CadreHome() {
  const {user}=useAuth()
  const {children,visits,notifications}=useCadreData()
  const notificationList = Array.isArray(notifications.data)
    ? notifications.data
    : []
  const today=dateNow()
  const pending=visits.data.filter(v=>v.verificationStatus==='pending_verification')
  const todayVisits=visits.data.filter(v=>visitDate(v)===today)
  const measuredIds=new Set(visits.data.filter(v=>visitDate(v).slice(0,7)===today.slice(0,7)).map(v=>v.childId))
  const stats: Array<[IconName, string, number]> = [['baby','Anak terdaftar',children.data.length],['plus','Kunjungan hari ini',todayVisits.length],['clock','Menunggu verifikasi',pending.length],['info','Belum diukur bulan ini',Math.max(0,children.data.length-measuredIds.size)]]
  return <div className="page"><motion.div className="greet" {...stagger(0)}><div><small>Selamat datang</small><h1>{user?.person||'Petugas Posyandu'}</h1></div><span className="date-chip"><Icon n="calendar" size={15}/> {dateLabel(today)}</span></motion.div>
    <motion.section className="day-card" {...stagger(1)}><span className="hc-c c1"/><span className="hc-c c2"/><div><small>Posyandu aktif</small><h2>Dashboard operasional</h2><p><Icon n="pin" size={14}/> Data dari tenant Posyandu akun Anda</p></div><div className="day-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" className="ring-bg w"/><motion.circle cx="50" cy="50" r="42" className="ring-fg w" strokeDasharray="263.9" initial={{strokeDashoffset:263.9}} animate={{strokeDashoffset:263.9*(1-(children.data.length?todayVisits.length/children.data.length:0))}}/></svg><strong>{todayVisits.length}<small>/{children.data.length}</small></strong></div></motion.section>
    <div className="stats">{stats.map(([ic,label,value],i)=><motion.div key={label} className="stat" whileHover={{y:-5}} {...stagger(i+2)}><span className="m-ic"><Icon n={ic} size={20}/></span><strong><Counter to={value}/></strong><small>{label}</small></motion.div>)}</div>
    <div className="two"><motion.section className="card" {...stagger(6)}><div className="card-h"><h3>Antrean verifikasi</h3><TLink to="/kader/verifikasi" soft className="link-more">Semua <Icon n="arrow" size={15}/></TLink></div><ul className="rows">{pending.slice(0,5).map((v,i)=>{const c=children.data.find(x=>x.id===v.childId);return <motion.li key={v.id} initial={{opacity:0,x:-20}} animate={{opacity:1,x:0}} transition={{delay:.2+i*.06}}><Avatar name={childName(c)} size={38} tone={i}/><div><strong>{childName(c)||'Anak'}</strong><small>{dateLabel(visitDate(v))}</small></div>{(measurement(v).qualityFlags||[]).length>0&&<span className="flag-dot"><Icon n="flag" size={14}/></span>}</motion.li>})}</ul>{!pending.length&&<LoadState loading={visits.loading} error={visits.error} empty="Tidak ada kunjungan menunggu verifikasi."/>}</motion.section>
    <motion.section className="card" {...stagger(7)}>
      <div className="card-h"><h3>Aktivitas terbaru</h3>{notificationList.length>0&&<span className="tag">{notificationList.length} info</span>}</div>
      {notificationList.length>0 ? (
        <ul className="feed">
          {notificationList.slice(0, 6).map((n, i) => (
            <li key={n.id || i}>
              <span><Icon n="bell" size={16}/></span>
              <p>
                <strong>{n.title || n.message || 'Pemberitahuan Posyandu'}</strong>
                {n.title && n.message && <><br/><span className="muted">{n.message}</span></>}
              </p>
              <small>{n.createdAt ? dateLabel(n.createdAt.slice(0, 10)) : 'Sistem'}</small>
            </li>
          ))}
        </ul>
      ) : (
        <LoadState loading={notifications.loading} error={notifications.error} empty="Belum ada pemberitahuan operasional."/>
      )}
    </motion.section></div>
  </div>
}

export function CadreKids() {
  const toast=useToast()
  const {role}=useAuth()
  const [dups,setDups]=useState<Array<Record<string, any>>>([])
  const {data:list,loading,error,reload}=useApiData('/children')
  const {run,loading:saving}=useApiMutation()
  const [q,setQ]=useState('')
  const [f,setF]=useState('all')
  const [open,setOpen]=useState<Record<string, any> | null>(null)
  const [reg,setReg]=useState(false)
  const [form,setForm]=useState({name:'',registrationNumber:'',dateOfBirth:'',sex:'female',guardianName:'',guardianRelationship:'Ibu',guardianContact:''})
  const visits=useApiData('/visits')
  const shown=useMemo(()=>list.filter(k=>{const latest=[...visits.data].filter(v=>v.childId===k.id).sort((a,b)=>visitDate(b).localeCompare(visitDate(a)))[0];const status=statusKey(latest?.verificationStatus);return(f==='all'||status===f)&&(childName(k)+' '+registration(k)).toLowerCase().includes(q.toLowerCase())}),[list,visits.data,q,f])
  const add=async(force=false)=>{
    if(form.name.trim().length<3||!form.registrationNumber.trim()||!form.dateOfBirth)return toast('Nama, nomor registrasi, dan tanggal lahir wajib diisi')
    if(force!==true){
      try{
        const qs=new URLSearchParams({name:form.name.trim(),dateOfBirth:form.dateOfBirth,sex:form.sex})
        const found=(await apiFetch<{ candidates?: Array<Record<string, any>> }>(`/children/duplicates?${qs}`))?.candidates||[]
        if(found.length){setDups(found);return}
      }catch{/* pemeriksaan duplikat gagal: lanjut, server tetap menolak nomor registrasi ganda */}
    }
    try{
      await run('/children',{method:'POST',body:{fullName:form.name.trim(),registrationNumber:form.registrationNumber.trim(),dateOfBirth:form.dateOfBirth,sex:form.sex,guardianUids:[]}})
      if(form.guardianName.trim()){
        await run('/guardians',{method:'POST',body:{fullName:form.guardianName.trim(),relationship:form.guardianRelationship||'Wali',contact:form.guardianContact.trim()||undefined}}).catch(()=>{})
      }
      setForm({name:'',registrationNumber:'',dateOfBirth:'',sex:'female',guardianName:'',guardianRelationship:'Ibu',guardianContact:''});setDups([]);setReg(false);await reload();toast('Data anak berhasil disimpan ke Firestore')
    }
    catch(e){toast((e as Error)?.message||'Gagal mendaftarkan anak')}
  }
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>{list.length} anak terdaftar</small><h1>Daftar anak</h1></div><button className="btn btn-pri" onClick={()=>setReg(true)}><Icon n="plus" size={18}/> Daftarkan</button></motion.header>
    <motion.div className="search" {...stagger(1)}><Icon n="search" size={20}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama atau nomor registrasi" aria-label="Cari anak"/></motion.div>
    <motion.div className="chips" {...stagger(2)}>{[['all','Semua'],['verified','Terverifikasi'],['pending','Menunggu'],['none','Belum ada kunjungan']].map(([k,l])=><button key={k} className={`chip-btn ${f===k?'on':''}`} onClick={()=>setF(k)}>{l}</button>)}</motion.div>
    {loading?<LoadState loading/>:error?<LoadState error={error}/>:<motion.ul layout className="kid-list"><AnimatePresence mode="popLayout">{shown.map(k=><motion.li key={k.id} layout initial={{opacity:0,scale:.92}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:.9}} transition={spring}><button className="kid" onClick={()=>setOpen(k)}><Avatar name={childName(k)} size={50} tone={toneOf(k.id)}/><div className="kid-tx"><strong>{childName(k)}</strong><small>{registration(k)} · {ageMonths(k.dateOfBirth)??'—'} bln · {sexLabel(k.sex)}</small></div><Badge s={statusKey([...visits.data].filter(v=>v.childId===k.id).sort((a,b)=>visitDate(b).localeCompare(visitDate(a)))[0]?.verificationStatus)}/></button></motion.li>)}</AnimatePresence>{!shown.length&&<li className="empty">Tidak ada anak yang cocok.</li>}</motion.ul>}
    <AnimatePresence>{open&&<Sheet onClose={()=>setOpen(null)}><div className="sheet-head"><Avatar name={childName(open)} size={64} tone={toneOf(open.id)}/><div><h2>{childName(open)}</h2><p>{registration(open)} · {ageMonths(open.dateOfBirth)??'—'} bulan</p></div></div><h3>Riwayat pengukuran terverifikasi</h3>{(()=>{const points=visits.data.filter(v=>v.childId===open.id&&v.verificationStatus==='verified'&&v.measurement).sort((a,b)=>visitDate(a).localeCompare(visitDate(b))).map(v=>({date:dateLabel(visitDate(v)),m:dateLabel(visitDate(v)).split(' ')[1],w:Number(v.measurement.weightKg),h:Number(v.measurement.lengthHeightCm)}));return points.length>=2?<GrowthChart data={points} metric="w" height={220}/>:<LoadState loading={visits.loading} error={visits.error} empty="Belum cukup pengukuran terverifikasi."/>})()}{role==='cadre'&&<GuardianLink key={open.id} child={open as { id: string; guardianUids?: string[] }} onChanged={async()=>{const fresh=await reload();const next=Array.isArray(fresh)?fresh.find(k=>k.id===open.id):null;if(next)setOpen(next)}}/>}<div className="sheet-act"><TLink to={`/kader/kunjungan?anak=${encodeURIComponent(open.id)}`} soft className="btn btn-pri">Buat kunjungan <Icon n="arrow" size={18}/></TLink><button className="btn btn-ghost" onClick={()=>setOpen(null)}>Tutup</button></div></Sheet>}{reg&&<Sheet onClose={()=>setReg(false)}><h2 className="sheet-t">Daftarkan anak</h2><label className="field"><span>Nama anak</span><input value={form.name} onChange={e=>{setDups([]);setForm({...form,name:e.target.value})}} placeholder="Nama lengkap"/></label><label className="field"><span>Nomor registrasi</span><input value={form.registrationNumber} onChange={e=>setForm({...form,registrationNumber:e.target.value})} placeholder="Nomor registrasi Posyandu"/></label><label className="field"><span>Tanggal lahir</span><input type="date" value={form.dateOfBirth} onChange={e=>{setDups([]);setForm({...form,dateOfBirth:e.target.value})}}/></label><div className="field"><span>Jenis kelamin</span><div className="chips">{[['female','Perempuan'],['male','Laki-laki']].map(([k,l])=><button key={k} className={`chip-btn ${form.sex===k?'on':''}`} onClick={()=>setForm({...form,sex:k})}>{l}</button>)}</div></div><label className="field"><span>Nama wali (opsional)</span><input value={form.guardianName} onChange={e=>setForm({...form,guardianName:e.target.value})} placeholder="Nama ibu / ayah / wali"/></label><label className="field"><span>Kontak wali (opsional, terenkripsi)</span><input value={form.guardianContact} onChange={e=>setForm({...form,guardianContact:e.target.value})} placeholder="Nomor telepon / WA"/></label><p className="tiny"><Icon n="info" size={13}/> Pengaitan akun wali dilakukan setelah akun wali memiliki membership aktif pada Posyandu ini.</p>{dups.length>0&&<div className="notice notice-fix" role="alert"><Icon n="flag" size={18}/><div><p><b>Mungkin sudah terdaftar.</b> Periksa dulu agar tidak ada data ganda:</p><ul className="chat-sources">{dups.slice(0,5).map(d=><li key={d.id}><b>{d.fullName}</b> · {d.registrationNumber} · lahir {dateLabel(d.dateOfBirth)} · kemiripan {d.score}% ({(d.reasons||[]).join(', ')})</li>)}</ul></div></div>}<div className="sheet-act"><button className="btn btn-pri" disabled={saving} onClick={()=>add(dups.length>0)}>{saving?'Menyimpan…':dups.length?'Tetap daftarkan':'Simpan'}</button><button className="btn btn-ghost" onClick={()=>{setDups([]);setReg(false)}}>Batal</button></div></Sheet>}</AnimatePresence>
  </div>
}

function Sheet({children,onClose}: { children: ReactNode; onClose: () => void }) {
  return <motion.div className="overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={onClose}><motion.div className="sheet" initial={{y:80,opacity:0}} animate={{y:0,opacity:1}} exit={{y:80,opacity:0}} onClick={e=>e.stopPropagation()}><button className="sheet-x" onClick={onClose} aria-label="Tutup"><Icon n="x" size={20}/></button>{children}</motion.div></motion.div>
}

function NumStep({icon,label,unit,value,onChange,step,prev}: { icon: IconName; label: string; unit: string; value: number; onChange: (n: number) => void; step: number; prev: number }) {
  return <div className="numstep"><div className="ns-label"><Icon n={icon} size={18}/>{label}</div><div className="ns-row"><button onClick={()=>onChange(Math.max(0,+(value-step).toFixed(1)))} aria-label={`Kurangi ${label}`}><Icon n="minus" size={20}/></button><div className="ns-val"><input type="number" min="0.1" step="0.1" value={value || ''} onChange={e=>onChange(Number(e.target.value)||0)} aria-label={`${label} (${unit})`} style={{width:110,textAlign:'center',fontFamily:'var(--f-head)',fontSize:40,fontWeight:700,border:0,background:'transparent',padding:0}}/><small>{unit}</small></div><button onClick={()=>onChange(+(value+step).toFixed(1))} aria-label={`Tambah ${label}`}><Icon n="plus" size={20}/></button></div><span className="ns-diff">Sebelumnya {fmt(prev)} {unit}</span></div>
}

type OfflineVisitDraft = {
  w?: number
  h?: number
  mtype?: string
  headCirc?: string
  muac?: string
  equipmentId?: string
  notes?: string
  svc?: string[]
}

export function CadreVisit() {
  const toast=useToast()
  const {data:kids,loading,error}=useApiData('/children')
  const {run,loading:saving}=useApiMutation()
  const [step,setStep]=useState(0)
  const [kid,setKid]=useState<Record<string, any> | null>(null)
  const [w,setW]=useState(0)
  const [h,setH]=useState(0)
  const [headCirc,setHeadCirc]=useState('')
  const [muac,setMuac]=useState('')
  const [equipmentId,setEquipmentId]=useState('')
  const [mtype,setMtype]=useState('standing_height')
  const [svc,setSvc]=useState<string[]>([])
  const [done,setDone]=useState('')
  const [notes,setNotes]=useState('')
  const [restoredDraft,setRestoredDraft]=useState(false)
  const previous=useApiData(kid?`/visits?childId=${encodeURIComponent(kid.id)}`:null,{enabled:Boolean(kid),deps:[kid?.id]})
  const last=[...previous.data].filter(v=>v.measurement).sort((a,b)=>visitDate(b).localeCompare(visitDate(a)))[0]?.measurement

  useEffect(()=>{
    if(!kid)return
    getOfflineDraft<OfflineVisitDraft>(`visit-${kid.id}`).then((draft)=>{
      if(draft && Number(draft.w)>0){
        setW(Number(draft.w)||0); setH(Number(draft.h)||0); setMtype(draft.mtype||'standing_height')
        setHeadCirc(String(draft.headCirc||'')); setMuac(String(draft.muac||''))
        setEquipmentId(String(draft.equipmentId||'')); setNotes(String(draft.notes||''))
        setSvc(Array.isArray(draft.svc)?draft.svc:[]); setRestoredDraft(true)
      }else if(last){
        setW(Number(last.weightKg)||0); setH(Number(last.lengthHeightCm)||0); setRestoredDraft(false)
      }
    }).catch(()=>{ if(last){setW(Number(last.weightKg)||0);setH(Number(last.lengthHeightCm)||0)} })
  },[kid?.id,last?.weightKg,last?.lengthHeightCm])

  useEffect(()=>{
    if(!kid || done || (!w && !h && !notes))return
    saveOfflineDraft(`visit-${kid.id}`,{w,h,mtype,headCirc,muac,equipmentId,notes,svc}).catch(()=>{})
  },[kid?.id,w,h,mtype,headCirc,muac,equipmentId,notes,svc,done])

  useEffect(()=>{const id=new URLSearchParams(window.location.search).get('anak');if(id&&!kid){const k=kids.find(x=>x.id===id);if(k){setKid(k);setW(0);setH(0);setStep(1)}}},[kids])
  const pick=(k: Record<string, any>)=>{setKid(k);setW(0);setH(0);setHeadCirc('');setMuac('');setEquipmentId('');setRestoredDraft(false);setStep(1)}
  const toggle=(s: string)=>setSvc(l=>l.includes(s)?l.filter(x=>x!==s):[...l,s])
  const reset=()=>{setStep(0);setKid(null);setSvc([]);setDone('');setNotes('');setHeadCirc('');setMuac('');setEquipmentId('');setRestoredDraft(false)}
  const send=async(submitStatus: 'draft' | 'pending_verification' ='pending_verification')=>{
    if(!kid)return; if(w<=0||h<=0)return toast('Masukkan berat dan tinggi/panjang yang valid')
    try{
      await run('/visits',{method:'POST',body:{
        childId:kid.id,visitDate:dateNow(),status:submitStatus,
        measurements:{
          weightKg:w,lengthHeightCm:h,measurementType:mtype,
          ...(headCirc!==''?{headCircumferenceCm:Number(headCirc)}:{}),
          ...(muac!==''?{muacCm:Number(muac)}:{}),
          ...(equipmentId.trim()?{equipmentId:equipmentId.trim()}:{}),
          measurementMethod:'Pengukuran langsung oleh kader',
        },
        notes:`${notes}${svc.length?` | Layanan: ${svc.join(', ')}`:''}`,
      }})
      await removeOfflineDraft(`visit-${kid.id}`).catch(()=>{})
      setRestoredDraft(false)
      setDone(submitStatus)
      toast(submitStatus==='draft'?'Draft kunjungan disimpan ke server':'Kunjungan tersimpan dan menunggu verifikasi')
    }catch(e){toast((e as Error)?.message||'Gagal menyimpan kunjungan (draft lokal tetap tersimpan di browser)')}
  }
  if(done)return <div className="page"><div className="success"><div className="burst"><svg viewBox="0 0 100 100" width="130" height="130"><circle cx="50" cy="50" r="44" fill="#ED1566"/><path d="M30 52l14 14 27-30" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/></svg></div><h2>Tersimpan!</h2><p>Kunjungan {childName(kid)} · <Badge s={done==='draft'?'draft':'pending'}/></p><div className="sheet-act"><button className="btn btn-pri" onClick={reset}>Kunjungan lain</button><TLink to="/kader" soft className="btn btn-ghost">Ke dashboard</TLink></div></div></div>
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>Langkah {step+1} dari 4</small><h1>Kunjungan baru</h1></div></motion.header><div className="vstep" aria-label="Kemajuan"><div className="vstep-bar"><motion.i animate={{width:`${step/3*100}%`}}/></div>{['Anak','Pengukuran','Layanan','Tinjau'].map((n,i)=><span key={n} className={i<=step?'on':''}>{i<step?<Icon n="check" size={14}/>:i+1}<small>{n}</small></span>)}</div>
    {restoredDraft && <div className="notice" role="status"><Icon n="info" size={18}/><p><b>Draft lokal (belum tersinkron)</b> dipulihkan dari penyimpanan terenkripsi sesi browser ini.</p></div>}
    <AnimatePresence mode="wait"><motion.section key={step} className="card" initial={{opacity:0,x:40}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-40}} transition={{duration:.3}}>{step===0&&<><h3>Siapa yang datang?</h3>{loading?<LoadState loading/>:error?<LoadState error={error}/>:<div className="pick-grid">{kids.map((k,i)=><motion.button key={k.id} className="pick" onClick={()=>pick(k)} initial={{opacity:0,scale:.8}} animate={{opacity:1,scale:1}} transition={{delay:i*.03,...spring}}><Avatar name={childName(k)} size={52} tone={toneOf(k.id)}/><strong>{childName(k).split(' ')[0]}</strong><small>{registration(k)}</small></motion.button>)}</div>}{!kids.length&&!loading&&<LoadState empty="Belum ada anak terdaftar."/>}</>}
    {step===1&&<><h3>Hasil pengukuran <small className="muted">· {childName(kid)}</small></h3><div className="chips">{[['standing_height','Berdiri'],['recumbent_length','Berbaring']].map(([k,l])=><button key={k} className={`chip-btn ${mtype===k?'on':''}`} onClick={()=>setMtype(k)}>{l}</button>)}</div><div className="ns-grid"><NumStep icon="scale" label="Berat" unit="kg" value={w} onChange={setW} step={.1} prev={Number(last?.weightKg)||w}/><NumStep icon="ruler" label={mtype==='standing_height'?'Tinggi':'Panjang'} unit="cm" value={h} onChange={setH} step={.1} prev={Number(last?.lengthHeightCm)||h}/></div><div className="two"><label className="field"><span>Lingkar kepala (cm, opsional)</span><input type="number" step="0.1" min="20" max="70" value={headCirc} onChange={e=>setHeadCirc(e.target.value)} placeholder="Contoh: 46.5"/></label><label className="field"><span>Lingkar lengan atas / LILA (cm, opsional)</span><input type="number" step="0.1" min="5" max="35" value={muac} onChange={e=>setMuac(e.target.value)} placeholder="Contoh: 14.2"/></label></div><label className="field"><span>Alat ukur (opsional)</span><input value={equipmentId} onChange={e=>setEquipmentId(e.target.value)} placeholder="Contoh: Timbangan digital / Infantometer"/></label><label className="field"><span>Catatan pengukuran (opsional)</span><textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Catatan untuk petugas verifikasi"/></label></>}
    {step===2&&<><h3>Layanan yang diberikan</h3><div className="chips">{['Penimbangan','Pengukuran panjang/tinggi','Imunisasi','Vitamin A','Konseling'].map(s=><button key={s} className={`chip-btn ${svc.includes(s)?'on':''}`} onClick={()=>toggle(s)}>{svc.includes(s)&&<Icon n="check" size={14}/>} {s}</button>)}</div><p className="tiny"><Icon n="info" size={13}/> Pilihan layanan dicatat pada catatan kunjungan; pencatatan event imunisasi/vitamin dilakukan melalui modul layanan.</p></>}
    {step===3&&<><h3>Tinjau sebelum kirim</h3><ul className="review"><li><Avatar name={childName(kid)} size={36}/><span>{childName(kid)}</span></li><li><Icon n="scale" size={18}/><span>{fmt(w)} kg</span></li><li><Icon n="ruler" size={18}/><span>{fmt(h)} cm ({mtype==='standing_height'?'berdiri':'berbaring'})</span></li>{headCirc&&<li><Icon n="info" size={18}/><span>Lingkar kepala {headCirc} cm</span></li>}{muac&&<li><Icon n="info" size={18}/><span>LILA {muac} cm</span></li>}<li><Icon n="calendar" size={18}/><span>{dateLabel(dateNow())}</span></li><li><Icon n="clipboard" size={18}/><span>{svc.length?svc.join(', '):'Tanpa layanan tambahan'}</span></li></ul></>}</motion.section></AnimatePresence>
    {step>0&&<div className="sheet-act sticky-act"><button className="btn btn-ghost" onClick={()=>setStep(step-1)}><Icon n="back" size={18}/> Kembali</button>{step<3?<button className="btn btn-pri" onClick={()=>setStep(step+1)}>Lanjut <Icon n="arrow" size={18}/></button>:<><button className="btn btn-ghost" disabled={saving} onClick={()=>send('draft')}>Simpan Draft</button><button className="btn btn-pri" disabled={saving} onClick={()=>send('pending_verification')}>{saving?'Menyimpan…':'Kirim untuk verifikasi'} <Icon n="arrow" size={18}/></button></>}</div>}
  </div>
}

export function CadreVerify() {
  const {role}=useAuth()
  const toast=useToast()
  const {data:visits,loading,error,reload}=useApiData('/visits')
  const {data:children}=useApiData('/children')
  const {run,loading:saving}=useApiMutation()
  const [tab,setTab]=useState('pending')
  const [rej,setRej]=useState<string | null>(null)
  const [cancelId,setCancelId]=useState<string | null>(null)
  const [why,setWhy]=useState('')
  const can=role==='midwife'
  const items: Array<Record<string, any>> = visits.map(v=>({...v,kid:childName(children.find(c=>c.id===v.childId)),reg:registration(children.find(c=>c.id===v.childId)),date:dateLabel(visitDate(v)),w:Number(measurement(v).weightKg),h:Number(measurement(v).lengthHeightCm),flags:(measurement(v).qualityFlags||[]) as string[],status:statusKey(v.verificationStatus)}))
  const shown=items.filter(i=>i.status===tab)
  const setStatus=async(it: Record<string, any>, decision: 'verified' | 'needs_correction')=>{try{const path=decision==='verified'?`/visits/${it.id}/verify`:`/visits/${it.id}/reject`;await run(path,{method:'POST',...(decision==='needs_correction'?{body:{reason:why}}:{})});setRej(null);setWhy('');await reload();toast(decision==='verified'?'Kunjungan berhasil disahkan':'Kunjungan dikembalikan untuk koreksi')}catch(e){toast((e as Error)?.message||'Gagal memproses verifikasi')}}
  const submitDraft=async(it: Record<string, any>)=>{try{await run(`/visits/${it.id}/submit`,{method:'POST'});await reload();toast('Draft dikirim ke antrean verifikasi')}catch(e){toast((e as Error)?.message||'Gagal mengirim draft')}}
  const cancelVisit=async(it: Record<string, any>)=>{if(why.trim().length<5)return toast('Alasan pembatalan minimal 5 karakter');try{await run(`/visits/${it.id}/cancel`,{method:'POST',body:{reason:why}});setCancelId(null);setWhy('');await reload();toast('Kunjungan dibatalkan dan tercatat di audit')}catch(e){toast((e as Error)?.message||'Gagal membatalkan kunjungan')}}
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>{can?'Petugas berwenang':'Mode kader'}</small><h1>Verifikasi</h1></div>{can&&<TLink to="/kader/koreksi" soft className="btn btn-ghost"><Icon n="flag" size={16}/> Permintaan koreksi</TLink>}</motion.header>{!can&&<motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Hanya <b>bidan/petugas berwenang</b> yang dapat mengesahkan atau mengembalikan kunjungan.</p></motion.div>}
    <div className="chips">{[['pending','Menunggu'],['verified','Disahkan'],['fix','Perlu koreksi'],['draft','Draft'],['unrecorded','Dibatalkan']].map(([k,l])=><button key={k} className={`chip-btn ${tab===k?'on':''}`} onClick={()=>setTab(k)}>{l} <b className="cnt">{items.filter(i=>i.status===k).length}</b></button>)}</div>
    {loading?<LoadState loading/>:error?<LoadState error={error}/>:<ul className="vlist"><AnimatePresence mode="popLayout">{shown.map(it=><motion.li key={it.id} layout initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,x:120}} transition={spring} className="vcard"><div className="vc-top"><Avatar name={it.kid} size={44} tone={toneOf(it.id)}/><div><strong>{it.kid}</strong><small>{it.reg} · {it.date} · oleh {it.recordedBy||'petugas'}</small></div></div><div className="vc-vals"><div><Icon n="scale" size={16}/><b>{fmt(it.w)} kg</b></div><div><Icon n="ruler" size={16}/><b>{fmt(it.h)} cm</b></div></div>{it.flags.map((flag: string, i: number)=><div className="notice notice-fix" key={i}><Icon n="flag" size={18}/><p>{flag}</p></div>)}{tab==='draft'&&<div className="vc-act"><button className="btn btn-pri" disabled={saving} onClick={()=>submitDraft(it)}>Kirim Verifikasi</button><button className="btn btn-ghost" disabled={saving} onClick={()=>{setCancelId(it.id);setWhy('')}}>Batalkan</button></div>}{tab==='pending'&&<>{rej===it.id?<div className="reject"><input autoFocus value={why} onChange={e=>setWhy(e.target.value)} placeholder="Alasan wajib diisi" aria-label="Alasan perlu koreksi"/><button className="btn btn-pri" disabled={saving} onClick={()=>why.trim().length<5?toast('Alasan minimal 5 karakter'):setStatus(it,'needs_correction')}>Kirim</button><button className="btn btn-ghost" onClick={()=>setRej(null)}>Batal</button></div>:cancelId===it.id?<div className="reject"><input autoFocus value={why} onChange={e=>setWhy(e.target.value)} placeholder="Alasan pembatalan (min. 5 karakter)" aria-label="Alasan pembatalan"/><button className="btn btn-pri" disabled={saving} onClick={()=>cancelVisit(it)}>Batalkan Entri</button><button className="btn btn-ghost" onClick={()=>setCancelId(null)}>Tutup</button></div>:<div className="vc-act"><button className="btn btn-pri" disabled={!can||saving} onClick={()=>setStatus(it,'verified')}><Icon n="check" size={18}/> Sahkan</button><button className="btn btn-ghost" disabled={!can||saving} onClick={()=>setRej(it.id)}><Icon n="flag" size={16}/> Perlu koreksi</button><button className="btn btn-ghost" disabled={saving} onClick={()=>{setCancelId(it.id);setWhy('')}}>Batalkan</button></div>}</>}{tab!=='pending'&&tab!=='draft'&&<Badge s={it.status}/>}</motion.li>)}</AnimatePresence>{!shown.length&&<li className="empty"><Icon n="check" size={28}/><br/>Tidak ada data pada kategori ini.</li>}</ul>}
  </div>
}

export function CadreRecap() {
  const {children,visits}=useCadreData()
  const [per,setPer]=useState(dateNow().slice(0,7))
  const serviceSummary=useApiData(`/service-summary?month=${per}`,{deps:[per]})
  const monthVisits=visits.data.filter(v=>visitDate(v).slice(0,7)===per)
  const verified=monthVisits.filter(v=>v.verificationStatus==='verified')
  const measured=monthVisits.filter(v=>v.measurement)
  const pct=monthVisits.length?Math.round(verified.length/monthVisits.length*100):0
  const weeks=[0,0,0,0];monthVisits.forEach(v=>{const day=Number(visitDate(v).slice(8,10));if(day)weeks[Math.min(3,Math.floor((day-1)/7))]++})
  const serviceCounts=serviceSummary.data[0] || {}
  const services: Array<[string, number]> = [['Penimbangan',measured.length],['Imunisasi',Number(serviceCounts.immunizations)||0],['Vitamin',Number(serviceCounts.supplements)||0]]
  const max=Math.max(1,...weeks),smax=Math.max(1,...services.map(x=>x[1]))
  const fromDate=`${per}-01`
  const lastDay=new Date(Number(per.slice(0,4)),Number(per.slice(5,7)),0).getDate()
  const toDate=`${per}-${String(lastDay).padStart(2,'0')}`
  const recapCards: Array<[string, number, IconName]> = [['Sasaran',children.data.length,'users'],['Kunjungan',monthVisits.length,'plus'],['Pengukuran',measured.length,'scale']]
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>Rekap agregat · tanpa identitas anak</small><h1>Rekap Posyandu</h1></div><div className="chat-foot"><label className="field"><span>Bulan</span><input type="month" value={per} onChange={e=>setPer(e.target.value)}/></label><a className="btn btn-pri" href={`/api/reports/export?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} download><Icon n="download" size={16}/> Ekspor CSV</a><button type="button" className="btn btn-ghost" onClick={()=>window.print()}>Cetak / PDF</button></div></motion.header>
    <div className="stats">{recapCards.map(([l,v,ic],i)=><motion.div key={l} className="stat" {...stagger(i+1)}><span className="m-ic"><Icon n={ic} size={20}/></span><strong><Counter to={v}/></strong><small>{l}</small></motion.div>)}<motion.div className="stat stat-ring" {...stagger(4)}><div className="ring sm"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" className="ring-bg"/><motion.circle cx="50" cy="50" r="42" className="ring-fg" strokeDasharray="263.9" initial={{strokeDashoffset:263.9}} animate={{strokeDashoffset:263.9*(1-pct/100)}}/></svg><strong>{pct}%</strong></div><small>Terverifikasi</small></motion.div></div>
    <div className="two"><motion.section className="card" {...stagger(5)}><h3>Kunjungan per minggu</h3><div className="vbars">{weeks.map((v,i)=><div key={i}><motion.i initial={{height:0}} animate={{height:`${v/max*100}%`}}/><b>{v}</b><small>M{i+1}</small></div>)}</div></motion.section><motion.section className="card" {...stagger(6)}><h3>Data layanan</h3><ul className="hbars">{services.map(([n,v])=><li key={n}><span>{n}</span><div><motion.i initial={{width:0}} animate={{width:`${v/smax*100}%`}}/></div><b>{v}</b></li>)}</ul></motion.section></div>
    {(children.loading||visits.loading||serviceSummary.loading||children.error||visits.error||serviceSummary.error)&&<LoadState loading={children.loading||visits.loading||serviceSummary.loading} error={children.error||visits.error||serviceSummary.error}/>}
  </div>
}

export function CadreBooks() {
  const toast=useToast()
  const {data:records,loading,error,reload}=useApiData('/administration/records',{transform:d=>d?.records||[]})
  const [id,setId]=useState('activity')
  const [show,setShow]=useState(false)
  const [editId,setEditId]=useState<string | null>(null)
  const [form,setForm]=useState({title:'',recordDate:dateNow(),description:'',responsiblePerson:'',attachmentNote:''})
  const {run,loading:saving}=useApiMutation()
  const types: Array<[string, string, IconName]> = [['activity','Buku Kegiatan','calendar'],['attendance','Daftar Hadir','users'],['minutes','Notulen','file'],['home_visit','Kunjungan Rumah','pin'],['inventory','Inventaris','clipboard'],['guest_book','Buku Tamu','heart'],['document_archive','Arsip Dokumen','book']]
  const filtered=records.filter(r=>r.type===id)
  const saveRecord=async()=>{
    if(form.title.trim().length<3)return toast('Judul minimal 3 karakter')
    try{
      if(editId){
        await run('/administration/records',{method:'PATCH',body:{id:editId,...form,type:id}})
        toast('Catatan administrasi diperbarui')
      }else{
        await run('/administration/records',{method:'POST',body:{...form,type:id}})
        toast('Catatan administrasi tersimpan')
      }
      setForm({title:'',recordDate:dateNow(),description:'',responsiblePerson:'',attachmentNote:''})
      setShow(false);setEditId(null);await reload()
    }catch(e){toast((e as Error)?.message||'Gagal menyimpan catatan')}
  }
  const startEdit=(r: Record<string, any>)=>{setEditId(r.id);setForm({title:r.title||'',recordDate:r.recordDate||dateNow(),description:r.description||'',responsiblePerson:r.responsiblePerson||'',attachmentNote:r.attachmentNote||''});setShow(true)}
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>Administrasi Posyandu</small><h1>Buku digital</h1></div><button className="btn btn-pri" onClick={()=>{setEditId(null);setForm({title:'',recordDate:dateNow(),description:'',responsiblePerson:'',attachmentNote:''});setShow(v=>!v)}}><Icon n="plus" size={18}/> Catatan baru</button></motion.header>
    <div className="book-grid">{types.map(([key,title,icon],i)=><motion.button key={key} className={`bk ${id===key?'on':''}`} onClick={()=>setId(key)} {...stagger(i+1)} whileHover={{y:-5}} whileTap={{scale:.97}}><span className="bk-ic"><Icon n={icon} size={24}/></span><strong>{title}</strong><small>{records.filter(r=>r.type===key).length} catatan</small></motion.button>)}</div>
    {show&&<section className="card"><h3>{editId?'Ubah catatan':'Tambah catatan'}</h3><label className="field"><span>Judul</span><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Judul catatan"/></label><label className="field"><span>Tanggal</span><input type="date" value={form.recordDate} onChange={e=>setForm({...form,recordDate:e.target.value})}/></label><label className="field"><span>Penanggung jawab (opsional)</span><input value={form.responsiblePerson} onChange={e=>setForm({...form,responsiblePerson:e.target.value})} placeholder="Nama kader / petugas"/></label><label className="field"><span>Keterangan</span><textarea rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label className="field"><span>Referensi lampiran / arsip (opsional)</span><input value={form.attachmentNote} onChange={e=>setForm({...form,attachmentNote:e.target.value})} placeholder="Nomor berkas / tautan dokumen"/></label><div className="sheet-act"><button className="btn btn-pri" disabled={saving||!form.title.trim()} onClick={saveRecord}>{saving?'Menyimpan…':'Simpan'}</button><button className="btn btn-ghost" onClick={()=>{setShow(false);setEditId(null)}}>Batal</button></div></section>}
    <AnimatePresence mode="wait"><motion.section key={id} className="card" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.18}}><h3>{types.find(t=>t[0]===id)?.[1]}</h3>{loading?<LoadState loading/>:error?<LoadState error={error}/>:filtered.length?<ul className="bk-list">{filtered.map(r=><li key={r.id} className="bk-row"><div className="bk-info"><strong>{r.title}</strong><small>{dateLabel(r.recordDate)}{r.responsiblePerson?` · PJ: ${r.responsiblePerson}`:''}</small>{r.description&&<p className="bk-desc">{r.description}</p>}{r.attachmentNote&&<small>Lampiran: {r.attachmentNote}</small>}</div><div className="bk-actions"><span className="tag">{r.status==='recorded'?'Tercatat':(r.status||'Tercatat')}</span><button type="button" className="btn btn-ghost btn-sm" onClick={()=>startEdit(r)}><Icon n="edit" size={14}/> Ubah</button></div></li>)}</ul>:<LoadState empty="Belum ada catatan untuk kategori ini."/>}</motion.section></AnimatePresence>
  </div>
}
