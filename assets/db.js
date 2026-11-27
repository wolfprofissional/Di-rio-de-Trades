// Camada de dados: Supabase (login real) ou modo demonstração (só neste navegador).
window.DB = (() => {
  const C = window.DIARIO_CONFIG || {};
  const configured = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  const sb = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  const isDemo = () => { try { return sessionStorage.getItem('diario_demo') === '1'; } catch (e) { return false; } };
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem('diario_' + k)) ?? d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem('diario_' + k, JSON.stringify(v)); } catch (e) {} };
  const FIELDS = ['pos','sym','type','vol','ot','op','sl','tp','ct','cp','profit','comm','swap','src','strat','grade','candle','plan','notes'];
  const NUM = new Set(['vol','ot','op','sl','tp','ct','cp','profit','comm','swap']);
  const clean = t => { const o = {}; for (const f of FIELDS) { let v = t[f]; if (NUM.has(f)) v = v == null || v === '' ? null : Number(v); else v = v == null ? '' : String(v); o[f] = v; } o.pos = String(t.pos); return o; };
  let uid = null;

  return {
    configured, client: sb,
    demo: isDemo,
    async session() {
      if (isDemo()) return { email: 'modo demonstração', demo: true };
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      uid = data.session.user.id;
      return { email: data.session.user.email, demo: false };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async resetPassword(email) {
      const back = location.href.replace(/[^/]*([?#].*)?$/, '') + 'index.html';
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: back });
      if (error) throw error;
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
    },
    onRecovery(cb) { if (sb) sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') cb(); }); },
    startDemo() { try { sessionStorage.setItem('diario_demo', '1'); } catch (e) {} },
    async signOut() { try { sessionStorage.removeItem('diario_demo'); } catch (e) {} if (sb) await sb.auth.signOut(); },

    async loadTrades() {
      if (isDemo()) return lsGet('trades', []);
      const out = []; let from = 0;
      for (;;) {
        const { data, error } = await sb.from('trades').select(FIELDS.join(',')).order('ot', { ascending: true }).range(from, from + 999);
        if (error) throw error;
        out.push(...data); if (data.length < 1000) break; from += 1000;
      }
      return out.map(clean);
    },
    async upsertTrades(list) {
      const rows = list.map(clean);
      if (isDemo()) {
        const cur = lsGet('trades', []);
        for (const r of rows) { const i = cur.findIndex(x => String(x.pos) === r.pos); i < 0 ? cur.push(r) : cur[i] = r; }
        lsSet('trades', cur); return;
      }
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200).map(r => ({ ...r, user_id: uid, updated_at: new Date().toISOString() }));
        const { error } = await sb.from('trades').upsert(chunk, { onConflict: 'user_id,pos' });
        if (error) throw error;
      }
    },
    async deleteTrades(posList) {
      if (isDemo()) { lsSet('trades', lsGet('trades', []).filter(t => !posList.includes(String(t.pos)))); return; }
      const { error } = await sb.from('trades').delete().in('pos', posList);
      if (error) throw error;
    },
    async loadSettings() {
      if (isDemo()) return lsGet('settings', null);
      const { data, error } = await sb.from('settings').select('data').maybeSingle();
      if (error) throw error;
      return data ? data.data : null;
    },
    async saveSettings(obj) {
      if (isDemo()) { lsSet('settings', obj); return; }
      const { error } = await sb.from('settings').upsert({ user_id: uid, data: obj, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
  };
})();
