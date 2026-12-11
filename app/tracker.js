'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '../lib/supabase';

const CATEGORIES = [
  'อาหาร', 'เดินทาง', 'เงินเดือน', 'รายได้เสริม',
  'ที่อยู่อาศัย', 'ช้อปปิ้ง', 'บันเทิง', 'สุขภาพ', 'การศึกษา', 'อื่น ๆ'
];

const SAMPLE_TRANSACTIONS = [
  { name: 'เงินเดือน', category: 'เงินเดือน', type: 'income', amount: 30000, transaction_date: todayISO() },
  { name: 'ค่าอาหาร', category: 'อาหาร', type: 'expense', amount: 150, transaction_date: todayISO() },
  { name: 'ค่าเดินทาง', category: 'เดินทาง', type: 'expense', amount: 80, transaction_date: todayISO() },
  { name: 'ขายสินค้า', category: 'รายได้เสริม', type: 'income', amount: 5000, transaction_date: todayISO() },
  { name: 'ค่าเช่าบ้าน', category: 'ที่อยู่อาศัย', type: 'expense', amount: 12270, transaction_date: todayISO() }
];

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatMoney(value) {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency', currency: 'THB', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric', month: 'short', year: 'numeric'
  }).format(date);
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function exportTransactions(transactions) {
  if (!transactions.length) return;

  const header = ['วันที่', 'ชื่อรายการ', 'หมวดหมู่', 'ประเภท', 'จำนวนเงิน (บาท)'];
  const rows = transactions.map((item) => [
    item.transaction_date,
    item.name,
    item.category,
    item.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    Number(item.amount).toFixed(2)
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `expense-tracker-${todayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h.01"/><path d="M7 5V3h10v2"/></>,
    up: <><path d="m4 16 6-6 4 4 6-7"/><path d="M14 7h6v6"/></>,
    down: <><path d="m4 8 6 6 4-4 6 7"/><path d="M14 17h6v-6"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m-11 0 1 15h12l1-15M10 11v6m4-6v6"/></>,
    chart: <><path d="M4 19V5m0 14h17"/><path d="m7 15 4-4 3 2 5-6"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>
  };
  return <svg {...common}>{paths[name] || null}</svg>;
}

function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`notice ${notice.kind}`} role="status" aria-live="polite">
      <span>{notice.message}</span>
      <button className="notice-close" type="button" onClick={onClose} aria-label="ปิดข้อความ">×</button>
    </div>
  );
}

export default function ExpenseTracker() {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [notice, setNotice] = useState(null);
  const [authMode, setAuthMode] = useState('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    type: 'expense', name: '', category: 'อาหาร', amount: '', transaction_date: todayISO()
  });

  const showNotice = useCallback((message, kind = 'success') => {
    setNotice({ message, kind });
  }, []);

  const loadTransactions = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      let allRows = [];
      let offset = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error } = await supabase
          .from('transactions')
          .select('id, name, category, type, amount, transaction_date, created_at')
          .order('transaction_date', { ascending: false })
          .order('created_at', { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        allRows = allRows.concat(data || []);
        if (!data || data.length < pageSize) break;
        offset += pageSize;
      }
      setTransactions(allRows);
    } catch (error) {
      showNotice(`โหลดรายการไม่สำเร็จ: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [supabase, showNotice]);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
      if (session?.user) {
        Promise.resolve().then(() => loadTransactions());
      } else {
        setTransactions([]);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) showNotice(error.message, 'error');
      if (data.session?.user) {
        setUser(data.session.user);
        loadTransactions();
      } else {
        setUser(null);
        setLoading(false);
      }
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadTransactions, showNotice]);

  const totals = useMemo(() => {
    const income = transactions.reduce((sum, row) => sum + (row.type === 'income' ? Number(row.amount) : 0), 0);
    const expense = transactions.reduce((sum, row) => sum + (row.type === 'expense' ? Number(row.amount) : 0), 0);
    return { income, expense, balance: income - expense };
  }, [transactions]);

  async function handleAuth(event) {
    event.preventDefault();
    if (!authEmail.trim() || !authPassword) {
      showNotice('กรุณากรอกอีเมลและรหัสผ่าน', 'error');
      return;
    }
    if (authPassword.length < 6) {
      showNotice('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }

    setAuthBusy(true);
    setNotice(null);
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { emailRedirectTo: window.location.origin }
        });
        if (error) throw error;
        if (data.session) {
          showNotice('สมัครสมาชิกสำเร็จ ยินดีต้อนรับ!', 'success');
        } else {
          showNotice('สมัครสมาชิกแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี ก่อนเข้าสู่ระบบ', 'success');
          setAuthMode('signin');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(), password: authPassword
        });
        if (error) throw error;
        showNotice('เข้าสู่ระบบสำเร็จ', 'success');
      }
    } catch (error) {
      showNotice(error.message || 'ไม่สามารถดำเนินการได้', 'error');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) showNotice(error.message, 'error');
    else showNotice('ออกจากระบบแล้ว', 'success');
  }

  async function handleAddTransaction(event) {
    event.preventDefault();
    const amountText = String(form.amount).trim();
    const amount = Number(amountText);
    if (!amountText || !Number.isFinite(amount) || amount <= 0) {
      showNotice('กรุณากรอกจำนวนเงินให้ถูกต้อง', 'error');
      return;
    }
    if (!form.name.trim()) {
      showNotice('กรุณากรอกชื่อรายการ', 'error');
      return;
    }
    if (!form.transaction_date) {
      showNotice('กรุณาเลือกวันที่', 'error');
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase.from('transactions').insert({
        user_id: user.id,
        name: form.name.trim(),
        category: form.category,
        type: form.type,
        amount: amount.toFixed(2),
        transaction_date: form.transaction_date
      });
      if (error) throw error;
      setForm((current) => ({ ...current, name: '', amount: '', transaction_date: todayISO() }));
      await loadTransactions();
      showNotice('บันทึกรายการสำเร็จ', 'success');
    } catch (error) {
      showNotice(`บันทึกรายการไม่สำเร็จ: ${error.message}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('ต้องการลบรายการนี้ใช่หรือไม่?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) showNotice(`ลบรายการไม่สำเร็จ: ${error.message}`, 'error');
    else {
      setTransactions((current) => current.filter((item) => item.id !== id));
      showNotice('ลบรายการแล้ว', 'success');
    }
  }

  async function addSampleData() {
    setSaving(true);
    try {
      const rows = SAMPLE_TRANSACTIONS.map((item) => ({ ...item, user_id: user.id }));
      const { error } = await supabase.from('transactions').insert(rows);
      if (error) throw error;
      await loadTransactions();
      showNotice('เพิ่มข้อมูลตัวอย่าง 5 รายการแล้ว', 'success');
    } catch (error) {
      showNotice(`เพิ่มข้อมูลตัวอย่างไม่สำเร็จ: ${error.message}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!supabase) {
    return (
      <main className="setup-page">
        <div className="setup-card">
          <div className="brand-mark"><Icon name="wallet" size={25} /></div>
          <p className="eyebrow">EXPENSE TRACKER</p>
          <h1>ตั้งค่าฐานข้อมูลก่อนเริ่มใช้งาน</h1>
          <p className="setup-copy">ยังไม่พบค่า Supabase Environment Variables กรุณาสร้างไฟล์ <code>.env.local</code> และกรอก Project URL กับ Publishable Key ตามคู่มือใน README</p>
          <ol className="setup-steps">
            <li>สร้างโปรเจกต์ Supabase</li>
            <li>คัดลอก <strong>Project URL</strong> และ <strong>Publishable Key</strong></li>
            <li>ใส่ค่าใน <code>.env.local</code> แล้วเริ่มแอปใหม่</li>
          </ol>
          <p className="setup-note">อย่าใส่ Secret key หรือ service_role key ในตัวแปร NEXT_PUBLIC_ หรือในโค้ดฝั่ง Browser</p>
        </div>
      </main>
    );
  }

  if (authLoading) {
    return <main className="center-page"><div className="loader" /><p>กำลังตรวจสอบบัญชีผู้ใช้...</p></main>;
  }

  if (!user) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="brand-mark"><Icon name="wallet" size={25} /></div>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h1>{authMode === 'signin' ? 'ยินดีต้อนรับกลับมา' : 'สร้างบัญชี Expense Tracker'}</h1>
          <p className="auth-description">จัดการรายรับรายจ่ายของคุณอย่างเป็นระบบ ข้อมูลจะแยกเก็บตามบัญชีผู้ใช้</p>
          <Notice notice={notice} onClose={() => setNotice(null)} />
          <form className="auth-form" onSubmit={handleAuth}>
            <label htmlFor="auth-email">อีเมล</label>
            <div className="input-with-icon"><Icon name="mail" size={18} /><input id="auth-email" type="email" autoComplete="email" placeholder="you@example.com" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required /></div>
            <label htmlFor="auth-password">รหัสผ่าน</label>
            <div className="input-with-icon"><Icon name="lock" size={18} /><input id="auth-password" type="password" autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} placeholder="อย่างน้อย 6 ตัวอักษร" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} minLength={6} required /></div>
            <button className="primary-button auth-submit" type="submit" disabled={authBusy}>{authBusy ? 'กำลังดำเนินการ...' : authMode === 'signin' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button>
          </form>
          <div className="auth-switch">{authMode === 'signin' ? 'ยังไม่มีบัญชีใช่ไหม?' : 'มีบัญชีอยู่แล้ว?'} <button type="button" onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setNotice(null); }}>{authMode === 'signin' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button></div>
          <p className="privacy-note"><Icon name="lock" size={14} /> รายการทางการเงินของคุณเป็นข้อมูลส่วนตัว</p>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Icon name="wallet" size={23} /></div>
          <div><div className="brand-name">Expense Tracker</div><div className="brand-caption">จัดการรายรับและรายจ่ายของคุณ</div></div>
        </div>
        <div className="user-actions">
          <span className="user-email">{user.email}</span>
          <button className="secondary-button signout-button" type="button" onClick={handleSignOut}><Icon name="logout" size={16} /><span>ออกจากระบบ</span></button>
        </div>
      </header>

      <section className="welcome-row">
        <div><p className="eyebrow">YOUR FINANCIAL OVERVIEW</p><h1>ภาพรวมการเงิน</h1><p className="muted">ติดตามรายรับ รายจ่าย และยอดคงเหลือของคุณ</p></div>
        <div className="today-chip">{formatDate(todayISO())}</div>
      </section>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <section className="summary-grid" aria-label="สรุปการเงิน">
        <article className="summary-card income-card"><div className="summary-top"><span>รายรับรวม</span><span className="summary-icon"><Icon name="up" /></span></div><div className="summary-value">{formatMoney(totals.income)}</div><div className="summary-foot">รายรับทั้งหมดที่บันทึกไว้</div></article>
        <article className="summary-card expense-card"><div className="summary-top"><span>รายจ่ายรวม</span><span className="summary-icon"><Icon name="down" /></span></div><div className="summary-value">{formatMoney(totals.expense)}</div><div className="summary-foot">รายจ่ายทั้งหมดที่บันทึกไว้</div></article>
        <article className={`summary-card balance-card ${totals.balance < 0 ? 'negative-balance' : ''}`}><div className="summary-top"><span>ยอดคงเหลือ</span><span className="summary-icon"><Icon name="wallet" /></span></div><div className="summary-value">{formatMoney(totals.balance)}</div><div className="summary-foot">รายรับรวม − รายจ่ายรวม</div></article>
      </section>

      <section className="content-grid">
        <section className="surface transactions-panel">
          <div className="panel-heading"><div><h2>รายการธุรกรรม</h2><p>รายการรายรับและรายจ่ายทั้งหมด</p></div><div className="panel-actions"><span className="count-pill">{transactions.length.toLocaleString('th-TH')} รายการ</span><button className="secondary-button export-button" type="button" onClick={() => exportTransactions(transactions)} disabled={!transactions.length}><Icon name="download" size={16} /><span>ส่งออก CSV</span></button></div></div>
          {loading ? <div className="empty-state"><div className="loader" /><p>กำลังโหลดข้อมูล...</p></div> : transactions.length === 0 ? <div className="empty-state"><div className="empty-icon"><Icon name="chart" size={27} /></div><h3>ยังไม่มีรายการธุรกรรม</h3><p>เริ่มต้นบันทึกรายรับหรือรายจ่ายรายการแรกของคุณ</p><button className="text-button" type="button" disabled={saving} onClick={addSampleData}>หรือเพิ่มข้อมูลตัวอย่าง 5 รายการ</button></div> : (
            <div className="table-scroll"><table><thead><tr><th>รายการ</th><th>หมวดหมู่</th><th>วันที่</th><th>ประเภท</th><th className="amount-column">จำนวนเงิน</th><th aria-label="การทำงาน" /></tr></thead><tbody>{transactions.map((item) => <tr key={item.id}><td><div className="transaction-name"><span className={`transaction-mark ${item.type}`}><Icon name={item.type === 'income' ? 'up' : 'down'} size={16} /></span><strong>{item.name}</strong></div></td><td className="muted-cell">{item.category}</td><td className="muted-cell date-cell">{formatDate(item.transaction_date)}</td><td><span className={`type-badge ${item.type}`}>{item.type === 'income' ? 'รายรับ' : 'รายจ่าย'}</span></td><td className={`amount-cell ${item.type}`}>{item.type === 'income' ? '+' : '−'}{formatMoney(item.amount)}</td><td><button className="delete-button" type="button" title="ลบรายการ" aria-label={`ลบ ${item.name}`} onClick={() => handleDelete(item.id)}><Icon name="trash" size={16} /></button></td></tr>)}</tbody></table></div>
          )}
          <div className="panel-footer">ข้อมูลถูกจัดเก็บในฐานข้อมูล Supabase และแยกตามบัญชีผู้ใช้</div>
        </section>

        <section className="surface form-panel">
          <div className="panel-heading form-heading"><div><h2><Icon name="plus" size={19} /> เพิ่มรายการใหม่</h2><p>กรอกรายละเอียดธุรกรรม</p></div></div>
          <form onSubmit={handleAddTransaction} className="transaction-form">
            <div className="type-toggle" role="group" aria-label="เลือกประเภทรายการ"><button type="button" className={form.type === 'income' ? 'selected income-selected' : ''} onClick={() => setForm({ ...form, type: 'income', category: 'เงินเดือน' })}><Icon name="up" size={17} /> รายรับ</button><button type="button" className={form.type === 'expense' ? 'selected expense-selected' : ''} onClick={() => setForm({ ...form, type: 'expense', category: 'อาหาร' })}><Icon name="down" size={17} /> รายจ่าย</button></div>
            <div className="form-field"><label htmlFor="transaction-name">ชื่อรายการ</label><input id="transaction-name" type="text" maxLength={80} placeholder="เช่น เงินเดือน, ค่าอาหาร" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="form-field"><label htmlFor="transaction-category">หมวดหมู่</label><select id="transaction-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></div>
            <div className="form-field"><label htmlFor="transaction-amount">จำนวนเงิน (บาท)</label><div className="amount-input"><span>฿</span><input id="transaction-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div></div>
            <div className="form-field"><label htmlFor="transaction-date">วันที่</label><input id="transaction-date" type="date" value={form.transaction_date} onChange={(e) => setForm({ ...form, transaction_date: e.target.value })} required /></div>
            <button className="primary-button save-button" type="submit" disabled={saving}><Icon name="plus" size={18} />{saving ? 'กำลังบันทึก...' : 'บันทึกรายการ'}</button>
          </form>
          <p className="form-hint">* จำนวนเงินต้องมากกว่า 0 บาท</p>
        </section>
      </section>
      <footer className="app-footer">Expense Tracker <span>•</span> ข้อมูลส่วนตัวของคุณ จัดเก็บอย่างเป็นส่วนตัว</footer>
    </main>
  );
}
