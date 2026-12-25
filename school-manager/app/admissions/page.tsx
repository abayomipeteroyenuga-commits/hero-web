'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'
);

type Application = {
  id:string; application_number:string; academic_session:string; class_applied:string;
  first_name:string; last_name:string; other_names:string|null; gender:string|null;
  date_of_birth:string|null; previous_school:string|null; parent_name:string;
  parent_relationship:string|null; parent_phone:string; parent_email:string|null;
  parent_address:string|null; applicant_notes:string|null; review_notes:string|null;
  status:string; submitted_at:string; enrolled_student_id:string|null;
};

const blank = {
  academic_session:'2026/2027', class_applied:'', first_name:'', last_name:'',
  other_names:'', gender:'', date_of_birth:'', previous_school:'',
  parent_name:'', parent_relationship:'', parent_phone:'', parent_email:'',
  parent_address:'', applicant_notes:''
};

export default function AdmissionsPage(){
  const [session,setSession]=useState<any>(null);
  const [schoolId,setSchoolId]=useState('');
  const [role,setRole]=useState('');
  const [rows,setRows]=useState<Application[]>([]);
  const [classes,setClasses]=useState<any[]>([]);
  const [form,setForm]=useState(blank);
  const [showForm,setShowForm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [filter,setFilter]=useState('all');
  const [search,setSearch]=useState('');
  const [reviewId,setReviewId]=useState('');
  const [reviewNotes,setReviewNotes]=useState('');
  const [enrolling,setEnrolling]=useState<Application|null>(null);
  const [admissionNo,setAdmissionNo]=useState('');
  const [classId,setClassId]=useState('');

  async function load(){
    setLoading(true);setError('');
    const {data:{session:active}}=await supabase.auth.getSession();
    setSession(active);
    if(!active){setLoading(false);return;}
    const {data:membership,error:memberError}=await supabase.from('school_memberships')
      .select('school_id,role').eq('user_id',active.user.id).limit(1).maybeSingle();
    if(memberError||!membership){setError(memberError?.message||'Your account has no school workspace.');setLoading(false);return;}
    if(!['proprietor','super_admin','admin','principal'].includes(membership.role)){
      setError('Admissions access is restricted to school leadership.');setLoading(false);return;
    }
    setSchoolId(membership.school_id);setRole(membership.role);
    const [apps,cls]=await Promise.all([
      supabase.from('admission_applications').select('*').eq('school_id',membership.school_id).order('submitted_at',{ascending:false}),
      supabase.from('classes').select('id,name,level').eq('school_id',membership.school_id).order('name')
    ]);
    if(apps.error)setError(apps.error.message);else setRows(apps.data||[]);
    if(cls.error)setError(cls.error.message);else setClasses(cls.data||[]);
    setLoading(false);
  }
  useEffect(()=>{load();},[]);

  const visible=useMemo(()=>rows.filter(r=>
    (filter==='all'||r.status===filter) &&
    (r.first_name+' '+r.last_name+' '+r.application_number+' '+r.parent_name+' '+r.parent_phone).toLowerCase().includes(search.toLowerCase())
  ),[rows,filter,search]);

  async function createApplication(e:React.FormEvent){
    e.preventDefault();if(!schoolId)return;setBusy(true);setError('');setNotice('');
    const application_number='HKS-'+new Date().getFullYear()+'-'+Math.random().toString(36).slice(2,8).toUpperCase();
    const payload={...form,school_id:schoolId,application_number,
      first_name:form.first_name.trim(),last_name:form.last_name.trim(),
      other_names:form.other_names.trim()||null,gender:form.gender||null,
      date_of_birth:form.date_of_birth||null,previous_school:form.previous_school.trim()||null,
      parent_name:form.parent_name.trim(),parent_relationship:form.parent_relationship.trim()||null,
      parent_phone:form.parent_phone.trim(),parent_email:form.parent_email.trim()||null,
      parent_address:form.parent_address.trim()||null,applicant_notes:form.applicant_notes.trim()||null};
    const {data,error}=await supabase.from('admission_applications').insert(payload).select('*').single();
    if(error)setError(error.message);else{setRows(prev=>[data,...prev]);setForm(blank);setShowForm(false);setNotice('Application saved. Reference: '+application_number);}
    setBusy(false);
  }

  async function changeStatus(id:string,status:string,notes?:string){
    setBusy(true);setError('');setNotice('');
    const {data,error}=await supabase.from('admission_applications').update({
      status,review_notes:notes?.trim()||null,reviewed_by:session.user.id,
      reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()
    }).eq('id',id).eq('school_id',schoolId).select('*').single();
    if(error)setError(error.message);else{setRows(prev=>prev.map(r=>r.id===id?data:r));setReviewId('');setReviewNotes('');setNotice('Application status updated.');}
    setBusy(false);
  }

  async function enrol(){
    if(!enrolling)return;setBusy(true);setError('');setNotice('');
    const {data,error}=await supabase.rpc('enroll_admission_application',{
      p_application_id:enrolling.id,p_admission_no:admissionNo.trim(),p_class_id:classId||null
    });
    if(error)setError(error.message);else{
      setRows(prev=>prev.map(r=>r.id===enrolling.id?{...r,status:'enrolled',enrolled_student_id:data}:r));
      setNotice('Applicant enrolled and added to the existing student directory. Student record ID: '+data);
      setEnrolling(null);setAdmissionNo('');setClassId('');
    }
    setBusy(false);
  }

  if(loading)return <main className="admissions-page"><div className="admissions-card">Loading admissions workspace…</div></main>;
  if(!session)return <main className="admissions-page"><div className="admissions-card"><h1>Admissions</h1><p>Please sign in through the main school portal first.</p><a href="/">Return to School Manager</a></div></main>;
  if(error&&!schoolId)return <main className="admissions-page"><div className="admissions-card"><h1>Admissions</h1><p className="admissions-error">{error}</p><a href="/">Return to School Manager</a></div></main>;

  return <main className="admissions-page">
    <header className="admissions-header">
      <div><p className="admissions-eyebrow">HERO OF KNOWLEDGE SCHOOL</p><h1>Admissions Management</h1><p>Receive, review and enrol new student applications.</p></div>
      <div className="admissions-header-actions"><a href="/">← School dashboard</a><button onClick={()=>setShowForm(v=>!v)}>{showForm?'Close form':'+ New application'}</button></div>
    </header>
    {error&&<div className="admissions-error">{error}</div>}
    {notice&&<div className="admissions-success">{notice}</div>}
    <section className="admissions-stats">
      <article><span>Total applications</span><strong>{rows.length}</strong></article>
      <article><span>Awaiting review</span><strong>{rows.filter(r=>r.status==='submitted'||r.status==='under_review').length}</strong></article>
      <article><span>Approved</span><strong>{rows.filter(r=>r.status==='approved').length}</strong></article>
      <article><span>Enrolled</span><strong>{rows.filter(r=>r.status==='enrolled').length}</strong></article>
    </section>
    {showForm&&<form className="admissions-card admissions-form" onSubmit={createApplication}>
      <div className="admissions-section-title"><h2>New admission application</h2><p>Enter applicant and parent/guardian information.</p></div>
      <h3>Applicant details</h3>
      <div className="admissions-grid">
        <label>First name<input required value={form.first_name} onChange={e=>setForm({...form,first_name:e.target.value})}/></label>
        <label>Last name<input required value={form.last_name} onChange={e=>setForm({...form,last_name:e.target.value})}/></label>
        <label>Other names<input value={form.other_names} onChange={e=>setForm({...form,other_names:e.target.value})}/></label>
        <label>Gender<select value={form.gender} onChange={e=>setForm({...form,gender:e.target.value})}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
        <label>Date of birth<input type="date" value={form.date_of_birth} onChange={e=>setForm({...form,date_of_birth:e.target.value})}/></label>
        <label>Class applying for<input required value={form.class_applied} onChange={e=>setForm({...form,class_applied:e.target.value})} placeholder="e.g. Primary 2"/></label>
        <label>Academic session<input required value={form.academic_session} onChange={e=>setForm({...form,academic_session:e.target.value})}/></label>
        <label>Previous school<input value={form.previous_school} onChange={e=>setForm({...form,previous_school:e.target.value})}/></label>
      </div>
      <h3>Parent / guardian details</h3>
      <div className="admissions-grid">
        <label>Full name<input required value={form.parent_name} onChange={e=>setForm({...form,parent_name:e.target.value})}/></label>
        <label>Relationship<input value={form.parent_relationship} onChange={e=>setForm({...form,parent_relationship:e.target.value})} placeholder="Parent, guardian…"/></label>
        <label>Phone number<input required value={form.parent_phone} onChange={e=>setForm({...form,parent_phone:e.target.value})}/></label>
        <label>Email address<input type="email" value={form.parent_email} onChange={e=>setForm({...form,parent_email:e.target.value})}/></label>
        <label className="admissions-wide">Address<input value={form.parent_address} onChange={e=>setForm({...form,parent_address:e.target.value})}/></label>
        <label className="admissions-wide">Additional notes<textarea rows={3} value={form.applicant_notes} onChange={e=>setForm({...form,applicant_notes:e.target.value})}/></label>
      </div>
      <div className="admissions-actions"><button type="button" className="admissions-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button disabled={busy}>{busy?'Saving…':'Save application'}</button></div>
    </form>}
    <section className="admissions-card">
      <div className="admissions-list-head"><div><h2>Applications</h2><p>Manage applications without changing existing student records.</p></div><input placeholder="Search name, reference or parent" value={search} onChange={e=>setSearch(e.target.value)}/></div>
      <div className="admissions-filters">{['all','submitted','under_review','approved','waitlisted','rejected','enrolled'].map(s=><button key={s} className={filter===s?'selected':''} onClick={()=>setFilter(s)}>{s.replace('_',' ')}</button>)}</div>
      <div className="admissions-table-wrap"><table><thead><tr><th>REFERENCE</th><th>APPLICANT</th><th>CLASS</th><th>PARENT / CONTACT</th><th>SUBMITTED</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
        {visible.map(r=><tr key={r.id}><td><b>{r.application_number}</b></td><td><b>{r.first_name} {r.last_name}</b><small>{r.gender||'Gender not specified'}{r.date_of_birth?' · '+r.date_of_birth:''}</small></td><td>{r.class_applied}<small>{r.academic_session}</small></td><td>{r.parent_name}<small>{r.parent_phone}</small></td><td>{new Date(r.submitted_at).toLocaleDateString('en-NG')}</td><td><span className={'admissions-status '+r.status}>{r.status.replace('_',' ')}</span></td><td><div className="admissions-row-actions">
          {r.status==='submitted'&&<button onClick={()=>changeStatus(r.id,'under_review')}>Review</button>}
          {['submitted','under_review','waitlisted'].includes(r.status)&&<button onClick={()=>changeStatus(r.id,'approved')}>Approve</button>}
          {['submitted','under_review'].includes(r.status)&&<button className="danger" onClick={()=>changeStatus(r.id,'rejected')}>Reject</button>}
          {['approved'].includes(r.status)&&<button onClick={()=>{setEnrolling(r);setAdmissionNo('HKS-'+new Date().getFullYear()+'-'+String(rows.filter(x=>x.status==='enrolled').length+1).padStart(4,'0'));setClassId('');}}>Enrol</button>}
          {r.status==='enrolled'&&<span className="admissions-muted">Added to students</span>}
          <button className="subtle" onClick={()=>{setReviewId(reviewId===r.id?'':r.id);setReviewNotes(r.review_notes||'');}}>Notes</button>
        </div>{reviewId===r.id&&<div className="admissions-review"><textarea rows={2} value={reviewNotes} onChange={e=>setReviewNotes(e.target.value)} placeholder="Internal review notes"/><button onClick={()=>changeStatus(r.id,r.status,reviewNotes)}>Save notes</button></div>}</td></tr>)}
        {!visible.length&&<tr><td colSpan={7} className="admissions-empty">No applications match this view.</td></tr>}
      </tbody></table></div>
    </section>
    {enrolling&&<div className="admissions-modal-backdrop"><form className="admissions-modal" onSubmit={e=>{e.preventDefault();enrol();}}><h2>Enrol applicant</h2><p>{enrolling.first_name} {enrolling.last_name} will be added to the existing student directory.</p><label>Admission number<input required value={admissionNo} onChange={e=>setAdmissionNo(e.target.value)}/></label><label>Assign class<select value={classId} onChange={e=>setClassId(e.target.value)}><option value="">Select class later</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><div className="admissions-actions"><button type="button" className="admissions-secondary" onClick={()=>setEnrolling(null)}>Cancel</button><button disabled={busy}>{busy?'Enrolling…':'Confirm enrolment'}</button></div></form></div>}
    <footer className="admissions-footer">HERO OF KNOWLEDGE SCHOOL · Admissions workspace · <span>{role.replace('_',' ')}</span></footer>
  </main>;
}
