'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
let client: SupabaseClient | null = null;
if (supabaseUrl && supabaseKey) client = createClient(supabaseUrl, supabaseKey);

const money = (value: number) => '₦' + Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 });
const dateLabel = (value?: string | null) => value ? new Date(value + (value.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function ParentPortal() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [children, setChildren] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [selectedChild, setSelectedChild] = useState('all');
  const [tab, setTab] = useState<'overview' | 'attendance' | 'fees' | 'notices'>('overview');

  useEffect(() => {
    if (!client) { setLoading(false); return; }
    client.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !client) return;
    let active = true;
    async function loadParentData() {
      setLoading(true); setError('');
      const { error: linkError } = await client!.rpc('link_parent_children');
      if (linkError && !/Please verify your email address/i.test(linkError.message)) {
        if (active) { setError(linkError.message); setLoading(false); }
        return;
      }
      const { data: kids, error: kidsError } = await client!.from('students')
        .select('id,school_id,admission_no,first_name,last_name,other_names,class_id,status')
        .order('first_name');
      if (kidsError) { if (active) { setError(kidsError.message); setLoading(false); } return; }
      const childRows = kids || [];
      const childIds = childRows.map((x: any) => x.id);
      const schoolIds = [...new Set(childRows.map((x: any) => x.school_id))];
      if (!childIds.length) {
        if (active) { setChildren([]); setClasses([]); setAttendance([]); setInvoices([]); setPayments([]); setAnnouncements([]); setLoading(false); }
        return;
      }
      const [classResult, attendanceResult, invoiceResult, announcementResult] = await Promise.all([
        client!.from('classes').select('id,name').in('school_id', schoolIds),
        client!.from('attendance').select('id,student_id,attendance_date,status').in('student_id', childIds).order('attendance_date', { ascending: false }).limit(100),
        client!.from('fee_invoices').select('id,student_id,title,amount,due_date,session,term,status').in('student_id', childIds).order('created_at', { ascending: false }),
        client!.from('announcements').select('id,school_id,title,body,published_at,created_at').in('school_id', schoolIds).in('audience', ['all', 'parents']).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(30)
      ]);
      const invoiceRows = invoiceResult.data || [];
      const invoiceIds = invoiceRows.map((x: any) => x.id);
      const paymentResult = invoiceIds.length
        ? await client!.from('fee_payments').select('id,invoice_id,amount,paid_at,payment_method,reference').in('invoice_id', invoiceIds).order('paid_at', { ascending: false })
        : { data: [], error: null };
      if (!active) return;
      const firstError = classResult.error || attendanceResult.error || invoiceResult.error || announcementResult.error || paymentResult.error;
      if (firstError) setError(firstError.message);
      setChildren(childRows); setClasses(classResult.data || []); setAttendance(attendanceResult.data || []);
      setInvoices(invoiceRows); setPayments(paymentResult.data || []); setAnnouncements(announcementResult.data || []);
      setLoading(false);
    }
    loadParentData();
    return () => { active = false; };
  }, [session]);

  const visibleChildren = useMemo(() => selectedChild === 'all' ? children : children.filter(x => x.id === selectedChild), [children, selectedChild]);
  const visibleIds = visibleChildren.map(x => x.id);
  const visibleAttendance = attendance.filter(x => visibleIds.includes(x.student_id));
  const visibleInvoices = invoices.filter(x => visibleIds.includes(x.student_id));
  const visiblePayments = payments.filter(p => visibleInvoices.some(i => i.id === p.invoice_id));
  const totalBilled = visibleInvoices.reduce((sum, x) => sum + Number(x.amount || 0), 0);
  const totalPaid = visiblePayments.reduce((sum, x) => sum + Number(x.amount || 0), 0);
  const balance = Math.max(0, totalBilled - totalPaid);
  const childName = (id: string) => { const c = children.find(x => x.id === id); return c ? [c.first_name, c.other_names, c.last_name].filter(Boolean).join(' ') : 'Learner'; };
  const className = (id: string | null) => classes.find(x => x.id === id)?.name || 'Class not assigned';

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault(); if (!client) return;
    setBusy(true); setError(''); setNotice('');
    const result = mode === 'signin'
      ? await client.auth.signInWithPassword({ email: email.trim(), password })
      : await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/parent' } });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else if (mode === 'signup') setNotice('Account created. Check your email and confirm your address, then return here to sign in and link your children.');
    else setNotice('Signed in. Your linked children are loading.');
  }

  if (loading && !session) return <main style={styles.page}><p style={styles.muted}>Loading Parent Portal…</p></main>;
  if (!session) return <main style={styles.page}>
    <div style={styles.authWrap}>
      <div style={styles.brand}><div style={styles.mark}>HK</div><div><b>HERO OF KNOWLEDGE SCHOOL</b><small>FAMILY & PARENT PORTAL</small></div></div>
      <section style={styles.authCard}>
        <p style={styles.eyebrow}>A CONNECTED SCHOOL COMMUNITY</p>
        <h1 style={styles.heading}>{mode === 'signin' ? 'Welcome, Parent' : 'Create your parent account'}</h1>
        <p style={styles.muted}>Sign in with the email address registered with your child at school.</p>
        {error && <p style={styles.error}>{error}</p>}{notice && <p style={styles.notice}>{notice}</p>}
        {!client && <p style={styles.error}>Portal setup is incomplete. Please contact the school.</p>}
        <form onSubmit={submitAuth} style={{ display: 'grid', gap: 12 }}>
          <label style={styles.label}>Parent email address</label><input style={styles.input} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email registered with the school" />
          <label style={styles.label}>Password</label><input style={styles.input} type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" />
          <button style={styles.primary} disabled={busy || !client}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to Parent Portal' : 'Create parent account'}</button>
        </form>
        <button style={styles.switch} onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice(''); }}>{mode === 'signin' ? 'New to the portal? Create an account' : 'Already registered? Sign in'}</button>
      </section>
      <p style={styles.footer}>Need help? Contact Heroschool2015@gmail.com · 08037068251</p>
    </div>
  </main>;

  return <main style={styles.page}>
    <header style={styles.header}>
      <div style={styles.brand}><div style={styles.mark}>HK</div><div><b>HERO OF KNOWLEDGE SCHOOL</b><small>PARENT PORTAL</small></div></div>
      <div style={styles.headerRight}><span style={styles.email}>{session.user.email}</span><button style={styles.signout} onClick={() => client?.auth.signOut()}>Sign out</button></div>
    </header>
    <div style={styles.content}>
      <div style={styles.welcome}><div><p style={styles.eyebrow}>FAMILY DASHBOARD</p><h1 style={styles.heading}>Welcome to your parent space</h1><p style={styles.muted}>Stay connected with your child’s school life.</p></div>
        {children.length > 0 && <select aria-label="Select child" style={styles.childSelect} value={selectedChild} onChange={e => setSelectedChild(e.target.value)}><option value="all">All my children</option>{children.map(c => <option key={c.id} value={c.id}>{childName(c.id)}</option>)}</select>}
      </div>
      {error && <p style={styles.error}>{error}</p>}
      {loading ? <p style={styles.muted}>Loading your family information…</p> : children.length === 0 ? <section style={styles.panel}><h2 style={styles.subheading}>No child linked to this account yet</h2><p style={styles.muted}>Your account must use the same verified email address recorded in your child’s admission profile. If your email or guardian details need updating, please contact the school office.</p><p style={styles.contact}>HERO OF KNOWLEDGE SCHOOL · 08037068251 · Heroschool2015@gmail.com</p></section> : <>
        <div style={styles.stats}><article style={styles.stat}><small>Linked children</small><strong>{visibleChildren.length}</strong></article><article style={styles.stat}><small>Attendance records</small><strong>{visibleAttendance.length}</strong></article><article style={styles.stat}><small>Total fees billed</small><strong>{money(totalBilled)}</strong></article><article style={styles.stat}><small>Outstanding balance</small><strong>{money(balance)}</strong></article></div>
        <nav style={styles.tabs}>{(['overview', 'attendance', 'fees', 'notices'] as const).map(t => <button key={t} onClick={() => setTab(t)} style={{ ...styles.tab, ...(tab === t ? styles.activeTab : {}) }}>{t === 'notices' ? 'School notices' : t[0].toUpperCase() + t.slice(1)}</button>)}</nav>
        {tab === 'overview' && <div style={styles.grid}>
          <section style={styles.panel}><h2 style={styles.subheading}>My children</h2>{visibleChildren.map(c => <article key={c.id} style={styles.childRow}><div><b>{childName(c.id)}</b><p style={styles.muted}>{c.admission_no} · {className(c.class_id)}</p></div><span style={styles.pill}>{c.status || 'Enrolled'}</span></article>)}</section>
          <section style={styles.panel}><h2 style={styles.subheading}>Recent attendance</h2>{visibleAttendance.slice(0, 6).map(a => <article key={a.id} style={styles.listRow}><div><b>{childName(a.student_id)}</b><small>{dateLabel(a.attendance_date)}</small></div><span style={styles.pill}>{a.status}</span></article>)}{!visibleAttendance.length && <p style={styles.muted}>No attendance entries are available yet.</p>}</section>
          <section style={styles.panel}><h2 style={styles.subheading}>Fee summary</h2><p style={styles.bigMoney}>{money(balance)}</p><p style={styles.muted}>Outstanding balance across selected children</p><button style={styles.secondary} onClick={() => setTab('fees')}>View fee statements</button></section>
          <section style={styles.panel}><h2 style={styles.subheading}>Latest school notices</h2>{announcements.slice(0, 4).map(a => <article key={a.id} style={styles.noticeRow}><b>{a.title}</b><small>{dateLabel(a.published_at)}</small><p>{a.body}</p></article>)}{!announcements.length && <p style={styles.muted}>No published notices yet.</p>}</section>
        </div>}
        {tab === 'attendance' && <section style={styles.panel}><h2 style={styles.subheading}>Attendance history</h2><div style={styles.tableWrap}><table style={styles.table}><thead><tr><th>CHILD</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{visibleAttendance.map(a => <tr key={a.id}><td>{childName(a.student_id)}</td><td>{dateLabel(a.attendance_date)}</td><td>{a.status}</td></tr>)}</tbody></table></div>{!visibleAttendance.length && <p style={styles.muted}>No attendance entries available.</p>}</section>}
        {tab === 'fees' && <section style={styles.panel}><h2 style={styles.subheading}>School fee statements</h2><div style={styles.tableWrap}><table style={styles.table}><thead><tr><th>CHILD</th><th>FEE</th><th>SESSION / TERM</th><th>AMOUNT</th><th>PAID</th><th>BALANCE</th><th>DUE DATE</th></tr></thead><tbody>{visibleInvoices.map(i => { const paid = visiblePayments.filter(p => p.invoice_id === i.id).reduce((sum, p) => sum + Number(p.amount || 0), 0); return <tr key={i.id}><td>{childName(i.student_id)}</td><td>{i.title}</td><td>{i.session} · {i.term}</td><td>{money(i.amount)}</td><td>{money(paid)}</td><td><b>{money(Math.max(0, Number(i.amount || 0) - paid))}</b></td><td>{dateLabel(i.due_date)}</td></tr>; })}</tbody></table></div>{!visibleInvoices.length && <p style={styles.muted}>No fee invoices available.</p>}<p style={styles.muted}>For payment confirmation or billing questions, please contact the school bursary.</p></section>}
        {tab === 'notices' && <section style={styles.panel}><h2 style={styles.subheading}>School notices</h2>{announcements.map(a => <article key={a.id} style={styles.noticeRow}><small>{dateLabel(a.published_at)}</small><h3>{a.title}</h3><p>{a.body}</p></article>)}{!announcements.length && <p style={styles.muted}>No published notices yet.</p>}</section>}
      </>}
      <footer style={styles.footer}>HERO OF KNOWLEDGE SCHOOL · 3 Ogunseinde Street, Off Tipper Garage, Ketu, Lagos</footer>
    </div>
  </main>;
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: '#f5f7fb', color: '#17243b', fontFamily: 'Arial, sans-serif' },
  authWrap: { maxWidth: 540, margin: '0 auto', padding: '54px 20px' },
  authCard: { background: '#fff', border: '1px solid #e5eaf1', borderRadius: 18, padding: 30, boxShadow: '0 16px 50px rgba(18,38,63,.07)' },
  brand: { display: 'flex', alignItems: 'center', gap: 12, color: '#102b52', marginBottom: 28 },
  mark: { width: 46, height: 46, borderRadius: 12, background: '#102b52', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 18 },
  eyebrow: { color: '#a77b2c', fontSize: 11, fontWeight: 800, letterSpacing: 1.5, margin: '0 0 10px' },
  heading: { fontSize: 28, lineHeight: 1.2, margin: '0 0 8px', color: '#102b52' },
  subheading: { fontSize: 18, margin: '0 0 16px', color: '#102b52' },
  muted: { color: '#6b7789', lineHeight: 1.6, fontSize: 14 },
  label: { fontSize: 13, fontWeight: 700 },
  input: { width: '100%', boxSizing: 'border-box', padding: '13px 14px', border: '1px solid #dce3ec', borderRadius: 9, fontSize: 14 },
  primary: { padding: 14, border: 0, borderRadius: 9, background: '#102b52', color: '#fff', fontWeight: 700, cursor: 'pointer', marginTop: 8 },
  switch: { display: 'block', margin: '18px auto 0', border: 0, background: 'transparent', color: '#174c83', cursor: 'pointer' },
  error: { background: '#fff0ef', color: '#a42b22', borderRadius: 8, padding: 12, fontSize: 13 },
  notice: { background: '#eef6ff', color: '#174c83', borderRadius: 8, padding: 12, fontSize: 13 },
  footer: { color: '#7b8796', fontSize: 12, textAlign: 'center', padding: '28px 10px' },
  header: { background: '#fff', borderBottom: '1px solid #e7ebf1', padding: '16px max(22px, calc((100vw - 1180px)/2))', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20 },
  headerRight: { display: 'flex', alignItems: 'center', gap: 14 },
  email: { color: '#64748b', fontSize: 13 },
  signout: { border: '1px solid #dce3ec', background: '#fff', color: '#102b52', padding: '9px 13px', borderRadius: 8, cursor: 'pointer' },
  content: { maxWidth: 1180, margin: '0 auto', padding: '34px 22px' },
  welcome: { display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 18, marginBottom: 24, flexWrap: 'wrap' },
  childSelect: { padding: '11px 14px', border: '1px solid #dce3ec', borderRadius: 9, background: '#fff', minWidth: 210 },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 14, marginBottom: 22 },
  stat: { background: '#fff', border: '1px solid #e7ebf1', borderRadius: 12, padding: 18, display: 'grid', gap: 8 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16 },
  panel: { background: '#fff', border: '1px solid #e7ebf1', borderRadius: 13, padding: 22, marginBottom: 16 },
  childRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 0', borderTop: '1px solid #eef1f5' },
  listRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: '1px solid #eef1f5' },
  pill: { background: '#eef3f9', color: '#29496f', borderRadius: 30, padding: '6px 10px', fontSize: 12, textTransform: 'capitalize' },
  bigMoney: { color: '#102b52', fontSize: 30, fontWeight: 800, margin: '16px 0 0' },
  secondary: { background: '#fff', border: '1px solid #cfd8e4', color: '#102b52', padding: '10px 14px', borderRadius: 8, cursor: 'pointer' },
  noticeRow: { borderTop: '1px solid #eef1f5', padding: '13px 0' },
  tabs: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 },
  tab: { padding: '10px 15px', border: '1px solid #dce3ec', borderRadius: 9, background: '#fff', color: '#42536a', cursor: 'pointer' },
  activeTab: { background: '#102b52', color: '#fff', borderColor: '#102b52' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 },
  contact: { color: '#174c83', fontWeight: 700, fontSize: 13 }
};
